/**
 * UTILITY FUNCTIONS
 * Reusable helper functions
 */

import { t } from '../i18n/index.js';
import { CONFIG } from './config.js';
import { LEHRAS, LEHRA_SHARED_TAALS } from '../data/lehras.js';
import { TAALS } from '../data/taals/index.js';
import type { ElementAttributes, Lehra, Matra } from '../types';

/**
 * Creates an HTML element with attributes and content
 * @param tag - HTML tag name
 * @param attributes - Element attributes
 * @param content - Element content
 * @returns Created HTML element
 */
/** BPM typed by the user or read from a shared link, clamped to CONFIG.METRONOME; `fallback` if not a number. */
export function parseBpm(value: string | number | undefined, fallback: number): number {
    const n = typeof value === 'number' ? value : parseInt(value ?? '', 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(CONFIG.METRONOME.MAX_BPM, Math.max(CONFIG.METRONOME.MIN_BPM, Math.round(n)));
}

/** Same breakpoint as the `@media (max-width: 768px)` rules in css/styles.css. */
export const MOBILE_QUERY = '(max-width: 768px)';

/** True when the mobile layout applies (shared by JS layouts and the CSS breakpoint). */
export function isMobileLayout(): boolean {
    return typeof window.matchMedia === 'function'
        ? window.matchMedia(MOBILE_QUERY).matches
        : window.innerWidth <= 768;
}

/** HTML-escape a string before interpolating it into an innerHTML template. */
/** Canonical (DB) name of a taal's main pattern — always stored in Spanish. */
export const MAIN_PATTERN_NAME = 'Patrón Principal';

/** Display label for a stored variation name: the main pattern is translated, others are shown as-is. */
export function variationLabel(name: string | undefined): string {
    return !name || name === MAIN_PATTERN_NAME ? t('step1.blockPatternMain') : name;
}

export function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function createElement(
    tag: string,
    attributes: ElementAttributes = {},
    content: string | HTMLElement | HTMLElement[] | null = null
): HTMLElement {
    const element = document.createElement(tag);
    
    Object.entries(attributes).forEach(([key, value]) => {
        if (key === 'className') {
            element.className = value as string;
        } else if (key === 'dataset' && typeof value === 'object') {
            Object.entries(value as Record<string, string>).forEach(([dataKey, dataValue]) => {
                element.dataset[dataKey] = dataValue;
            });
        } else if (key === 'style' && typeof value === 'object') {
            Object.assign(element.style, value);
        } else {
            element.setAttribute(key, String(value));
        }
    });
    
    if (content !== null) {
        if (Array.isArray(content)) {
            content.forEach(child => {
                if (child instanceof HTMLElement) {
                    element.appendChild(child);
                }
            });
        } else if (content instanceof HTMLElement) {
            element.appendChild(content);
        } else {
            // textContent, not innerHTML: content often comes from shared links or the DB
            element.textContent = content;
        }
    }
    
    return element;
}

/**
 * Creates the colour legend for bol indicators (thapki/ghuisa).
 * Can be inserted into any view that shows bol cells.
 */
export function createBolIndicatorsLegend(): HTMLElement {
    const legend = document.createElement('div');
    legend.className = 'bol-indicators-legend';

    const items = [
        {
            cls: 'bol-indicator--thapki',
            label: 'Thapki',
            desc: t('taal.legendThapkiDesc')
        },
        {
            cls: 'bol-indicator--ghuisa',
            label: 'Ghuisa',
            desc: t('taal.legendGhuisaDesc')
        }
    ];

    items.forEach(({ cls, label, desc }) => {
        const item = document.createElement('span');
        item.className = 'bol-indicators-legend__item';

        const dot = document.createElement('span');
        dot.className = `bol-indicator ${cls}`;

        const text = document.createElement('span');
        text.innerHTML = `<strong>${label}</strong><span class="text-muted"> — ${desc}</span>`;

        item.appendChild(dot);
        item.appendChild(text);
        legend.appendChild(item);
    });

    return legend;
}

const _bolIndicatorPattern = /\(thapki[^)]*\)|\(ghu?is[ao][^)]*\)/i;

/**
 * Returns true if the JSON text of the rows contains "(thapki)", "(ghisa)" or "(ghuisa)".
 * Works with any row structure (Taal rows or KaydaRow[]).
 */
export function bolsHaveIndicators(rows: unknown): boolean {
    return _bolIndicatorPattern.test(JSON.stringify(rows));
}

/**
 * Parses bol text looking for "(thapki)" and/or "(ghisa)"/"(ghuisa)".
 * Returns the clean name and appends colour indicator dots to the given container.
 *
 * Usage: instead of `createElement('div', {className:'bol-text'}, matra.bol)`,
 *        create an empty div and call `applyBolIndicators(div, matra.bol)`.
 */
export function applyBolIndicators(container: HTMLElement, bolText: string): void {
    const hasThapki = /\(thapki[^)]*\)/i.test(bolText);
    const hasGhisa  = /\(ghu?is[ao][^)]*\)/i.test(bolText);

    // Clean name: strip all parentheses containing thapki/ghisa/ghuisa
    const cleanName = bolText
        .replace(/\s*\(thapki[^)]*\)/gi, '')
        .replace(/\s*\(ghu?is[ao][^)]*\)/gi, '')
        .trim();

    container.textContent = cleanName;

    if (hasThapki || hasGhisa) {
        const indicators = document.createElement('span');
        indicators.className = 'bol-indicators bol-indicators--inline';

        if (hasThapki) {
            const dot = document.createElement('span');
            dot.className = 'bol-indicator bol-indicator--thapki';
            dot.title = 'Thapki';
            indicators.appendChild(dot);
        }
        if (hasGhisa) {
            const dot = document.createElement('span');
            dot.className = 'bol-indicator bol-indicator--ghuisa';
            dot.title = 'Ghuisa';
            indicators.appendChild(dot);
        }
        container.appendChild(indicators);
    }
}

/**
 * Vibhag dividers by beat count.
 * Values are the matra numbers after which an orange vertical
 * separator line appears (desktop only).
 */
export const VIBHAG_DIVIDERS: Record<number, number[]> = {
    6:  [3],              // Dadra:      3+3
    7:  [3, 5],           // Rupak:      3+2+2
    8:  [4],              // Keherwa:    4+4
    10: [2, 5, 7],        // Jhaptal:    2+3+2+3
    12: [2, 4, 6, 8, 10], // Ektal:      2+2+2+2+2+2
    14: [3, 7, 10],       // Deepchandi: 3+4+3+4
    16: [4, 8, 12],       // Addha/Teental: 4+4+4+4
};

/**
 * Splits a row of matras into vibhags on mobile (< 768px); on desktop returns the row as is.
 * Splits by matra number using VIBHAG_DIVIDERS, so it works whether a row holds a full cycle
 * or half a cycle. Empty groups are never produced. Taals without dividers fall back to groups of 4.
 */
export function splitIntoVibhags(row: Matra[], beats: number): Matra[][] {
    if (!isMobileLayout()) return [row];
    const dividers = VIBHAG_DIVIDERS[beats];
    if (!dividers) return chunkArray(row, 4);

    const groups: Matra[][] = [];
    let current: Matra[] = [];
    row.forEach(matra => {
        current.push(matra);
        if (dividers.includes(matra.matra)) {
            groups.push(current);
            current = [];
        }
    });
    if (current.length > 0) groups.push(current);
    return groups;
}

/**
 * Splits an array into sub-arrays of size `size`.
 */
export function chunkArray<T>(arr: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < arr.length; i += size) {
        chunks.push(arr.slice(i, i + size));
    }
    return chunks;
}

/**
 * Creates a standard section header with title and subtitle.
 */
export function createSectionHeader(title: string, subtitle: string): HTMLElement {
    const header = createElement('div', { className: 'mb-8' });
    header.appendChild(createElement('h2', { className: 'section-title' }, title));
    header.appendChild(createElement('p', { className: 'section-subtitle' }, subtitle));
    return header;
}

/**
 * Connects a search input to a list of filterable cards.
 * Each item has `el` (the DOM element) and `index` (searchable text in lowercase).
 * Shows `emptyMsg` when no item matches.
 */
export function setupSearchFilter(
    searchInput: HTMLInputElement,
    items: Array<{ el: HTMLElement; index: string }>,
    emptyMsg: HTMLElement,
    counter?: HTMLElement
): void {
    const updateCounter = (visibleCount: number, query: string) => {
        if (!counter) return;
        counter.textContent = query
            ? t('kaydas.counterFiltered', visibleCount, items.length)
            : t('kaydas.counter', items.length);
    };

    // Set initial count
    updateCounter(items.length, '');

    searchInput.addEventListener('input', () => {
        const query = searchInput.value.trim().toLowerCase();
        let visibleCount = 0;
        items.forEach(({ el, index }) => {
            const visible = query === '' || index.includes(query);
            el.style.display = visible ? '' : 'none';
            if (visible) visibleCount++;
        });
        emptyMsg.style.display = visibleCount > 0 ? 'none' : '';
        updateCounter(visibleCount, query);
    });
}

// ── LEHRAS ───────────────────────────────────────────────────────────────────

/**
 * Lehras usable for one taal (taal id = key of TAALS), in data order:
 * its own lehras plus those of the taals listed in LEHRA_SHARED_TAALS.
 */
export function lehrasForTaal(taalId: string): Lehra[] {
    const taals = [taalId, ...(LEHRA_SHARED_TAALS[taalId] ?? [])];
    return LEHRAS.filter(l => taals.includes(l.taal) && l.url);
}

/**
 * Appends lehra <option>s to a select (existing options are kept).
 * `grouped` wraps them in one <optgroup> per taal, ordered by beats ascending.
 * An empty list adds a single disabled "no lehras" option.
 * A `selectedUrl` outside the list (a saved block whose lehra belongs to another
 * taal) is kept as an extra first option when `selectedLabel` is given, so editing
 * that block does not silently swap or drop its lehra.
 */
export function fillLehraSelect(
    select: HTMLSelectElement,
    lehras: Lehra[],
    options: { selectedUrl?: string; selectedLabel?: string; grouped?: boolean } = {}
): void {
    const { selectedUrl, selectedLabel } = options;
    const keepSaved = !!selectedUrl && !!selectedLabel && !lehras.some(l => l.url === selectedUrl);
    if (keepSaved) {
        select.appendChild(createElement('option', { value: selectedUrl }, selectedLabel));
    }

    if (lehras.length === 0) {
        if (!keepSaved) {
            select.appendChild(createElement('option', { value: '', disabled: 'true' }, t('step1.lehraNone')));
        }
        if (keepSaved) select.value = selectedUrl;
        return;
    }

    const toOption = (l: Lehra): HTMLOptionElement =>
        createElement('option', { value: l.url }, l.label) as HTMLOptionElement;

    if (!options.grouped) {
        lehras.forEach(l => select.appendChild(toOption(l)));
    } else {
        const taalIds = [...new Set(lehras.map(l => l.taal))]
            .sort((a, b) => (TAALS[a]?.beats ?? Infinity) - (TAALS[b]?.beats ?? Infinity));
        taalIds.forEach(id => {
            const group = createElement('optgroup', { label: TAALS[id]?.name ?? id });
            lehras.filter(l => l.taal === id).forEach(l => group.appendChild(toOption(l)));
            select.appendChild(group);
        });
    }

    // Set after the options exist: selection set on detached options is not reliable
    if (selectedUrl && (keepSaved || lehras.some(l => l.url === selectedUrl))) {
        select.value = selectedUrl;
    }
}
