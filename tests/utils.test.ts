/**
 * UTILS TESTS
 * Unit tests for src/core/utils.ts pure functions
 */

import { describe, it, expect } from 'vitest';
import { chunkArray, bolsHaveIndicators, applyBolIndicators, VIBHAG_DIVIDERS, escapeHtml, createElement, lehrasForTaal, fillLehraSelect, parseBpm } from '../src/core/utils';
import { LEHRAS, LEHRA_SHARED_TAALS } from '../src/data/lehras';
import { TAALS } from '../src/data/taals/index';

// ── chunkArray ────────────────────────────────────────────────────────────────

describe('chunkArray', () => {
    it('splits an even array into equal chunks', () => {
        expect(chunkArray([1, 2, 3, 4], 2)).toEqual([[1, 2], [3, 4]]);
    });

    it('handles arrays that are not evenly divisible', () => {
        expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    });

    it('returns the whole array in one chunk when size >= length', () => {
        expect(chunkArray([1, 2, 3], 10)).toEqual([[1, 2, 3]]);
    });

    it('returns an empty array for empty input', () => {
        expect(chunkArray([], 3)).toEqual([]);
    });

    it('works with strings', () => {
        expect(chunkArray(['a', 'b', 'c', 'd'], 2)).toEqual([['a', 'b'], ['c', 'd']]);
    });
});

// ── bolsHaveIndicators ────────────────────────────────────────────────────────

describe('bolsHaveIndicators', () => {
    it('returns true when rows contain (thapki)', () => {
        const rows = [[{ matra: 1, bol: 'Na (thapki)', technique: '' }]];
        expect(bolsHaveIndicators(rows)).toBe(true);
    });

    it('returns true when rows contain (ghuisa)', () => {
        const rows = [[{ matra: 1, bol: 'Ge (ghuisa)', technique: '' }]];
        expect(bolsHaveIndicators(rows)).toBe(true);
    });

    it('returns true when rows contain (ghisa)', () => {
        const rows = [[{ matra: 1, bol: 'Ge (ghisa)', technique: '' }]];
        expect(bolsHaveIndicators(rows)).toBe(true);
    });

    it('returns false when rows have no indicators', () => {
        const rows = [[{ matra: 1, bol: 'Dhin', technique: 'Taali' }]];
        expect(bolsHaveIndicators(rows)).toBe(false);
    });
});

// ── applyBolIndicators ────────────────────────────────────────────────────────

describe('applyBolIndicators', () => {
    it('strips (thapki) from bol text and sets clean name', () => {
        const div = document.createElement('div');
        applyBolIndicators(div, 'Na (thapki)');
        expect(div.textContent?.startsWith('Na')).toBe(true);
        expect(div.textContent).not.toContain('(thapki)');
    });

    it('strips (ghuisa) from bol text and sets clean name', () => {
        const div = document.createElement('div');
        applyBolIndicators(div, 'Ge (ghuisa)');
        expect(div.textContent?.startsWith('Ge')).toBe(true);
        expect(div.textContent).not.toContain('(ghuisa)');
    });

    it('appends a thapki indicator dot', () => {
        const div = document.createElement('div');
        applyBolIndicators(div, 'Na (thapki)');
        expect(div.querySelector('.bol-indicator--thapki')).not.toBeNull();
    });

    it('appends a ghuisa indicator dot', () => {
        const div = document.createElement('div');
        applyBolIndicators(div, 'Ge (ghuisa)');
        expect(div.querySelector('.bol-indicator--ghuisa')).not.toBeNull();
    });

    it('does not append any indicator for a plain bol', () => {
        const div = document.createElement('div');
        applyBolIndicators(div, 'Dhin');
        expect(div.querySelector('.bol-indicator')).toBeNull();
        expect(div.textContent).toBe('Dhin');
    });
});

// ── VIBHAG_DIVIDERS ───────────────────────────────────────────────────────────

describe('VIBHAG_DIVIDERS', () => {
    it('has an entry for every standard beat count', () => {
        const expectedBeats = [6, 7, 8, 12, 14, 16];
        expectedBeats.forEach(beats => {
            expect(VIBHAG_DIVIDERS).toHaveProperty(String(beats));
        });
    });

    it('Keherwa (8B) divides after matra 4', () => {
        expect(VIBHAG_DIVIDERS[8]).toEqual([4]);
    });

    it('Ektal (12B) has 5 dividers', () => {
        expect(VIBHAG_DIVIDERS[12]).toHaveLength(5);
    });

    it('Deepchandi (14B) divides at 3, 7, 10', () => {
        expect(VIBHAG_DIVIDERS[14]).toEqual([3, 7, 10]);
    });

    it('Addha/Teental (16B) divides after 4, 8, 12', () => {
        expect(VIBHAG_DIVIDERS[16]).toEqual([4, 8, 12]);
    });
});

// ── escapeHtml / createElement (XSS safety) ───────────────────────────────────

describe('escapeHtml', () => {
    it('escapes HTML-significant characters', () => {
        expect(escapeHtml(`<img src=x onerror="a('b')">&`))
            .toBe('&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
    });

    it('leaves plain text untouched', () => {
        expect(escapeHtml('Keherwa · Patrón Principal')).toBe('Keherwa · Patrón Principal');
    });
});

describe('createElement', () => {
    it('renders string content as text, not HTML', () => {
        const el = createElement('p', {}, '<img src=x onerror=alert(1)>');
        expect(el.children.length).toBe(0);
        expect(el.textContent).toBe('<img src=x onerror=alert(1)>');
    });
});

// ── lehrasForTaal / fillLehraSelect ───────────────────────────────────────────

describe('lehrasForTaal', () => {
    it('returns only the lehras of the given taal', () => {
        const dadra = lehrasForTaal('dadra');
        expect(dadra).toHaveLength(1);
        expect(dadra[0].url).toBe('https://www.youtube.com/embed/yQMJTiumpJo');
        expect(lehrasForTaal('teental')).toHaveLength(8);
    });

    it('returns an empty list for a taal without lehras', () => {
        expect(lehrasForTaal('rupak')).toEqual([]);
    });

    it('gives Keherwa the Teental lehras (two Keherwa cycles = one Teental cycle)', () => {
        expect(lehrasForTaal('keherwa')).toEqual(lehrasForTaal('teental'));
        expect(lehrasForTaal('keherwa')).toHaveLength(8);
    });

    it('every LEHRA_SHARED_TAALS entry points at real taals', () => {
        Object.entries(LEHRA_SHARED_TAALS).forEach(([taal, others]) => {
            expect(Object.keys(TAALS)).toContain(taal);
            others.forEach(o => expect(Object.keys(TAALS)).toContain(o));
        });
    });
});

describe('fillLehraSelect', () => {
    const newSelect = (): HTMLSelectElement => document.createElement('select');

    it('preselects selectedUrl', () => {
        const sel = newSelect();
        const url = 'https://www.youtube.com/embed/_iPJmUH0zqA';
        fillLehraSelect(sel, lehrasForTaal('teental'), { selectedUrl: url });
        expect(sel.options).toHaveLength(8);
        expect(sel.value).toBe(url);
    });

    it('shows a disabled none option for an empty list', () => {
        const sel = newSelect();
        fillLehraSelect(sel, []);
        expect(sel.options).toHaveLength(1);
        expect(sel.options[0].value).toBe('');
        expect(sel.options[0].disabled).toBe(true);
        expect(sel.options[0].textContent).toBeTruthy();
    });

    it('groups by taal ordered by beats when grouped', () => {
        const sel = newSelect();
        fillLehraSelect(sel, LEHRAS, { grouped: true });
        const groups = Array.from(sel.querySelectorAll('optgroup'));
        expect(groups.map(g => g.label)).toEqual([TAALS.dadra.name, TAALS.deepchandi.name, TAALS.teental.name]);
        expect(groups[0].querySelectorAll('option')).toHaveLength(1);
        expect(groups[1].querySelectorAll('option')).toHaveLength(1);
        expect(groups[2].querySelectorAll('option')).toHaveLength(8);
    });

    it('appends after existing options', () => {
        const sel = newSelect();
        const placeholder = document.createElement('option');
        placeholder.value = '';
        sel.appendChild(placeholder);
        fillLehraSelect(sel, lehrasForTaal('dadra'));
        expect(sel.options[0]).toBe(placeholder);
        expect(sel.options).toHaveLength(2);
    });
});

describe('parseBpm', () => {
    it('clamps to 40–400 and falls back on garbage', () => {
        expect(parseBpm('-10', 120)).toBe(40);
        expect(parseBpm('1000', 120)).toBe(400);
        expect(parseBpm('', 120)).toBe(120);
        expect(parseBpm('abc', 80)).toBe(80);
        expect(parseBpm('95', 120)).toBe(95);
    });
});
