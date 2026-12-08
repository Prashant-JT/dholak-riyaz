/**
 * MINI GAMES — Parejas de thekas deck logic, against the real taal data
 */

import { describe, it, expect } from 'vitest';
import { TAALS } from '../src/data/taals/index';
import { ACTIVE_TAAL_IDS } from '../src/data/taals/lookup';
import { thekaPool } from '../src/views/games/quizEngine';
import {
    buildDeck, distinctThekas, soundSignature, pairsAvailable, isMatch, flip, hideMiss, isDone, newProgress,
} from '../src/views/games/pairsEngine';

function seeded(seed: number): () => number {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

const pool = thekaPool(TAALS, ACTIVE_TAAL_IDS);

describe('deck', () => {
    it('has a name card and a theka card for each pair, shuffled', () => {
        const deck = buildDeck(pool, 6, seeded(3));
        expect(deck).toHaveLength(12);
        deck.forEach((c, i) => expect(c.id).toBe(i));
        for (let pair = 0; pair < 6; pair++) {
            const cards = deck.filter(c => c.pair === pair);
            expect(cards.map(c => c.kind).sort()).toEqual(['name', 'theka']);
            expect(cards[0].theka).toBe(cards[1].theka);
        }
    });

    it('never puts two thekas that sound the same in one deck', () => {
        for (let seed = 1; seed <= 40; seed++) {
            const deck = buildDeck(pool, 8, seeded(seed));
            const sigs = deck.filter(c => c.kind === 'theka').map(c => soundSignature(c.theka));
            expect(new Set(sigs).size).toBe(sigs.length);
        }
    });

    it('a small taal gives as many pairs as it has distinct thekas', () => {
        const rupak = thekaPool(TAALS, ['rupak']);
        const n = pairsAvailable(rupak, 8);
        expect(n).toBe(distinctThekas(rupak).length);
        expect(buildDeck(rupak, 8, seeded(1))).toHaveLength(n * 2);
    });
});

describe('play', () => {
    const deck = buildDeck(pool, 4, seeded(9));
    const nameOf = (pair: number) => deck.find(c => c.pair === pair && c.kind === 'name')?.id ?? -1;
    const thekaOf = (pair: number) => deck.find(c => c.pair === pair && c.kind === 'theka')?.id ?? -1;

    it('a name with its theka is a pair; two cards of the same kind never are', () => {
        expect(isMatch(deck[nameOf(0)], deck[thekaOf(0)])).toBe(true);
        expect(isMatch(deck[nameOf(0)], deck[thekaOf(1)])).toBe(false);
        expect(isMatch(deck[nameOf(0)], deck[nameOf(1)])).toBe(false);
    });

    it('counts moves, keeps matches up, hides misses, and finishes', () => {
        const p = newProgress();
        expect(flip(p, deck, nameOf(0))).toBe('first');
        expect(flip(p, deck, nameOf(0))).toBe('ignored');
        expect(flip(p, deck, thekaOf(1))).toBe('miss');
        expect(flip(p, deck, thekaOf(2))).toBe('ignored');   // two already up
        hideMiss(p);
        expect(p.moves).toBe(1);
        for (let pair = 0; pair < 4; pair++) {
            flip(p, deck, nameOf(pair));
            expect(flip(p, deck, thekaOf(pair))).toBe('match');
        }
        expect(flip(p, deck, nameOf(0))).toBe('ignored');     // already found
        expect(p.moves).toBe(5);
        expect(isDone(p, deck)).toBe(true);
    });
});
