/**
 * MINI GAMES — Simón dice theka (toy theme)
 * Watch: the first bols light up one by one in their place in the theka. Repeat: tap them back from memory.
 * Every round adds one bol until the whole cycle; then the next theka, shown faster. 3 lives, best score on this device.
 */

import { createElement } from '../../core/utils.js';
import { t } from '../../i18n/index.js';
import { TAALS } from '../../data/taals/index.js';
import { ACTIVE_TAAL_IDS } from '../../data/taals/lookup.js';
import { thekaPool, vibhags, isAskable, cleanBol, soundKey, type Theka } from './quizEngine.js';
import { distractorBank } from './rainEngine.js';
import {
    LIVES, BEST_KEY, buttonsFor, playable, showMs, newState, press, nextTheka, type SimonState,
} from './simonEngine.js';

const GAP_MS = 140;        // dark gap between two lit bols in the demo
const AFTER_MS = 900;      // pause after a round before the next demo

/** Button colours cycle through these toy colours (CSS classes, no inline styles). */
const COLOURS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink', 'teal'];

export class SimonGame {
    private taalChoice = 'all';
    private pool: Theka[] = [];
    private bank: string[] = [];
    private s: SimonState | null = null;
    private buttons: string[] = [];
    private mode: 'watch' | 'repeat' | 'pause' = 'watch';
    private timers: number[] = [];
    private lastTheka: Theka | null = null;
    private keyboard = false;   // the player used the keyboard on the pad

    constructor(private readonly body: HTMLElement, private readonly onExit: () => void) {}

    public start(): void {
        this.renderSetup();
    }

    public stop(): void {
        this.timers.forEach(id => window.clearTimeout(id));
        this.timers = [];
        this.s = null;
    }

    private later(ms: number, fn: () => void): void {
        this.timers.push(window.setTimeout(() => { if (this.s) fn(); }, ms));
    }

    // ── Setup ─────────────────────────────────────────────────────────────────

    private renderSetup(error = ''): void {
        this.stop();
        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-setup' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.simonOverline')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' }, t('games.simonTitle')));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.simonIntro')));

        card.appendChild(createElement('label', { className: 'quiz-setup__label', for: 'simonTaal' }, t('games.taalLabel')));
        const taal = createElement('select', { id: 'simonTaal' }) as HTMLSelectElement;
        taal.appendChild(createElement('option', { value: 'all' }, t('games.allTaals')));
        ACTIVE_TAAL_IDS.forEach(id => taal.appendChild(createElement('option', { value: id }, TAALS[id].name)));
        taal.value = this.taalChoice;
        card.appendChild(taal);

        const best = this.best();
        if (best > 0) card.appendChild(createElement('p', { className: 'simon-best' }, t('games.simonBest', best)));

        const err = createElement('p', { className: 'quiz-setup__error', role: 'alert' }, error);
        const startBtn = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.startBtn'));
        startBtn.addEventListener('click', () => {
            this.taalChoice = taal.value;
            const ids = this.taalChoice === 'all' ? ACTIVE_TAAL_IDS : [this.taalChoice];
            this.pool = thekaPool(TAALS, ids);
            this.bank = distractorBank(this.pool);
            const first = this.pickTheka(0);
            if (!first) { this.renderSetup(t('games.noThekas')); return; }
            this.s = newState(first.theka);
            this.buttons = first.buttons;
            this.mode = 'watch';
            this.renderBoard();
            this.demo();
        });
        card.appendChild(startBtn);
        card.appendChild(err);
        card.appendChild(this.backButton());
        this.body.appendChild(card);
    }

    private backButton(): HTMLElement {
        const back = createElement('button', { type: 'button', className: 'quiz-back' }, t('games.backToGames'));
        back.addEventListener('click', () => { this.stop(); this.onExit(); });
        return back;
    }

    /** Short thekas first, longer as you go; never the same twice in a row; always one whose bols all have a button. */
    private pickTheka(done: number): { theka: Theka; buttons: string[] } | null {
        const sorted = [...this.pool].sort((a, b) => a.rows.flat().length - b.rows.flat().length);
        const span = Math.max(3, Math.ceil(sorted.length / 3));
        const start = Math.min(Math.max(0, sorted.length - span), done * Math.ceil(span / 2));
        const window = sorted.slice(start, start + span);
        const shuffle = (list: Theka[]) => list.map(th => ({ th, k: Math.random() })).sort((a, b) => a.k - b.k).map(x => x.th);
        const notLast = (th: Theka) => th !== this.lastTheka;
        const order = [
            ...shuffle(window.filter(notLast)),
            ...shuffle(sorted.filter(th => notLast(th) && !window.includes(th))),
            ...(this.lastTheka ? [this.lastTheka] : []),
        ];
        for (const theka of order) {
            const buttons = buttonsFor(theka, this.bank, Math.random);
            if (playable(theka, buttons)) { this.lastTheka = theka; return { theka, buttons }; }
        }
        return null;
    }

    // ── Board ─────────────────────────────────────────────────────────────────

    private renderBoard(): void {
        const s = this.s;
        if (!s) return;
        this.body.innerHTML = '';
        const game = createElement('div', { className: 'simon' });

        const hud = createElement('div', { className: 'simon-hud' });
        hud.appendChild(createElement('span', { id: 'simonScore' }, t('games.rainScore', s.score)));
        hud.appendChild(createElement('span', { id: 'simonRound' }, t('games.simonRound', s.length, s.seq.length)));
        const lives = createElement('span', { className: 'simon-lives', 'aria-label': t('games.rainLives', s.lives) });
        for (let i = 0; i < LIVES; i++) lives.appendChild(createElement('span', { className: `simon-life${i < s.lives ? ' is-on' : ''}` }));
        hud.appendChild(lives);
        game.appendChild(hud);

        // Taal only: variation names are arbitrary and their brackets often spell out the bols
        game.appendChild(createElement('p', { className: 'simon-name' }, s.theka.taalName));
        game.appendChild(createElement('div', { className: 'simon-theka', id: 'simonTheka' }));
        game.appendChild(createElement('p', { className: 'simon-status', id: 'simonStatus', 'aria-live': 'polite' }));

        const pad = createElement('div', { className: `simon-pad simon-pad--${this.buttons.length}`, id: 'simonPad' });
        this.buttons.forEach((bol, i) => {
            const btn = createElement('button', {
                type: 'button', className: `simon-btn simon-btn--${COLOURS[i % COLOURS.length]}`, dataset: { bol },
            }, bol);
            // Counted on release, so a scroll that starts on a button (pointercancel) is not a tap
            let armed = false;
            btn.addEventListener('pointerdown', (e: PointerEvent) => { armed = e.button === 0; });
            btn.addEventListener('pointercancel', () => { armed = false; });
            btn.addEventListener('pointerleave', () => { armed = false; });
            btn.addEventListener('pointerup', (e: PointerEvent) => {
                if (!armed || e.button !== 0) return;
                armed = false;
                this.onPress(bol, btn);
            });
            btn.addEventListener('keydown', (e: KeyboardEvent) => {
                if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                this.keyboard = true;
                this.onPress(bol, btn);
            });
            pad.appendChild(btn);
        });
        game.appendChild(pad);
        this.body.appendChild(game);
        this.drawTheka();
        // Keyboard players keep a focused button after a new theka is dealt (the old ones were just removed)
        if (this.keyboard) this.body.querySelector<HTMLElement>('.simon-btn')?.focus();
    }

    /**
     * The theka with its vibhags. Slots beyond this round stay dim; this round's slots are shown during the demo
     * (`lit` = the one lighting now) and filled with what you tap while repeating.
     */
    private drawTheka(lit = -1, revealUpTo = -1, doneUpTo = -1, missAt = -1): void {
        const s = this.s;
        const host = this.body.querySelector('#simonTheka');
        if (!s || !host) return;
        host.innerHTML = '';
        let k = 0;
        vibhags(s.theka).forEach(group => {
            const vib = createElement('span', { className: 'simon-vibhag' });
            group.forEach(m => {
                if (!isAskable(m.bol)) { vib.appendChild(createElement('span', { className: 'simon-slot simon-slot--rest' }, '—')); return; }
                const idx = k++;
                let cls = 'simon-slot';
                let text = '';
                if (idx === missAt) { text = cleanBol(m.bol); cls += ' is-miss'; }
                else if (idx < doneUpTo) { text = cleanBol(m.bol); cls += ' is-done'; }
                else if (idx >= s.length || (doneUpTo >= 0 && idx >= doneUpTo)) cls += ' simon-slot--later';
                else if (this.mode === 'watch') {
                    if (idx <= revealUpTo) { text = cleanBol(m.bol); cls += idx === lit ? ' is-lit' : ' is-shown'; }
                } else if (idx < s.typed) { text = cleanBol(m.bol); cls += ' is-done'; }
                else if (idx === s.typed) cls += ' is-next';
                vib.appendChild(createElement('span', { className: cls }, text));
            });
            host.appendChild(vib);
        });
    }

    private status(text: string): void {
        const el = this.body.querySelector('#simonStatus');
        if (el) el.textContent = text;
    }

    private refreshHud(): void {
        const s = this.s;
        if (!s) return;
        const score = this.body.querySelector('#simonScore');
        if (score) score.textContent = t('games.rainScore', s.score);
        const round = this.body.querySelector('#simonRound');
        if (round) round.textContent = t('games.simonRound', s.length, s.seq.length);
        this.body.querySelectorAll('.simon-life').forEach((el, i) => el.classList.toggle('is-on', i < s.lives));
        this.body.querySelector('.simon-lives')?.setAttribute('aria-label', t('games.rainLives', s.lives));
    }

    private setPad(enabled: boolean): void {
        this.body.querySelector('#simonPad')?.classList.toggle('is-off', !enabled);
    }

    // ── Watch, then repeat ────────────────────────────────────────────────────

    /** Lights this round's bols one by one in their slots and on their buttons, then hands over. */
    private demo(): void {
        const s = this.s;
        if (!s) return;
        this.mode = 'watch';
        this.setPad(false);
        this.status(t('games.simonWatch'));
        this.refreshHud();
        const step = showMs(s.thekasDone);
        for (let i = 0; i < s.length; i++) {
            this.later(400 + i * (step + GAP_MS), () => {
                this.drawTheka(i, i);
                this.flashButton(s.seq[i], step);
            });
        }
        this.later(400 + s.length * (step + GAP_MS) + 250, () => {
            this.mode = 'repeat';
            this.drawTheka();
            this.setPad(true);
            this.status(t('games.simonYourTurn', s.length));
        });
    }

    private flashButton(bol: string, ms: number): void {
        const btn = Array.from(this.body.querySelectorAll<HTMLElement>('.simon-btn')).find(b => soundKey(b.dataset.bol ?? '') === soundKey(bol));
        if (!btn) return;
        btn.classList.add('is-lit');
        this.later(ms, () => btn.classList.remove('is-lit'));
    }

    private onPress(bol: string, btn: HTMLElement): void {
        const s = this.s;
        if (!s || this.mode !== 'repeat') return;
        btn.classList.add('is-lit');
        this.later(180, () => btn.classList.remove('is-lit'));
        const roundLength = s.length;
        const at = s.typed;
        const r = press(s, bol);
        const thapki = r.kind !== 'wrong' && r.thapki ? ` · ${t('games.thapkiNote')}` : '';

        if (r.kind === 'right') {
            this.drawTheka();
            this.status(thapki ? t('games.thapkiNote') : t('games.simonYourTurn', s.length));
            return;
        }
        this.mode = 'pause';
        this.setPad(false);
        if (r.kind === 'wrong') {
            btn.classList.add('is-wrong');
            this.later(500, () => btn.classList.remove('is-wrong'));
            // Keep what was right, and show in red the bol that was expected where you slipped
            this.drawTheka(-1, -1, at, at);
            this.refreshHud();
            this.body.querySelector('.simon')?.classList.add('is-shake');
            this.later(350, () => this.body.querySelector('.simon')?.classList.remove('is-shake'));
            this.status(t('games.simonWrong', r.expected));
            this.later(AFTER_MS + 400, () => (r.over ? this.renderEnd() : this.demo()));
            return;
        }
        // The whole round stays green during the pause
        this.drawTheka(-1, -1, roundLength);
        this.refreshHud();
        if (r.kind === 'round') {
            this.status(t('games.simonGood', r.points) + thapki);
            this.later(AFTER_MS, () => this.demo());
            return;
        }
        // Whole cycle: next theka
        this.status(t('games.simonCycle', r.points) + thapki);
        this.later(AFTER_MS + 500, () => {
            const next = this.pickTheka(s.thekasDone + 1);
            if (!next) { this.renderEnd(); return; }
            nextTheka(s, next.theka);
            this.buttons = next.buttons;
            this.mode = 'watch';
            this.renderBoard();
            this.demo();
        });
    }

    // ── End ───────────────────────────────────────────────────────────────────

    private best(): number {
        try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
    }

    private renderEnd(): void {
        const s = this.s;
        if (!s) return;
        const score = s.score;
        const thekas = s.thekasDone;
        const reached = s.longest;
        const record = score > 0 && score > this.best();
        if (record) { try { localStorage.setItem(BEST_KEY, String(score)); } catch { /* private mode */ } }
        this.stop();

        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-end' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.simonTitle')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' }, t('games.rainScore', score)));
        if (record) card.appendChild(createElement('p', { className: 'simon-best simon-best--new' }, t('games.rainNewRecord')));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.simonEndSub', thekas, reached)));
        const again = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.playAgain'));
        again.addEventListener('click', () => this.renderSetup());
        card.appendChild(again);
        card.appendChild(this.backButton());
        this.body.appendChild(card);
    }
}
