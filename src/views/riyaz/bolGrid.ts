/**
 * BOL GRID — taal bols as rows of matra cells
 * Used in step 2 for the block's variation and for the laggi reading aid.
 */

import { createElement, applyBolIndicators, VIBHAG_DIVIDERS, isMobileLayout } from '../../core/utils.js';
import type { Matra } from '../../types.js';

/** Same threshold as the taal view: words this long get the cell-scaled mobile font. */
const LONG_BOL_CHARS = 5;

export function renderBolGrid(rows: Matra[][], beats: number): HTMLElement {
    const wrapper = createElement('div', { className: 'session-bol-grid' });
    const dividers = isMobileLayout() ? [] : (VIBHAG_DIVIDERS[beats] ?? []);

    rows.forEach((row, rowIndex) => {
        const rowDiv = createElement('div', { className: `taal-row-separator ${rowIndex > 0 ? 'mt-6' : ''}` });
        const grid = createElement('div', { className: `grid gap-4 pt-6 grid-cols-${row.length}` });
        row.forEach(matra => {
            const cell = createElement('div', { className: 'bol-cell' });
            if (dividers.includes(matra.matra)) cell.classList.add('bol-cell--vibhag-end');
            cell.appendChild(createElement('div', { className: 'matra-number mono-font' }, `M${matra.matra}`));
            const bolEl = createElement('div', { className: 'bol-text' });
            applyBolIndicators(bolEl, matra.bol);
            if ((bolEl.textContent ?? '').split(/\s+/).some(w => w.length >= LONG_BOL_CHARS)) {
                bolEl.classList.add('bol-text--long');
            }
            cell.appendChild(bolEl);
            if (matra.technique === 'Taali' || matra.technique === 'Khali' || matra.technique === 'Bhari') {
                cell.appendChild(createElement('span', { className: 'technique-badge' }, matra.technique));
            }
            grid.appendChild(cell);
        });
        rowDiv.appendChild(grid);
        wrapper.appendChild(rowDiv);
    });

    return wrapper;
}
