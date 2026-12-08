/**
 * MINI GAMES — "¿Quién quiere ser Ustad?" engine, run against the real taal data
 */

import { describe, it, expect } from 'vitest';
import { TAALS } from '../src/data/taals/index';
import { ACTIVE_TAAL_IDS } from '../src/data/taals/lookup';
import {
    cleanBol, soundKey, judgeBol, isSilence, thekaPool, askable, vibhags,
    buildComplete, buildIntruder, buildOrder, orderAnswer, orderIsRight, judgeComplete, intruderIsRight,
    questionForLevel, difficultyForLevel, safeLevelBelow, LADDER_SIZE, QUESTION_KINDS, audienceVotes,
    type Rng, type Difficulty, type QuestionKind,
} from '../src/views/games/quizEngine';

/** Small deterministic generator so failures can be reproduced. */
function seeded(seed: number): Rng {
    let s = seed;
    return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

describe('bol sounds', () => {
    it('strips the thapki / ghisa markers', () => {
        expect(cleanBol('Dhit (thapki) (ghisa)')).toBe('Dhit');
        expect(cleanBol('Dhi (thapki)(ghuisa)')).toBe('Dhi');
    });

    it('groups the bols that sound the same', () => {
        expect(soundKey('Ta')).toBe(soundKey('Na'));
        expect(soundKey('Ge')).toBe(soundKey('Ghe'));
        expect(soundKey('Gha')).toBe(soundKey('Ga'));
        expect(soundKey('Ka')).toBe(soundKey('Ke'));
        expect(soundKey('Ti')).toBe(soundKey('Tin'));
        expect(soundKey('Dhi (thapki)')).toBe(soundKey('Dhin'));
    });

    it('keeps Ti and Te apart', () => {
        expect(soundKey('Ti')).not.toBe(soundKey('Te'));
    });

    it('accepts Dhi for Dhit with a thapki note, and nothing else', () => {
        expect(judgeBol('Dhi', 'Dhit')).toBe('rightThapki');
        expect(judgeBol('Dhin', 'Dhit (thapki)')).toBe('rightThapki');
        expect(judgeBol('Dhit', 'Dhit')).toBe('right');
        expect(judgeBol('Ta', 'Na')).toBe('right');
        expect(judgeBol('Te', 'Ti')).toBe('wrong');
        expect(judgeBol('Dha', 'Dhit')).toBe('wrong');
    });

    it('treats rests as silences', () => {
        expect(isSilence('—')).toBe(true);
        expect(isSilence('_')).toBe(true);
        expect(isSilence('Dha')).toBe(false);
    });
});

describe('theka pool', () => {
    const pool = thekaPool(TAALS, ACTIVE_TAAL_IDS);

    it('has the main pattern and variations of every active taal', () => {
        ACTIVE_TAAL_IDS.forEach(id => expect(pool.some(th => th.taalId === id)).toBe(true));
        expect(pool.filter(th => th.taalId === 'keherwa').length).toBeGreaterThan(10);
    });

    it('leaves out the tirekite exercises', () => {
        const tirekite = ACTIVE_TAAL_IDS.flatMap(id => (TAALS[id].variations ?? []).filter(v => v.group === 'tirekite').map(v => v.name));
        expect(pool.some(th => th.variation && tirekite.includes(th.variation.es))).toBe(false);
    });

    it('splits a theka into its vibhags', () => {
        const deepchandi = pool.find(th => th.taalId === 'deepchandi' && th.variation === null);
        expect(deepchandi && vibhags(deepchandi).map(g => g.length)).toEqual([3, 4, 3, 4]);
    });
});

const LEVELS: Difficulty[] = [1, 2, 3];

describe('questions', () => {
    const pool = thekaPool(TAALS, ACTIVE_TAAL_IDS);

    it('complete: gaps grow with difficulty, exactly one right option, four that sound different', () => {
        for (const d of LEVELS) {
            for (let seed = 1; seed <= 120; seed++) {
                const rng = seeded(seed * 7 + d);
                const th = pool[Math.floor(rng() * pool.length)];
                const q = buildComplete(th, pool, d, rng);
                if (!q) continue;
                expect(q.gaps.length).toBeLessThanOrEqual(d);
                q.gaps.forEach(i => expect(isSilence(q.theka.rows.flat()[i].bol)).toBe(false));
                expect(q.options).toHaveLength(4);
                q.options.forEach(o => expect(o).toHaveLength(q.gaps.length));
                expect(q.options.filter(o => judgeComplete(q, o) !== 'wrong')).toHaveLength(1);
                expect(new Set(q.options.map(o => o.map(soundKey).join('|'))).size).toBe(4);
            }
        }
    });

    it('complete: long thekas get the full number of gaps at the top difficulty', () => {
        const long = pool.find(th => askable(th).length >= 12);
        const q = long && buildComplete(long, pool, 3, seeded(5));
        expect(q && q.gaps.length).toBe(3);
    });

    it('intruder: every swapped bol sounds different, and only the exact set is right', () => {
        for (const d of LEVELS) {
            for (let seed = 1; seed <= 120; seed++) {
                const rng = seeded(seed * 11 + d);
                const th = pool[Math.floor(rng() * pool.length)];
                const q = buildIntruder(th, pool, d, rng);
                if (!q) continue;
                expect(q.swapped.length).toBeLessThanOrEqual(d);
                q.swapped.forEach((i, k) => expect(judgeBol(q.shown[k], q.theka.rows.flat()[i].bol)).toBe('wrong'));
                expect(intruderIsRight(q, q.swapped)).toBe(true);
                expect(intruderIsRight(q, q.swapped.slice(1))).toBe(false);
            }
        }
    });

    it('order: tiles are the blanked bols, the answer checks out, and harder levels ask for more bols', () => {
        const sizes: Record<Difficulty, number[]> = { 1: [], 2: [], 3: [] };
        for (const d of LEVELS) {
            for (let seed = 1; seed <= 120; seed++) {
                const rng = seeded(seed * 13 + d);
                const th = pool[Math.floor(rng() * pool.length)];
                const q = buildOrder(th, d, rng);
                if (!q) continue;
                const answer = orderAnswer(q);
                expect([...q.shuffled].sort()).toEqual([...answer].sort());
                expect(orderIsRight(answer, answer)).toBe(true);
                sizes[d].push(answer.length);
            }
        }
        const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
        expect(avg(sizes[1])).toBeLessThan(avg(sizes[2]));
        expect(avg(sizes[2])).toBeLessThan(avg(sizes[3]));
    });

    it('a full game always has a question at every level, never the same type twice in a row', () => {
        for (let seed = 1; seed <= 30; seed++) {
            const rng = seeded(seed);
            const used = new Set<(typeof pool)[number]>();
            let prev: QuestionKind | undefined;
            for (let level = 1; level <= LADDER_SIZE; level++) {
                const q = questionForLevel(pool, level, used, rng, prev);
                expect(q).not.toBeNull();
                if (!q) break;
                expect(q.kind).not.toBe(prev);
                used.add(q.theka);
                prev = q.kind;
            }
        }
    });

    it('games mix every question type', () => {
        const seen = new Set<QuestionKind>();
        const rng = seeded(42);
        let prev: QuestionKind | undefined;
        for (let level = 1; level <= LADDER_SIZE * 3; level++) {
            const q = questionForLevel(pool, ((level - 1) % LADDER_SIZE) + 1, new Set(), rng, prev);
            if (q) { seen.add(q.kind); prev = q.kind; }
        }
        expect([...seen].sort()).toEqual([...QUESTION_KINDS].sort());
    });

    it('works with a single taal (Rupak has few thekas)', () => {
        const rupak = thekaPool(TAALS, ['rupak']);
        const rng = seeded(7);
        let prev: QuestionKind | undefined;
        for (let level = 1; level <= LADDER_SIZE; level++) {
            const q = questionForLevel(rupak, level, new Set(), rng, prev);
            expect(q?.theka.taalId).toBe('rupak');
            prev = q?.kind;
        }
    });
});

describe('ladder', () => {
    it('more bols at stake as levels rise', () => {
        expect([1, 3, 4, 6, 7, 10].map(difficultyForLevel)).toEqual([1, 1, 2, 2, 3, 3]);
    });

    it('a wrong answer keeps the last safe level passed', () => {
        expect(safeLevelBelow(1)).toBe(0);
        expect(safeLevelBelow(3)).toBe(0);
        expect(safeLevelBelow(4)).toBe(3);
        expect(safeLevelBelow(7)).toBe(3);
        expect(safeLevelBelow(8)).toBe(7);
        expect(safeLevelBelow(10)).toBe(7);
    });
});

describe('audience lifeline', () => {
    it('percents add up to 100, one per choice', () => {
        for (let seed = 1; seed <= 50; seed++) {
            const votes = audienceVotes(4, [2], 5, seeded(seed));
            expect(votes).toHaveLength(4);
            expect(votes.reduce((a, b) => a + b, 0)).toBe(100);
            votes.forEach(v => expect(v).toBeGreaterThanOrEqual(0));
        }
    });

    it('usually backs the right choice, less reliably on harder levels', () => {
        const hits = (level: number) => {
            let n = 0;
            for (let seed = 1; seed <= 400; seed++) {
                // Consecutive seeds give close first values with this generator: warm it up first
                const rng = seeded(seed);
                for (let k = 0; k < 3; k++) rng();
                const v = audienceVotes(4, [1], level, rng);
                if (v.indexOf(Math.max(...v)) === 1) n++;
            }
            return n / 400;
        };
        expect(hits(1)).toBeGreaterThan(0.8);
        expect(hits(10)).toBeLessThan(hits(1));
        expect(hits(10)).toBeGreaterThan(0.4);
        expect(hits(10)).toBeLessThan(0.9);
    });

    it('several right choices (two vibhags with a change) both stand out when trusted', () => {
        const v = audienceVotes(4, [0, 3], 1, () => 0.1);
        expect(Math.min(v[0], v[3])).toBeGreaterThan(Math.max(v[1], v[2]));
    });
});
