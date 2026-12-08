/**
 * MINI GAMES — Simón dice theka game logic, against the real taal data
 */

import { describe, it, expect } from 'vitest';
import { TAALS } from '../src/data/taals/index';
import { ACTIVE_TAAL_IDS } from '../src/data/taals/lookup';
import { thekaPool, soundKey, judgeBol } from '../src/views/games/quizEngine';
import { distractorBank } from '../src/views/games/rainEngine';
import {
    START_LENGTH, LIVES, MIN_BUTTONS, MAX_BUTTONS, sequenceOf, buttonsFor, playable, showMs, roundPoints,
    newState, press, nextTheka,
} from '../src/views/games/simonEngine';

function seeded(seed: number): () => number {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

const pool = thekaPool(TAALS, ACTIVE_TAAL_IDS);
const bank = distractorBank(pool);

describe('buttons', () => {
    it('one button per sound, at least four, every bol of the theka reachable', () => {
        for (let seed = 1; seed <= 60; seed++) {
            const rng = seeded(seed);
            const th = pool[Math.floor(rng() * pool.length)];
            const buttons = buttonsFor(th, bank, rng);
            expect(buttons.length).toBeGreaterThanOrEqual(MIN_BUTTONS);
            expect(buttons.length).toBeLessThanOrEqual(MAX_BUTTONS);
            expect(new Set(buttons.map(soundKey)).size).toBe(buttons.length);
            const sounds = new Set(sequenceOf(th).map(soundKey));
            if (sounds.size <= MAX_BUTTONS) expect(playable(th, buttons)).toBe(true);
        }
    });

    it('a Dhit theka never gets a Dhi distractor (it would count as right)', () => {
        const dhit = pool.filter(th => sequenceOf(th).some(b => soundKey(b) === 'dhit') && !sequenceOf(th).some(b => soundKey(b) === 'dhin'));
        expect(dhit.length).toBeGreaterThan(0);
        for (let seed = 1; seed <= 300; seed++) {
            const th = dhit[seed % dhit.length];
            const buttons = buttonsFor(th, bank, seeded(seed));
            expect(buttons.some(b => soundKey(b) === 'dhin')).toBe(false);
        }
    });

    it('most thekas fit in the button cap', () => {
        const ok = pool.filter(th => playable(th, buttonsFor(th, bank, seeded(1)))).length;
        expect(ok / pool.length).toBeGreaterThan(0.9);
    });
});

describe('rounds', () => {
    const dadra = pool.find(th => th.taalId === 'dadra' && th.variation === null);

    it('starts with two bols, grows by one per round, ends with the whole cycle', () => {
        if (!dadra) throw new Error('Dadra main pattern missing');
        const s = newState(dadra);
        expect(s.length).toBe(START_LENGTH);
        const kinds: string[] = [];
        while (true) {
            const r = press(s, s.seq[s.typed]);
            if (r.kind !== 'right') kinds.push(r.kind);
            if (r.kind === 'theka') break;
        }
        expect(kinds.filter(k => k === 'round')).toHaveLength(s.seq.length - START_LENGTH);
        expect(s.length).toBe(s.seq.length);
        expect(s.longest).toBe(s.seq.length);
        const expected = Array.from({ length: s.seq.length - START_LENGTH + 1 }, (_, i) => roundPoints(START_LENGTH + i, true))
            .reduce((a, b) => a + b, 0);
        expect(s.score).toBe(expected);
    });

    it('a wrong bol costs a life and restarts the round; a clean round scores double', () => {
        if (!dadra) throw new Error('Dadra main pattern missing');
        const s = newState(dadra);
        const wrongBol = bank.find(b => judgeBol(b, s.seq[0]) === 'wrong') ?? 'Te';
        const r = press(s, wrongBol);
        expect(r).toEqual({ kind: 'wrong', expected: s.seq[0], over: false });
        expect(s.lives).toBe(LIVES - 1);
        expect(s.typed).toBe(0);
        press(s, s.seq[0]);
        const done = press(s, s.seq[1]);
        expect(done.kind).toBe('round');
        if (done.kind === 'round') expect(done.points).toBe(roundPoints(START_LENGTH, false));
    });

    it('the game ends when the lives run out', () => {
        if (!dadra) throw new Error('Dadra main pattern missing');
        const s = newState(dadra);
        const wrongBol = bank.find(b => judgeBol(b, s.seq[0]) === 'wrong') ?? 'Te';
        let last = press(s, wrongBol);
        for (let i = 1; i < LIVES; i++) last = press(s, wrongBol);
        expect(last.kind === 'wrong' && last.over).toBe(true);
    });

    it('the next theka starts short again, keeps the score, and the demo speeds up', () => {
        if (!dadra) throw new Error('Dadra main pattern missing');
        const s = newState(dadra);
        s.score = 120;
        const other = pool.find(th => th !== dadra) ?? dadra;
        s.longest = 6;
        nextTheka(s, other);
        expect(s.length).toBe(START_LENGTH);
        expect(s.longest).toBe(6);
        expect(s.score).toBe(120);
        expect(s.thekasDone).toBe(1);
        expect(showMs(1)).toBeLessThan(showMs(0));
        expect(showMs(99)).toBe(380);
    });
});
