/**
 * MINI GAMES — Lluvia de bols: game logic (pure: no DOM, no timers, testable)
 * Bols fall in lanes; tap the next bol of the theka before it reaches the bottom.
 * First cycle of each theka shows the bols as a guide, later cycles are from memory.
 */

import type { Rng, Theka } from './quizEngine.js';
import { askable, cleanBol, judgeBol, soundKey } from './quizEngine.js';

export const LANES = 4;
export const LIVES = 3;
/** Cycles played per theka before the next one (the first with the guide, the rest from memory). */
export const CYCLES_PER_THEKA = 2;

/** Fall time (s, top to bottom) for the n-th theka played: slower to faster, never below the floor. */
export function fallSecs(thekaIndex: number): number {
    return Math.max(1.6, 5 - thekaIndex * 0.4);
}

/** Points for a right tap: faster taps (higher up) score more, the streak multiplies. */
export function pointsFor(progress: number, streak: number): number {
    const speed = Math.round(100 * (1 - Math.min(1, Math.max(0, progress))));
    const multiplier = 1 + Math.min(4, Math.floor(streak / 5));
    return (50 + speed) * multiplier;
}

/** The bols to play, in order: one cycle of the theka (rests skipped). */
export function sequenceOf(th: Theka): string[] {
    return askable(th).map(m => cleanBol(m.bol));
}

export interface Wave {
    /** One bol per lane; exactly one is right. */
    lanes: string[];
    right: number;
}

/**
 * A wave for `target`: the right bol in a random lane and three distractors that sound different from it
 * (and from each other), taken from the same theka first so they look plausible.
 */
export function buildWave(target: string, th: Theka, bank: readonly string[], rng: Rng): Wave {
    const avoid = new Set([soundKey(target)]);
    if (soundKey(target) === 'dhit') avoid.add('dhin');
    if (soundKey(target) === 'dhin') avoid.add('dhit');
    const pool = [...sequenceOf(th), ...bank];
    const order = pool.map(b => ({ b, k: rng() })).sort((a, b) => a.k - b.k).map(x => x.b);
    const wrong: string[] = [];
    for (const b of order) {
        const k = soundKey(b);
        if (avoid.has(k) || b.length < 2) continue;
        avoid.add(k);
        wrong.push(b);
        if (wrong.length === LANES - 1) break;
    }
    const right = Math.floor(rng() * LANES);
    const lanes = [...wrong];
    lanes.splice(right, 0, target);
    return { lanes: lanes.slice(0, LANES), right: Math.min(right, lanes.length - 1) };
}

/** Distinct-sounding short bols of the pool, for distractors. */
export function distractorBank(pool: readonly Theka[]): string[] {
    const seen = new Map<string, string>();
    pool.forEach(th => sequenceOf(th).forEach(b => {
        const k = soundKey(b);
        if (!seen.has(k) && b.length >= 2 && b.length <= 8) seen.set(k, b);
    }));
    return [...seen.values()];
}

export type TapResult = 'right' | 'rightThapki' | 'wrong';

/** Tapping `picked` where `target` goes: same sound is right; Dhi for Dhit is right with a thapki note. */
export function judgeTap(picked: string, target: string): TapResult {
    return judgeBol(picked, target);
}

// ── Game state (advanced by the view on taps and misses) ─────────────────────

export interface RainState {
    thekaIndex: number;     // thekas played so far (speed grows with it)
    theka: Theka;
    seq: string[];
    cycle: number;          // 0 = guide cycle
    pos: number;            // next bol in seq
    lives: number;
    score: number;
    streak: number;
    best: number;           // best streak this game
}

export function newState(theka: Theka): RainState {
    return { thekaIndex: 0, theka, seq: sequenceOf(theka), cycle: 0, pos: 0, lives: LIVES, score: 0, streak: 0, best: 0 };
}

/** The guide (bols shown greyed) is on during the first cycle of each theka. */
export function guideOn(s: RainState): boolean {
    return s.cycle === 0;
}

export type Advance = 'next' | 'cycle' | 'theka';

/** A right tap: score, streak, and where the game goes next. `nextTheka` is used when the theka is done. */
export function onRight(s: RainState, progress: number, nextTheka: () => Theka): Advance {
    s.streak++;
    s.best = Math.max(s.best, s.streak);
    s.score += pointsFor(progress, s.streak);
    s.pos++;
    if (s.pos < s.seq.length) return 'next';
    s.pos = 0;
    s.cycle++;
    if (s.cycle < CYCLES_PER_THEKA) return 'cycle';
    const th = nextTheka();
    s.thekaIndex++;
    s.theka = th;
    s.seq = sequenceOf(th);
    s.cycle = 0;
    return 'theka';
}

/** A wrong tap or a missed bol: a life goes, the streak resets, the same bol comes again. */
export function onMiss(s: RainState): boolean {
    s.lives--;
    s.streak = 0;
    return s.lives <= 0;
}

/** Best score kept on this device. */
export const BEST_KEY = 'dholak_rain_best';
