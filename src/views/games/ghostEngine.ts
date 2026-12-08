/**
 * MINI GAMES — Metrónomo fantasma: timing logic (pure: no DOM, no audio, testable)
 * The plan of a game (when the metronome plays and when it goes silent), a streaming onset detector
 * for the microphone, and the judgement of each return of the metronome: are you still on the Sam?
 */

// ── Plan ──────────────────────────────────────────────────────────────────────

export interface GhostSettings {
    bpm: number;
    beats: number;      // matras per cycle (beat 0 = Sam)
    onSecs: number;     // with metronome, per round
    offSecs: number;    // in silence, per round
    rounds: number;
}

/** Times in seconds from the start of the game. */
export interface GhostRound {
    onStart: number;
    offStart: number;
    returnAt: number;   // the metronome comes back here, on a Sam
}

export interface GhostPlan {
    beatSec: number;
    cycleSec: number;
    onCycles: number;
    offCycles: number;
    rounds: GhostRound[];
    endAt: number;      // one last cycle with metronome after the last return
}

/** Whole cycles closest to `secs` (at least one), so every return lands on a Sam. */
export function cyclesFor(secs: number, cycleSec: number): number {
    return Math.max(1, Math.round(secs / cycleSec));
}

export function buildPlan(s: GhostSettings): GhostPlan {
    const beatSec = 60 / s.bpm;
    const cycleSec = beatSec * s.beats;
    const onCycles = cyclesFor(s.onSecs, cycleSec);
    const offCycles = cyclesFor(s.offSecs, cycleSec);
    const roundSec = (onCycles + offCycles) * cycleSec;
    const rounds = Array.from({ length: Math.max(1, s.rounds) }, (_, r) => {
        const onStart = r * roundSec;
        const offStart = onStart + onCycles * cycleSec;
        return { onStart, offStart, returnAt: offStart + offCycles * cycleSec };
    });
    return { beatSec, cycleSec, onCycles, offCycles, rounds, endAt: rounds[rounds.length - 1].returnAt + cycleSec };
}

export interface Click {
    time: number;
    beat: number;       // 0 = Sam
}

/** Every click of the game: all beats while the metronome plays, plus the final cycle. */
export function clickTimes(plan: GhostPlan, beats: number): Click[] {
    const out: Click[] = [];
    const addCycles = (from: number, cycles: number) => {
        for (let i = 0; i < cycles * beats; i++) out.push({ time: from + i * plan.beatSec, beat: i % beats });
    };
    plan.rounds.forEach(r => addCycles(r.onStart, plan.onCycles));
    addCycles(plan.rounds[plan.rounds.length - 1].returnAt, 1);
    return out;
}

export interface GhostPhase {
    kind: 'before' | 'on' | 'off' | 'done';
    round: number;      // 0-based; rounds.length during the final cycle
    beat: number;       // beat in the cycle while 'on', else -1
    progress: number;   // 0..1 through the silence while 'off', else 0
}

export function phaseAt(plan: GhostPlan, beats: number, t: number): GhostPhase {
    if (t < 0) return { kind: 'before', round: 0, beat: -1, progress: 0 };
    const beatOf = (from: number) => Math.floor((t - from) / plan.beatSec + 1e-9) % beats;
    for (let r = 0; r < plan.rounds.length; r++) {
        const round = plan.rounds[r];
        if (t < round.offStart) return { kind: 'on', round: r, beat: beatOf(round.onStart), progress: 0 };
        if (t < round.returnAt) {
            return { kind: 'off', round: r, beat: -1, progress: (t - round.offStart) / (round.returnAt - round.offStart) };
        }
    }
    const last = plan.rounds[plan.rounds.length - 1];
    if (t < plan.endAt) return { kind: 'on', round: plan.rounds.length, beat: beatOf(last.returnAt), progress: 0 };
    return { kind: 'done', round: plan.rounds.length, beat: -1, progress: 1 };
}

// ── Onsets (microphone) ───────────────────────────────────────────────────────

export interface Onset {
    time: number;       // seconds, in the clock of the samples given to push()
    strength: number;   // frame energy (mean square)
}

const FLOOR = 2e-5;           // ≈ -47 dB: below this nothing is a hit
const RATIO = 2.5;            // a hit is this much louder than the recent average…
const RISE = 1.8;             // …and this much louder than the frame before
const REFRACTORY = 0.06;      // s: one stroke is one onset
const AVG_ALPHA = 0.02;       // running average speed (≈ 0.25 s at 48 kHz)

/** Streaming energy-rise onset detector. Feed it consecutive sample blocks with the time of their first sample. */
export class OnsetDetector {
    private avg = 0;
    private prev = 0;
    private lastOnset = -Infinity;
    private rest: number[] = [];
    private restStart = 0;

    constructor(private readonly sampleRate: number, private readonly hop = 256) {}

    push(samples: Float32Array, startTime: number): Onset[] {
        // Leftover samples from the previous block come first
        const data = this.rest.length > 0 ? [...this.rest, ...samples] : samples;
        const base = this.rest.length > 0 ? this.restStart : startTime;
        const out: Onset[] = [];
        let i = 0;
        for (; i + this.hop <= data.length; i += this.hop) {
            let sum = 0;
            for (let k = i; k < i + this.hop; k++) sum += data[k] * data[k];
            const e = sum / this.hop;
            const time = base + i / this.sampleRate;
            if (e > Math.max(FLOOR, RATIO * this.avg) && e > this.prev * RISE && time - this.lastOnset > REFRACTORY) {
                out.push({ time, strength: e });
                this.lastOnset = time;
            }
            this.avg = this.avg === 0 ? e : this.avg * (1 - AVG_ALPHA) + e * AVG_ALPHA;
            this.prev = e;
        }
        this.rest = Array.from(data.slice(i));
        this.restStart = base + i / this.sampleRate;
        return out;
    }
}

// ── Judgement ─────────────────────────────────────────────────────────────────

function median(values: number[]): number {
    const s = [...values].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * How late your hits sound against the clicks while playing along (microphone + speaker + you).
 * Subtracted from the return so only the drift in the silence counts. Null with fewer than 3 matched hits.
 * The microphone also hears the click itself: the strongest hit near each click is taken, a dholak stroke
 * being much louder than the phone's beep.
 */
export function baselineOffset(onsets: Onset[], clicks: number[], beatSec: number): number | null {
    const offsets: number[] = [];
    clicks.forEach(c => {
        let best: Onset | null = null;
        onsets.forEach(o => {
            if (Math.abs(o.time - c) <= 0.25 * beatSec && (best === null || o.strength > best.strength)) best = o;
        });
        if (best !== null) offsets.push((best as Onset).time - c);
    });
    return offsets.length >= 3 ? median(offsets) : null;
}

/**
 * Your beat period in [from, to), from the hits alone (theka or pickups: the pulse shows up either way).
 * Searched only between 0.8× and 1.25× the target beat, so double / half tempo can't be mistaken for it.
 */
export function estimateTempo(onsets: Onset[], from: number, to: number, targetBeatSec: number): number | null {
    const sel = onsets.filter(o => o.time >= from && o.time < to);
    if (sel.length < 8) return null;
    const rate = 200;   // envelope samples per second
    const n = Math.ceil((to - from) * rate);
    const env = new Float32Array(n);
    const kernel = [1, 2, 3, 2, 1];   // spreads each hit over ±10 ms to tolerate human jitter
    sel.forEach(o => {
        const c = Math.floor((o.time - from) * rate);
        kernel.forEach((w, k) => { const j = c + k - 2; if (j >= 0 && j < n) env[j] += w; });
    });
    const lo = Math.max(1, Math.floor(0.8 * targetBeatSec * rate));
    const hi = Math.ceil(1.25 * targetBeatSec * rate);
    const ac: number[] = [];
    for (let lag = lo - 1; lag <= hi + 1; lag++) {
        let sum = 0;
        for (let i = 0; i + lag < n; i++) sum += env[i] * env[i + lag];
        ac.push(sum);
    }
    let bestIdx = 1;
    for (let i = 1; i < ac.length - 1; i++) if (ac[i] > ac[bestIdx]) bestIdx = i;
    if (ac[bestIdx] <= 0) return null;
    const [y0, y1, y2] = [ac[bestIdx - 1], ac[bestIdx], ac[bestIdx + 1]];
    const denom = y0 - 2 * y1 + y2;
    const lag = lo - 1 + bestIdx + (denom !== 0 ? 0.5 * (y0 - y2) / denom : 0);
    return 60 / (lag / rate);
}

export interface ReturnResult {
    heard: boolean;
    offsetMs: number;           // negative = early (you sped up), positive = late (you slowed down)
    score: number;              // 0..10, one decimal
    silenceBpm: number | null;  // your tempo in the silence, if it could be measured
}

/**
 * Judges one return of the metronome. All times in the same clock as the onsets.
 * The strongest hit within ±0.45 beat of the Sam is taken as your Sam; the tempo measured in the
 * silence decides which way round a drift of more than half a beat went.
 */
export function judgeReturn(
    onsets: Onset[], offStart: number, returnAt: number, beatSec: number, targetBpm: number, baseline: number | null
): ReturnResult {
    const base = baseline ?? 0;
    const silenceBpm = estimateTempo(onsets, offStart + beatSec, returnAt - 0.05, beatSec);
    const near = onsets.filter(o => Math.abs(o.time - returnAt - base) <= 0.45 * beatSec);
    if (near.length === 0) return { heard: false, offsetMs: 0, score: 0, silenceBpm };

    const sam = near.reduce((a, b) => (b.strength > a.strength ? b : a));
    let offset = sam.time - returnAt - base;
    if (silenceBpm !== null) {
        // Faster than the target → ahead by this many beats when the metronome comes back
        const aheadBeats = ((returnAt - offStart) * (silenceBpm - targetBpm)) / 60;
        const predicted = -aheadBeats * beatSec;
        if (Math.abs(predicted) > 0.5 * beatSec) {
            let best = offset;
            for (let k = -4; k <= 4; k++) {
                const cand = offset + k * beatSec;
                if (Math.abs(cand - predicted) < Math.abs(best - predicted)) best = cand;
            }
            offset = best;
        }
    }
    const score = Math.round(Math.min(10, Math.max(0, 10 - (Math.abs(offset) / beatSec) * 40)) * 10) / 10;
    return { heard: true, offsetMs: Math.round(offset * 1000), score, silenceBpm };
}

export type ReturnVerdict = 'nailed' | 'close' | 'early' | 'late' | 'notHeard';

export function verdictFor(r: ReturnResult): ReturnVerdict {
    if (!r.heard) return 'notHeard';
    const ms = Math.abs(r.offsetMs);
    if (ms <= 30) return 'nailed';
    if (ms <= 80) return 'close';
    return r.offsetMs < 0 ? 'early' : 'late';
}
