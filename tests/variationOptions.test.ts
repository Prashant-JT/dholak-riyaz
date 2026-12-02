/**
 * VARIATION OPTIONS TESTS
 * Riyaz variation dropdown: main pattern and variations only.
 * Laggis are offered inside the running block (laggi aid); tirekite exercises are never practice blocks.
 */

import { describe, it, expect } from 'vitest';
import { fillVariationOptions } from '../src/views/riyaz/variationOptions';
import { MAIN_PATTERN_NAME } from '../src/core/utils';
import { TAALS } from '../src/data/taals/index';

function filled(taalId: string, selected?: string): HTMLSelectElement {
    const s = document.createElement('select');
    fillVariationOptions(s, taalId, selected);
    return s;
}

describe('fillVariationOptions', () => {
    it('lists the main pattern, then every untagged variation in data order', () => {
        const values = Array.from(filled('keherwa').options).map(o => o.value);
        const expected = (TAALS.keherwa.variations ?? []).filter(v => !v.group).map(v => v.name);
        expect(values).toEqual(['__main__', ...expected]);
    });

    it('never lists laggis or tirekite exercises', () => {
        ['keherwa', 'dadra', 'deepchandi'].forEach(id => {
            const values = Array.from(filled(id).options).map(o => o.value);
            const tagged = (TAALS[id].variations ?? []).filter(v => v.group).map(v => v.name);
            expect(tagged.length).toBeGreaterThan(0);
            tagged.forEach(name => expect(values).not.toContain(name));
        });
    });

    it('keeps a laggi already chosen in an older block, so editing does not reset it', () => {
        const s = filled('deepchandi', 'Laagi Deepchandi/Rupak');
        expect(s.value).toBe('Laagi Deepchandi/Rupak');
        expect(Array.from(filled('deepchandi').options).map(o => o.value)).not.toContain('Laagi Deepchandi/Rupak');
    });

    it('keeps the selected variation', () => {
        expect(filled('keherwa', 'Keherwa variación 6 (Fast)').value).toBe('Keherwa variación 6 (Fast)');
    });

    it('selects the main pattern by its stored name, and by default', () => {
        expect(filled('keherwa', MAIN_PATTERN_NAME).value).toBe('__main__');
        expect(filled('keherwa', 'gone variation').value).toBe('__main__');
    });
});
