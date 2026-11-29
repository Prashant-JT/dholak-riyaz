/**
 * METRONOME TESTS
 * Beat callbacks fire when the click sounds (audio clock), not when it is scheduled.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CONFIG } from '../src/core/config';

/** Minimal AudioContext stand-in whose clock the test advances by hand. */
class FakeAudioContext {
    public currentTime = 0;
    public state = 'running';
    public destination = {};
    public resume(): Promise<void> { return Promise.resolve(); }
    public createOscillator() {
        return { connect: () => {}, frequency: { value: 0 }, type: 'sine', start: () => {}, stop: () => {} };
    }
    public createGain() {
        return { connect: () => {}, gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} } };
    }
}

let ctx: FakeAudioContext;

beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    ctx = new FakeAudioContext();
    (window as unknown as { AudioContext: unknown }).AudioContext = function () { return ctx; };
});

afterEach(() => {
    vi.useRealTimers();
});

/** Advance both the audio clock and the JS timers by `secs`. */
function advance(secs: number): void {
    const steps = Math.round(secs / 0.005);
    for (let i = 0; i < steps; i++) {
        ctx.currentTime += 0.005;
        vi.advanceTimersByTime(5);
    }
}

describe('MetronomeEngine beat timing', () => {
    it('does not report a beat before its click sounds', async () => {
        const { MetronomeEngine } = await import('../src/components/metronome');
        const m = new MetronomeEngine();
        m.setBeatsPerMeasure(4);
        m.setBPM(240);                       // one beat every 0.25 s
        const beats: Array<{ beat: number; at: number }> = [];
        m.onBeat(b => beats.push({ beat: b, at: ctx.currentTime }));
        m.start();

        advance(0.2);                        // beat 1 is due at 0.25 s, scheduled ~0.15 s
        expect(beats.map(b => b.beat)).toEqual([0]);

        advance(0.1);                        // now past 0.25 s
        expect(beats.map(b => b.beat)).toEqual([0, 1]);
        expect(beats[1].at).toBeGreaterThanOrEqual(0.25);
        m.stop();
    });

    it('reports the cycle when sam of the next cycle sounds', async () => {
        const { MetronomeEngine } = await import('../src/components/metronome');
        const m = new MetronomeEngine();
        m.setBeatsPerMeasure(2);
        m.setBPM(240);                       // sam of cycle 2 at 0.5 s
        const cycles: number[] = [];
        m.onCycle(c => cycles.push(c));
        m.start();
        advance(0.45);
        expect(cycles).toEqual([]);
        advance(0.1);
        expect(cycles).toEqual([1]);
        m.stop();
    });

    it('stops reporting beats after stop()', async () => {
        const { MetronomeEngine } = await import('../src/components/metronome');
        const m = new MetronomeEngine();
        m.setBPM(240);
        const beats: number[] = [];
        m.onBeat(b => beats.push(b));
        m.start();
        advance(0.1);
        m.stop();
        const n = beats.length;
        advance(1);
        expect(beats.length).toBe(n);
    });
});

describe('MetronomeEngine BPM range', () => {
    it('clamps BPM to the range the app offers (40–400)', async () => {
        const { MetronomeEngine, ENGINE_MIN_BPM, ENGINE_MAX_BPM } = await import('../src/components/metronome');
        expect([ENGINE_MIN_BPM, ENGINE_MAX_BPM]).toEqual([40, 400]);
        const m = new MetronomeEngine();
        m.setBPM(-10);
        expect(m.getBPM()).toBe(40);
        m.setBPM(5000);
        expect(m.getBPM()).toBe(400);
        m.setBPM(40);
        expect(m.getBPM()).toBe(40);
    });

    it('ignores values that are not numbers', async () => {
        const { MetronomeEngine } = await import('../src/components/metronome');
        const m = new MetronomeEngine();
        m.setBPM(90);
        m.setBPM(Number.NaN);
        expect(m.getBPM()).toBe(90);
    });

    it('a negative BPM no longer freezes the scheduler', async () => {
        const { MetronomeEngine } = await import('../src/components/metronome');
        const m = new MetronomeEngine();
        m.setBPM(-10);
        m.start();
        advance(0.5);   // would loop forever before the clamp
        m.stop();
        expect(m.getBPM()).toBe(40);
    });
});
