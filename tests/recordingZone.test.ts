/**
 * RECORDING ZONE TESTS
 * A take that comes out empty, a recorder that fails to start or a microphone
 * that never answers must never lock the record button: the next take is always possible.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../src/views/riyaz/recordingDraft', () => ({
    MAX_TAKES_PER_BLOCK: 8,
    updateTake: vi.fn(async () => {}),
    listTakes: vi.fn(async () => []),
    trackPendingWrite: vi.fn(),
    startPartialTake: vi.fn(() => 'take-1'),
    appendPartialChunk: vi.fn(async () => {}),
    finishPartialTake: vi.fn(async () => null),   // null = empty take, discarded
}));
vi.mock('../src/components/audioPlayer', () => ({ enhanceAudio: vi.fn() }));

import { renderRecordingZone } from '../src/views/riyaz/recordingZone';
import type { SessionBlock } from '../src/types';

// ── Fake microphone and MediaRecorder ────────────────────────────────────────
class FakeTrack extends EventTarget { stopped = false; stop(): void { this.stopped = true; } }
let tracks: FakeTrack[] = [];
let micMode: 'ok' | 'denied' | 'hang' = 'ok';
let startThrows = false;

function fakeStream(): MediaStream {
    const tr = new FakeTrack();
    tracks.push(tr);
    return { getTracks: () => [tr], getAudioTracks: () => [tr] } as unknown as MediaStream;
}

class FakeRecorder extends EventTarget {
    static instances: FakeRecorder[] = [];
    static isTypeSupported(): boolean { return true; }
    state: 'inactive' | 'recording' | 'paused' = 'inactive';
    mimeType = 'audio/mp4';
    constructor(public stream: MediaStream) { super(); FakeRecorder.instances.push(this); }
    start(): void { if (startThrows) throw new Error('NotSupportedError'); this.state = 'recording'; }
    stop(): void { this.state = 'inactive'; this.dispatchEvent(new Event('stop')); }   // no data: empty take
    requestData(): void {}
}

const flush = async (): Promise<void> => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

function mount(): { btn: HTMLButtonElement; status: HTMLElement } {
    const zone = renderRecordingZone({ id: 'b1', type: 'practice' } as SessionBlock);
    document.body.appendChild(zone);
    return {
        btn: zone.querySelector('.session-rec-btn') as HTMLButtonElement,
        status: zone.querySelector('.session-rec-status') as HTMLElement,
    };
}

beforeEach(() => {
    document.body.innerHTML = '';
    tracks = [];
    micMode = 'ok';
    startThrows = false;
    FakeRecorder.instances = [];
    (window as unknown as { MediaRecorder: unknown }).MediaRecorder = FakeRecorder;
    Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
            getUserMedia: () => micMode === 'ok' ? Promise.resolve(fakeStream())
                : micMode === 'denied' ? Promise.reject(new Error('NotAllowedError'))
                : new Promise(() => {}),
        },
    });
});

describe('recording zone — the record button never stays locked', () => {
    it('records straight from the microphone (no AudioContext in between)', async () => {
        const { btn } = mount();
        btn.click(); await flush();
        expect(FakeRecorder.instances).toHaveLength(1);
        expect(FakeRecorder.instances[0].stream.getTracks()[0]).toBe(tracks[0]);
    });

    it('after an empty take, another take can be recorded', async () => {
        const { btn, status } = mount();
        btn.click(); await flush();      // start
        btn.click(); await flush();      // stop → empty take
        expect(status.textContent).toContain('audio');
        expect(btn.disabled).toBe(false);
        expect(tracks[0].stopped).toBe(true);

        btn.click(); await flush();      // a new take starts
        expect(FakeRecorder.instances).toHaveLength(2);
        expect(FakeRecorder.instances[1].state).toBe('recording');
    });

    it('a recorder that fails to start frees the button and the microphone', async () => {
        startThrows = true;
        const { btn } = mount();
        btn.click(); await flush();
        expect(btn.disabled).toBe(false);
        expect(tracks[0].stopped).toBe(true);

        startThrows = false;
        btn.click(); await flush();
        expect(FakeRecorder.instances[1].state).toBe('recording');
    });

    it('a microphone that never answers frees the button after the timeout', async () => {
        vi.useFakeTimers();
        try {
            micMode = 'hang';
            const { btn } = mount();
            btn.click(); await flush();
            expect(btn.disabled).toBe(true);
            await vi.advanceTimersByTimeAsync(15000);
            expect(btn.disabled).toBe(false);
        } finally {
            vi.useRealTimers();
        }
    });

    it('a denied microphone frees the button', async () => {
        micMode = 'denied';
        const { btn } = mount();
        btn.click(); await flush();
        expect(btn.disabled).toBe(false);
    });

    it('the system taking the microphone ends the take instead of leaving it stuck', async () => {
        const { btn } = mount();
        btn.click(); await flush();
        tracks[0].dispatchEvent(new Event('ended'));
        await flush();
        expect(FakeRecorder.instances[0].state).toBe('inactive');
        expect(btn.disabled).toBe(false);
    });

    it('a paused recorder is stopped by the button, never doubled', async () => {
        const { btn } = mount();
        btn.click(); await flush();
        FakeRecorder.instances[0].state = 'paused';
        btn.click(); await flush();
        expect(FakeRecorder.instances).toHaveLength(1);
        expect(FakeRecorder.instances[0].state).toBe('inactive');
    });
});
