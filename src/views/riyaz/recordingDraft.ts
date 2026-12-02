/**
 * RECORDING DRAFT
 * Local persistence of block recordings ("takes") during a session.
 * A block can hold several takes (e.g. one per song or bhajan); each take has
 * an optional label and a keep flag — only kept takes are uploaded on save.
 *
 * An in-memory map is the primary cache; IndexedDB mirrors it so takes
 * survive a page reload until the session is saved or discarded.
 * Every IndexedDB failure is swallowed — the in-memory copy still works.
 */

export interface RecordingTake {
    takeId: string;
    blockId: string;
    blob: Blob;
    mimeType: string;
    label: string;      // song / bhajan name, may be empty
    kept: boolean;      // uploaded with the session when true
    createdAt: number;
    /** Still being recorded: checkpointed chunk by chunk, hidden until finished or recovered. */
    partial?: boolean;
}

/** Upper bound per block so storage use stays predictable (~2 MB per 5-minute take). */
export const MAX_TAKES_PER_BLOCK = 8;

const DB_NAME    = 'dholak_recordings';
const DB_VERSION = 2;           // v1 stored a single recording per block
const STORE      = 'takes';

const memory = new Map<string, RecordingTake>();
let memoryLoaded = false;

// Writes started by recorders that are still stopping — flushRecordings() awaits them
const pendingWrites = new Set<Promise<void>>();

function openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise(resolve => {
        try {
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (db.objectStoreNames.contains('blocks')) db.deleteObjectStore('blocks');
                if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'takeId' });
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror   = () => resolve(null);
            req.onblocked = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
}

/** Runs one request in its own transaction; resolves with its result or null on failure. */
async function runRequest<T>(
    mode: IDBTransactionMode,
    makeRequest: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | null> {
    const db = await openDb();
    if (!db) return null;
    return new Promise(resolve => {
        try {
            const tx  = db.transaction(STORE, mode);
            const req = makeRequest(tx.objectStore(STORE));
            tx.oncomplete = () => { db.close(); resolve(req.result ?? null); };
            tx.onerror    = () => { db.close(); resolve(null); };
            tx.onabort    = () => { db.close(); resolve(null); };
        } catch {
            db.close();
            resolve(null);
        }
    });
}

/**
 * Loads IndexedDB into memory once per page load (restores takes after a reload).
 * Takes left partial by a recording that was interrupted (reload, tab killed) are
 * recovered here: they become normal takes with the audio checkpointed so far.
 */
async function ensureLoaded(): Promise<void> {
    if (memoryLoaded) return;
    memoryLoaded = true;
    const all = await runRequest<RecordingTake[]>('readonly', store => store.getAll() as IDBRequest<RecordingTake[]>);
    for (const take of all ?? []) {
        if (!take || !(take.blob instanceof Blob) || memory.has(take.takeId)) continue;
        // A finished take with no audio (recorder delivered nothing) is never listed or uploaded
        if (take.blob.size === 0 && !take.partial) {
            await runRequest('readwrite', store => store.delete(take.takeId));
            continue;
        }
        memory.set(take.takeId, take);
    }
    await recoverPartialTakes();
}

/** Registers an in-flight write so callers can wait for it with flushRecordings(). */
export function trackPendingWrite(write: Promise<void>): void {
    pendingWrites.add(write);
    void write.finally(() => pendingWrites.delete(write));
}

/** Resolves once every recording that was being stopped has been stored. */
export async function flushRecordings(): Promise<void> {
    await Promise.all([...pendingWrites]);
}

/** Stores a new take. */
export async function addTake(take: RecordingTake): Promise<void> {
    memory.set(take.takeId, take);
    await runRequest('readwrite', store => store.put(take));
}

/**
 * Updates the label or keep flag of a take. The in-memory copy changes
 * synchronously (the take objects handed out are the cached ones), so a save
 * started right after an edit already sees it; IndexedDB follows async.
 */
export async function updateTake(takeId: string, patch: Partial<Pick<RecordingTake, 'label' | 'kept'>>): Promise<void> {
    const take = memory.get(takeId);
    if (!take) return;
    Object.assign(take, patch);
    await runRequest('readwrite', store => store.put(take));
}

/** Takes of one block, oldest first. Takes still being recorded are not listed. */
export async function listTakes(blockId: string): Promise<RecordingTake[]> {
    await ensureLoaded();
    return [...memory.values()]
        .filter(take => take.blockId === blockId && !take.partial)
        .sort((a, b) => a.createdAt - b.createdAt);
}

// ── Takes in progress ────────────────────────────────────────────────────────
// MediaRecorder keeps a take in RAM until it stops: a reload, a tab killed by iOS
// or a flat battery would lose all of it. While recording, every chunk is appended
// to a partial take in IndexedDB; on the next load it becomes a normal take.

const partialChunks = new Map<string, Blob[]>();

/** Opens a partial take for a recording that just started; returns its takeId. */
export function startPartialTake(blockId: string, mimeType: string): string {
    const takeId = crypto.randomUUID();
    partialChunks.set(takeId, []);
    memory.set(takeId, {
        takeId, blockId, mimeType, blob: new Blob([], { type: mimeType }),
        label: '', kept: true, createdAt: Date.now(), partial: true,
    });
    return takeId;
}

/** Appends one recorded chunk and checkpoints the take so far. */
export async function appendPartialChunk(takeId: string, chunk: Blob): Promise<void> {
    const take = memory.get(takeId);
    const chunks = partialChunks.get(takeId);
    if (!take || !chunks || chunk.size === 0) return;
    chunks.push(chunk);
    take.blob = new Blob(chunks, { type: take.mimeType });
    await runRequest('readwrite', store => store.put(take));
}

/**
 * Turns the partial take into a finished one with the complete recording.
 * A recording with no audio at all (iOS can deliver no data, e.g. when the audio
 * session was interrupted) is discarded and null is returned.
 */
export async function finishPartialTake(takeId: string, blob: Blob): Promise<RecordingTake | null> {
    const take = memory.get(takeId);
    partialChunks.delete(takeId);
    if (!take) return null;
    if (blob.size === 0) {
        memory.delete(takeId);
        await runRequest('readwrite', store => store.delete(takeId));
        return null;
    }
    take.blob = blob;
    take.mimeType = blob.type || take.mimeType;
    delete take.partial;
    await runRequest('readwrite', store => store.put(take));
    return take;
}

/**
 * Called once per page load: takes left partial by an interrupted recording become
 * normal takes with the audio checkpointed so far; empty ones are deleted.
 */
export async function recoverPartialTakes(): Promise<void> {
    for (const take of [...memory.values()]) {
        if (!take.partial || partialChunks.has(take.takeId)) continue;
        if (take.blob.size === 0) {
            memory.delete(take.takeId);
            await runRequest('readwrite', store => store.delete(take.takeId));
        } else {
            delete take.partial;
            await runRequest('readwrite', store => store.put(take));
        }
    }
}

/** Test helper: forgets the in-memory cache, as a page reload would. */
export function resetMemoryForTests(): void {
    memory.clear();
    partialChunks.clear();
    memoryLoaded = false;
}

/** Removes every stored take — called when a session is saved, discarded or restarted. */
export async function clearRecordings(): Promise<void> {
    memory.clear();
    partialChunks.clear();
    memoryLoaded = true;
    await runRequest('readwrite', store => store.clear());
}
