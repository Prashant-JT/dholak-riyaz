/**
 * NAVIGATION — current view survives a page reload
 * Reloading (or switching language, which reloads) keeps the user on the view
 * they were on; a fresh open and a shared session link still start on Riyaz.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { rememberView, initialView, takeLinkedComment } from '../src/components/navigation';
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

    it('a #stats link (Telegram notification) opens Stats and clears the hash', () => {
        history.replaceState(null, '', '/#stats');
        expect(initialView()).toBe(CONFIG.VIEWS.STATS);
        expect(window.location.hash).toBe('');
    });

    it('a #stats=<comment id> link opens Stats and hands the id over once', () => {
        const id = '3f2b8c1e-9a4d-4e7f-8b21-0c5d6e7f8a9b';
        history.replaceState(null, '', `/#stats=${id}`);
        expect(initialView()).toBe(CONFIG.VIEWS.STATS);
        expect(window.location.hash).toBe('');
        expect(takeLinkedComment()).toBe(id);
        expect(takeLinkedComment()).toBeNull();
    });

    it('a #stats link with a malformed id still opens Stats, without a comment', () => {
        history.replaceState(null, '', '/#stats=<img src=x>');
        expect(initialView()).toBe(CONFIG.VIEWS.STATS);
        expect(takeLinkedComment()).toBeNull();
    });

    it('ignores an unknown or removed view id', () => {
        sessionStorage.setItem('dholak_current_view', 'not-a-view');
        expect(initialView()).toBe(CONFIG.VIEWS.RIYAZ);
    });
});
