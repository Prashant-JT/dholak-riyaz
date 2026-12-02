/**
 * TAAL FILTER TESTS
 * Variations / Laggis chips in the taal view, combined with the search box.
 */

import { describe, it, expect, vi } from 'vitest';
import type { Matra, Taal, TaalVariation } from '../src/types';

vi.mock('../src/data/taals/index', () => {
    const row: Matra[] = Array.from({ length: 8 }, (_, i) => ({ matra: i + 1, bol: 'Dha', technique: '' }));
    const v = (name: string, group?: TaalVariation['group']): TaalVariation => ({ name, rows: [row], group });
    const base = (variations: TaalVariation[]): Taal => ({
        name: 'Fixture', beats: 8, description: 'd', subtitle: 's', rows: [row],
        tip: { title: 'tip', text: 'tip', color: 'blue' }, variations,
    });
    return {
        TAALS: {
            fixture: base([v('Normal A'), v('Tir 1', 'tirekite'), v('Lag 1', 'laggi'), v('Normal B')]),
            plain:   base([v('Normal A')]),
        },
    };
});

import { TaalView } from '../src/views/taals';

const VARIATION_TITLES = ['Normal A', 'Normal B', 'Lag 1', 'Tir 1'];

function visibleTitles(el: HTMLElement): string[] {
    return Array.from(el.querySelectorAll(':scope > .card'))
        .filter(c => !c.classList.contains('hidden'))
        .map(c => c.querySelector('h3')?.textContent ?? '')
        .filter(title => VARIATION_TITLES.includes(title));
}

function click(el: HTMLElement, filter: string): void {
    (el.querySelector(`[data-filter="${filter}"]`) as HTMLButtonElement).click();
}

function search(el: HTMLElement, text: string): void {
    const input = el.querySelector('.songs-search-input') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
}

function tirekiteDividerHidden(el: HTMLElement): boolean {
    return (el.querySelector('.filler-special-divider') as HTMLElement).classList.contains('hidden');
}

describe('taal variation filter', () => {
    it('shows no chips when the taal has no laggi', () => {
        expect(new TaalView('plain').render().querySelector('.variation-filter')).toBeNull();
    });

    it('starts on All with every variation and the tirekite divider', () => {
        const el = new TaalView('fixture').render();
        expect(visibleTitles(el)).toEqual(['Normal A', 'Normal B', 'Lag 1', 'Tir 1']);
        expect(tirekiteDividerHidden(el)).toBe(false);
    });

    it('Laggis shows only laggis and hides the tirekite divider', () => {
        const el = new TaalView('fixture').render();
        click(el, 'laggi');
        expect(visibleTitles(el)).toEqual(['Lag 1']);
        expect(tirekiteDividerHidden(el)).toBe(true);
    });

    it('Variations shows only untagged variations', () => {
        const el = new TaalView('fixture').render();
        click(el, 'variation');
        expect(visibleTitles(el)).toEqual(['Normal A', 'Normal B']);
    });

    it('combines chip and search, and All respects the search', () => {
        const el = new TaalView('fixture').render();
        search(el, 'Normal B');
        click(el, 'laggi');
        expect(visibleTitles(el)).toEqual([]);
        click(el, 'all');
        expect(visibleTitles(el)).toEqual(['Normal B']);
        expect(tirekiteDividerHidden(el)).toBe(true);
    });

    it('marks the active chip', () => {
        const el = new TaalView('fixture').render();
        click(el, 'laggi');
        const chip = el.querySelector('[data-filter="laggi"]') as HTMLElement;
        expect(chip.classList.contains('is-active')).toBe(true);
        expect(chip.getAttribute('aria-pressed')).toBe('true');
        expect(el.querySelector('[data-filter="all"]')?.getAttribute('aria-pressed')).toBe('false');
    });
});
