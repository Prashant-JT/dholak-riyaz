/**
 * MINI GAMES — Detective de taal (noir case file)
 * A piece of evidence: one vibhag of an unnamed theka, the rest covered. Four suspects (variation names).
 * Ask for a clue to uncover one more vibhag, or accuse. Fewer clues and no wrong guesses = more points. 8 cases.
 */

import { createElement } from '../../core/utils.js';
import { t, getLang } from '../../i18n/index.js';
import { TAALS } from '../../data/taals/index.js';
import { ACTIVE_TAAL_IDS } from '../../data/taals/lookup.js';
import { thekaPool, vibhags, isSilence, cleanBol, type Theka } from './quizEngine.js';
import {
    CASES, caseFiles, openCase, clue, guess, pointsOf, casePoints, rankFor, BEST_KEY,
    type Case, type CaseState,
} from './detectiveEngine.js';

export class DetectiveGame {
    private taalChoice = 'all';
    private files: Case[] = [];
    private index = 0;
    private cs: CaseState | null = null;
    private total = 0;
    private solvedFirst = 0;   // cases solved with no clue and no wrong guess

    constructor(private readonly body: HTMLElement, private readonly onExit: () => void) {}

    public start(): void {
        this.renderSetup();
    }

    public stop(): void {
        this.cs = null;
    }

    // ── Setup ─────────────────────────────────────────────────────────────────

    private renderSetup(error = ''): void {
        this.stop();
        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-setup' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.detOverline')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' }, t('games.detTitle')));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.detIntro')));

        card.appendChild(createElement('label', { className: 'quiz-setup__label', for: 'detTaal' }, t('games.taalLabel')));
        const taal = createElement('select', { id: 'detTaal' }) as HTMLSelectElement;
        taal.appendChild(createElement('option', { value: 'all' }, t('games.allTaals')));
        ACTIVE_TAAL_IDS.forEach(id => taal.appendChild(createElement('option', { value: id }, TAALS[id].name)));
        taal.value = this.taalChoice;
        card.appendChild(taal);

        const best = this.best();
        if (best > 0) card.appendChild(createElement('p', { className: 'det-best' }, t('games.detBest', best)));

        const err = createElement('p', { className: 'quiz-setup__error', role: 'alert' }, error);
        const startBtn = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.detOpen'));
        startBtn.addEventListener('click', () => {
            this.taalChoice = taal.value;
            // A single taal plays its own thekas; decoys may come from the others if it has too few
            const answers = thekaPool(TAALS, this.taalChoice === 'all' ? ACTIVE_TAAL_IDS : [this.taalChoice]);
            this.files = caseFiles(answers, thekaPool(TAALS, ACTIVE_TAAL_IDS), Math.random);
            if (this.files.length === 0) { this.renderSetup(t('games.noThekas')); return; }
            this.index = 0;
            this.total = 0;
            this.solvedFirst = 0;
            this.openCurrent();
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

    // ── Case ──────────────────────────────────────────────────────────────────

    private openCurrent(): void {
        this.cs = openCase(this.files[this.index]);
        this.renderCase();
    }

    private renderCase(): void {
        const cs = this.cs;
        if (!cs) return;
        this.body.innerHTML = '';
        const folder = createElement('div', { className: 'det' });

        const head = createElement('div', { className: 'det-head' });
        head.appendChild(createElement('span', { className: 'det-stamp' }, t('games.detCase', this.index + 1, this.files.length)));
        head.appendChild(createElement('span', { className: 'det-total' }, t('games.rainScore', this.total)));
        folder.appendChild(head);

        folder.appendChild(createElement('p', { className: 'det-label' }, t('games.detEvidence')));
        folder.appendChild(this.evidence());
        const worth = casePoints(cs.shown - 1, cs.wrong.size);
        folder.appendChild(createElement('p', { className: 'det-worth' },
            cs.solved ? '' : t('games.detWorth', worth, cs.shown, cs.c.reveal.length)));

        folder.appendChild(createElement('p', { className: 'det-label' }, t('games.detSuspects')));
        const list = createElement('div', { className: 'det-suspects' });
        cs.c.options.forEach((th, i) => {
            const btn = createElement('button', { type: 'button', className: 'det-suspect', dataset: { option: String(i) } });
            btn.appendChild(createElement('span', { className: 'det-suspect__taal' }, th.taalName));
            btn.appendChild(createElement('span', { className: 'det-suspect__name' }, variationName(th)));
            if (cs.wrong.has(i)) { btn.classList.add('is-cleared'); btn.setAttribute('disabled', 'true'); }
            if (cs.solved && th === cs.c.answer) btn.classList.add('is-culprit');
            if (cs.solved) btn.setAttribute('disabled', 'true');
            btn.addEventListener('click', () => this.onGuess(i));
            list.appendChild(btn);
        });
        folder.appendChild(list);

        const actions = createElement('div', { className: 'det-actions' });
        if (!cs.solved) {
            const clueBtn = createElement('button', { type: 'button', className: 'quiz-answer quiz-answer--small' }, t('games.detClue'));
            if (cs.shown >= cs.c.reveal.length) clueBtn.setAttribute('disabled', 'true');
            clueBtn.addEventListener('click', () => { if (clue(cs)) this.renderCase(); });
            actions.appendChild(clueBtn);
        } else {
            const last = this.index + 1 >= this.files.length;
            const next = createElement('button', { type: 'button', className: 'quiz-answer quiz-answer--small' },
                last ? t('games.seeResult') : t('games.detNext'));
            next.addEventListener('click', () => {
                if (last) { this.renderEnd(); return; }
                this.index++;
                this.openCurrent();
            });
            actions.appendChild(next);
        }
        folder.appendChild(actions);
        folder.appendChild(createElement('p', { className: 'det-msg', id: 'detMsg', 'aria-live': 'polite' }));
        this.body.appendChild(folder);
    }

    /** The theka with uncovered vibhags readable and the rest blacked out, vibhag dividers kept. */
    private evidence(): HTMLElement {
        const cs = this.cs;
        const wrap = createElement('div', { className: 'det-evidence' });
        if (!cs) return wrap;
        const open = new Set(cs.solved ? cs.c.reveal : cs.c.reveal.slice(0, cs.shown));
        vibhags(cs.c.answer).forEach((group, gi) => {
            const vib = createElement('span', { className: `det-vibhag${open.has(gi) ? '' : ' is-redacted'}` });
            group.forEach(m => {
                const text = open.has(gi) ? (isSilence(m.bol) ? '—' : cleanBol(m.bol)) : '';
                vib.appendChild(createElement('span', { className: 'det-bol' }, text));
            });
            if (!open.has(gi)) vib.setAttribute('aria-label', t('games.detRedacted'));
            wrap.appendChild(vib);
        });
        return wrap;
    }

    private onGuess(option: number): void {
        const cs = this.cs;
        if (!cs) return;
        const r = guess(cs, option);
        if (r === 'ignored') return;
        if (r === 'right') {
            const pts = pointsOf(cs);
            this.total += pts;
            if (cs.shown === 1 && cs.wrong.size === 0) this.solvedFirst++;
            this.renderCase();
            this.message(t('games.detSolved', pts));
            return;
        }
        this.renderCase();
        this.message(t('games.detWrong'));
    }

    private message(text: string): void {
        const m = this.body.querySelector('#detMsg');
        if (m) m.textContent = text;
    }

    // ── End ───────────────────────────────────────────────────────────────────

    private best(): number {
        try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
    }

    private renderEnd(): void {
        const total = this.total;
        const record = total > 0 && total > this.best();
        if (record) { try { localStorage.setItem(BEST_KEY, String(total)); } catch { /* private mode */ } }
        const rank = rankFor(total * (CASES / Math.max(1, this.files.length)));
        this.stop();

        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-end' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.detTitle')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' }, t(`games.detRank.${rank}`)));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.detEndSub', total, this.solvedFirst, this.files.length)));
        if (record) card.appendChild(createElement('p', { className: 'det-best' }, t('games.rainNewRecord')));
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
