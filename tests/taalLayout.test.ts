/**
 * TAAL LAYOUT TESTS
 * Mobile vibhag grouping follows the shared breakpoint (css @media max-width: 768px).
 */

import { describe, it, expect, afterEach } from 'vitest';
import { TaalView } from '../src/views/taals';
import { isMobileLayout, MOBILE_QUERY } from '../src/core/utils';

const original = window.matchMedia;

function mockWidth(px: number): void {
    window.matchMedia = ((q: string) => ({
        matches: q === MOBILE_QUERY && px <= 768,
        media: q, addEventListener: () => {}, removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
}

afterEach(() => { window.matchMedia = original; });

/** Column counts of the first card's grids (one grid per rendered row/vibhag). */
function firstCardColumns(view: TaalView): number[] {
    const card = view.render().querySelector('.card') as HTMLElement;
    return Array.from(card.querySelectorAll('.taal-row-separator > .grid')).map(g => g.children.length);
}

describe('isMobileLayout', () => {
    it('treats exactly 768px as mobile, like the CSS', () => {
        mockWidth(768);
        expect(isMobileLayout()).toBe(true);
        mockWidth(769);
        expect(isMobileLayout()).toBe(false);
    });
});

describe('TaalView vibhag grouping', () => {
    it('groups Deepchandi 3+4+3+4 on mobile', () => {
        mockWidth(390);
        expect(firstCardColumns(new TaalView('deepchandi'))).toEqual([3, 4, 3, 4]);
    });

    it('keeps full rows on desktop', () => {
        mockWidth(1024);
        expect(firstCardColumns(new TaalView('deepchandi'))).toEqual([7, 7]);
    });
});
