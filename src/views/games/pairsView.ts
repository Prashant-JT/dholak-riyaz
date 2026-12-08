/**
 * MINI GAMES — Parejas de thekas (card table)
 * Cards face down: half name a variation, half show its theka. Turn two over to find a name with its own theka.
 * Moves and time count; the fewest moves per deck size is kept on this device.
 */

import { createElement } from '../../core/utils.js';
import { t, getLang } from '../../i18n/index.js';
import { TAALS } from '../../data/taals/index.js';
import { ACTIVE_TAAL_IDS } from '../../data/taals/lookup.js';
import { thekaPool, vibhags, isSilence, cleanBol, type Theka } from './quizEngine.js';
import {
    PAIR_CHOICES, DEFAULT_PAIRS, FLIP_BACK_MS, buildDeck, flip, hideMiss, isDone, newProgress, pairsAvailable, bestKey,
    type Card, type PairsProgress,
} from './pairsEngine.js';

export class PairsGame {
    private taalChoice = 'all';
    private pairs = DEFAULT_PAIRS;
    private deck: Card[] = [];
    private progress: PairsProgress = newProgress();
    private started = 0;
    private clock: number | null = null;
    private flipBack: number | null = null;

    constructor(private readonly body: HTMLElement, private readonly onExit: () => void) {}

    public start(): void {
        this.renderSetup();
    }

    public stop(): void {
        if (this.clock !== null) window.clearInterval(this.clock);
        if (this.flipBack !== null) window.clearTimeout(this.flipBack);
        this.clock = null;
        this.flipBack = null;
    }

    // ── Setup ─────────────────────────────────────────────────────────────────

    private renderSetup(error = ''): void {
        this.stop();
        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-setup' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.pairsOverline')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' }, t('games.pairsTitle')));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.pairsIntro')));

        card.appendChild(createElement('label', { className: 'quiz-setup__label', for: 'pairsTaal' }, t('games.taalLabel')));
        const taal = createElement('select', { id: 'pairsTaal' }) as HTMLSelectElement;
        taal.appendChild(createElement('option', { value: 'all' }, t('games.allTaals')));
        ACTIVE_TAAL_IDS.forEach(id => taal.appendChild(createElement('option', { value: id }, TAALS[id].name)));
        taal.value = this.taalChoice;
        card.appendChild(taal);

        card.appendChild(createElement('label', { className: 'quiz-setup__label', for: 'pairsCount' }, t('games.pairsCount')));
        const count = createElement('select', { id: 'pairsCount' }) as HTMLSelectElement;
        PAIR_CHOICES.forEach(n => count.appendChild(createElement('option', { value: String(n) }, t('games.pairsN', n))));
        count.value = String(this.pairs);
        card.appendChild(count);

        const note = createElement('p', { className: 'quiz-note' });
        const update = () => {
            const ids = taal.value === 'all' ? ACTIVE_TAAL_IDS : [taal.value];
            const n = pairsAvailable(thekaPool(TAALS, ids), Number(count.value));
            const best = this.best(n);
            note.textContent = [
                n < Number(count.value) ? t('games.pairsOnly', n) : '',
                best > 0 ? t('games.pairsBest', best) : '',
            ].filter(Boolean).join(' · ');
        };
        taal.addEventListener('change', update);
        count.addEventListener('change', update);
        update();
        card.appendChild(note);

        const err = createElement('p', { className: 'quiz-setup__error', role: 'alert' }, error);
        const startBtn = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.pairsDeal'));
        startBtn.addEventListener('click', () => {
            this.taalChoice = taal.value;
            this.pairs = Number(count.value);
            const ids = this.taalChoice === 'all' ? ACTIVE_TAAL_IDS : [this.taalChoice];
            this.deck = buildDeck(thekaPool(TAALS, ids), this.pairs, Math.random);
            if (this.deck.length === 0) { this.renderSetup(t('games.noThekas')); return; }
            this.progress = newProgress();
            this.started = performance.now();
            this.renderTable();
            this.clock = window.setInterval(() => this.tickClock(), 1000);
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

    // ── Table ─────────────────────────────────────────────────────────────────

    private renderTable(): void {
        this.body.innerHTML = '';
        const table = createElement('div', { className: 'pairs' });
        const hud = createElement('div', { className: 'pairs-hud' });
        hud.appendChild(createElement('span', { id: 'pairsMoves' }, t('games.pairsMoves', this.progress.moves)));
        hud.appendChild(createElement('span', { id: 'pairsFound' }, t('games.pairsFound', this.progress.matched.size, this.deck.length / 2)));
        hud.appendChild(createElement('span', { id: 'pairsTime' }, this.elapsed()));
        table.appendChild(hud);

        const grid = createElement('div', { className: `pairs-grid pairs-grid--${this.deck.length}` });
        this.deck.forEach(c => grid.appendChild(this.cardEl(c)));
        table.appendChild(grid);
        table.appendChild(createElement('p', { className: 'pairs-msg', id: 'pairsMsg', 'aria-live': 'polite' }));
        this.body.appendChild(table);
    }

    private cardEl(c: Card): HTMLElement {
        const btn = createElement('button', {
            type: 'button', className: `pairs-card pairs-card--${c.kind}`, dataset: { card: String(c.id) },
            'aria-label': t('games.pairsCardHidden', c.id + 1),
        });
        const inner = createElement('span', { className: 'pairs-card__inner' });
        inner.appendChild(createElement('span', { className: 'pairs-card__back', 'aria-hidden': 'true' }));
        const face = createElement('span', { className: 'pairs-card__face' });
        if (c.kind === 'name') {
            face.appendChild(createElement('span', { className: 'pairs-card__taal' }, c.theka.taalName));
            face.appendChild(createElement('span', { className: 'pairs-card__name' }, variationName(c.theka)));
        } else {
            face.appendChild(this.thekaMini(c.theka));
        }
        inner.appendChild(face);
        btn.appendChild(inner);
        btn.addEventListener('click', () => this.onFlip(c.id));
        return btn;
    }

    /** The theka on a card: bols grouped by vibhag, with the vibhag divider, like the other games. */
    private thekaMini(th: Theka): HTMLElement {
        const wrap = createElement('span', { className: 'pairs-theka' });
        vibhags(th).forEach(group => {
            const vib = createElement('span', { className: 'pairs-vibhag' });
            group.forEach(m => vib.appendChild(createElement('span', { className: 'pairs-bol' }, isSilence(m.bol) ? '—' : cleanBol(m.bol))));
            wrap.appendChild(vib);
        });
        return wrap;
    }

    private onFlip(id: number): void {
        const result = flip(this.progress, this.deck, id);
        if (result === 'ignored') return;
        this.show(id, true);
        if (result === 'first') return;

        this.updateHud();
        const [a, b] = this.progress.up.length === 2 ? this.progress.up : [];
        if (result === 'match') {
            const pair = this.deck[id].pair;
            this.deck.filter(c => c.pair === pair).forEach(c => this.cardNode(c.id)?.classList.add('is-matched'));
            this.message(t('games.pairsMatch', variationName(this.deck[id].theka)));
            if (isDone(this.progress, this.deck)) window.setTimeout(() => this.renderEnd(), 700);
            return;
        }
        // Miss: both stay visible for a moment, then turn back
        [a, b].forEach(i => this.cardNode(i)?.classList.add('is-miss'));
        this.body.querySelector('.pairs-grid')?.classList.add('is-busy');
        this.flipBack = window.setTimeout(() => {
            this.flipBack = null;
            [a, b].forEach(i => { this.show(i, false); this.cardNode(i)?.classList.remove('is-miss'); });
            hideMiss(this.progress);
            this.body.querySelector('.pairs-grid')?.classList.remove('is-busy');
        }, FLIP_BACK_MS);
    }

    private cardNode(id: number): HTMLElement | null {
        return this.body.querySelector<HTMLElement>(`.pairs-card[data-card="${id}"]`);
    }

    private show(id: number, up: boolean): void {
        const node = this.cardNode(id);
        if (!node) return;
        node.classList.toggle('is-up', up);
        const c = this.deck[id];
        node.setAttribute('aria-label', up
            ? (c.kind === 'name' ? `${c.theka.taalName} · ${variationName(c.theka)}` : this.thekaText(c.theka))
            : t('games.pairsCardHidden', id + 1));
    }

    private thekaText(th: Theka): string {
        return vibhags(th).map(g => g.map(m => (isSilence(m.bol) ? '—' : cleanBol(m.bol))).join(' ')).join(' | ');
    }

    private updateHud(): void {
        const moves = this.body.querySelector('#pairsMoves');
        if (moves) moves.textContent = t('games.pairsMoves', this.progress.moves);
        const found = this.body.querySelector('#pairsFound');
        if (found) found.textContent = t('games.pairsFound', this.progress.matched.size, this.deck.length / 2);
    }

    private tickClock(): void {
        const el = this.body.querySelector('#pairsTime');
        if (el) el.textContent = this.elapsed();
    }

    private elapsed(): string {
        const secs = Math.floor((performance.now() - this.started) / 1000);
        return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    }

    private message(text: string): void {
        const m = this.body.querySelector('#pairsMsg');
        if (m) m.textContent = text;
    }

    // ── End ───────────────────────────────────────────────────────────────────

    private best(pairs: number): number {
        try { return Number(localStorage.getItem(bestKey(pairs))) || 0; } catch { return 0; }
    }

    private renderEnd(): void {
        const pairs = this.deck.length / 2;
        const moves = this.progress.moves;
        const time = this.elapsed();
        const prev = this.best(pairs);
        const record = prev === 0 || moves < prev;
        if (record) { try { localStorage.setItem(bestKey(pairs), String(moves)); } catch { /* private mode */ } }
        this.stop();

        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-end' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.pairsTitle')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' },
            moves === pairs ? t('games.pairsPerfect') : t('games.pairsDone', pairs)));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.pairsEndSub', moves, time)));
        if (record) card.appendChild(createElement('p', { className: 'pairs-record' }, t('games.pairsNewBest')));
        const again = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.playAgain'));
        again.addEventListener('click', () => this.renderSetup());
        card.appendChild(again);
        card.appendChild(this.backButton());
        this.body.appendChild(card);
    }
}

function variationName(th: Theka): string {
    return th.variation ? (getLang() === 'en' ? th.variation.en : th.variation.es) : t('games.mainPattern');
}
