/**
 * WAKE LOCK
 * Keeps the screen on while the user practises. With both hands on the dholak the
 * phone would otherwise lock, which stops the metronome and, on iOS, the recording.
 *
 * Several parts of the app can hold the screen on at once (e.g. the Riyaz session
 * and the dashboard metronome); the lock is released when the last owner lets go.
 * Browsers drop the lock when the page goes to the background, so it is taken
 * again when the page becomes visible. Unsupported browsers: silently a no-op.
 */

interface WakeLockSentinelLike {
    released: boolean;
    release(): Promise<void>;
}

interface WakeLockLike {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

const owners = new Set<string>();
let sentinel: WakeLockSentinelLike | null = null;
let listening = false;

function api(): WakeLockLike | null {
    return (navigator as unknown as { wakeLock?: WakeLockLike }).wakeLock ?? null;
}

async function acquire(): Promise<void> {
    const wakeLock = api();
    if (!wakeLock || owners.size === 0) return;
    if (sentinel && !sentinel.released) return;
    if (document.visibilityState !== 'visible') return;
    try {
        sentinel = await wakeLock.request('screen');
        // The owner may have released while the request was pending
        if (owners.size === 0) await releaseSentinel();
    } catch {
        // Denied (battery saver, not visible): the screen just follows its normal timeout
        sentinel = null;
    }
}

async function releaseSentinel(): Promise<void> {
    const s = sentinel;
    sentinel = null;
    if (s && !s.released) {
        try { await s.release(); } catch { /* already gone */ }
    }
}

function onVisibilityChange(): void {
    if (document.visibilityState === 'visible') void acquire();
}

/** Keeps the screen on for `owner` (e.g. 'riyaz', 'metronome'). */
export async function keepScreenOn(owner: string): Promise<void> {
    owners.add(owner);
    if (!listening) {
        document.addEventListener('visibilitychange', onVisibilityChange);
        listening = true;
    }
    await acquire();
}

/** `owner` no longer needs the screen on; released when nobody else does. */
export async function releaseScreen(owner: string): Promise<void> {
    owners.delete(owner);
    if (owners.size > 0) return;
    if (listening) {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        listening = false;
    }
    await releaseSentinel();
}

/** True while at least one owner holds the screen on. */
export function isScreenKeptOn(): boolean {
    return owners.size > 0;
}
