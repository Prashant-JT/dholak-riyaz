/**
 * TAAL IDENTITY TESTS
 * Sessions are matched to taals by id (taal_id), with a name fallback for rows
 * saved before taal_id existed. Renaming a taal must not break old sessions.
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/core/supabase', () => ({ db: {} }));

import { blockTaalId, ACTIVE_TAAL_IDS, songsForTaal } from '../src/data/taals/lookup';
import { donutColor, taalColor } from '../src/views/stats/statsCharts';
import { computeMedals } from '../src/views/stats/medals';
import { toSessionBlock } from '../src/views/riyaz/wizardStep3';
import { TAALS } from '../src/data/taals/index';
import { SONGS } from '../src/data/songs';
import type { SupabaseSession, SupabaseBlock } from '../src/views/stats/statsTypes';
import type { SessionBlock } from '../src/types';

describe('blockTaalId', () => {
    it('prefers taal_id', () => {
        expect(blockTaalId({ type: 'practice', taal_id: 'teental', taal_name: 'Renamed' })).toBe('teental');
    });

    it('falls back to the stored name for old rows', () => {
        expect(blockTaalId({ type: 'practice', taal_name: 'Dadra Taal' })).toBe('dadra');
        expect(blockTaalId({ type: 'practice', taal_name: 'Teental' })).toBe('teental');
    });

    it('matches old names that still carry the "Taal" suffix', () => {
        expect(blockTaalId({ type: 'practice', taal_name: 'Teental Taal' })).toBe('teental');
    });

    it('returns undefined for warm-ups and unknown names', () => {
        expect(blockTaalId({ type: 'warmup' })).toBeUndefined();
        expect(blockTaalId({ type: 'practice', taal_name: 'Nope' })).toBeUndefined();
    });
});

describe('ACTIVE_TAAL_IDS', () => {
    it('lists the navigable taals in menu order', () => {
        expect(ACTIVE_TAAL_IDS).toEqual(['dadra', 'rupak', 'keherwa', 'ektal', 'deepchandi', 'addha', 'teental']);
    });
});

describe('songsForTaal', () => {
    it('returns the songs of one taal', () => {
        const dadra = songsForTaal('dadra');
        expect(dadra.length).toBeGreaterThan(0);
        expect(dadra.every(s => s.taal.startsWith('Dadra'))).toBe(true);
        expect(dadra.length).toBe(SONGS.filter(s => s.taal.startsWith('Dadra')).length);
    });
});

describe('taal colours', () => {
    it('every active taal has its own fixed colour', () => {
        const colours = ACTIVE_TAAL_IDS.map(id => taalColor(id));
        expect(new Set(colours).size).toBe(ACTIVE_TAAL_IDS.length);
    });

    it('the donut colours a taal by its display name', () => {
        expect(donutColor(TAALS.teental.name)).toBe(taalColor('teental'));
        expect(donutColor(TAALS.ektal.name)).toBe(taalColor('ektal'));
    });
});

describe('saved block', () => {
    it('stores taal_id next to the display name', () => {
        const b: SessionBlock = { id: 'x', type: 'practice', taalId: 'dadra', taalName: 'Dadra Taal',
            variationName: 'Patrón Principal', supportType: 'metronome', supportRef: '120 BPM', timerMode: 'free', durationSecs: 60 };
        const row = toSessionBlock(b, []);
        expect(row.taal_id).toBe('dadra');
        expect(row.taal_name).toBe('Dadra Taal');
    });
});

describe('First-taal medals', () => {
    const session = (blocks: SupabaseBlock[]): SupabaseSession => ({
        id: '1', user_id: 'prashant', saved_at: '2026-11-01T10:00:00Z', total_secs: 600, notes: null, blocks,
    });

    it('counts an old row stored by name', () => {
        const medals = computeMedals([session([{ type: 'practice', taal_name: 'Dadra Taal', duration_secs: 600 }])]);
        expect(medals.find(m => m.id === 'dadra')?.earned).toBe(true);
    });

    it('counts a new row stored by id even if the name changed', () => {
        const medals = computeMedals([session([{ type: 'practice', taal_id: 'teental', taal_name: 'Old Name', duration_secs: 600 }])]);
        expect(medals.find(m => m.id === 'teental')?.earned).toBe(true);
    });
});
