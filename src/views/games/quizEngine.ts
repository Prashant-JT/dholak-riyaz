/**
 * MINI GAMES — "Camino a Ustad" quiz engine (pure: no DOM, testable)
 * Builds theka questions from the taal data, mixed in one game: complete the gaps (pick the right one),
 * spot the intruders (pick the wrong ones), put vibhags in order. More bols are at stake as levels rise.
 * Spec: docs/superpowers/specs/2026-12-08-mini-games-design.md
 */

import type { Matra, Taal } from '../../types.js';
import { VIBHAG_DIVIDERS } from '../../core/utils.js';

// ── Bols ──────────────────────────────────────────────────────────────────────

/** Bols that sound the same on the dholak (confirmed by the players). Ti ≠ Te. */
const SAME_SOUND: Record<string, string> = {
    ta: 'na', ge: 'ghe', gha: 'ghe', ga: 'ghe', ka: 'ke', ti: 'tin', dhi: 'dhin',
};

/** Silence / rest markers, never asked. */
const SILENCES = new Set(['—', '-', '_', '']);

/** Display text: the (thapki) / (ghisa) markers stripped, as in the taal view. */
export function cleanBol(bol: string): string {
    return bol.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
}

/** True when the bol was written with a thapki marker or is Dhit (Dhi with thapki). */
export function hasThapki(bol: string): boolean {
    return /\(thapki\)/i.test(bol) || /^dhit$/i.test(cleanBol(bol));
}

/** Sound key: same key = same sound. Dhit is its own key (accepted as Dhi with a note, see judgeBol). */
export function soundKey(bol: string): string {
    const base = cleanBol(bol).toLowerCase();
    return SAME_SOUND[base] ?? base;
}

export function isSilence(bol: string): boolean {
    return SILENCES.has(cleanBol(bol));
}

/** Can this cell be asked about? Not a rest and not a one-letter notation fragment such as 'N'. */
export function isAskable(bol: string): boolean {
    return !isSilence(bol) && cleanBol(bol).length >= 2;
}

export type BolVerdict = 'right' | 'rightThapki' | 'wrong';

/** Is `picked` an acceptable answer where `expected` goes? Dhi for Dhit is right, with a thapki note. */
export function judgeBol(picked: string, expected: string): BolVerdict {
    const p = soundKey(picked);
    const e = soundKey(expected);
    if (p === e) return 'right';
    if (e === 'dhit' && p === 'dhin') return 'rightThapki';
    return 'wrong';
}

// ── Theka pool ────────────────────────────────────────────────────────────────

export interface Theka {
    taalId: string;
    taalName: string;
    beats: number;
    /** Variation name in Spanish (storage key) and English, or null for the main pattern. */
    variation: { es: string; en: string } | null;
    /** Display rows (one per visual row of the taal table). */
    rows: Matra[][];
    tip: { es: string; en: string };
}

/** Every theka of the given taals: main pattern + variations (laggis included, tirekite exercises not). */
export function thekaPool(taals: Record<string, Taal>, ids: readonly string[]): Theka[] {
    return ids.flatMap(id => {
        const taal = taals[id];
        if (!taal) return [];
        const tip = { es: taal.tip.text, en: taal.tip.text_en ?? taal.tip.text };
        const main: Theka = { taalId: id, taalName: taal.name, beats: taal.beats, variation: null, rows: taal.rows, tip };
        const variations: Theka[] = (taal.variations ?? [])
            .filter(v => v.group !== 'tirekite' && v.rows.length > 0)
            .map(v => ({
                taalId: id, taalName: taal.name, beats: taal.beats,
                variation: { es: v.name, en: v.name_en ?? v.name }, rows: v.rows, tip,
            }));
        return [main, ...variations].filter(th => askable(th).length >= 3);
    });
}

/** Cells that can be asked about (not silences), in order. */
export function askable(th: Theka): Matra[] {
    return th.rows.flat().filter(m => isAskable(m.bol));
}

/** Vibhags of a theka for ordering questions: one per VIBHAG_DIVIDERS segment, else one per row. */
export function vibhags(th: Theka): Matra[][] {
    const dividers = VIBHAG_DIVIDERS[th.beats];
    const cells = th.rows.flat();
    if (!dividers) return th.rows;
    const groups: Matra[][] = [];
    let current: Matra[] = [];
    cells.forEach(cell => {
        current.push(cell);
        if (dividers.includes(cell.matra) || cell === cells[cells.length - 1]) {
            groups.push(current);
            current = [];
        }
    });
    return groups;
}

// ── Questions ─────────────────────────────────────────────────────────────────

export type QuestionKind = 'complete' | 'intruder' | 'order';

/** Every question type in the game. A new type = a builder in BUILDERS + its renderer in quizView.ts. */
export const QUESTION_KINDS: readonly QuestionKind[] = ['complete', 'intruder', 'order'];

/** Pick the right one: the theka with gaps, four options (one bol per gap each). */
export interface CompleteQuestion {
    kind: 'complete';
    theka: Theka;
    /** Indexes (in theka.rows.flat()) of the hidden cells, left to right. */
    gaps: number[];
    /** Four options; each holds one display bol per gap. Exactly one is right. */
    options: string[][];
}

/** Pick the wrong ones: the theka with some bols swapped for different-sounding ones. */
export interface IntruderQuestion {
    kind: 'intruder';
    theka: Theka;
    /** Indexes of the swapped cells, left to right, and the bol shown in each instead. */
    swapped: number[];
    shown: string[];
}

/** Rebuild: some consecutive vibhags blanked, their bols given shuffled. */
export interface OrderQuestion {
    kind: 'order';
    theka: Theka;
    /** Indexes of the blanked cells, left to right, and the vibhags they belong to (highlighted). */
    cells: number[];
    vibhagIdx: number[];
    shuffled: string[];
}

export type Question = CompleteQuestion | IntruderQuestion | OrderQuestion;

/** 1 = one bol / one vibhag, 2 = two, 3 = three (or a longer stretch to put in order). */
export type Difficulty = 1 | 2 | 3;

export function difficultyForLevel(level: number): Difficulty {
    return level <= 3 ? 1 : level <= 6 ? 2 : 3;
}

/** Random source: Math.random by default, a seeded one in tests. */
export type Rng = () => number;

function pick<T>(items: readonly T[], rng: Rng): T {
    return items[Math.floor(rng() * items.length)];
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/** `n` distinct items in ascending order. */
function pickSorted(items: readonly number[], n: number, rng: Rng): number[] {
    return shuffle(items, rng).slice(0, n).sort((a, b) => a - b);
}

/** Indexes (in rows.flat()) of the cells that can be asked about. */
export function askableIndexes(th: Theka): number[] {
    return th.rows.flat().map((m, i) => (isAskable(m.bol) ? i : -1)).filter(i => i >= 0);
}

/** Distinct-sounding bols of the whole pool, as display text (one spelling per sound). */
function soundBank(pool: Theka[]): Map<string, string> {
    const bank = new Map<string, string>();
    pool.forEach(th => askable(th).forEach(m => {
        const key = soundKey(m.bol);
        const text = cleanBol(m.bol);
        // Short single bols make the best distractors; keep the first spelling seen
        if (!bank.has(key) && text.length >= 2 && text.length <= 8) bank.set(key, text);
    }));
    return bank;
}

/** Bols that sound different from `bol` (and from each other), preferring ones from the same theka. */
function distractors(bol: string, th: Theka, bank: Map<string, string>, n: number, rng: Rng): string[] {
    const avoid = new Set([soundKey(bol), ...(soundKey(bol) === 'dhit' ? ['dhin'] : soundKey(bol) === 'dhin' ? ['dhit'] : [])]);
    const local = shuffle(askable(th).map(m => cleanBol(m.bol)), rng);
    const global = shuffle([...bank.values()], rng);
    const out: string[] = [];
    for (const text of [...local, ...global]) {
        const key = soundKey(text);
        if (avoid.has(key) || text.length < 2) continue;
        avoid.add(key);
        out.push(text);
        if (out.length === n) break;
    }
    return out;
}

export function buildComplete(th: Theka, pool: Theka[], difficulty: Difficulty, rng: Rng): CompleteQuestion | null {
    const cells = th.rows.flat();
    const askableIdx = askableIndexes(th);
    // Keep at least two bols visible so the theka is still recognisable
    const n = Math.min(difficulty, askableIdx.length - 2);
    if (n < 1) return null;
    const gaps = pickSorted(askableIdx, n, rng);
    const right = gaps.map(i => cleanBol(cells[i].bol));
    const bank = soundBank(pool);
    const perGap = gaps.map(i => distractors(cells[i].bol, th, bank, 3, rng));

    let wrong: string[][];
    if (n === 1) {
        if (perGap[0].length < 3) return null;
        wrong = perGap[0].map(b => [b]);
    } else {
        // Each wrong option changes one or more gaps; all four options sound different
        const key = (opt: readonly string[]) => opt.map(soundKey).join('|');
        const seen = new Set([key(right)]);
        wrong = [];
        for (let tries = 0; tries < 60 && wrong.length < 3; tries++) {
            const opt = [...right];
            const change = pickSorted(gaps.map((_, g) => g), 1 + Math.floor(rng() * n), rng);
            change.forEach(g => { if (perGap[g].length > 0) opt[g] = pick(perGap[g], rng); });
            if (seen.has(key(opt))) continue;
            seen.add(key(opt));
            wrong.push(opt);
        }
        if (wrong.length < 3) return null;
    }
    return { kind: 'complete', theka: th, gaps, options: shuffle([right, ...wrong], rng) };
}

/** Verdict for one option of a complete question. */
export function judgeComplete(q: CompleteQuestion, option: readonly string[]): BolVerdict {
    const cells = q.theka.rows.flat();
    const verdicts = option.map((b, g) => judgeBol(b, cells[q.gaps[g]].bol));
    return verdicts.includes('wrong') ? 'wrong' : verdicts.includes('rightThapki') ? 'rightThapki' : 'right';
}

export function buildIntruder(th: Theka, pool: Theka[], difficulty: Difficulty, rng: Rng): IntruderQuestion | null {
    const cells = th.rows.flat();
    const askableIdx = askableIndexes(th);
    // At most a third of the bols change, so the theka stays recognisable
    const n = Math.min(difficulty, Math.floor(askableIdx.length / 3));
    if (n < 1) return null;
    const swapped = pickSorted(askableIdx, n, rng);
    const bank = soundBank(pool);
    const shown = swapped.map(i => distractors(cells[i].bol, th, bank, 1, rng)[0]);
    if (shown.some(b => !b)) return null;
    return { kind: 'intruder', theka: th, swapped, shown };
}

/** Right when exactly the swapped cells were marked. */
export function intruderIsRight(q: IntruderQuestion, picked: readonly number[]): boolean {
    return picked.length === q.swapped.length && q.swapped.every(i => picked.includes(i));
}

/** How many bols to put in order at each difficulty (consecutive vibhags are chosen to fit). */
const ORDER_RANGE: Record<Difficulty, [number, number]> = { 1: [3, 4], 2: [5, 8], 3: [7, 10] };

export function buildOrder(th: Theka, difficulty: Difficulty, rng: Rng): OrderQuestion | null {
    const flat = th.rows.flat();
    // Flat indexes of each vibhag (vibhags() walks rows.flat() in order)
    let offset = 0;
    const groups = vibhags(th).map(g => {
        const ids = g.map((_, k) => offset + k);
        offset += g.length;
        return ids.filter(i => isAskable(flat[i].bol));
    });
    const runs: { vib: number[]; cells: number[] }[] = [];
    for (let a = 0; a < groups.length; a++) {
        for (let b = a; b < groups.length; b++) {
            const vib = Array.from({ length: b - a + 1 }, (_, k) => a + k);
            const cells = vib.flatMap(v => groups[v]);
            // Needs 3+ bols and more than one sound, else every order would be right
            if (cells.length >= 3 && new Set(cells.map(i => soundKey(flat[i].bol))).size > 1) runs.push({ vib, cells });
        }
    }
    if (runs.length === 0) return null;
    const [lo, hi] = ORDER_RANGE[difficulty];
    const distance = (n: number) => (n < lo ? lo - n : n > hi ? n - hi : 0);
    const best = Math.min(...runs.map(r => distance(r.cells.length)));
    const run = pick(runs.filter(r => distance(r.cells.length) === best), rng);
    const answer = run.cells.map(i => cleanBol(flat[i].bol));
    let shuffled = shuffle(answer, rng);
    for (let tries = 0; tries < 8 && orderIsRight(shuffled, answer); tries++) shuffled = shuffle(answer, rng);
    return { kind: 'order', theka: th, cells: run.cells, vibhagIdx: run.vib, shuffled };
}

/** Bols an order question asks for, in the right order. */
export function orderAnswer(q: OrderQuestion): string[] {
    const flat = q.theka.rows.flat();
    return q.cells.map(i => cleanBol(flat[i].bol));
}

/** Same sounds in the same order (Na = Ta etc. are interchangeable). */
export function orderIsRight(picked: readonly string[], answer: readonly string[]): boolean {
    return picked.length === answer.length && picked.every((b, i) => judgeBol(b, answer[i]) !== 'wrong');
}

/** Cells a question is about (gaps, swapped bols, blanked bols): used for the thapki note. */
export function askedCells(q: Question): number[] {
    return q.kind === 'complete' ? q.gaps : q.kind === 'intruder' ? q.swapped : q.cells;
}

type Builder = (th: Theka, pool: Theka[], difficulty: Difficulty, rng: Rng) => Question | null;

/** One builder per question type. */
const BUILDERS: Record<QuestionKind, Builder> = {
    complete: buildComplete,
    intruder: buildIntruder,
    order: (th, _pool, difficulty, rng) => buildOrder(th, difficulty, rng),
};

// ── Ladder ────────────────────────────────────────────────────────────────────

export const LADDER_SIZE = 10;
export const SAFE_LEVELS: readonly number[] = [3, 7];

/** Title kept after a wrong answer at `level`: the last safe level passed (0 = none). */
export function safeLevelBelow(level: number): number {
    return [...SAFE_LEVELS].reverse().find(s => s < level) ?? 0;
}

/**
 * Thekas for a level: the pool sorted by length, easier (shorter) ones early.
 * Each level draws from a window that slides from the short end to the long end.
 */
function thekasForLevel(pool: Theka[], level: number): Theka[] {
    const sorted = [...pool].sort((a, b) => askable(a).length - askable(b).length);
    if (sorted.length <= 3) return sorted;
    const span = Math.max(3, Math.ceil(sorted.length / 2));
    const start = Math.round(((level - 1) / (LADDER_SIZE - 1)) * (sorted.length - span));
    return sorted.slice(start, start + span);
}

/**
 * A question for this level: a random type (never `avoid`, the previous one, unless nothing else fits),
 * with more bols at stake as the level rises, avoiding thekas already used when possible.
 */
export function questionForLevel(
    pool: Theka[], level: number, used: ReadonlySet<Theka>, rng: Rng, avoid?: QuestionKind
): Question | null {
    const difficulty = difficultyForLevel(level);
    const window = thekasForLevel(pool, level);
    const fresh = window.filter(th => !used.has(th));
    const kinds = [...shuffle(QUESTION_KINDS.filter(k => k !== avoid), rng), ...(avoid ? [avoid] : [])];
    for (const kind of kinds) {
        for (const th of shuffle(fresh.length > 0 ? fresh : window, rng)) {
            const q = BUILDERS[kind](th, pool, difficulty, rng);
            if (q) return q;
        }
    }
    // Fallback: the easiest version of any type from the whole pool
    for (const kind of kinds) {
        for (const th of shuffle(pool, rng)) {
            const q = BUILDERS[kind](th, pool, 1, rng);
            if (q) return q;
        }
    }
    return null;
}

// ── Audience lifeline ─────────────────────────────────────────────────────────

/**
 * "Pregunta al público": a made-up vote, in whole percents summing to 100, one per choice.
 * The audience usually backs the right choice(s), less reliably as the level rises, so it helps
 * without settling the question: you still decide whether to trust it.
 */
export function audienceVotes(choices: number, right: readonly number[], level: number, rng: Rng): number[] {
    if (choices <= 0) return [];
    const trust = level <= 3 ? 0.9 : level <= 6 ? 0.75 : 0.6;
    const wrong = Array.from({ length: choices }, (_, i) => i).filter(i => !right.includes(i));
    const favourites = wrong.length === 0 || (right.length > 0 && rng() < trust) ? right : [pick(wrong, rng)];
    const weights = Array.from({ length: choices }, (_, i) => (favourites.includes(i) ? 3 + 2 * rng() : 0.4 + rng()));
    const total = weights.reduce((a, b) => a + b, 0);
    const pct = weights.map(w => Math.round((w / total) * 100));
    // Rounding can leave 99 or 101: the largest share absorbs it
    const top = pct.indexOf(Math.max(...pct));
    pct[top] += 100 - pct.reduce((a, b) => a + b, 0);
    return pct;
}
