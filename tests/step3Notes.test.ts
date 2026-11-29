/**
 * STEP 3 TESTS
 * Session notes and the joint-session toggle survive a reload (they live in the draft).
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../src/core/supabase', () => ({ db: {} }));

import { renderStep3 } from '../src/views/riyaz/wizardStep3';
import { loadSessionDraft } from '../src/views/riyaz/wizardDraft';
import type { SessionState } from '../src/types';

function state(): SessionState {
    return {
        startedAt: Date.now(), currentBlockIndex: 1, notes: '',
        blocks: [{ id: 'b1', type: 'practice', taalId: 'keherwa', taalName: 'Keherwa', variationName: 'Patrón Principal',
            supportType: 'metronome', supportRef: '120 BPM', supportUrl: '', timerMode: 'free', durationSecs: 120 }],
    };
}

const cb = { onNewSession: () => {} };

beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); });

describe('step 3 notes', () => {
    it('shows notes already in the session', () => {
        const s = state(); s.notes = 'worked on tihai';
        const el = document.createElement('div');
        renderStep3(el, s, cb);
        expect((el.querySelector('textarea:not(.session-block-note__input)') as HTMLTextAreaElement).value).toBe('worked on tihai');
    });

    it('saves typed notes to the draft', () => {
        const el = document.createElement('div');
        renderStep3(el, state(), cb);
        const ta = el.querySelector('textarea:not(.session-block-note__input)') as HTMLTextAreaElement;
        ta.value = 'long note';
        ta.dispatchEvent(new Event('input'));
        vi.advanceTimersByTime(500);
        expect(loadSessionDraft()?.state.notes).toBe('long note');
        expect(loadSessionDraft()?.completed).toBe(true);
    });

    it('saves and restores the joint-session toggle', () => {
        const el = document.createElement('div');
        const s = state();
        renderStep3(el, s, cb);
        const box = el.querySelector('#joint-session-toggle') as HTMLInputElement;
        box.checked = true;
        box.dispatchEvent(new Event('change'));
        expect(loadSessionDraft()?.state.joint).toBe(true);

        const again = document.createElement('div');
        renderStep3(again, loadSessionDraft()!.state, cb);
        expect((again.querySelector('#joint-session-toggle') as HTMLInputElement).checked).toBe(true);
    });
});
