/**
 * MINI GAMES — Metrónomo fantasma
 * The metronome plays, goes silent while you keep playing (theka, pickups, anything), and comes back on a Sam:
 * the microphone hears whether you are still in tempo. Settings → countdown/play → result per round. Nothing is saved.
 */

import { createElement } from '../../core/utils.js';
import { t } from '../../i18n/index.js';
import { TAALS } from '../../data/taals/index.js';
import { ACTIVE_TAAL_IDS } from '../../data/taals/lookup.js';
import { CONFIG } from '../../core/config.js';
import { keepScreenOn, releaseScreen } from '../../core/wakeLock.js';
import {
    buildPlan, clickTimes, phaseAt, baselineOffset, judgeReturn, verdictFor, OnsetDetector,
    type GhostPlan, type GhostSettings, type Onset, type ReturnResult,
} from './ghostEngine.js';

const LEAD_IN = 1.5;                 // s of silence before the first click
const ON_CHOICES = [10, 20, 30, 45, 60];
const OFF_CHOICES = [10, 20, 30, 45, 60, 90, 120];
const ROUND_CHOICES = [1, 2, 3, 4, 5];
const WAKE_OWNER = 'ghost';

type AudioCtor = typeof AudioContext;

interface Running {
    ctx: AudioContext;
    stream: MediaStream;
    source: MediaStreamAudioSourceNode;
    processor: ScriptProcessorNode;
    sink: GainNode;
    detector: OnsetDetector;
    onsets: Onset[];
    plan: GhostPlan;
    settings: GhostSettings;
    t0: number;                      // audio time of the first click
    results: ReturnResult[];
    raf: number | null;
}

export class GhostGame {
    private settings: GhostSettings = { bpm: CONFIG.METRONOME.DEFAULT_BPM, beats: 8, onSecs: 30, offSecs: 60, rounds: 3 };
    private taalId = 'keherwa';
    private run: Running | null = null;

    constructor(private readonly body: HTMLElement, private readonly onExit: () => void) {}

    public start(): void {
        this.renderSetup();
    }

    /** Stops audio, microphone and timers. Safe to call twice. */
    public stop(): void {
        const r = this.run;
        if (!r) return;
        this.run = null;
        if (r.raf !== null) cancelAnimationFrame(r.raf);
        r.processor.onaudioprocess = null;
        r.source.disconnect();
        r.processor.disconnect();
        r.sink.disconnect();
        r.stream.getTracks().forEach(track => track.stop());
        void r.ctx.close().catch(() => { /* already closed */ });
        void releaseScreen(WAKE_OWNER);
    }

    // ── Setup ─────────────────────────────────────────────────────────────────

    private renderSetup(error = ''): void {
        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-setup' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.ghostOverline')));
        card.appendChild(createElement('h3', { className: 'quiz-logo' }, t('games.ghostTitle')));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' }, t('games.ghostIntro')));

        const form = createElement('div', { className: 'ghost-form' });
        const bpm = createElement('input', {
            id: 'ghostBpm', type: 'number', inputmode: 'numeric', min: String(CONFIG.METRONOME.MIN_BPM), max: '240',
            value: String(this.settings.bpm),
        }) as HTMLInputElement;
        form.appendChild(this.field('ghostBpm', t('games.ghostBpm'), bpm));

        const taal = createElement('select', { id: 'ghostTaal' }) as HTMLSelectElement;
        ACTIVE_TAAL_IDS.forEach(id => taal.appendChild(createElement('option', { value: id }, `${TAALS[id].name} · ${TAALS[id].beats}`)));
        taal.value = this.taalId;
        form.appendChild(this.field('ghostTaal', t('games.ghostTaal'), taal));

        const on = this.secondsSelect('ghostOn', ON_CHOICES, this.settings.onSecs);
        form.appendChild(this.field('ghostOn', t('games.ghostOn'), on));
        const off = this.secondsSelect('ghostOff', OFF_CHOICES, this.settings.offSecs);
        form.appendChild(this.field('ghostOff', t('games.ghostOff'), off));
        const rounds = createElement('select', { id: 'ghostRounds' }) as HTMLSelectElement;
        ROUND_CHOICES.forEach(n => rounds.appendChild(createElement('option', { value: String(n) }, String(n))));
        rounds.value = String(this.settings.rounds);
        form.appendChild(this.field('ghostRounds', t('games.ghostRounds'), rounds));
        card.appendChild(form);

        const summary = createElement('p', { className: 'quiz-note' });
        const read = (): GhostSettings => ({
            bpm: Math.min(240, Math.max(CONFIG.METRONOME.MIN_BPM, Number(bpm.value) || this.settings.bpm)),
            beats: TAALS[taal.value]?.beats ?? 8,
            onSecs: Number(on.value), offSecs: Number(off.value), rounds: Number(rounds.value),
        });
        const update = () => {
            const s = read();
            const plan = buildPlan(s);
            summary.textContent = t('games.ghostSummary', plan.onCycles, plan.offCycles, Math.round(plan.endAt / 60 * 10) / 10);
        };
        [bpm, taal, on, off, rounds].forEach(el => el.addEventListener('input', update));
        update();
        card.appendChild(summary);
        card.appendChild(createElement('p', { className: 'quiz-note' }, t('games.ghostMicNote')));

        const err = createElement('p', { className: 'quiz-setup__error', role: 'alert' }, error);
        const startBtn = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.startBtn'));
        startBtn.addEventListener('click', () => {
            this.settings = read();
            this.taalId = taal.value;
            void this.begin(startBtn);
        });
        card.appendChild(startBtn);
        card.appendChild(err);
        card.appendChild(this.backButton());
        this.body.appendChild(card);
    }

    private field(id: string, label: string, control: HTMLElement): HTMLElement {
        const wrap = createElement('div', { className: 'ghost-field' });
        wrap.appendChild(createElement('label', { className: 'quiz-setup__label', for: id }, label));
        wrap.appendChild(control);
        return wrap;
    }

    private secondsSelect(id: string, choices: number[], value: number): HTMLSelectElement {
        const sel = createElement('select', { id }) as HTMLSelectElement;
        choices.forEach(n => sel.appendChild(createElement('option', { value: String(n) },
            n < 60 ? t('games.secs', n) : t('games.mins', n / 60))));
        sel.value = String(value);
        return sel;
    }

    private backButton(): HTMLElement {
        const back = createElement('button', { type: 'button', className: 'quiz-back' }, t('games.backToGames'));
        back.addEventListener('click', () => { this.stop(); this.onExit(); });
        return back;
    }

    // ── Run ───────────────────────────────────────────────────────────────────

    private async begin(startBtn: HTMLElement): Promise<void> {
        startBtn.setAttribute('disabled', 'true');
        const Ctor: AudioCtor | undefined = window.AudioContext
            ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
        if (!Ctor || !navigator.mediaDevices?.getUserMedia) { this.renderSetup(t('games.ghostNoAudio')); return; }

        // Created on the tap so iOS lets it play
        const ctx = new Ctor();
        void ctx.resume().catch(() => { /* resumed again below */ });
        let stream: MediaStream;
        try {
            // Raw signal: echo cancellation would remove the dholak along with the click
            stream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false,
            });
        } catch {
            void ctx.close();
            this.renderSetup(t('games.ghostNoMic'));
            return;
        }
        if (!this.body.isConnected) { stream.getTracks().forEach(tr => tr.stop()); void ctx.close(); return; }
        await ctx.resume().catch(() => { /* best effort */ });

        const source = ctx.createMediaStreamSource(stream);
        const processor = ctx.createScriptProcessor(1024, 1, 1);
        const sink = ctx.createGain();
        sink.gain.value = 0;                         // the processor must reach the output to run; keep it silent
        source.connect(processor);
        processor.connect(sink);
        sink.connect(ctx.destination);

        const plan = buildPlan(this.settings);
        const t0 = ctx.currentTime + LEAD_IN;
        const run: Running = {
            ctx, stream, source, processor, sink, detector: new OnsetDetector(ctx.sampleRate),
            onsets: [], plan, settings: this.settings, t0, results: [], raf: null,
        };
        this.run = run;
        processor.onaudioprocess = (e: AudioProcessingEvent) => {
            // playbackTime is when this block plays; the input it holds was captured one buffer earlier
            const start = e.playbackTime - e.inputBuffer.duration - t0;
            run.onsets.push(...run.detector.push(e.inputBuffer.getChannelData(0), start));
        };

        clickTimes(plan, this.settings.beats).forEach(c => this.click(ctx, t0 + c.time, c.beat === 0));
        void keepScreenOn(WAKE_OWNER);
        this.renderPlaying();
    }

    /** Same voice as the app metronome: a short sine beep, higher and louder on the Sam. */
    private click(ctx: AudioContext, when: number, sam: boolean): void {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = sam ? 1200 : CONFIG.METRONOME.CLICK_FREQUENCY;
        const volume = sam ? CONFIG.METRONOME.CLICK_VOLUME * 1.6 : CONFIG.METRONOME.CLICK_VOLUME;
        gain.gain.setValueAtTime(volume, when);
        gain.gain.exponentialRampToValueAtTime(0.01, when + CONFIG.METRONOME.CLICK_DURATION);
        osc.start(when);
        osc.stop(when + CONFIG.METRONOME.CLICK_DURATION);
    }

    private renderPlaying(): void {
        const r = this.run;
        if (!r) return;
        this.body.innerHTML = '';
        const stage = createElement('div', { className: 'ghost-play' });
        const status = createElement('p', { className: 'quiz-kind ghost-status' });
        const big = createElement('p', { className: 'ghost-big' });
        const beats = createElement('div', { className: 'ghost-beats', 'aria-hidden': 'true' });
        for (let b = 0; b < r.settings.beats; b++) {
            beats.appendChild(createElement('span', { className: `ghost-beat${b === 0 ? ' ghost-beat--sam' : ''}` }));
        }
        const bar = createElement('progress', { className: 'ghost-bar', max: '100', value: '0', 'aria-label': t('games.ghostOff') }) as HTMLProgressElement;
        const log = createElement('div', { className: 'ghost-log', 'aria-live': 'polite' });
        const stopBtn = createElement('button', { type: 'button', className: 'quiz-answer quiz-answer--small' }, t('games.ghostStop'));
        stopBtn.addEventListener('click', () => this.finish());

        stage.appendChild(status);
        stage.appendChild(big);
        stage.appendChild(beats);
        stage.appendChild(bar);
        stage.appendChild(log);
        stage.appendChild(stopBtn);
        this.body.appendChild(stage);

        const beatEls = Array.from(beats.children) as HTMLElement[];
        const judged = new Set<number>();
        const tick = () => {
            if (this.run !== r) return;
            const now = r.ctx.currentTime - r.t0;
            const ph = phaseAt(r.plan, r.settings.beats, now);
            const rounds = r.plan.rounds.length;

            if (ph.kind === 'before') {
                status.textContent = t('games.ghostGetReady');
                big.textContent = String(Math.ceil(-now));
            } else if (ph.kind === 'on') {
                status.textContent = ph.round < rounds ? t('games.ghostRoundOn', ph.round + 1, rounds) : t('games.ghostLastCycle');
                big.textContent = t('games.ghostPlayAlong');
            } else if (ph.kind === 'off') {
                status.textContent = t('games.ghostRoundOff', ph.round + 1, rounds);
                const left = Math.max(0, Math.ceil(r.plan.rounds[ph.round].returnAt - now));
                big.textContent = t('games.ghostKeepGoing', left);
            }
            stage.classList.toggle('is-silent', ph.kind === 'off');
            beatEls.forEach((el, b) => el.classList.toggle('is-on', ph.kind === 'on' && b === ph.beat));
            bar.value = Math.round(ph.progress * 100);

            // Judge each return one beat after it, once the Sam has been heard
            r.plan.rounds.forEach((round, i) => {
                if (judged.has(i) || now < round.returnAt + r.plan.beatSec) return;
                judged.add(i);
                const res = this.judge(i);
                r.results[i] = res;
                log.appendChild(this.resultLine(i, res));
            });

            if (ph.kind === 'done') { this.finish(); return; }
            r.raf = requestAnimationFrame(tick);
        };
        r.raf = requestAnimationFrame(tick);
    }

    private judge(i: number): ReturnResult {
        const r = this.run;
        if (!r) return { heard: false, offsetMs: 0, score: 0, silenceBpm: null };
        const round = r.plan.rounds[i];
        const clicks = clickTimes(r.plan, r.settings.beats).map(c => c.time)
            .filter(c => c >= round.onStart && c < round.offStart);
        const baseline = baselineOffset(r.onsets, clicks, r.plan.beatSec);
        return judgeReturn(r.onsets, round.offStart, round.returnAt, r.plan.beatSec, r.settings.bpm, baseline);
    }

    private resultLine(i: number, res: ReturnResult): HTMLElement {
        const v = verdictFor(res);
        const line = createElement('div', { className: `ghost-result ghost-result--${v}` });
        line.appendChild(createElement('span', { className: 'ghost-result__round' }, t('games.ghostRound', i + 1)));
        line.appendChild(createElement('span', { className: 'ghost-result__verdict' }, t(`games.ghostVerdict.${v}`)));
        const detail = res.heard
            ? `${res.offsetMs > 0 ? '+' : ''}${res.offsetMs} ms${res.silenceBpm !== null ? ` · ${t('games.ghostYourTempo', Math.round(res.silenceBpm))}` : ''}`
            : t('games.ghostNotHeardHint');
        line.appendChild(createElement('span', { className: 'ghost-result__detail' }, detail));
        line.appendChild(createElement('span', { className: 'ghost-result__score' }, res.heard ? `${res.score.toFixed(1)}/10` : '—'));
        return line;
    }

    // ── Result ────────────────────────────────────────────────────────────────

    private finish(): void {
        const r = this.run;
        if (!r) return;
        const results = r.results.filter(Boolean);
        const settings = r.settings;
        this.stop();

        this.body.innerHTML = '';
        const card = createElement('div', { className: 'quiz-end' });
        card.appendChild(createElement('p', { className: 'quiz-logo__over' }, t('games.ghostTitle')));
        const heard = results.filter(x => x.heard);
        const avg = heard.length > 0 ? heard.reduce((a, b) => a + b.score, 0) / results.length : 0;
        card.appendChild(createElement('h3', { className: 'quiz-logo' },
            results.length === 0 ? t('games.ghostNoRounds') : t('games.ghostFinal', avg.toFixed(1))));
        card.appendChild(createElement('p', { className: 'quiz-setup__intro' },
            t('games.ghostFinalSub', settings.bpm, settings.offSecs < 60 ? t('games.secs', settings.offSecs) : t('games.mins', settings.offSecs / 60))));
        const log = createElement('div', { className: 'ghost-log' });
        results.forEach((res, i) => log.appendChild(this.resultLine(i, res)));
        card.appendChild(log);

        const again = createElement('button', { type: 'button', className: 'quiz-answer quiz-start' }, t('games.playAgain'));
        again.addEventListener('click', () => this.renderSetup());
        card.appendChild(again);
        card.appendChild(this.backButton());
        this.body.appendChild(card);
    }
}
