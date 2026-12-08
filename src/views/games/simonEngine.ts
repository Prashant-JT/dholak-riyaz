/**
 * MINI GAMES — Simón dice theka: game logic (pure: no DOM, no timers, testable)
 * The app shows the first bols of a theka, you repeat them; each round adds one bol until the whole cycle.
 * Buttons are the theka's own bols (one per sound) plus distractors up to MIN_BUTTONS.
 */

import type { Rng, Theka } from './quizEngine.js';
import { askable, cleanBol, judgeBol, soundKey } from './quizEngine.js';

export const START_LENGTH = 2;
export const LIVES = 3;
export const MIN_BUTTONS = 4;
export const MAX_BUTTONS = 8;

/** The bols to remember, in order (rests skipped). */
export function sequenceOf(th: Theka): string[] {
    return askable(th).map(m => cleanBol(m.bol));
}

/**
 * Buttons for a theka: one per distinct sound in it, then distractors that sound different, up to MIN_BUTTONS.
 * Capped at MAX_BUTTONS (a theka with more sounds keeps the first ones in playing order). Shuffled.
 */
export function buttonsFor(th: Theka, bank: readonly string[], rng: Rng): string[] {
    const own: string[] = [];
    const seen = new Set<string>();
    sequenceOf(th).forEach(b => {
        const k = soundKey(b);
        if (!seen.has(k)) { seen.add(k); own.push(b); }
    });
    // Dhi is accepted for Dhit (and the other way round): never offer one as a distractor for the other
    if (seen.has('dhit')) seen.add('dhin');
    if (seen.has('dhin')) seen.add('dhit');
    const extra = [...bank].map(b => ({ b, k: rng() })).sort((a, z) => a.k - z.k).map(x => x.b)
        .filter(b => {
            const k = soundKey(b);
            if (seen.has(k) || b.length < 2) return false;
            seen.add(k);
            return true;
        });
    const buttons = [...own, ...extra.slice(0, Math.max(0, MIN_BUTTONS - own.length))].slice(0, MAX_BUTTONS);
    return buttons.map(b => ({ b, k: rng() })).sort((a, z) => a.k - z.k).map(x => x.b);
}

/** Every bol of the theka has a button (true unless it has more sounds than MAX_BUTTONS). */
export function playable(th: Theka, buttons: readonly string[]): boolean {
    return sequenceOf(th).every(b => buttons.some(x => judgeBol(x, b) !== 'wrong'));
}

/** How long each bol is shown during the demo, faster with every theka completed. */
export function showMs(thekasDone: number): number {
    return Math.max(380, 850 - thekasDone * 90);
}

/** Points for finishing a round of `length` bols without a mistake in it. */
export function roundPoints(length: number, clean: boolean): number {
    return length * 10 * (clean ? 2 : 1);
}

export interface SimonState {
    theka: Theka;
    seq: string[];
    length: number;         // bols in the current round
    typed: number;          // bols already repeated in this round
    lives: number;
    score: number;
    thekasDone: number;
    cleanRound: boolean;    // no mistake in the current round so far
    longest: number;        // longest round repeated in full, across thekas
}

export function newState(theka: Theka): SimonState {
    const seq = sequenceOf(theka);
    return {
        theka, seq, length: Math.min(START_LENGTH, seq.length), typed: 0, lives: LIVES, score: 0, thekasDone: 0,
        cleanRound: true, longest: 0,
    };
}

export type PressResult =
    | { kind: 'right'; thapki: boolean }                 // keep going in this round
    | { kind: 'round'; thapki: boolean; points: number } // round repeated: next round is one bol longer
    | { kind: 'theka'; thapki: boolean; points: number } // whole cycle repeated: next theka
    | { kind: 'wrong'; expected: string; over: boolean }; // a life lost; the round starts again

/** Pressing button `bol` while repeating. The caller shows the demo again after 'round', 'wrong' and 'theka'. */
export function press(s: SimonState, bol: string): PressResult {
    const expected = s.seq[s.typed];
    const verdict = judgeBol(bol, expected);
    if (verdict === 'wrong') {
        s.lives--;
        s.typed = 0;
        s.cleanRound = false;
        return { kind: 'wrong', expected, over: s.lives <= 0 };
    }
    const thapki = verdict === 'rightThapki';
    s.typed++;
    if (s.typed < s.length) return { kind: 'right', thapki };

    const points = roundPoints(s.length, s.cleanRound);
    s.score += points;
    s.longest = Math.max(s.longest, s.length);
    s.typed = 0;
    s.cleanRound = true;
    if (s.length < s.seq.length) {
        s.length++;
        return { kind: 'round', thapki, points };
    }
    return { kind: 'theka', thapki, points };
}

/** Starts the next theka after a full cycle (score and lives carry over). */
export function nextTheka(s: SimonState, theka: Theka): void {
    s.theka = theka;
    s.seq = sequenceOf(theka);
    s.length = Math.min(START_LENGTH, s.seq.length);
    s.typed = 0;
    s.thekasDone++;
    s.cleanRound = true;
}

/** Best score kept on this device. */
export const BEST_KEY = 'dholak_simon_best';
