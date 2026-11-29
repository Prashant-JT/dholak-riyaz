/**
 * LEHRA SELECTOR TESTS
 * Riyaz step 1 warm-up default, and fillLehraSelect with a saved lehra outside the list.
 */

import { describe, it, expect } from 'vitest';
import { renderStep1 } from '../src/views/riyaz/wizardStep1';
import { fillLehraSelect, lehrasForTaal } from '../src/core/utils';
import { KAYDAS } from '../src/data/kaydas';
import { LEHRAS } from '../src/data/lehras';
import type { SessionBlock } from '../src/types';

describe('warm-up lehra default', () => {
    it('matches the taal of the default kayda', () => {
        const container = document.createElement('div');
        let added: SessionBlock[] = [];
        renderStep1(container, { onStart: () => {}, onStep1: b => { added = b ?? []; } });

        const warmUpBtn = Array.from(container.querySelectorAll('.session-add-btn'))[0] as HTMLButtonElement;
        warmUpBtn.click();

        const warm = added.find(b => b.type === 'warmup');
        const kaydaTaal = KAYDAS[warm?.kaydaId ?? '']?.taal.toLowerCase();
        const lehra = LEHRAS.find(l => l.url === warm?.lehraUrl);
        expect(lehra?.taal).toBe(kaydaTaal);
    });
});

describe('fillLehraSelect with a saved lehra not in the list', () => {
    const teental200 = 'https://www.youtube.com/embed/_iPJmUH0zqA';

    it('keeps the saved lehra selected via an extra option', () => {
        const sel = document.createElement('select');
        fillLehraSelect(sel, lehrasForTaal('dadra'), { selectedUrl: teental200, selectedLabel: '200 BPM - 108 ciclos - 9 mins' });
        expect(sel.value).toBe(teental200);
        expect(sel.selectedOptions[0].textContent).toBe('200 BPM - 108 ciclos - 9 mins');
        expect(sel.options).toHaveLength(2);
    });

    it('keeps the saved lehra even when the taal has no lehras', () => {
        const sel = document.createElement('select');
        fillLehraSelect(sel, lehrasForTaal('rupak'), { selectedUrl: teental200, selectedLabel: 'saved' });
        expect(sel.value).toBe(teental200);
    });

    it('without a label it does not invent an option', () => {
        const sel = document.createElement('select');
        fillLehraSelect(sel, lehrasForTaal('dadra'), { selectedUrl: teental200 });
        expect(sel.options).toHaveLength(1);
        expect(sel.value).toBe('https://www.youtube.com/embed/yQMJTiumpJo');
    });
});

describe('warm-up lehra on kayda change', () => {
    it('keeps a Teental lehra already chosen when switching to a Keherwa kayda', () => {
        const container = document.createElement('div');
        renderStep1(container, { onStart: () => {}, onStep1: () => {} });
        const form = container.querySelector('.session-form-card') as HTMLElement;
        const [lehraSel, kaydaSel] = Array.from(form.querySelectorAll('select')) as HTMLSelectElement[];
        const keherwaKayda = Object.entries(KAYDAS).find(([, k]) => k.taal === 'Keherwa')?.[0] ?? '';
        const teental200 = 'https://www.youtube.com/embed/_iPJmUH0zqA';
        lehraSel.value = teental200;
        kaydaSel.value = keherwaKayda;
        kaydaSel.dispatchEvent(new Event('change'));
        expect(lehraSel.value).toBe(teental200);
    });
});
