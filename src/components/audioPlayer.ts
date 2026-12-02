/**
 * AUDIO PLAYER
 * Phone-friendly player for recording takes, replacing the browser's native controls:
 *
 *   ( ↺5  ▶  5↻   0:37 ━━━━●────────── 1:36   1× )
 *
 * One slim pill like the native player: icon buttons without borders, a thin track,
 * orange only for the progress. In a narrow container the track takes its own row.
 *
 * The native scrubber is a few pixels tall on a phone, and its menu has no skip.
 * The <audio> element is kept (hidden) inside the player, so everything that
 * already drives it — review comments that jump to a second, the "📍 at 0:37"
 * chip — keeps working unchanged.
 */

import { createElement } from '../core/utils.js';
import { t } from '../i18n/index.js';

export const SKIP_SECS = 5;
/** Speeds offered by the speed button, in tap order (slow listening for practice first). */
export const PLAYBACK_RATES = [1, 0.75, 0.5, 1.25, 1.5];

/** All mounted players, so starting one take pauses the others. */
const players = new Set<HTMLAudioElement>();

/** m:ss, or h:mm:ss for very long takes. */
function fmt(secs: number): string {
    if (!Number.isFinite(secs) || secs < 0) return '0:00';
    const s = Math.floor(secs % 60).toString().padStart(2, '0');
    const m = Math.floor(secs / 60) % 60;
    const h = Math.floor(secs / 3600);
    return h > 0 ? `${h}:${m.toString().padStart(2, '0')}:${s}` : `${m}:${s}`;
}

function rateLabel(rate: number): string {
    return `${rate}×`;
}

/** Runs `fn` once the take's length is known (preload="none" loads nothing until asked). */
function whenReady(audio: HTMLAudioElement, fn: () => void): void {
    if (audio.readyState > 0) { fn(); return; }
    audio.addEventListener('loadedmetadata', fn, { once: true });
    audio.load();
}

/**
 * Wraps `audio` in the custom player and hides its native controls.
 * Calling it twice on the same element returns the existing player.
 */
export function enhanceAudio(audio: HTMLAudioElement): HTMLElement {
    const existing = audio.closest<HTMLElement>('.audio-player');
    if (existing) return existing;

    const player = createElement('div', { className: 'audio-player' });
    audio.replaceWith(player);
    audio.controls = false;
    audio.classList.add('audio-player__media');
    player.appendChild(audio);
    players.add(audio);

    // ── Skip / play / skip ──
    const controls = createElement('div', { className: 'audio-player__controls' });

    const button = (cls: string, label: string, text: string): HTMLButtonElement =>
        createElement('button', { type: 'button', className: cls, 'aria-label': label, title: label }, text) as HTMLButtonElement;

    const back = button('audio-player__skip audio-player__skip--back', t('app.skipBack', SKIP_SECS), `↺${SKIP_SECS}`);
    const play = button('audio-player__play', t('app.playerPlay'), '▶');
    const fwd  = button('audio-player__skip audio-player__skip--fwd', t('app.skipForward', SKIP_SECS), `${SKIP_SECS}↻`);
    controls.appendChild(back);
    controls.appendChild(play);
    controls.appendChild(fwd);
    player.appendChild(controls);

    // ── Elapsed · seek bar · total ──
    const timeline = createElement('div', { className: 'audio-player__timeline' });
    const time  = createElement('span', { className: 'audio-player__time' }, '0:00');
    const total = createElement('span', { className: 'audio-player__time audio-player__time--total' }, '0:00');
    // Tall touch target; the visible track is thin
    const seek = createElement('input', {
        type: 'range', className: 'audio-player__seek', min: '0', max: '0', step: '0.1', value: '0',
        'aria-label': t('app.playerSeek'),
    }) as HTMLInputElement;
    timeline.appendChild(time);
    timeline.appendChild(seek);
    timeline.appendChild(total);
    player.appendChild(timeline);

    // ── Speed ──
    const speed = button('audio-player__speed', t('app.playerSpeed', rateLabel(1)), rateLabel(1));
    player.appendChild(speed);

    // ── State → UI ──
    let dragging = false;
    const duration = (): number => (Number.isFinite(audio.duration) ? audio.duration : 0);
    const paintTime = (): void => {
        const d = duration();
        time.textContent  = fmt(audio.currentTime);
        total.textContent = d > 0 ? fmt(d) : '–:––';
        if (!dragging) seek.value = String(Math.floor(audio.currentTime));
        // Filled part of the track (styled with a CSS variable)
        const pct = d > 0 ? Math.min(100, (audio.currentTime / d) * 100) : 0;
        seek.style.setProperty('--audio-progress', `${pct}%`);
    };
    const paintDuration = (): void => {
        seek.max = String(Math.floor(duration()));
        paintTime();
    };
    const paintPlay = (): void => {
        const playing = !audio.paused;
        play.textContent = playing ? '❚❚' : '▶';
        play.setAttribute('aria-label', playing ? t('app.playerPause') : t('app.playerPlay'));
        play.title = play.getAttribute('aria-label') ?? '';
        player.classList.toggle('is-playing', playing);
    };

    audio.addEventListener('timeupdate', paintTime);
    audio.addEventListener('loadedmetadata', paintDuration);
    audio.addEventListener('durationchange', paintDuration);
    audio.addEventListener('play', paintPlay);
    audio.addEventListener('pause', paintPlay);
    audio.addEventListener('ended', paintPlay);

    // ── UI → audio ──
    play.addEventListener('click', () => {
        if (audio.paused) {
            players.forEach(other => { if (other !== audio && !other.paused) other.pause(); });
            void audio.play().catch(() => { /* blocked or failed: the button stays on ▶ */ });
        } else {
            audio.pause();
        }
    });

    const skip = (delta: number): void => whenReady(audio, () => {
        const end = duration() > 0 ? duration() : Infinity;
        audio.currentTime = Math.min(end, Math.max(0, audio.currentTime + delta));
    });
    back.addEventListener('click', () => skip(-SKIP_SECS));
    fwd.addEventListener('click', () => skip(SKIP_SECS));

    seek.addEventListener('pointerdown', () => { dragging = true; });
    seek.addEventListener('input', () => {
        const target = Number(seek.value);
        whenReady(audio, () => { audio.currentTime = target; });
    });
    const endDrag = (): void => { dragging = false; };
    seek.addEventListener('change', endDrag);
    seek.addEventListener('pointerup', endDrag);
    seek.addEventListener('pointercancel', endDrag);

    let rateIdx = 0;
    speed.addEventListener('click', () => {
        rateIdx = (rateIdx + 1) % PLAYBACK_RATES.length;
        const rate = PLAYBACK_RATES[rateIdx];
        audio.playbackRate = rate;
        speed.textContent = rateLabel(rate);
        speed.setAttribute('aria-label', t('app.playerSpeed', rateLabel(rate)));
        speed.title = speed.getAttribute('aria-label') ?? '';
        speed.classList.toggle('is-active', rate !== 1);
    });

    // Unplayable source (empty or damaged file): say so instead of a silent player
    audio.addEventListener('error', () => {
        if (player.classList.contains('is-error')) return;
        player.classList.add('is-error');
        [back, play, fwd, speed].forEach(b => { b.disabled = true; });
        seek.disabled = true;
        player.appendChild(createElement('span', { className: 'audio-player__error', role: 'status' }, t('app.playerError')));
    });

    // Removed from the page (history re-rendered, view changed): forget it
    const observer = new MutationObserver(() => {
        if (!audio.isConnected) { players.delete(audio); observer.disconnect(); }
    });
    if (player.parentElement) observer.observe(document.body, { childList: true, subtree: true });

    // preload="none" is kept on purpose: the history can list many takes and loading
    // their metadata costs mobile data. The total shows as –:–– until the take is played.

    paintDuration();
    paintPlay();
    return player;
}

/** Enhances every <audio> matching `selector` inside `container`. */
export function enhanceAllAudio(container: HTMLElement, selector = 'audio'): void {
    container.querySelectorAll<HTMLAudioElement>(selector).forEach(enhanceAudio);
}
