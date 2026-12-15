import { describe, it, expect, vi, beforeEach } from 'vitest';

// Fake table: honours range() like the Supabase API, capped at 1000 rows per request
const rows: object[] = [];
const ranges: [number, number][] = [];

vi.mock('../src/core/supabase', () => {
    const query = {
        from: 0, to: -1,
        select() { return this; },
        order() { return this; },
        range(f: number, t: number) { this.from = f; this.to = t; ranges.push([f, t]); return this; },
        then(resolve: (v: { data: unknown; error: null }) => void) {
            const end = Math.min(this.to + 1, this.from + 1000);
            resolve({ data: rows.slice(this.from, end), error: null });
        },
    };
    return { db: { from: () => ({ ...query }) } };
});

import { fetchReviews, REVIEWS_PAGE_SIZE } from '../src/views/stats/statsReviewsData';

function comment(i: number): object {
    return {
        id: `id-${i}`, recording_path: 'meera/2026-12-13/x.m4a', author: 'prashant', kind: 'comment',
        emoji: null, score: null, body: `c${i}`, at_secs: null,
        created_at: new Date(Date.UTC(2026, 0, 1) + i * 1000).toISOString(),
    };
}

describe('fetchReviews', () => {
    beforeEach(() => { rows.length = 0; ranges.length = 0; });

    it('reads past the 1000-row API cap so the newest comments are not lost', async () => {
        for (let i = 0; i < 1041; i++) rows.push(comment(i));
        const all = await fetchReviews();
        expect(all).toHaveLength(1041);
        expect(all[all.length - 1].id).toBe('id-1040');
        expect(ranges).toEqual([[0, REVIEWS_PAGE_SIZE - 1], [REVIEWS_PAGE_SIZE, 2 * REVIEWS_PAGE_SIZE - 1]]);
    });

    it('makes a single request when the table is small', async () => {
        for (let i = 0; i < 3; i++) rows.push(comment(i));
        expect(await fetchReviews()).toHaveLength(3);
        expect(ranges).toHaveLength(1);
    });
});
