/**
 * MINI GAMES — Detective de taal case logic, against the real taal data
 */

import { describe, it, expect } from 'vitest';
import { TAALS } from '../src/data/taals/index';
import { ACTIVE_TAAL_IDS } from '../src/data/taals/lookup';
import { thekaPool, vibhags } from '../src/views/games/quizEngine';
import {
    CASES, OPTIONS, BASE_POINTS, buildCase, caseFiles, thekaSound, casePoints, rankFor,
    openCase, clue, guess, pointsOf,
} from '../src/views/games/detectiveEngine';

function seeded(seed: number): () => number {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

const pool = thekaPool(TAALS, ACTIVE_TAAL_IDS);

describe('cases', () => {
    it('four options, the answer among them, all sounding different', () => {
        for (let seed = 1; seed <= 80; seed++) {
            const rng = seeded(seed);
            const th = pool[Math.floor(rng() * pool.length)];
            const c = buildCase(th, pool, rng);
            if (!c) continue;
            expect(c.options).toHaveLength(OPTIONS);
            expect(c.options).toContain(th);
            expect(new Set(c.options.map(thekaSound)).size).toBe(OPTIONS);
            expect([...c.reveal].sort()).toEqual(vibhags(th).map((_, i) => i));
        }
    });

    it('decoys come from the same taal first, so it is not just counting matras', () => {
        const keherwa = pool.find(th => th.taalId === 'keherwa' && th.variation === null);
        if (!keherwa) throw new Error('Keherwa main pattern missing');
        const c = buildCase(keherwa, pool, seeded(4));
        expect(c?.options.every(o => o.taalId === 'keherwa')).toBe(true);
    });

    it('a game has CASES different case files', () => {
        const files = caseFiles(pool, pool, seeded(2));
        expect(files).toHaveLength(CASES);
        expect(new Set(files.map(f => thekaSound(f.answer))).size).toBe(CASES);
    });

    it('one small taal: its own thekas as answers, suspects from every taal when needed', () => {
        const rupak = thekaPool(TAALS, ['rupak']);
        const files = caseFiles(rupak, pool, seeded(1));
        expect(files.length).toBeGreaterThan(0);
        files.forEach(f => expect(f.answer.taalId).toBe('rupak'));
        files.forEach(f => expect(f.options).toHaveLength(4));
    });
});

describe('scoring', () => {
    it('clues and wrong guesses cost points, never below 10', () => {
        expect(casePoints(0, 0)).toBe(BASE_POINTS);
        expect(casePoints(1, 0)).toBeLessThan(casePoints(0, 0));
        expect(casePoints(0, 1)).toBeLessThan(casePoints(0, 0));
        expect(casePoints(9, 9)).toBe(10);
    });

    it('ranks by the share of the best possible total', () => {
        expect(rankFor(CASES * BASE_POINTS)).toBe('sherlock');
        expect(rankFor(0)).toBe('novice');
    });

    it('clue, wrong guess, right guess', () => {
        const c = buildCase(pool[0], pool, seeded(8));
        if (!c) throw new Error('no case');
        const s = openCase(c);
        expect(s.shown).toBe(1);
        clue(s);
        expect(s.shown).toBe(2);
        const wrongIdx = c.options.findIndex(o => o !== c.answer);
        expect(guess(s, wrongIdx)).toBe('wrong');
        expect(guess(s, wrongIdx)).toBe('ignored');
        expect(guess(s, c.options.indexOf(c.answer))).toBe('right');
        expect(pointsOf(s)).toBe(casePoints(1, 1));
        expect(clue(s)).toBe(false);
    });
});
