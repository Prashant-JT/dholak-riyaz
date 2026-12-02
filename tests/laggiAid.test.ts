/**
 * LAGGI AID TESTS
 * Step 2 reading aid: a laggi's bols under the variation. Kept in the draft, never saved to Supabase.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('../src/core/supabase', () => ({ db: {} }));

import { renderLaggiAid } from '../src/views/riyaz/laggiAid';
import { renderBolGrid } from '../src/views/riyaz/bolGrid';
import { toSessionBlock } from '../src/views/riyaz/wizardStep3';
import { TAALS } from '../src/data/taals/index';
import type { SessionBlock } from '../src/types';
import { MOBILE_QUERY } from '../src/core/utils';

const LAGGI = 'Laggi 1 (Dha TirekiteTak TaGe Tirekite)';
const base: SessionBlock = {
    id: 'b', type: 'practice', taalId: 'keherwa', taalName: 'Keherwa Taal',
    variationName: 'Patrón Principal', supportType: 'metronome', timerMode: 'free',
};

function choose(el: HTMLElement, value: string): void {
    const sel = el.querySelector('select') as HTMLSelectElement;
    sel.value = value;
    sel.dispatchEvent(new Event('change'));
}

describe('renderLaggiAid', () => {
    it('is absent for a taal without laggis, a pickup, or when the block is already a laggi', () => {
        expect(renderLaggiAid({ ...base, taalId: 'rupak' }, () => {})).toBeNull();
        expect(renderLaggiAid({ ...base, type: 'pickup' }, () => {})).toBeNull();
        expect(renderLaggiAid({ ...base, variationName: LAGGI }, () => {})).toBeNull();
    });

    it('starts with no laggi and no bols', () => {
        const el = renderLaggiAid({ ...base }, () => {}) as HTMLElement;
        expect((el.querySelector('select') as HTMLSelectElement).value).toBe('');
        expect(el.querySelectorAll('.bol-cell')).toHaveLength(0);
    });

    it('choosing a laggi stores it, shows its 8 bols and saves the draft', () => {
        const block = { ...base };
        const onChange = vi.fn();
        const el = renderLaggiAid(block, onChange) as HTMLElement;
        choose(el, LAGGI);
        expect(block.laggiName).toBe(LAGGI);
        expect(el.querySelectorAll('.bol-cell')).toHaveLength(8);
        expect(onChange).toHaveBeenCalledOnce();
    });

    it('choosing none again clears it', () => {
        const block = { ...base, laggiName: LAGGI };
        const el = renderLaggiAid(block, () => {}) as HTMLElement;
        choose(el, '');
        expect(block.laggiName).toBeUndefined();
        expect(el.querySelectorAll('.bol-cell')).toHaveLength(0);
    });

    it('restores the laggi after a reload', () => {
        const el = renderLaggiAid({ ...base, laggiName: LAGGI }, () => {}) as HTMLElement;
        expect((el.querySelector('select') as HTMLSelectElement).value).toBe(LAGGI);
        expect(el.querySelectorAll('.bol-cell')).toHaveLength(8);
    });

    it('treats a laggi from another taal as none', () => {
        const el = renderLaggiAid({ ...base, laggiName: 'Laagi Deepchandi/Rupak' }, () => {}) as HTMLElement;
        expect((el.querySelector('select') as HTMLSelectElement).value).toBe('');
        expect(el.querySelectorAll('.bol-cell')).toHaveLength(0);
    });
});

const originalMatchMedia = window.matchMedia;
function mockWidth(px: number): void {
    window.matchMedia = ((q: string) => ({
        matches: q === MOBILE_QUERY && px <= 768,
        media: q, addEventListener: () => {}, removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
}
afterEach(() => { window.matchMedia = originalMatchMedia; });

/** Column count of each rendered grid row. */
function columns(el: HTMLElement): number[] {
    return Array.from(el.querySelectorAll('.taal-row-separator > .grid')).map(g => g.children.length);
}

describe('renderBolGrid', () => {
    it('groups bols by vibhag on a phone so long laggi bols fit', () => {
        mockWidth(390);
        const dadraLaggi = TAALS.dadra.variations?.find(v => v.group === 'laggi');
        const deepchandiLaggi = TAALS.deepchandi.variations?.find(v => v.group === 'laggi');
        expect(columns(renderBolGrid(dadraLaggi?.rows ?? [], 6))).toEqual([3, 3]);
        expect(columns(renderBolGrid(deepchandiLaggi?.rows ?? [], 14))).toEqual([3, 4, 3, 4]);
    });

    it('keeps full rows with orange vibhag dividers on desktop', () => {
        mockWidth(1024);
        const grid = renderBolGrid(TAALS.deepchandi.variations?.find(v => v.group === 'laggi')?.rows ?? [], 14);
        expect(columns(grid)).toEqual([7, 7]);
        expect(grid.querySelectorAll('.bol-cell--vibhag-end')).toHaveLength(3);
    });


    it('renders one row per vibhag row with the bols, and no inline styles', () => {
        const grid = renderBolGrid(TAALS.keherwa.rows, 8);
        expect(grid.querySelectorAll('.bol-cell')).toHaveLength(8);
        expect(grid.querySelector('[style]')).toBeNull();
    });
});

describe('toSessionBlock', () => {
    it('never sends the laggi to Supabase', () => {
        const row = toSessionBlock({ ...base, laggiName: LAGGI }, undefined);
        expect(Object.values(row)).not.toContain(LAGGI);
    });
});
