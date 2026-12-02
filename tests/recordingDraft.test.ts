/**
 * RECORDING DRAFT TESTS
 * A take being recorded is checkpointed chunk by chunk, so a reload keeps
 * what was recorded up to the last chunk instead of losing the whole take.
 */

import { describe, it, expect, beforeEach } from 'vitest';

// ── Minimal in-memory IndexedDB (one object store keyed by takeId) ───────────
// Persists across resetMemoryForTests(), which is what a page reload looks like.
const idbData = new Map<string, unknown>();
function fakeRequest<T>(result: T) { return { result } as unknown as IDBRequest<T>; }
const fakeDb = {
    objectStoreNames: { contains: () => true },
    close: () => {},
    transaction: () => {
        const tx: { oncomplete?: () => void; onerror?: () => void; onabort?: () => void; objectStore: () => unknown } = {
            objectStore: () => ({
                put:    (v: { takeId: string }) => { idbData.set(v.takeId, { ...v }); return fakeRequest(v.takeId); },
                delete: (k: string) => { idbData.delete(k); return fakeRequest(undefined); },
                clear:  () => { idbData.clear(); return fakeRequest(undefined); },
                getAll: () => fakeRequest([...idbData.values()].map(v => ({ ...(v as object) }))),
            }),
        };
        queueMicrotask(() => tx.oncomplete?.());
        return tx;
    },
};
(globalThis as unknown as { indexedDB: unknown }).indexedDB = {
    open: () => {
        const req: { result: unknown; onsuccess?: () => void } = { result: fakeDb };
        queueMicrotask(() => req.onsuccess?.());
        return req;
    },
};
import {
    startPartialTake, appendPartialChunk, finishPartialTake,
    listTakes, clearRecordings, resetMemoryForTests,
} from '../src/views/riyaz/recordingDraft';

beforeEach(async () => { await clearRecordings(); });

describe('partial takes', () => {
    it('a finished take replaces its partial copy', async () => {
        const id = startPartialTake('b1', 'audio/mp4');
        await appendPartialChunk(id, new Blob(['aa']));
        await finishPartialTake(id, new Blob(['aabb'], { type: 'audio/mp4' }));
        const takes = await listTakes('b1');
        expect(takes).toHaveLength(1);
        expect(takes[0].partial).toBeFalsy();
        expect(takes[0].blob.size).toBe(4);
    });

    it('after a reload, an unfinished take is recovered with the chunks recorded so far', async () => {
        const id = startPartialTake('b1', 'audio/mp4');
        await appendPartialChunk(id, new Blob(['aa']));
        await appendPartialChunk(id, new Blob(['bb']));
        resetMemoryForTests();                       // simulates the page being killed
        const takes = await listTakes('b1');
        expect(takes).toHaveLength(1);
        expect(takes[0].blob.size).toBe(4);
        expect(takes[0].kept).toBe(true);
        expect(takes[0].partial).toBeFalsy();
    });

    it('an unfinished take with no audio yet is dropped', async () => {
        startPartialTake('b1', 'audio/mp4');
        resetMemoryForTests();
        expect(await listTakes('b1')).toEqual([]);
    });

    it('an unfinished take is not listed while still recording', async () => {
        const id = startPartialTake('b1', 'audio/mp4');
        await appendPartialChunk(id, new Blob(['aa']));
        expect(await listTakes('b1')).toEqual([]);
    });
});

describe('empty takes', () => {
    it('a take that stops without any audio is discarded, not stored', async () => {
        const id = startPartialTake('b1', 'audio/mp4');
        const take = await finishPartialTake(id, new Blob([], { type: 'audio/mp4' }));
        expect(take).toBeNull();
        expect(await listTakes('b1')).toEqual([]);
        resetMemoryForTests();                       // not left behind in IndexedDB either
        expect(await listTakes('b1')).toEqual([]);
    });

    it('an empty take left in IndexedDB by an older version is never listed (so never uploaded)', async () => {
        idbData.set('old', {
            takeId: 'old', blockId: 'b1', mimeType: 'audio/mp4', blob: new Blob([], { type: 'audio/mp4' }),
            label: '', kept: true, createdAt: 1,
        });
        resetMemoryForTests();
        expect(await listTakes('b1')).toEqual([]);
    });
});
