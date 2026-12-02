/**
 * VARIATION OPTIONS — Riyaz variation dropdown
 * Shared by step 1 (add block) and the step 2 edit panel: main pattern and variations.
 * Laggis are offered inside the running block (laggiAid.ts); tirekite exercises are never practice blocks.
 */

import { createElement, MAIN_PATTERN_NAME } from '../../core/utils.js';
import { TAALS } from '../../data/taals/index.js';
import { t } from '../../i18n/index.js';

/** Value of the main-pattern option (the block stores MAIN_PATTERN_NAME for it). */
export const MAIN_OPTION_VALUE = '__main__';

export function fillVariationOptions(select: HTMLSelectElement, taalId: string, selectedName?: string): void {
    select.innerHTML = '';
    select.appendChild(createElement('option', { value: MAIN_OPTION_VALUE }, t('step1.blockPatternMain')));

    const variations = TAALS[taalId]?.variations ?? [];
    variations.filter(v => !v.group).forEach(v => {
        select.appendChild(createElement('option', { value: v.name }, v.name));
    });

    // A block saved before laggis left the dropdown keeps its laggi selectable, so editing it does not reset it
    const legacyLaggi = variations.find(v => v.group === 'laggi' && v.name === selectedName);
    if (legacyLaggi) select.appendChild(createElement('option', { value: legacyLaggi.name }, legacyLaggi.name));

    const isMain = selectedName === MAIN_PATTERN_NAME || selectedName === t('step1.blockPatternMain');
    const match = Array.from(select.options).find(o => o.value === selectedName);
    select.value = isMain || !match ? MAIN_OPTION_VALUE : match.value;
}
