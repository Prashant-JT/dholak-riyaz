/**
 * MINI GAMES — Metrónomo fantasma timing logic, with synthetic hits
 */

import { describe, it, expect } from 'vitest';
import {
    buildPlan, clickTimes, phaseAt, cyclesFor, OnsetDetector, baselineOffset, estimateTempo,
    judgeReturn, verdictFor, type Onset,
} from '../src/views/games/ghostEngine';

const SETTINGS = { bpm: 90, beats: 8, onSecs: 30, offSecs: 60, rounds: 3 };

/** Hits at `bpm` from `from` to `to`, with a fixed latency and some human jitter. */
function hits(bpm: number, from: number, to: number, latency = 0, jitter = 0.008, seed = 1): Onset[] {
    let s = seed;
    const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
    const out: Onset[] = [];
    for (let t = from; t < to; t += 60 / bpm) {
        out.push({ time: t + latency + (rnd() - 0.5) * 2 * jitter, strength: 0.01 + rnd() * 0.005 });
    }
    return out;
}

describe('plan', () => {
    const plan = buildPlan(SETTINGS);

    it('rounds the chosen seconds to whole cycles, so the metronome comes back on a Sam', () => {
        expect(plan.cycleSec).toBeCloseTo(8 * 60 / 90);
        expect(plan.onCycles).toBe(cyclesFor(30, plan.cycleSec));
        expect(plan.offCycles).toBe(cyclesFor(60, plan.cycleSec));
        plan.rounds.forEach(r => expect(((r.returnAt / plan.cycleSec) + 1e-6) % 1).toBeLessThan(1e-4));
    });

    it('at least one cycle of each, however short the times', () => {
        const tiny = buildPlan({ bpm: 60, beats: 16, onSecs: 1, offSecs: 1, rounds: 1 });
        expect(tiny.onCycles).toBe(1);
        expect(tiny.offCycles).toBe(1);
    });

    it('clicks only while the metronome plays, Sam first, plus a final cycle', () => {
        const clicks = clickTimes(plan, 8);
        expect(clicks).toHaveLength((plan.onCycles * 3 + 1) * 8);
        expect(clicks[0]).toEqual({ time: 0, beat: 0 });
        const r = plan.rounds[0];
        expect(clicks.some(c => c.time >= r.offStart + 1e-6 && c.time < r.returnAt - 1e-6)).toBe(false);
        expect(clicks.some(c => Math.abs(c.time - r.returnAt) < 1e-9 && c.beat === 0)).toBe(true);
    });

    it('phases: on, off with progress, final cycle, done', () => {
        const r = plan.rounds[0];
        expect(phaseAt(plan, 8, 0).kind).toBe('on');
        expect(phaseAt(plan, 8, 0).beat).toBe(0);
        expect(phaseAt(plan, 8, plan.beatSec * 3.5).beat).toBe(3);
        const mid = phaseAt(plan, 8, (r.offStart + r.returnAt) / 2);
        expect(mid.kind).toBe('off');
        expect(mid.progress).toBeCloseTo(0.5);
        expect(phaseAt(plan, 8, plan.rounds[2].returnAt + 0.1)).toMatchObject({ kind: 'on', round: 3 });
        expect(phaseAt(plan, 8, plan.endAt + 0.1).kind).toBe('done');
    });
});

describe('onset detector', () => {
    it('finds each stroke once in a synthetic signal', () => {
        const sr = 48000;
        const strokes = [0.5, 1.0, 1.5, 2.0, 2.25];
        const signal = new Float32Array(sr * 3);
        for (let i = 0; i < signal.length; i++) signal[i] = (Math.random() - 0.5) * 0.002;   // room noise
        strokes.forEach(t => {
            const start = Math.floor(t * sr);
            for (let k = 0; k < sr * 0.08; k++) signal[start + k] += Math.sin(k / 6) * 0.6 * Math.exp(-k / (sr * 0.015));
        });
        const det = new OnsetDetector(sr);
        const found: Onset[] = [];
        // Uneven blocks, as an AudioWorklet / ScriptProcessor would deliver them
        for (let i = 0, b = 0; i < signal.length; b++) {
            const size = [128, 1024, 333, 4096][b % 4];
            found.push(...det.push(signal.subarray(i, i + size), i / sr));
            i += size;
        }
        expect(found).toHaveLength(strokes.length);
        found.forEach((o, i) => expect(Math.abs(o.time - strokes[i])).toBeLessThan(0.01));
    });
});

describe('judgement', () => {
    const plan = buildPlan(SETTINGS);
    const r = plan.rounds[0];
    const beat = plan.beatSec;

    it('measures the latency while playing along', () => {
        const clicks = clickTimes(plan, 8).filter(c => c.time < r.offStart).map(c => c.time);
        const along = hits(90, 0, r.offStart, 0.12);
        expect(baselineOffset(along, clicks, beat)).toBeCloseTo(0.12, 1);
    });

    it('ignores the quieter click picked up by the microphone', () => {
        const clicks = clickTimes(plan, 8).filter(c => c.time < r.offStart).map(c => c.time);
        const beeps = clicks.map(c => ({ time: c + 0.03, strength: 0.0005 }));
        const strokes = hits(90, 0, r.offStart, 0.12);
        expect(baselineOffset([...beeps, ...strokes].sort((a, b) => a.time - b.time), clicks, beat)).toBeCloseTo(0.12, 1);
    });

    it('reads the tempo in the silence, even with notes between the beats (pickups)', () => {
        const pulse = hits(94, r.offStart, r.returnAt);
        const pickups = pulse.filter((_, i) => i % 3 === 0).map(o => ({ ...o, time: o.time + 60 / 94 / 2 }));
        const bpm = estimateTempo([...pulse, ...pickups].sort((a, b) => a.time - b.time), r.offStart, r.returnAt, beat);
        expect(bpm).not.toBeNull();
        expect(Math.abs((bpm ?? 0) - 94)).toBeLessThan(1);
    });

    it('steady tempo through the silence: nailed', () => {
        const res = judgeReturn(hits(90, r.offStart, r.returnAt + 2 * beat, 0.1), r.offStart, r.returnAt, beat, 90, 0.1);
        expect(res.heard).toBe(true);
        expect(Math.abs(res.offsetMs)).toBeLessThan(30);
        expect(res.score).toBeGreaterThanOrEqual(9);
        expect(verdictFor(res)).toBe('nailed');
    });

    it('speeding up in the silence: early, by more than one beat, and the tempo says so', () => {
        // 92 BPM for ~60 s against 90: about two beats ahead when the metronome returns
        const offDur = r.returnAt - r.offStart;
        const fast: Onset[] = [];
        for (let t = r.offStart; t < r.returnAt + beat; t += 60 / 92) fast.push({ time: t, strength: 0.01 });
        const res = judgeReturn(fast, r.offStart, r.returnAt, beat, 90, 0);
        expect(res.silenceBpm).not.toBeNull();
        expect(res.silenceBpm ?? 0).toBeGreaterThan(91);
        expect(res.offsetMs).toBeLessThan(0);
        expect(Math.abs(res.offsetMs) / 1000).toBeGreaterThan(beat);
        expect(Math.abs(res.offsetMs / 1000 + (offDur * 2) / 60 * beat)).toBeLessThan(beat * 0.6);
        expect(verdictFor(res)).toBe('early');
        expect(res.score).toBe(0);
    });

    it('slowing down a little: late, with a partial score', () => {
        const slow = hits(90, r.offStart, r.returnAt + 2 * beat).map(o => ({ ...o, time: o.time + 0.06 * ((o.time - r.offStart) / (r.returnAt - r.offStart)) }));
        const res = judgeReturn(slow, r.offStart, r.returnAt, beat, 90, 0);
        expect(res.offsetMs).toBeGreaterThan(30);
        expect(res.score).toBeGreaterThan(5);
        expect(res.score).toBeLessThan(10);
        expect(verdictFor(res)).toBe('close');
    });

    it('no hit near the return: not heard', () => {
        const res = judgeReturn(hits(90, r.offStart, r.offStart + 10), r.offStart, r.returnAt, beat, 90, 0);
        expect(res.heard).toBe(false);
        expect(verdictFor(res)).toBe('notHeard');
    });
});
