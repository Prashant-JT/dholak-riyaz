/**
 * WAKE LOCK TESTS
 * The screen stays on while practising, and the lock is taken again after the
 * page comes back from the background (browsers drop it when hidden).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { keepScreenOn, releaseScreen, isScreenKeptOn } from '../src/core/wakeLock';

type Listener = () => void;
let requests = 0;
let released = 0;
let visibility: 'visible' | 'hidden' = 'visible';

function sentinel() {
    const listeners: Listener[] = [];
    const s = {
        released: false,
        release: () => { s.released = true; released++; listeners.forEach(l => l()); return Promise.resolve(); },
        addEventListener: (_: string, l: Listener) => { listeners.push(l); },
    };
    return s;
}
let last: ReturnType<typeof sentinel> | null = null;

beforeEach(async () => {
    requests = 0; released = 0; visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    (navigator as unknown as { wakeLock: unknown }).wakeLock = {
        request: () => { requests++; last = sentinel(); return Promise.resolve(last); },
    };
    await releaseScreen('a'); await releaseScreen('b');
});

const tick = () => new Promise(r => setTimeout(r, 0));

describe('wake lock', () => {
    it('requests the lock once and releases it when the last owner lets go', async () => {
        await keepScreenOn('a');
        await keepScreenOn('b');
        expect(requests).toBe(1);
        await releaseScreen('a');
        expect(released).toBe(0);
        expect(isScreenKeptOn()).toBe(true);
        await releaseScreen('b');
        expect(released).toBe(1);
        expect(isScreenKeptOn()).toBe(false);
    });

    it('takes the lock again when the page becomes visible', async () => {
        await keepScreenOn('a');
        visibility = 'hidden';
        last!.release();                       // the browser drops it in the background
        visibility = 'visible';
        document.dispatchEvent(new Event('visibilitychange'));
        await tick();
        expect(requests).toBe(2);
    });

    it('does nothing when the browser has no wake lock', async () => {
        delete (navigator as unknown as { wakeLock?: unknown }).wakeLock;
        await expect(keepScreenOn('a')).resolves.toBeUndefined();
    });
});
