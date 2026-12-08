/**
 * MINI GAMES — Lluvia de bols (arcade)
 * The theka sits at the top with the next bol highlighted; a wave of bols falls down four lanes.
 * Tap the right one before it lands. First cycle with the bols as a guide, then from memory. Best score on this device.
 */

import { createElement } from '../../core/utils.js';
import { t, getLang } from '../../i18n/index.js';
import { TAALS } from '../../data/taals/index.js';
import { ACTIVE_TAAL_IDS } from '../../data/taals/lookup.js';
import { thekaPool, vibhags, isAskable, cleanBol, type Theka } from './quizEngine.js';
import {
    LANES, LIVES, fallSecs, buildWave, distractorBank, judgeTap, newState, guideOn, onRight, onMiss, BEST_KEY,
    type RainState, type Wave,
} from './rainEngine.js';

const FEEDBACK_MS = 450;   // pause after a tap or miss before the next wave

/** Fall speeds as CSS classes (no inline styles): one per 0.2 s step from 1.6 s to 5 s. */
function speedClass(secs: number): string {
    const step = Math.round(Math.min(5, Math.max(1.6, secs)) * 5);   // 8..25
    return `rain-fall--${step}`;
}

export class RainGame {
    private taalChoice = 'all';
    private pool: Theka[] = [];
    private bank: string[] = [];
    private s: RainState | null = null;
    private wave: Wave | null = null;
    private waveStart = 0;
    private fall = 5;
    private raf: number | null = null;
    private pause: number | null = null;
    private busy = false;
    private lastTheka: Theka | null = null;

    constructor(private readonly body: HTMLElement, private readonly onExit: () => void) {}

    public start(): void {
        this.renderSetup();
    }

    public stop(): void {
        if (this.raf !== null) cancelAnimationFrame(this.raf);
        if (this.pause !== null) window.clearTimeout(this.pause);
        this.raf = null;
        this.pause = null;
        this.s = null;
        this.wave = null;
    }

    // ── Setup ─────────────────────────────────────────────────────────────────

    private renderSetup(): void {
        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-setup' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.rainOverline')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' }, t('games.rainTitle')));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.rainIntro')));

        card.appendChild(createElement('label', { className: 'quiz-setup__label', for: 'rainTaal' }, t('games.taalLabel')));
        const select = createElement('select', { id: 'rainTaal' }) as HTMLSelectElement;
        select.appendChild(createElement('option', { value: 'all' }, t('games.allTaals')));
        ACTIVE_TAAL_IDS.forEach(id => select.appendChild(createElement('option', { value: id }, TAALS[id].name)));
        select.value = this.taalChoice;
        select.addEventListener('change', () => { this.taalChoice = select.value; });
        card.appendChild(select);

        const best = this.best();
        if (best > 0) card.appendChild(createElement('p', { className: 'rain-best' }, t('games.rainBest', best)));

        const error = createElement('p', { className: 'quiz-setup__error', role: 'alert' });
        const startBtn = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.rainInsertCoin'));
        startBtn.addEventListener('click', () => {
            const ids = this.taalChoice === 'all' ? ACTIVE_TAAL_IDS : [this.taalChoice];
            this.pool = thekaPool(TAALS, ids);
            if (this.pool.length === 0) { error.textContent = t('games.noThekas'); return; }
            this.bank = distractorBank(this.pool);
            this.lastTheka = null;
            this.s = newState(this.nextTheka());
            this.renderBoard();
            this.launchWave();
        });
        card.appendChild(startBtn);
        card.appendChild(error);
        const back = createElement('button', { type: 'button', className: 'quiz-back' }, t('games.backToGames'));
        back.addEventListener('click', () => { this.stop(); this.onExit(); });
        card.appendChild(back);
        this.body.appendChild(card);
    }

    /** Short thekas first; afterwards any theka, never the same one twice in a row. */
    private nextTheka(): Theka {
        const played = this.s?.thekaIndex ?? -1;
        const sorted = [...this.pool].sort((a, b) => a.rows.flat().length - b.rows.flat().length);
        const window = played < 2 ? sorted.slice(0, Math.max(3, Math.ceil(sorted.length / 3))) : sorted;
        const choices = window.filter(th => th !== this.lastTheka);
        const th = (choices.length > 0 ? choices : window)[Math.floor(Math.random() * (choices.length || window.length))];
        this.lastTheka = th;
        return th;
    }

    // ── Board ─────────────────────────────────────────────────────────────────

    private renderBoard(): void {
        const s = this.s;
        if (!s) return;
        this.body.innerHTML = '';
        const game = createElement('div', { className: 'rain' });

        const hud = createElement('div', { className: 'rain-hud' });
        hud.appendChild(createElement('span', { className: 'rain-hud__score', id: 'rainScore' }, t('games.rainScore', s.score)));
        hud.appendChild(createElement('span', { className: 'rain-hud__streak', id: 'rainStreak' }, s.streak >= 5 ? t('games.rainCombo', 1 + Math.min(4, Math.floor(s.streak / 5))) : ''));
        const lives = createElement('span', { className: 'rain-hud__lives', 'aria-label': t('games.rainLives', s.lives) });
        for (let i = 0; i < LIVES; i++) lives.appendChild(createElement('span', { className: `rain-life${i < s.lives ? ' is-on' : ''}` }));
        hud.appendChild(lives);
        game.appendChild(hud);

        const name = s.theka.variation ? (getLang() === 'en' ? s.theka.variation.en : s.theka.variation.es) : t('games.mainPattern');
        game.appendChild(createElement('p', { className: 'rain-theka-name' },
            `${s.theka.taalName} · ${name}${guideOn(s) ? '' : ` · ${t('games.rainFromMemory')}`}`));
        game.appendChild(this.thekaLine());

        const field = createElement('div', { className: 'rain-field', id: 'rainField' });
        for (let l = 0; l < LANES; l++) field.appendChild(createElement('div', { className: 'rain-lane' }));
        field.appendChild(createElement('div', { className: 'rain-ground' }));
        game.appendChild(field);
        game.appendChild(createElement('p', { className: 'rain-msg', id: 'rainMsg', 'aria-live': 'polite' }));
        this.body.appendChild(game);
    }

    /** The theka: played bols lit, the next one a blinking slot, the rest greyed (guide) or hidden (memory). */
    private thekaLine(): HTMLElement {
        const s = this.s;
        const line = createElement('div', { className: 'quiz-theka rain-theka' });
        if (!s) return line;
        let k = 0;
        vibhags(s.theka).forEach(group => {
            const vib = createElement('div', { className: 'quiz-vibhag' });
            group.forEach(m => {
                if (!isAskable(m.bol)) { vib.appendChild(createElement('span', { className: 'quiz-bol rain-bol' }, '—')); return; }
                const idx = k++;
                const state = idx < s.pos ? 'done' : idx === s.pos ? 'next' : guideOn(s) ? 'guide' : 'hidden';
                const text = state === 'hidden' || state === 'next' ? (state === 'next' && guideOn(s) ? cleanBol(m.bol) : '?') : cleanBol(m.bol);
                vib.appendChild(createElement('span', { className: `quiz-bol rain-bol rain-bol--${state}` }, text));
            });
            line.appendChild(vib);
        });
        return line;
    }

    private refreshHud(msg = ''): void {
        const s = this.s;
        if (!s) return;
        const old = this.body.querySelector('.rain-theka');
        old?.replaceWith(this.thekaLine());
        const score = this.body.querySelector('#rainScore');
        if (score) score.textContent = t('games.rainScore', s.score);
        const streak = this.body.querySelector('#rainStreak');
        if (streak) streak.textContent = s.streak >= 5 ? t('games.rainCombo', 1 + Math.min(4, Math.floor(s.streak / 5))) : '';
        this.body.querySelectorAll('.rain-life').forEach((el, i) => el.classList.toggle('is-on', i < s.lives));
        const m = this.body.querySelector('#rainMsg');
        if (m) m.textContent = msg;
    }

    // ── Waves ─────────────────────────────────────────────────────────────────

    private launchWave(): void {
        const s = this.s;
        const field = this.body.querySelector<HTMLElement>('#rainField');
        if (!s || !field) return;
        this.busy = false;
        this.fall = fallSecs(s.thekaIndex);
        this.wave = buildWave(s.seq[s.pos], s.theka, this.bank, Math.random);
        field.querySelectorAll('.rain-drop').forEach(el => el.remove());
        const lanes = Array.from(field.querySelectorAll<HTMLElement>('.rain-lane'));
        this.wave.lanes.forEach((bol, l) => {
            const drop = createElement('button', { type: 'button', className: `rain-drop ${speedClass(this.fall)}`, dataset: { lane: String(l) } }, bol);
            drop.addEventListener('pointerdown', (e: Event) => { e.preventDefault(); this.tap(l, drop); });
            drop.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.tap(l, drop); } });
            lanes[l]?.appendChild(drop);
        });
        this.waveStart = performance.now();
        const watch = () => {
            if (!this.s || this.busy) return;
            if ((performance.now() - this.waveStart) / 1000 >= this.fall) { this.miss(null); return; }
            this.raf = requestAnimationFrame(watch);
        };
        this.raf = requestAnimationFrame(watch);
    }

    private tap(lane: number, drop: HTMLElement): void {
        const s = this.s;
        const w = this.wave;
        if (!s || !w || this.busy) return;
        const target = s.seq[s.pos];
        const verdict = judgeTap(w.lanes[lane], target);
        if (verdict === 'wrong') { this.miss(drop); return; }
        this.busy = true;
        const progress = (performance.now() - this.waveStart) / 1000 / this.fall;
        drop.classList.add('is-hit');
        this.freezeDrops();
        const advance = onRight(s, progress, () => this.nextTheka());
        const msg = verdict === 'rightThapki' ? t('games.thapkiNote')
            : advance === 'cycle' ? t('games.rainNowMemory') : advance === 'theka' ? t('games.rainNewTheka') : '';
        this.refreshHud(msg);
        this.pause = window.setTimeout(() => {
            this.pause = null;
            if (!this.s) return;
            if (advance === 'theka' || advance === 'cycle') this.renderBoard();
            if (msg) this.refreshHud(msg);
            this.launchWave();
        }, FEEDBACK_MS + (advance === 'next' ? 0 : 500));
    }

    /** Wrong tap (drop) or the right bol landed (null): a life goes; the same bol comes again. */
    private miss(drop: HTMLElement | null): void {
        const s = this.s;
        const w = this.wave;
        if (!s || !w || this.busy) return;
        this.busy = true;
        drop?.classList.add('is-wrong');
        this.body.querySelector(`.rain-drop[data-lane="${w.right}"]`)?.classList.add('is-right');
        this.freezeDrops();
        const over = onMiss(s);
        this.refreshHud(drop ? t('games.rainWrong', s.seq[s.pos]) : t('games.rainMissed', s.seq[s.pos]));
        this.body.querySelector('.rain')?.classList.add('is-shake');
        this.pause = window.setTimeout(() => {
            this.pause = null;
            this.body.querySelector('.rain')?.classList.remove('is-shake');
            if (!this.s) return;
            if (over) this.renderEnd(); else this.launchWave();
        }, FEEDBACK_MS + 500);
    }

    private freezeDrops(): void {
        this.body.querySelectorAll('.rain-drop').forEach(el => el.classList.add('is-frozen'));
    }

    // ── End ───────────────────────────────────────────────────────────────────

    private best(): number {
        try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
    }

    private renderEnd(): void {
        const s = this.s;
        if (!s) return;
        const record = s.score > this.best();
        if (record) { try { localStorage.setItem(BEST_KEY, String(s.score)); } catch { /* private mode */ } }
        const score = s.score;
        const streak = s.best;
        const thekas = s.thekaIndex;
        this.stop();

        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-end' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.rainGameOver')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' }, t('games.rainScore', score)));
        if (record && score > 0) card.appendChild(createElement('p', { className: 'rain-best rain-best--new' }, t('games.rainNewRecord')));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.rainEndSub', streak, thekas)));
        const again = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.playAgain'));
        again.addEventListener('click', () => this.renderSetup());
        card.appendChild(again);
        const back = createElement('button', { type: 'button', className: 'quiz-back' }, t('games.backToGames'));
        back.addEventListener('click', () => { this.stop(); this.onExit(); });
        card.appendChild(back);
        this.body.appendChild(card);
    }
}
