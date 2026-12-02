/**
 * NAVIGATION — current view survives a page reload
 * Reloading (or switching language, which reloads) keeps the user on the view
 * they were on; a fresh open and a shared session link still start on Riyaz.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { rememberView, initialView } from '../src/components/navigation';
import { CONFIG } from '../src/core/config';

beforeEach(() => {
    sessionStorage.clear();
    history.replaceState(null, '', '/');
});

describe('initial view', () => {
    it('starts on Riyaz when nothing was visited in this tab', () => {
        expect(initialView()).toBe(CONFIG.VIEWS.RIYAZ);
    });

    it('returns to the view that was open before the reload', () => {
        rememberView(CONFIG.VIEWS.STATS);
        expect(initialView()).toBe(CONFIG.VIEWS.STATS);
        rememberView('deepchandi');
        expect(initialView()).toBe('deepchandi');
    });

    it('a shared session link always opens Riyaz', () => {
        rememberView(CONFIG.VIEWS.STATS);
        history.replaceState(null, '', '/#share=abc');
        expect(initialView()).toBe(CONFIG.VIEWS.RIYAZ);
    });

    it('ignores an unknown or removed view id', () => {
        sessionStorage.setItem('dholak_current_view', 'not-a-view');
        expect(initialView()).toBe(CONFIG.VIEWS.RIYAZ);
    });
});
