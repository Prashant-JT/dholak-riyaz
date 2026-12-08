/**
 * MINI GAMES — Lluvia de bols game logic, against the real taal data
 */

import { describe, it, expect } from 'vitest';
import { TAALS } from '../src/data/taals/index';
import { ACTIVE_TAAL_IDS } from '../src/data/taals/lookup';
import { thekaPool, soundKey } from '../src/views/games/quizEngine';
import {
    LANES, LIVES, CYCLES_PER_THEKA, fallSecs, pointsFor, sequenceOf, buildWave, distractorBank, judgeTap,
    newState, guideOn, onRight, onMiss,
} from '../src/views/games/rainEngine';

function seeded(seed: number): () => number {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

const pool = thekaPool(TAALS, ACTIVE_TAAL_IDS);
const bank = distractorBank(pool);

describe('waves', () => {
    it('one lane holds the target, the others sound different from it and from each other', () => {
        for (let seed = 1; seed <= 200; seed++) {
            const rng = seeded(seed);
            const th = pool[Math.floor(rng() * pool.length)];
            const seq = sequenceOf(th);
            const target = seq[Math.floor(rng() * seq.length)];
            const w = buildWave(target, th, bank, rng);
            expect(w.lanes).toHaveLength(LANES);
            expect(w.lanes[w.right]).toBe(target);
            expect(w.lanes.filter(b => judgeTap(b, target) !== 'wrong')).toHaveLength(1);
            expect(new Set(w.lanes.map(soundKey)).size).toBe(LANES);
        }
    });

    it('same sound counts, Dhi for Dhit counts with a note', () => {
        expect(judgeTap('Ta', 'Na')).toBe('right');
        expect(judgeTap('Dhi', 'Dhit')).toBe('rightThapki');
        expect(judgeTap('Te', 'Ti')).toBe('wrong');
    });
});

describe('speed and points', () => {
    it('falls faster with every theka, down to a floor', () => {
        expect(fallSecs(1)).toBeLessThan(fallSecs(0));
        expect(fallSecs(50)).toBe(1.6);
    });

    it('a quick tap scores more, a streak multiplies', () => {
        expect(pointsFor(0.1, 1)).toBeGreaterThan(pointsFor(0.9, 1));
        expect(pointsFor(0.5, 10)).toBe(pointsFor(0.5, 1) * 3);
        expect(pointsFor(0.5, 100)).toBe(pointsFor(0.5, 1) * 5);
    });
});

describe('game flow', () => {
    const first = pool.find(th => th.taalId === 'dadra' && th.variation === null);

    it('guide on the first cycle, from memory after, then the next theka', () => {
        if (!first) throw new Error('Dadra main pattern missing');
        const second = pool.find(th => th !== first) ?? first;
        const s = newState(first);
        expect(guideOn(s)).toBe(true);
        const steps: string[] = [];
        for (let i = 0; i < s.seq.length * CYCLES_PER_THEKA; i++) steps.push(onRight(s, 0.5, () => second));
        expect(steps.filter(x => x === 'cycle')).toHaveLength(CYCLES_PER_THEKA - 1);
        expect(steps[steps.length - 1]).toBe('theka');
        expect(s.theka).toBe(second);
        expect(s.thekaIndex).toBe(1);
        expect(guideOn(s)).toBe(true);
        expect(s.best).toBe(sequenceOf(first).length * CYCLES_PER_THEKA);
    });

    it('a miss costs a life and the streak, and the game ends with no lives left', () => {
        if (!first) throw new Error('Dadra main pattern missing');
        const s = newState(first);
        onRight(s, 0.5, () => first);
        expect(s.streak).toBe(1);
        for (let i = 1; i < LIVES; i++) expect(onMiss(s)).toBe(false);
        expect(s.streak).toBe(0);
        expect(s.pos).toBe(1);
        expect(onMiss(s)).toBe(true);
    });
});
