/**
 * MINI GAMES — "Camino a Ustad" quiz (game-show style)
 * Setup (taal picker) → 10 questions with a ladder and three lifelines → result. Nothing is saved.
 * Rendered inside the Mini juegos stage by MiniGamesView (gamesView.ts).
 * Spec: docs/superpowers/specs/2026-12-08-mini-games-design.md
 */

import { createElement } from '../../core/utils.js';
import { t, tArray, getLang } from '../../i18n/index.js';
import { TAALS } from '../../data/taals/index.js';
import { ACTIVE_TAAL_IDS } from '../../data/taals/lookup.js';
import {
    thekaPool, questionForLevel, judgeComplete, intruderIsRight, cleanBol, orderAnswer, orderIsRight, vibhags,
    soundKey, audienceVotes,
    isSilence, isAskable, hasThapki, askedCells, LADDER_SIZE, SAFE_LEVELS, safeLevelBelow,
    type Question, type Theka, type BolVerdict,
} from './quizEngine.js';

const REVEAL_MS = 900;   // suspense before green / red, like the show

type Lifeline = '5050' | 'audience' | 'swap';

interface GameState {
    pool: Theka[];
    level: number;                 // 1-based
    used: Set<Theka>;
    question: Question;
    lifelines: Set<Lifeline>;      // still available
    hidden: Set<string>;           // ruled out by 50:50 / hint (complete: option index, intruder: cell index)
    placed: string[];              // order questions: bols tapped so far
    marked: Set<number>;           // intruder questions: cells marked as wrong
    audience: { label: string; pct: number }[] | null;   // the audience vote, once asked
    locked: boolean;               // answer given, waiting for "next"
}

export class QuizGame {
    private taalChoice = 'all';
    private state: GameState | null = null;
    private timer: number | null = null;

    constructor(private readonly body: HTMLElement, private readonly onExit: () => void) {}

    public start(): void {
        this.renderSetup();
    }

    public stop(): void {
        if (this.timer !== null) window.clearTimeout(this.timer);
        this.timer = null;
        this.state = null;
    }

    // ── Setup ─────────────────────────────────────────────────────────────────

    private renderSetup(): void {
        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-setup' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.quizOverline')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' }, t('games.quizTitle')));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.quizIntro')));

        const label = createElement('label', { className: 'quiz-setup__label', for: 'quizTaal' }, t('games.taalLabel'));
        const select = createElement('select', { id: 'quizTaal', className: 'w-full' }) as HTMLSelectElement;
        select.appendChild(createElement('option', { value: 'all' }, t('games.allTaals')));
        ACTIVE_TAAL_IDS.forEach(id => select.appendChild(createElement('option', { value: id }, TAALS[id].name)));
        select.value = this.taalChoice;
        select.addEventListener('change', () => { this.taalChoice = select.value; });
        card.appendChild(label);
        card.appendChild(select);

        const error = createElement('p', { className: 'quiz-setup__error', role: 'alert' });
        const start = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.startBtn'));
        start.addEventListener('click', () => {
            const ids = this.taalChoice === 'all' ? ACTIVE_TAAL_IDS : [this.taalChoice];
            const pool = thekaPool(TAALS, ids);
            if (pool.length === 0) { error.textContent = t('games.noThekas'); return; }
            this.startGame(pool);
        });
        card.appendChild(start);
        card.appendChild(error);
        card.appendChild(this.backButton());
        this.body.appendChild(card);
    }

    private backButton(): HTMLElement {
        const back = createElement('button', { type: 'button', className: 'quiz-back' }, t('games.backToGames'));
        back.addEventListener('click', () => { this.stop(); this.onExit(); });
        return back;
    }

    private startGame(pool: Theka[]): void {
        const used = new Set<Theka>();
        const question = questionForLevel(pool, 1, used, Math.random);
        if (!question) { this.renderSetup(); return; }
        used.add(question.theka);
        this.state = {
            pool, level: 1, used, question,
            lifelines: new Set<Lifeline>(['5050', 'audience', 'swap']),
            hidden: new Set(), placed: [], marked: new Set(), audience: null, locked: false,
        };
        this.renderQuestion();
    }

    // ── Question ──────────────────────────────────────────────────────────────

    private renderQuestion(): void {
        const s = this.state;
        if (!s) return;
        this.body.innerHTML = '';
        const layout = createElement('div', { className: 'quiz-layout' });
        const card = createElement('div', { className: 'quiz-card' });
        card.appendChild(this.buildLifelines());

        const head = createElement('div', { className: 'quiz-card__head' });
        head.appendChild(createElement('span', { className: 'quiz-kind' }, t(`games.kind${capital(s.question.kind)}`)));
        head.appendChild(createElement('span', { className: 'quiz-count' }, t('games.questionOf', s.level, LADDER_SIZE)));
        card.appendChild(head);

        const feedback = createElement('div', { className: 'quiz-feedback', 'aria-live': 'polite' });
        if (s.question.kind === 'complete') this.renderComplete(card, feedback);
        else if (s.question.kind === 'intruder') this.renderIntruder(card, feedback);
        else this.renderOrder(card, feedback);

        if (s.audience) card.appendChild(this.audiencePanel(s.audience));
        card.appendChild(feedback);
        layout.appendChild(card);
        layout.appendChild(this.buildLadder());
        this.body.appendChild(layout);
    }

    /** The big question panel: the question, the theka it is about, and the bols. */
    private questionPanel(ask: string, th: Theka, grid: HTMLElement): HTMLElement {
        const panel = createElement('div', { className: 'quiz-question' });
        panel.appendChild(createElement('p', { className: 'quiz-ask' }, ask));
        panel.appendChild(createElement('p', { className: 'quiz-theka-name' }, thekaLabel(th)));
        panel.appendChild(grid);
        return panel;
    }

        /** The theka as compact bol chips, one group per vibhag with an orange divider between them. */
    private thekaGrid(th: Theka, mark: (cell: HTMLElement, index: number) => void): HTMLElement {
        const grid = createElement('div', { className: 'quiz-theka' });
        let index = 0;
        vibhags(th).forEach(group => {
            const vib = createElement('div', { className: 'quiz-vibhag' });
            group.forEach(m => {
                const cell = createElement('span', { className: 'quiz-bol' }, isSilence(m.bol) ? '—' : cleanBol(m.bol));
                mark(cell, index++);
                vib.appendChild(cell);
            });
            grid.appendChild(vib);
        });
        return grid;
    }

    private renderComplete(card: HTMLElement, feedback: HTMLElement): void {
        const s = this.state;
        if (!s || s.question.kind !== 'complete') return;
        const q = s.question;
        card.appendChild(this.questionPanel(t('games.askComplete', q.gaps.length), q.theka, this.thekaGrid(q.theka, (cell, i) => {
            if (q.gaps.includes(i)) { cell.textContent = '?'; cell.classList.add('quiz-bol--gap'); cell.dataset.cell = String(i); }
        })));
        const right = q.options.find(o => judgeComplete(q, o) !== 'wrong') ?? [];
        const options = createElement('div', { className: 'quiz-options' });
        q.options.forEach((opt, i) => {
            const btn = createElement('button', { type: 'button', className: 'quiz-option quiz-answer', dataset: { option: String(i) } });
            btn.appendChild(createElement('span', { className: 'quiz-answer__letter' }, `${'ABCD'[i]}:`));
            btn.appendChild(createElement('span', { className: 'quiz-answer__text' }, opt.join(' · ')));
            if (s.hidden.has(String(i))) btn.classList.add('is-hidden');
            btn.addEventListener('click', () => this.answer(btn, judgeComplete(q, opt), feedback, right.join(' · ')));
            options.appendChild(btn);
        });
        card.appendChild(options);
    }

    private renderIntruder(card: HTMLElement, feedback: HTMLElement): void {
        const s = this.state;
        if (!s || s.question.kind !== 'intruder') return;
        const q = s.question;
        const cells = q.theka.rows.flat();
        const many = q.swapped.length > 1;
        const rightText = q.swapped.map(i => cleanBol(cells[i].bol)).join(' · ');
        const grid = this.thekaGrid(q.theka, (cell, i) => {
            if (!isAskable(cells[i].bol)) return;
            const k = q.swapped.indexOf(i);
            if (k >= 0) cell.textContent = q.shown[k];
            cell.classList.add('quiz-bol--tap');
            cell.dataset.cell = String(i);
            cell.setAttribute('role', 'button');
            cell.setAttribute('tabindex', '0');
            // Ruled out by a lifeline: stays visible (it is part of the theka) but cannot be picked
            if (s.hidden.has(String(i))) { cell.classList.add('is-cleared'); return; }
            if (s.marked.has(i)) cell.classList.add('is-marked');
            cell.setAttribute('aria-pressed', String(s.marked.has(i)));
            const choose = () => {
                if (s.locked) return;
                if (!many) { this.answer(cell, k >= 0 ? 'right' : 'wrong', feedback, rightText); return; }
                if (s.marked.has(i)) s.marked.delete(i);
                else if (s.marked.size < q.swapped.length) s.marked.add(i);
                this.renderQuestion();
            };
            cell.addEventListener('click', choose);
            cell.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
        });
        card.appendChild(this.questionPanel(t('games.askIntruder', q.swapped.length), q.theka, grid));

        if (many) {
            const actions = createElement('div', { className: 'quiz-order-actions' });
            actions.appendChild(createElement('span', { className: 'quiz-count' }, t('games.marked', s.marked.size, q.swapped.length)));
            const check = createElement('button', { type: 'button', className: 'quiz-answer quiz-answer--small quiz-answer--final' }, t('games.orderCheck'));
            if (s.marked.size < q.swapped.length) check.setAttribute('disabled', 'true');
            check.addEventListener('click', () => {
                this.answer(check, intruderIsRight(q, [...s.marked]) ? 'right' : 'wrong', feedback, rightText);
            });
            actions.appendChild(check);
            card.appendChild(actions);
        }
    }

    private renderOrder(card: HTMLElement, feedback: HTMLElement): void {
        const s = this.state;
        if (!s || s.question.kind !== 'order') return;
        const q = s.question;
        const answer = orderAnswer(q);

        // The theka with the target vibhags blanked and filled in, left to right, as bols are tapped
        const grid = createElement('div', { className: 'quiz-theka' });
        let index = 0;
        vibhags(q.theka).forEach((group, gi) => {
            const vib = createElement('div', { className: `quiz-vibhag${q.vibhagIdx.includes(gi) ? ' quiz-vibhag--target' : ''}` });
            group.forEach(m => {
                const slot = q.cells.indexOf(index++);
                const text = slot >= 0 ? s.placed[slot] ?? '?' : isSilence(m.bol) ? '—' : cleanBol(m.bol);
                const cell = createElement('span', { className: 'quiz-bol' }, text);
                if (text === '?') cell.classList.add('quiz-bol--gap');
                vib.appendChild(cell);
            });
            grid.appendChild(vib);
        });
        card.appendChild(this.questionPanel(t('games.askOrder', answer.length), q.theka, grid));

        // Tiles: each shuffled bol can be used once
        const remaining = [...q.shuffled];
        s.placed.forEach(b => { const i = remaining.indexOf(b); if (i >= 0) remaining.splice(i, 1); });
        const tiles = createElement('div', { className: 'quiz-options quiz-options--tiles' });
        remaining.forEach(bol => {
            const tile = createElement('button', { type: 'button', className: 'quiz-option quiz-answer quiz-tile' }, bol);
            tile.addEventListener('click', () => {
                if (s.locked) return;
                s.placed.push(bol);
                this.renderQuestion();
            });
            tiles.appendChild(tile);
        });
        card.appendChild(tiles);

        const actions = createElement('div', { className: 'quiz-order-actions' });
        const undo = createElement('button', { type: 'button', className: 'quiz-answer quiz-answer--small' }, t('games.orderUndo'));
        undo.addEventListener('click', () => { if (!s.locked) { s.placed.pop(); this.renderQuestion(); } });
        if (s.placed.length === 0) undo.setAttribute('disabled', 'true');
        actions.appendChild(undo);
        const check = createElement('button', { type: 'button', className: 'quiz-answer quiz-answer--small quiz-answer--final' }, t('games.orderCheck'));
        if (s.placed.length < answer.length) check.setAttribute('disabled', 'true');
        check.addEventListener('click', () => {
            const ok = orderIsRight(s.placed, answer);
            this.answer(check, ok ? 'right' : 'wrong', feedback, answer.join(' · '));
        });
        actions.appendChild(check);
        card.appendChild(actions);
    }

    // ── Answer ────────────────────────────────────────────────────────────────

    private answer(chosen: HTMLElement, verdict: BolVerdict, feedback: HTMLElement, rightText: string): void {
        const s = this.state;
        if (!s || s.locked) return;
        s.locked = true;
        this.body.querySelectorAll('.quiz-option, .quiz-bol--tap, .quiz-lifeline, .quiz-order-actions button').forEach(el => el.setAttribute('disabled', 'true'));
        this.body.classList.add('is-locked');
        chosen.classList.add('is-chosen');

        this.timer = window.setTimeout(() => {
            this.timer = null;
            const ok = verdict !== 'wrong';
            chosen.classList.remove('is-chosen');
            chosen.classList.add(ok ? 'is-right' : 'is-wrong');
            this.revealAnswer(ok);

            feedback.innerHTML = '';
            feedback.appendChild(createElement('p', { className: `quiz-verdict ${ok ? 'is-right' : 'is-wrong'}` },
                ok ? t('games.correct') : t('games.wrong')));
            if (verdict === 'rightThapki' || (ok && this.asksThapki())) {
                feedback.appendChild(createElement('p', { className: 'quiz-note' }, t('games.thapkiNote')));
            }
            if (!ok) feedback.appendChild(createElement('p', { className: 'quiz-note' }, `${t('games.rightWas')} ${rightText}`));

            const last = !ok || s.level === LADDER_SIZE;
            const next = createElement('button', { type: 'button', className: 'quiz-answer quiz-answer--small quiz-answer--final quiz-next' },
                last ? t('games.seeResult') : t('games.nextBtn'));
            next.addEventListener('click', () => (last ? this.renderEnd(ok) : this.nextLevel()));
            feedback.appendChild(next);
            next.focus();
        }, REVEAL_MS);
    }

    /** After the answer: every cell the question was about shows its real bol, in green. */
    private revealAnswer(ok: boolean): void {
        const s = this.state;
        if (!s) return;
        const q = s.question;
        const cells = q.theka.rows.flat();
        if (q.kind === 'complete' || q.kind === 'intruder') {
            askedCells(q).forEach(i => {
                const cell = this.body.querySelector<HTMLElement>(`.quiz-theka [data-cell="${i}"]`);
                if (!cell) return;
                cell.textContent = cleanBol(cells[i].bol);
                cell.classList.remove('quiz-bol--gap', 'is-marked');
                cell.classList.add('is-right');
            });
            if (q.kind === 'intruder' && !ok) {
                s.marked.forEach(i => {
                    if (q.swapped.includes(i)) return;
                    this.body.querySelector<HTMLElement>(`.quiz-theka [data-cell="${i}"]`)?.classList.add('is-wrong');
                });
            }
        }
        if (q.kind === 'complete' && !ok) {
            q.options.forEach((opt, i) => {
                if (judgeComplete(q, opt) !== 'wrong') this.body.querySelector(`.quiz-option[data-option="${i}"]`)?.classList.add('is-right');
            });
        }
    }

    /** True when one of the asked bols is played with thapki (the note is shown on a right answer). */
    private asksThapki(): boolean {
        const s = this.state;
        if (!s) return false;
        const cells = s.question.theka.rows.flat();
        return askedCells(s.question).some(i => /^dhit$/i.test(cleanBol(cells[i].bol)) && hasThapki(cells[i].bol));
    }

    private nextLevel(): void {
        const s = this.state;
        if (!s) return;
        const question = questionForLevel(s.pool, s.level + 1, s.used, Math.random, s.question.kind);
        if (!question) { this.renderEnd(true); return; }
        s.level++;
        s.used.add(question.theka);
        s.question = question;
        s.hidden = new Set();
        s.placed = [];
        s.marked = new Set();
        s.audience = null;
        s.locked = false;
        this.body.classList.remove('is-locked');
        this.renderQuestion();
    }

    // ── Lifelines ─────────────────────────────────────────────────────────────

    private buildLifelines(): HTMLElement {
        const s = this.state;
        const row = createElement('div', { className: 'quiz-lifelines', 'aria-label': t('games.lifelines') });
        if (!s) return row;
        ([['5050', 'games.life5050', 'games.life5050Name'], ['audience', 'games.lifeAudience', 'games.lifeAudienceName'], ['swap', 'games.lifeSwap', 'games.lifeSwapName']] as const)
            .forEach(([id, badge, name]) => {
                const btn = createElement('button', { type: 'button', className: 'quiz-lifeline', 'aria-label': t(name), title: t(name) }, t(badge));
                if (!s.lifelines.has(id)) { btn.setAttribute('disabled', 'true'); btn.classList.add('is-used'); }
                btn.addEventListener('click', () => this.useLifeline(id));
                row.appendChild(btn);
            });
        return row;
    }

    private useLifeline(id: Lifeline): void {
        const s = this.state;
        if (!s || s.locked || !s.lifelines.has(id)) return;
        s.lifelines.delete(id);
        const q = s.question;

        if (id === 'swap') {
            const other = questionForLevel(s.pool, s.level, s.used, Math.random, q.kind);
            if (other) { s.used.add(other.theka); s.question = other; s.hidden = new Set(); s.placed = []; s.marked = new Set(); s.audience = null; }
            this.renderQuestion();
            return;
        }

        if (id === 'audience') { s.audience = this.askAudience(); this.renderQuestion(); return; }

        // 50:50
        if (q.kind === 'complete') {
            // Two wrong options go
            q.options.map((o, i) => ({ o, i }))
                .filter(({ o, i }) => judgeComplete(q, o) === 'wrong' && !s.hidden.has(String(i)))
                .slice(0, 2).forEach(({ i }) => s.hidden.add(String(i)));
        } else if (q.kind === 'intruder') {
            // Cells that are certainly right are ruled out, leaving one decoy per intruder
            const cells = q.theka.rows.flat();
            const candidates = cells.map((_, i) => i)
                .filter(i => !q.swapped.includes(i) && isAskable(cells[i].bol) && !s.hidden.has(String(i)) && !s.marked.has(i));
            const shuffled = [...candidates].sort(() => Math.random() - 0.5);
            shuffled.slice(0, Math.max(0, candidates.length - q.swapped.length)).forEach(i => s.hidden.add(String(i)));
        } else {
            // The next two bols are placed correctly, never the last one
            const answer = orderAnswer(q);
            const keep = s.placed.every((b, k) => orderIsRight([b], [answer[k]])) ? s.placed.length : 0;
            s.placed = answer.slice(0, Math.min(answer.length - 1, keep + 2));
        }
        this.renderQuestion();
    }

    /**
     * Pregunta al público. Complete: a vote per visible option. Intruder: which vibhag hides a swapped bol.
     * Order: which bol comes next. The audience is less reliable as the level rises (audienceVotes).
     */
    private askAudience(): { label: string; pct: number }[] {
        const s = this.state;
        if (!s) return [];
        const q = s.question;
        let labels: string[] = [];
        let right: number[] = [];

        if (q.kind === 'complete') {
            const visible = q.options.map((o, i) => ({ o, i })).filter(({ i }) => !s.hidden.has(String(i)));
            labels = visible.map(({ o, i }) => `${'ABCD'[i]}: ${o.join(' · ')}`);
            right = visible.map(({ o }, k) => (judgeComplete(q, o) !== 'wrong' ? k : -1)).filter(k => k >= 0);
        } else if (q.kind === 'intruder') {
            // Flat index range of each vibhag; only vibhags with bols that can be swapped
            let offset = 0;
            const groups = vibhags(q.theka).map((g, n) => {
                const ids = g.map((_, k) => offset + k);
                offset += g.length;
                return { n, ids };
            }).filter(g => g.ids.some(i => isAskable(q.theka.rows.flat()[i].bol)));
            labels = groups.map(g => t('games.vibhagN', g.n + 1));
            right = groups.map((g, k) => (g.ids.some(i => q.swapped.includes(i)) ? k : -1)).filter(k => k >= 0);
        } else {
            const answer = orderAnswer(q);
            const next = answer[s.placed.length];
            if (next === undefined) return [];
            const remaining = [...q.shuffled];
            s.placed.forEach(b => { const i = remaining.indexOf(b); if (i >= 0) remaining.splice(i, 1); });
            // One choice per distinct sound left
            const seen = new Set<string>();
            labels = remaining.filter(b => { const k = soundKey(b); if (seen.has(k)) return false; seen.add(k); return true; });
            right = labels.map((b, k) => (soundKey(b) === soundKey(next) ? k : -1)).filter(k => k >= 0);
        }
        const pct = audienceVotes(labels.length, right, s.level, Math.random);
        return labels.map((label, k) => ({ label, pct: pct[k] }));
    }

    private audiencePanel(votes: { label: string; pct: number }[]): HTMLElement {
        const s = this.state;
        const panel = createElement('div', { className: 'quiz-audience' });
        const title = s?.question.kind === 'intruder' ? t('games.audienceIntruder')
            : s?.question.kind === 'order' ? t('games.audienceOrder') : t('games.audienceTitle');
        panel.appendChild(createElement('p', { className: 'quiz-audience__title' }, title));
        votes.forEach(v => {
            const row = createElement('div', { className: 'quiz-audience__row' });
            row.appendChild(createElement('span', { className: 'quiz-audience__label' }, v.label));
            row.appendChild(createElement('progress', { className: 'quiz-audience__bar', max: '100', value: String(v.pct) }));
            row.appendChild(createElement('span', { className: 'quiz-audience__pct' }, `${v.pct} %`));
            panel.appendChild(row);
        });
        return panel;
    }

    // ── Ladder & end ──────────────────────────────────────────────────────────

    private buildLadder(): HTMLElement {
        const s = this.state;
        const titles = tArray('games.ladder');
        // DOM order 1 → 10: a row on phones (scrolled to the current step), a column with 10 on top on desktop
        const list = createElement('ol', { className: 'quiz-ladder' });
        for (let lvl = 1; lvl <= LADDER_SIZE; lvl++) {
            const item = createElement('li', { className: 'quiz-ladder__step' });
            item.appendChild(createElement('span', { className: 'quiz-ladder__n' }, String(lvl)));
            item.appendChild(createElement('span', {}, titles[lvl - 1] ?? ''));
            if (SAFE_LEVELS.includes(lvl)) {
                item.classList.add('is-safe');
                item.setAttribute('title', t('games.safe'));
                item.appendChild(createElement('span', { className: 'quiz-ladder__lock', 'aria-label': t('games.safe') }, '◆'));
            }
            if (s && lvl === s.level) item.classList.add('is-current');
            if (s && lvl < s.level) item.classList.add('is-passed');
            list.appendChild(item);
        }
        requestAnimationFrame(() => {
            const current = list.querySelector<HTMLElement>('.is-current');
            if (current) list.scrollLeft = current.offsetLeft - (list.clientWidth - current.clientWidth) / 2;
        });
        return list;
    }

    private renderEnd(lastWasRight: boolean): void {
        const s = this.state;
        if (!s) return;
        const won = lastWasRight && s.level === LADDER_SIZE;
        const correct = won ? LADDER_SIZE : s.level - 1;
        const kept = won ? LADDER_SIZE : safeLevelBelow(s.level);
        const titles = tArray('games.ladder');

        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-end' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.quizTitle')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' },
            won ? t('games.winTitle') : kept > 0 ? t('games.endTitle', titles[kept - 1]) : t('games.endNone')));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, won ? t('games.winSub') : t('games.endSub', correct)));
        const again = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.playAgain'));
        again.addEventListener('click', () => { this.state = null; this.renderSetup(); });
        card.appendChild(again);
        card.appendChild(this.backButton());
        this.body.appendChild(card);
        this.state = null;
    }
}

function capital(kind: string): string {
    return kind.charAt(0).toUpperCase() + kind.slice(1);
}

/** 'Keherwa Taal · Keherwa variación 1 (Base Bollywood)' in the active language. */
function thekaLabel(th: Theka): string {
    const variation = th.variation ? (getLang() === 'en' ? th.variation.en : th.variation.es) : t('games.mainPattern');
    return `${th.taalName} · ${variation}`;
}
