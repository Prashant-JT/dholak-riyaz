/**
 * METRONOME ENGINE
 * High-precision metronome engine using the Web Audio API
 */

import { CONFIG } from '../core/config.js';

type AudioContextCtor = typeof AudioContext;

/**
 * Tempo range the engine accepts (CONFIG.METRONOME). A non-positive tempo would make
 * the scheduler loop forever, so every setBPM() is clamped to it.
 */
export const ENGINE_MIN_BPM = CONFIG.METRONOME.MIN_BPM;
export const ENGINE_MAX_BPM = CONFIG.METRONOME.MAX_BPM;

let sharedAudioContext: AudioContext | null = null;

function getSharedAudioContext(): AudioContext | null {
    if (!sharedAudioContext) {
        const Ctor: AudioContextCtor | undefined = window.AudioContext
            ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
        try {
            sharedAudioContext = Ctor ? new Ctor() : null;
        } catch {
            // Can be blocked before a user gesture (Safari): the metronome stays silent
            sharedAudioContext = null;
        }
    }
    return sharedAudioContext;
}

export class MetronomeEngine {
    private audioContext: AudioContext | null = null;
    private isPlaying: boolean = false;
    private currentBPM: number = CONFIG.METRONOME.DEFAULT_BPM;
    private nextNoteTime: number = 0.0;
    private timerID: number | null = null;
    private currentBeat: number = 0;
    private beatsPerMeasure: number = 6;
    private cycleCount: number = 0;
    private startTime: number = 0;
    private onBeatCallback: ((beat: number) => void) | null = null;
    private onCycleCallback: ((cycle: number) => void) | null = null;
    /**
     * Clicks are scheduled up to SCHEDULE_AHEAD_TIME before they sound. Callbacks are
     * queued with the audio time of their click and fired once that time is reached,
     * so the beat lights and cycle counter follow what the user hears.
     */
    private pendingNotes: Array<{ time: number; beat: number; cycle: number | null }> = [];
    private rafID: number | null = null;
    
    /**
     * Initialises the audio context. All engines share one context: a new engine is
     * created per session block, and iOS Safari caps the number of live AudioContexts.
     */
    private initAudioContext(): void {
        if (!this.audioContext) {
            this.audioContext = getSharedAudioContext();
        }
    }

    /**
     * Generates a metronome click using an oscillator
     * @param time - Exact playback time
     * @param isSam - Whether this is the first beat (Sam)
     */
    private playClick(time: number, isSam: boolean = false): void {
        if (!this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        // Sam sounds higher (1200 Hz) and louder
        // Normal beats sound at 800 Hz
        oscillator.frequency.value = isSam ? 1200 : CONFIG.METRONOME.CLICK_FREQUENCY;
        oscillator.type = 'sine';
        
        const volume = isSam ? CONFIG.METRONOME.CLICK_VOLUME * 1.3 : CONFIG.METRONOME.CLICK_VOLUME;
        gainNode.gain.setValueAtTime(volume, time);
        gainNode.gain.exponentialRampToValueAtTime(0.01, time + CONFIG.METRONOME.CLICK_DURATION);
        
        oscillator.start(time);
        oscillator.stop(time + CONFIG.METRONOME.CLICK_DURATION);
    }
    
    /**
     * Calculates the time of the next beat
     */
    private nextNote(): void {
        const secondsPerBeat = 60.0 / this.currentBPM;
        this.nextNoteTime += secondsPerBeat;
        
        // Increment beat counter
        this.currentBeat = (this.currentBeat + 1) % this.beatsPerMeasure;
        
        // Check if we completed a cycle
        if (this.currentBeat === 0) this.cycleCount++;
    }

    /** Queues the callbacks of the click about to be scheduled at `time`. */
    private queueNote(time: number, beat: number): void {
        // Sam after the first one closes a cycle; the count is already incremented in nextNote()
        const cycle = beat === 0 && time > this.startTime ? this.cycleCount : null;
        this.pendingNotes.push({ time, beat, cycle });
    }

    /** Fires the callbacks of every queued click whose time has come. */
    private flushNotes(): void {
        if (!this.audioContext) return;
        const now = this.audioContext.currentTime;
        while (this.pendingNotes.length > 0 && this.pendingNotes[0].time <= now) {
            const note = this.pendingNotes.shift()!;
            if (note.cycle !== null && this.onCycleCallback) this.onCycleCallback(note.cycle);
            if (this.onBeatCallback) this.onBeatCallback(note.beat);
        }
    }

    /** Smooth light updates while the tab is visible; the scheduler also flushes. */
    private animationLoop = (): void => {
        this.flushNotes();
        if (this.isPlaying && typeof requestAnimationFrame === 'function') {
            this.rafID = requestAnimationFrame(this.animationLoop);
        }
    };
    
    /**
     * High-precision scheduler
     */
    private scheduler(): void {
        if (!this.audioContext) return;
        
        while (this.nextNoteTime < this.audioContext.currentTime + CONFIG.METRONOME.SCHEDULE_AHEAD_TIME) {
            // Check if current beat is Sam (beat 0)
            const isSam = this.currentBeat === 0;
            this.queueNote(this.nextNoteTime, this.currentBeat);
            this.playClick(this.nextNoteTime, isSam);
            this.nextNote();
        }
        this.flushNotes();
    }
    
    /**
     * Set callback for beat notifications
     * @param callback - Function to call on each beat
     */
    public onBeat(callback: (beat: number) => void): void {
        this.onBeatCallback = callback;
    }
    
    /**
     * Set callback for cycle completion notifications
     * @param callback - Function to call on each cycle completion
     */
    public onCycle(callback: (cycle: number) => void): void {
        this.onCycleCallback = callback;
    }
    
    /**
     * Set beats per measure
     * @param beats - Number of beats per measure
     */
    public setBeatsPerMeasure(beats: number): void {
        this.beatsPerMeasure = beats;
        this.currentBeat = 0;
    }
    
    
    /**
     * Reset cycle counter
     */
    public resetCycles(): void {
        this.cycleCount = 0;
    }
    
    
    /**
     * Starts the metronome
     */
    public start(): void {
        this.initAudioContext();
        this.isPlaying = true;
        this.currentBeat = 0;
        
        if (this.audioContext) {
            // The shared context can be suspended (mobile background, autoplay policy)
            if (this.audioContext.state !== 'running') void this.audioContext.resume();
            this.nextNoteTime = this.audioContext.currentTime;
            this.startTime = this.nextNoteTime;
            this.pendingNotes = [];

            // Play the first click immediately
            this.queueNote(this.nextNoteTime, this.currentBeat);
            this.playClick(this.nextNoteTime, true); // First beat is always Sam
            this.nextNote();
            this.flushNotes();
        }
        
        this.timerID = window.setInterval(() => this.scheduler(), CONFIG.METRONOME.LOOKAHEAD);
        this.animationLoop();
    }
    
    /**
     * Stops the metronome
     */
    public stop(): void {
        this.isPlaying = false;
        if (this.timerID !== null) {
            clearInterval(this.timerID);
            this.timerID = null;
        }
        if (this.rafID !== null && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(this.rafID);
            this.rafID = null;
        }
        this.pendingNotes = [];
        this.currentBeat = 0;
    }
    
    /**
     * Updates the BPM
     * @param bpm - New BPM value
     */
    public setBPM(bpm: number): void {
        if (!Number.isFinite(bpm)) return;
        this.currentBPM = Math.min(ENGINE_MAX_BPM, Math.max(ENGINE_MIN_BPM, Math.round(bpm)));
    }

    /** Current tempo after clamping. */
    public getBPM(): number {
        return this.currentBPM;
    }
    
    /**
     * Returns the current playing state
     * @returns Whether the metronome is playing
     */
    public getPlayingState(): boolean {
        return this.isPlaying;
    }
}

