/**
 * MINI GAMES — Parejas de thekas: deck logic (pure: no DOM, no timers, testable)
 * Cards face down: half show a variation's name, half its theka. Turn two over; a name with its own theka is a pair.
 */

import type { Rng, Theka } from './quizEngine.js';
import { cleanBol, isSilence, soundKey } from './quizEngine.js';

export const PAIR_CHOICES: readonly number[] = [4, 6, 8];
export const DEFAULT_PAIRS = 6;
export const FLIP_BACK_MS = 1100;   // a wrong pair stays visible this long

export interface Card {
    id: number;             // position in the deck
    pair: number;           // the two cards of a pair share this
    kind: 'name' | 'theka';
    theka: Theka;
}

/** What a theka sounds like, rests included: two thekas with the same sounds would be ambiguous pairs. */
export function soundSignature(th: Theka): string {
    return th.rows.flat().map(m => (isSilence(m.bol) ? '—' : soundKey(cleanBol(m.bol)))).join(' ');
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/** Thekas that can be told apart by their bols: one per sound signature. */
export function distinctThekas(pool: readonly Theka[]): Theka[] {
    const seen = new Set<string>();
    return pool.filter(th => {
        const sig = soundSignature(th);
        if (seen.has(sig)) return false;
        seen.add(sig);
        return true;
    });
}

/** How many pairs a deck can really have from this pool (at least 2, at most `wanted`). */
export function pairsAvailable(pool: readonly Theka[], wanted: number): number {
    return Math.min(wanted, distinctThekas(pool).length);
}

/** A shuffled deck of `pairs` pairs (fewer if the pool is small). Empty when not even 2 pairs fit. */
export function buildDeck(pool: readonly Theka[], pairs: number, rng: Rng): Card[] {
    const n = pairsAvailable(pool, pairs);
    if (n < 2) return [];
    const chosen = shuffle(distinctThekas(pool), rng).slice(0, n);
    const cards = chosen.flatMap((theka, pair) => [
        { pair, kind: 'name' as const, theka },
        { pair, kind: 'theka' as const, theka },
    ]);
    return shuffle(cards, rng).map((c, id) => ({ ...c, id }));
}

/** A name and its own theka. Two names or two thekas never match. */
export function isMatch(a: Card, b: Card): boolean {
    return a.id !== b.id && a.pair === b.pair && a.kind !== b.kind;
}

export interface PairsProgress {
    up: number[];           // cards turned over and not yet resolved (0, 1 or 2)
    matched: Set<number>;   // pair numbers found
    moves: number;          // pairs of cards turned over
}

export function newProgress(): PairsProgress {
    return { up: [], matched: new Set(), moves: 0 };
}

export type FlipResult = 'ignored' | 'first' | 'match' | 'miss';

/**
 * Turns card `id` over. A second card counts a move and says whether it matched;
 * on a miss the caller shows both for a moment and then calls `hideMiss`.
 */
export function flip(p: PairsProgress, deck: readonly Card[], id: number): FlipResult {
    const card = deck[id];
    if (!card || p.matched.has(card.pair) || p.up.includes(id) || p.up.length >= 2) return 'ignored';
    p.up.push(id);
    if (p.up.length === 1) return 'first';
    p.moves++;
    const [a, b] = p.up.map(i => deck[i]);
    if (isMatch(a, b)) {
        p.matched.add(a.pair);
        p.up = [];
        return 'match';
    }
    return 'miss';
}

export function hideMiss(p: PairsProgress): void {
    p.up = [];
}

export function isDone(p: PairsProgress, deck: readonly Card[]): boolean {
    return deck.length > 0 && p.matched.size * 2 === deck.length;
}

/** Best result kept on this device, per number of pairs: fewest moves. */
export function bestKey(pairs: number): string {
    return `dholak_pairs_best_${pairs}`;
}
