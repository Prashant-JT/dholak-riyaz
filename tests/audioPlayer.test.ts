/**
 * AUDIO PLAYER TESTS
 * Custom player for takes: « 5s / play-pause / 5s », a large seek bar, time and speed.
 * The <audio> element stays inside the player so reviews can still seek it.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { enhanceAudio, SKIP_SECS, PLAYBACK_RATES } from '../src/components/audioPlayer';

/** <audio> stand-in: settable position, known length, play/pause that fire events. */
function fakeAudio(duration = 60, readyState = 1): HTMLAudioElement {
    const el = document.createElement('audio');
    el.controls = true;
    let pos = 0;
    let paused = true;
    Object.defineProperty(el, 'readyState', { configurable: true, get: () => readyState });
    Object.defineProperty(el, 'duration', { configurable: true, get: () => duration });
    Object.defineProperty(el, 'paused', { configurable: true, get: () => paused });
    Object.defineProperty(el, 'currentTime', {
        configurable: true, get: () => pos,
        set: (v: number) => { pos = v; el.dispatchEvent(new Event('timeupdate')); },
    });
    el.play = () => { paused = false; el.dispatchEvent(new Event('play')); return Promise.resolve(); };
    el.pause = () => { paused = true; el.dispatchEvent(new Event('pause')); };
    el.load = () => { readyState = 1; el.dispatchEvent(new Event('loadedmetadata')); };
    return el;
}

function mount(audio: HTMLAudioElement): HTMLElement {
    const host = document.createElement('div');
    host.appendChild(audio);
    document.body.appendChild(host);
    return enhanceAudio(audio);
}

const q = (root: HTMLElement, sel: string) => root.querySelector(sel) as HTMLElement;

beforeEach(() => { document.body.innerHTML = ''; });

describe('audio player', () => {
    it('replaces the native controls and keeps the <audio> inside', () => {
        const audio = fakeAudio();
        const player = mount(audio);
        expect(audio.controls).toBe(false);
        expect(player.contains(audio)).toBe(true);
        expect(player.classList.contains('audio-player')).toBe(true);
    });

    it('is idempotent', () => {
        const audio = fakeAudio();
        const first = mount(audio);
        expect(enhanceAudio(audio)).toBe(first);
        expect(document.querySelectorAll('.audio-player')).toHaveLength(1);
    });

    it('play button toggles play and pause', () => {
        const audio = fakeAudio();
        const player = mount(audio);
        const play = q(player, '.audio-player__play') as HTMLButtonElement;
        play.click();
        expect(audio.paused).toBe(false);
        expect(play.getAttribute('aria-label')).toMatch(/pausa|pause/i);
        play.click();
        expect(audio.paused).toBe(true);
    });

    it('skips 5 seconds both ways and stays inside the take', () => {
        expect(SKIP_SECS).toBe(5);
        const audio = fakeAudio(60);
        const player = mount(audio);
        const back = q(player, '.audio-player__skip--back');
        const fwd  = q(player, '.audio-player__skip--fwd');
        audio.currentTime = 10;
        fwd.click();  expect(audio.currentTime).toBe(15);
        back.click(); expect(audio.currentTime).toBe(10);
        audio.currentTime = 2;
        back.click(); expect(audio.currentTime).toBe(0);
        audio.currentTime = 58;
        fwd.click();  expect(audio.currentTime).toBe(60);
    });

    it('loads a take not played yet before skipping', () => {
        const audio = fakeAudio(60, 0);
        const player = mount(audio);
        q(player, '.audio-player__skip--fwd').click();
        expect(audio.currentTime).toBe(5);
    });

    it('the seek bar moves the playhead and follows playback', () => {
        const audio = fakeAudio(100);
        const player = mount(audio);
        audio.dispatchEvent(new Event('loadedmetadata'));
        const bar = q(player, '.audio-player__seek') as HTMLInputElement;
        bar.value = '40';
        bar.dispatchEvent(new Event('input'));
        expect(audio.currentTime).toBe(40);
        audio.currentTime = 37;
        expect(bar.value).toBe('37');
        expect(q(player, '.audio-player__time').textContent).toBe('0:37');
        expect(q(player, '.audio-player__time--total').textContent).toBe('1:40');
    });

    it('speed button cycles the playback rate', () => {
        const audio = fakeAudio();
        const player = mount(audio);
        const speed = q(player, '.audio-player__speed');
        const seen: number[] = [];
        for (let i = 0; i < PLAYBACK_RATES.length; i++) { speed.click(); seen.push(audio.playbackRate); }
        expect(new Set(seen).size).toBe(PLAYBACK_RATES.length);
        expect(audio.playbackRate).toBe(1);   // back to normal after a full cycle
        expect(PLAYBACK_RATES).toContain(0.5);
    });

    it('playing one take pauses the others', () => {
        const a = fakeAudio(); const b = fakeAudio();
        const pa = mount(a); mount(b);
        b.play();
        q(pa, '.audio-player__play').click();
        expect(a.paused).toBe(false);
        expect(b.paused).toBe(true);
    });

    it('every control has an accessible label', () => {
        const player = mount(fakeAudio());
        player.querySelectorAll('button, input').forEach(el => {
            expect(el.getAttribute('aria-label'), el.className).toBeTruthy();
        });
    });

    it('a take that cannot be played (empty file) says so instead of a silent player', () => {
        const audio = fakeAudio(NaN, 0);
        const player = mount(audio);
        audio.dispatchEvent(new Event('error'));
        expect(player.classList.contains('is-error')).toBe(true);
        expect(q(player, '.audio-player__error').textContent).toBeTruthy();
        expect((q(player, '.audio-player__play') as HTMLButtonElement).disabled).toBe(true);
    });
});
