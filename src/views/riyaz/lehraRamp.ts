/**
 * LEHRA SPEED RAMP — warm-up block (step 2)
 * Plays the lehra through the YouTube IFrame API and raises its speed by one
 * step every N minutes of playback (e.g. x0.8 → x1.4, +0.1 every 2 min).
 * Each change sounds a double beep and flashes the speed, so the player knows
 * the tempo moved. Settings live in localStorage; nothing is saved to Supabase.
 */

import { createElement } from '../../core/utils.js';
import { t } from '../../i18n/index.js';
import { formatTime } from './formatTime.js';

// ── YouTube IFrame API (minimal typing) ──────────────────────────────────────

interface YTPlayer {
    setPlaybackRate(rate: number): void;
    getPlaybackRate(): number;
    getPlayerState(): number;
}

interface YTPlayerOptions {
    events?: { onReady?: () => void };
}

interface YTNamespace {
    Player: new (el: HTMLIFrameElement, opts: YTPlayerOptions) => YTPlayer;
}

declare global {
    interface Window {
        YT?: YTNamespace;
        onYouTubeIframeAPIReady?: () => void;
    }
}

const YT_PLAYING = 1;
let apiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeApi(): Promise<YTNamespace> {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (!apiPromise) {
        apiPromise = new Promise(resolve => {
            const previous = window.onYouTubeIframeAPIReady;
            window.onYouTubeIframeAPIReady = () => {
                previous?.();
                if (window.YT) resolve(window.YT);
            };
            document.head.appendChild(createElement('script', { src: 'https://www.youtube.com/iframe_api' }));
        });
    }
    return apiPromise;
}

// ── Ramp maths (pure) ────────────────────────────────────────────────────────

export interface RampSettings {
    startRate: number;      // e.g. 1
    maxRate: number;        // e.g. 1.4
    stepRate: number;       // e.g. 0.1
    intervalMin: number;    // minutes of playback between steps
}

/** Speeds offered for "from" and "to" (YouTube accepts 0.25–2). */
export const RATE_OPTIONS      = [0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.2, 1.25, 1.3, 1.4, 1.5, 1.6, 1.7, 1.75, 1.8, 1.9, 2];
export const STEP_RATE_OPTIONS = [0.05, 0.1, 0.25];
export const INTERVAL_OPTIONS  = [1, 2, 3, 4, 5, 10];
export const DEFAULT_RAMP: RampSettings = { startRate: 1, maxRate: 1.4, stepRate: 0.1, intervalMin: 2 };

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Speed after `playedSecs` seconds of playback, capped at the maximum. */
export function rampRateAt(playedSecs: number, s: RampSettings): number {
    const steps = Math.floor(playedSecs / (s.intervalMin * 60));
    return Math.min(s.maxRate, round2(s.startRate + steps * s.stepRate));
}

/** Seconds until the next step, or null once the maximum is reached. */
export function secsToNextStep(playedSecs: number, s: RampSettings): number | null {
    if (rampRateAt(playedSecs, s) >= s.maxRate) return null;
    const interval = s.intervalMin * 60;
    return interval - (playedSecs % interval);
}

// ── Settings persistence ─────────────────────────────────────────────────────

const LS_KEY = 'dholak_lehra_ramp';

export function loadRampSettings(): RampSettings {
    try {
        const raw = JSON.parse(localStorage.getItem(LS_KEY) ?? 'null') as Partial<RampSettings> | null;
        if (!raw) return { ...DEFAULT_RAMP };
        const startRate = RATE_OPTIONS.includes(Number(raw.startRate)) ? Number(raw.startRate) : DEFAULT_RAMP.startRate;
        const maxRate   = RATE_OPTIONS.includes(Number(raw.maxRate)) && Number(raw.maxRate) > startRate ? Number(raw.maxRate) : null;
        if (maxRate === null) return { ...DEFAULT_RAMP };
        return {
            startRate,
            maxRate,
            stepRate:    STEP_RATE_OPTIONS.includes(Number(raw.stepRate)) ? Number(raw.stepRate) : DEFAULT_RAMP.stepRate,
            intervalMin: INTERVAL_OPTIONS.includes(Number(raw.intervalMin)) ? Number(raw.intervalMin) : DEFAULT_RAMP.intervalMin,
        };
    } catch {
        return { ...DEFAULT_RAMP };
    }
}

function saveRampSettings(s: RampSettings): void {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
}

// ── Beep (plain <audio>, no AudioContext — it can disturb the video's sound) ──

let beepUrl: string | null = null;

/** Double 1.5 kHz beep as a WAV blob URL, built once. */
function getBeepUrl(): string {
    if (beepUrl) return beepUrl;
    const rate = 22050;
    const n = Math.floor(rate * 0.32);
    const buf = new DataView(new ArrayBuffer(44 + n * 2));
    const ascii = (off: number, s: string): void => { [...s].forEach((c, i) => buf.setUint8(off + i, c.charCodeAt(0))); };
    ascii(0, 'RIFF'); buf.setUint32(4, 36 + n * 2, true); ascii(8, 'WAVEfmt ');
    buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true);
    buf.setUint32(24, rate, true); buf.setUint32(28, rate * 2, true);
    buf.setUint16(32, 2, true); buf.setUint16(34, 16, true);
    ascii(36, 'data'); buf.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) {
        const time = i / rate;
        const on = time < 0.12 || (time >= 0.18 && time < 0.30);
        buf.setInt16(44 + i * 2, on ? Math.round(0.5 * 32767 * Math.sin(2 * Math.PI * 1500 * time)) : 0, true);
    }
    beepUrl = URL.createObjectURL(new Blob([buf.buffer], { type: 'audio/wav' }));
    return beepUrl;
}

// ── Lifecycle ────────────────────────────────────────────────────────────────

let activeStop: (() => void) | null = null;

/** Stops the ramp of the block on screen (called when step 2 re-renders or the view is left). */
export function releaseLehraRamp(): void {
    activeStop?.();
    activeStop = null;
}

// ── UI ───────────────────────────────────────────────────────────────────────

const rateLabel = (r: number): string => `x${round2(r)}`;

function numberSelect(label: string, options: number[], value: number, format: (n: number) => string): { field: HTMLElement; select: HTMLSelectElement } {
    const field = createElement('div', { className: 'session-form-field' });
    field.appendChild(createElement('label', {}, label));
    const select = createElement('select', { className: 'w-full' }) as HTMLSelectElement;
    options.forEach(o => {
        const opt = createElement('option', { value: String(o) }, format(o)) as HTMLOptionElement;
        if (o === value) opt.selected = true;
        select.appendChild(opt);
    });
    field.appendChild(select);
    return { field, select };
}

/**
 * Lehra video + speed ramp controls. `embedUrl` must be a youtube.com/embed URL;
 * anything else gets the plain video without the ramp.
 */
export function renderLehraRamp(embedUrl: string): HTMLElement {
    releaseLehraRamp();
    const root = createElement('div', { className: 'lehra-ramp' });
    const isYouTube = /^https:\/\/www\.youtube\.com\/embed\/[\w-]+$/.test(embedUrl);
    const src = isYouTube
        ? `${embedUrl}?enablejsapi=1&playsinline=1&origin=${encodeURIComponent(location.origin)}`
        : embedUrl;
    const iframe = createElement('iframe', {
        className: 'lehra-ramp__video', src, allowfullscreen: 'true',
        allow: 'autoplay; encrypted-media; picture-in-picture',
    }) as HTMLIFrameElement;
    root.appendChild(iframe);
    if (!isYouTube) return root;

    let settings = loadRampSettings();
    const panel = createElement('div', { className: 'lehra-ramp__panel' });
    panel.appendChild(createElement('p', { className: 'lehra-ramp__title' }, t('step2.rampTitle')));

    const fields = createElement('div', { className: 'lehra-ramp__fields' });
    const startSel = numberSelect(t('step2.rampFrom'), RATE_OPTIONS.slice(0, -1), settings.startRate, rateLabel);
    const maxSel   = numberSelect(t('step2.rampMax'), RATE_OPTIONS.slice(1), settings.maxRate, rateLabel);
    const everySel = numberSelect(t('step2.rampEvery'), INTERVAL_OPTIONS, settings.intervalMin, n => t('step2.rampMinutes', n));
    const stepSel = numberSelect(t('step2.rampStep'), STEP_RATE_OPTIONS, settings.stepRate, n => `+${n}`);
    [startSel, maxSel, everySel, stepSel].forEach(s => fields.appendChild(s.field));
    panel.appendChild(fields);

    const speed = createElement('div', { className: 'lehra-ramp__speed mono-font' }, rateLabel(settings.startRate));
    const status = createElement('p', { className: 'text-muted text-sm lehra-ramp__status' }, t('step2.rampIdle'));
    const warning = createElement('p', { className: 'text-sm lehra-ramp__warning' });
    warning.hidden = true;
    const toggle = createElement('button', { className: 'btn-secondary lehra-ramp__toggle' }, t('step2.rampStart')) as HTMLButtonElement;
    toggle.disabled = true;
    [speed, status, warning, toggle].forEach(el => panel.appendChild(el));
    root.appendChild(panel);

    const beep = new Audio();
    let player: YTPlayer | null = null;
    let interval: number | null = null;
    let played = 0;
    let currentRate = 1;

    const applyRate = (rate: number, signal: boolean): void => {
        currentRate = rate;
        player?.setPlaybackRate(rate);
        speed.textContent = rateLabel(rate);
        if (signal) {
            beep.src = getBeepUrl();
            beep.currentTime = 0;
            void beep.play().catch(() => { /* blocked before a user gesture: the flash still shows */ });
            speed.classList.remove('is-flash');
            void speed.offsetWidth;
            speed.classList.add('is-flash');
        }
        // YouTube only takes the speeds the video offers: say so if it rounded ours
        window.setTimeout(() => {
            const real = player?.getPlaybackRate() ?? rate;
            warning.hidden = Math.abs(real - rate) < 0.01;
            warning.textContent = t('step2.rampRejected', rateLabel(rate), rateLabel(real));
        }, 800);
    };

    const refreshStatus = (): void => {
        if (interval === null) { status.textContent = t('step2.rampIdle'); return; }
        const next = secsToNextStep(played, settings);
        status.textContent = next === null ? t('step2.rampAtMax') : t('step2.rampNext', formatTime(next));
    };

    const stop = (): void => {
        if (interval !== null) clearInterval(interval);
        interval = null;
        played = 0;
        toggle.textContent = t('step2.rampStart');
        [startSel, maxSel, everySel, stepSel].forEach(s => { s.select.disabled = false; });
        if (currentRate !== 1) applyRate(1, false);
        speed.textContent = rateLabel(settings.startRate);
        refreshStatus();
    };

    const start = (): void => {
        played = 0;
        toggle.textContent = t('step2.rampStop');
        [startSel, maxSel, everySel, stepSel].forEach(s => { s.select.disabled = true; });
        applyRate(settings.startRate, true);   // the beep on tap also unlocks audio on iOS
        interval = window.setInterval(() => {
            if (!root.isConnected) { releaseLehraRamp(); return; }
            // Only playback time counts: pausing the lehra pauses the ramp
            if (player?.getPlayerState() !== YT_PLAYING) return;
            played++;
            const rate = rampRateAt(played, settings);
            if (rate !== currentRate) applyRate(rate, true);
            refreshStatus();
        }, 1000);
        refreshStatus();
    };

    [startSel, maxSel, everySel, stepSel].forEach(s => s.select.addEventListener('change', () => {
        // "From" must stay below "to": move the other one when they cross
        if (Number(startSel.select.value) >= Number(maxSel.select.value)) {
            if (s === startSel) maxSel.select.value = String(RATE_OPTIONS[RATE_OPTIONS.indexOf(Number(startSel.select.value)) + 1]);
            else startSel.select.value = String(RATE_OPTIONS[RATE_OPTIONS.indexOf(Number(maxSel.select.value)) - 1]);
        }
        settings = {
            startRate: Number(startSel.select.value),
            maxRate: Number(maxSel.select.value),
            stepRate: Number(stepSel.select.value),
            intervalMin: Number(everySel.select.value),
        };
        saveRampSettings(settings);
        speed.textContent = rateLabel(settings.startRate);
    }));
    toggle.addEventListener('click', () => (interval === null ? start() : stop()));

    activeStop = () => { if (interval !== null) clearInterval(interval); interval = null; };

    // The API needs the iframe in the document: wait until step 2 has mounted it
    const attach = (YT: YTNamespace, tries: number): void => {
        if (iframe.isConnected) {
            player = new YT.Player(iframe, { events: { onReady: () => { toggle.disabled = false; } } });
        } else if (tries > 0) {
            window.setTimeout(() => attach(YT, tries - 1), 100);
        }
    };
    void loadYouTubeApi().then(YT => attach(YT, 20));

    return root;
}
