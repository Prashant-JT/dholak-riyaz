/**
 * MINI GAMES — Detective de taal: case logic (pure: no DOM, no timers, testable)
 * You see one vibhag of a theka, no name, and pick which variation it is out of four.
 * Each clue reveals one more vibhag and lowers the points; a wrong guess costs points and stays marked.
 */

import type { Rng, Theka } from './quizEngine.js';
import { cleanBol, isSilence, soundKey, vibhags } from './quizEngine.js';

export const CASES = 8;
export const OPTIONS = 4;
export const BASE_POINTS = 100;
export const CLUE_COST = 25;
export const WRONG_COST = 30;

/** What a stretch of a theka sounds like: same sounds = same key (rests included). */
function soundsOf(cells: readonly { bol: string }[]): string {
    return cells.map(m => (isSilence(m.bol) ? '—' : soundKey(cleanBol(m.bol)))).join(' ');
}

/** The whole theka, as sounds. */
export function thekaSound(th: Theka): string {
    return soundsOf(th.rows.flat());
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

export interface Case {
    answer: Theka;
    /** Four thekas, the answer among them, in display order. */
    options: Theka[];
    /** Vibhag indexes in the order they are revealed: the first is shown from the start. */
    reveal: number[];
}

/**
 * A case for `answer`: three other thekas that do not sound the same as the answer, preferring the same taal
 * (harder to tell apart), and the vibhags of the answer in reveal order. The first vibhag shown is one that no
 * other option shares, when there is one, so the first guess is never pure luck.
 */
export function buildCase(answer: Theka, pool: readonly Theka[], rng: Rng): Case | null {
    const sound = thekaSound(answer);
    const others = pool.filter(th => th !== answer && thekaSound(th) !== sound);
    const seen = new Set<string>([sound]);
    const pickFrom = (list: readonly Theka[]) => shuffle(list, rng).filter(th => {
        const k = thekaSound(th);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
    const sameTaal = pickFrom(others.filter(th => th.taalId === answer.taalId));
    const otherTaal = pickFrom(others.filter(th => th.taalId !== answer.taalId));
    const decoys = [...sameTaal, ...otherTaal].slice(0, OPTIONS - 1);
    if (decoys.length < OPTIONS - 1) return null;
    const options = shuffle([answer, ...decoys], rng);

    const groups = vibhags(answer);
    const telling = groups.map((g, i) => ({ i, sound: soundsOf(g) }))
        .filter(({ sound: s }) => s.split(' ').some(b => b !== '—'))
        .filter(({ sound: s }) => !decoys.some(d => vibhags(d).some(dg => soundsOf(dg) === s)));
    const first = telling.length > 0 ? telling[Math.floor(rng() * telling.length)].i : 0;
    const rest = shuffle(groups.map((_, i) => i).filter(i => i !== first), rng);
    return { answer, options, reveal: [first, ...rest] };
}

/** Points for solving a case after `clues` extra vibhags and `wrong` wrong guesses (never below 10). */
export function casePoints(clues: number, wrong: number): number {
    return Math.max(10, BASE_POINTS - clues * CLUE_COST - wrong * WRONG_COST);
}

/** Detective rank from the total of a game of CASES cases. */
export function rankFor(total: number): 'novice' | 'inspector' | 'detective' | 'sherlock' {
    const ratio = total / (CASES * BASE_POINTS);
    return ratio >= 0.85 ? 'sherlock' : ratio >= 0.6 ? 'detective' : ratio >= 0.35 ? 'inspector' : 'novice';
}

export interface CaseState {
    c: Case;
    shown: number;          // vibhags revealed (at least 1)
    wrong: Set<number>;     // option indexes already guessed wrong
    solved: boolean;
}

export function openCase(c: Case): CaseState {
    return { c, shown: 1, wrong: new Set(), solved: false };
}

/** One more vibhag, if any left. Returns false when the whole theka is already shown. */
export function clue(s: CaseState): boolean {
    if (s.solved || s.shown >= s.c.reveal.length) return false;
    s.shown++;
    return true;
}

export type GuessResult = 'ignored' | 'right' | 'wrong';

export function guess(s: CaseState, option: number): GuessResult {
    if (s.solved || s.wrong.has(option) || !s.c.options[option]) return 'ignored';
    if (s.c.options[option] === s.c.answer) { s.solved = true; return 'right'; }
    s.wrong.add(option);
    return 'wrong';
}

/** Points earned by a solved case. */
export function pointsOf(s: CaseState): number {
    return s.solved ? casePoints(s.shown - 1, s.wrong.size) : 0;
}

/**
 * Case files for a game: answers drawn without repeats from `answers`, decoys from `suspects`
 * (pass every active taal so a small taal still gets four suspects).
 */
export function caseFiles(answers: readonly Theka[], suspects: readonly Theka[], rng: Rng): Case[] {
    const out: Case[] = [];
    for (const th of shuffle(answers, rng)) {
        if (out.length === CASES) break;
        if (out.some(c => thekaSound(c.answer) === thekaSound(th))) continue;
        const c = buildCase(th, suspects, rng);
        if (c) out.push(c);
    }
    return out;
}

/** Best total kept on this device. */
export const BEST_KEY = 'dholak_detective_best';
