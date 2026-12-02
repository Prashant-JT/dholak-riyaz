/**
 * LAGGI AID — step 2 reading aid
 * Lets the player pick one of the taal's laggis and read its bols under the variation.
 * The choice lives in block.laggiName (session draft only); toSessionBlock() never saves it.
 */

import { createElement } from '../../core/utils.js';
import { TAALS } from '../../data/taals/index.js';
import { t } from '../../i18n/index.js';
import type { SessionBlock } from '../../types.js';
import { renderBolGrid } from './bolGrid.js';

export function renderLaggiAid(block: SessionBlock, onChange: () => void): HTMLElement | null {
    if (block.type !== 'practice' || !block.taalId) return null;
    const taal = TAALS[block.taalId];
    const laggis = (taal?.variations ?? []).filter(v => v.group === 'laggi');
    if (!taal || laggis.length === 0) return null;
    if (laggis.some(v => v.name === block.variationName)) return null;   // the block already is a laggi

    const aid = createElement('div', { className: 'session-laggi-aid' });
    const selectId = `laggi-aid-${block.id}`;
    aid.appendChild(createElement('label', { className: 'session-laggi-aid__label', for: selectId }, t('step2.laggiLabel')));

    const select = createElement('select', { id: selectId, className: 'w-full' }) as HTMLSelectElement;
    select.appendChild(createElement('option', { value: '' }, t('step2.laggiNone')));
    laggis.forEach(v => select.appendChild(createElement('option', { value: v.name }, v.name)));
    aid.appendChild(select);

    const gridSlot = createElement('div', {});
    aid.appendChild(gridSlot);

    const show = (name: string): void => {
        gridSlot.innerHTML = '';
        const laggi = laggis.find(v => v.name === name);
        if (laggi) gridSlot.appendChild(renderBolGrid(laggi.rows, taal.beats));
    };

    // A stale name (block moved to another taal) counts as none
    select.value = laggis.some(v => v.name === block.laggiName) ? (block.laggiName ?? '') : '';
    show(select.value);

    select.addEventListener('change', () => {
        block.laggiName = select.value || undefined;
        show(select.value);
        onChange();
    });

    return aid;
}
