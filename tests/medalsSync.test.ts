/**
 * MEDAL AWARDS SYNC — which newly earned medals are recorded (and so sent to Telegram)
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/core/supabase', () => ({ db: {} }));

import { newAwardRows } from '../src/views/stats/medalsSync';
import type { Medal } from '../src/views/stats/statsTypes';

const medal = (id: string, earned: boolean): Medal => ({ id, emoji: '🦾', name: `Medal ${id}`, desc: '', earned });

describe('newAwardRows', () => {
    const medals = [medal('first', true), medal('marathon', true), medal('h100', false)];

    it('records only earned medals that are not recorded yet, with notify on', () => {
        expect(newAwardRows('meera', medals, new Set(['first']), false)).toEqual([
            { user_id: 'meera', medal_id: 'marathon', emoji: '🦾', name: 'Medal marathon', notify: true },
        ]);
    });

    it('the first sync stores every earned medal silently (no burst of old medals)', () => {
        const rows = newAwardRows('meera', medals, new Set(), true);
        expect(rows.map(r => r.medal_id)).toEqual(['first', 'marathon']);
        expect(rows.every(r => !r.notify)).toBe(true);
    });

    it('nothing to record when every earned medal is already stored', () => {
        expect(newAwardRows('prashant', medals, new Set(['first', 'marathon']), false)).toEqual([]);
    });
});
