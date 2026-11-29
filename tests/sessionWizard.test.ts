/**
 * SESSION WIZARD TESTS
 * A #share= link must not overwrite an unsaved session draft.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../src/core/supabase', () => ({ db: {} }));

import { SessionWizardView } from '../src/views/riyaz/sessionWizard';
import { loadSessionDraft, LS_DRAFT_KEY, blocksToHash } from '../src/views/riyaz/wizardDraft';
import type { SessionBlock } from '../src/types';

const practiced: SessionBlock = {
    id: 'b1', type: 'practice', taalId: 'keherwa', taalName: 'Keherwa', variationName: 'Patrón Principal',
    supportType: 'metronome', supportRef: '120 BPM', supportUrl: '', bpmStart: 120, timerMode: 'free',
    durationSecs: 300, completedAt: 1,
};

function storeDraft(): void {
    localStorage.setItem(LS_DRAFT_KEY, JSON.stringify({
        savedAt: Date.now(), elapsedSecs: 0,
        state: { startedAt: Date.now(), blocks: [practiced, { ...practiced, id: 'b2', durationSecs: 0, completedAt: undefined }], currentBlockIndex: 1, notes: 'my notes' },
    }));
}

function openShareLink(): void {
    const shared: SessionBlock = { ...practiced, id: 's1', durationSecs: undefined, completedAt: undefined };
    window.location.hash = `#share=${blocksToHash('Plan', [shared])}`;
}

beforeEach(() => {
    localStorage.clear();
    window.location.hash = '';
});

describe('share link with an unsaved session', () => {
    it('shows the recovery banner instead of the shared plan', () => {
        storeDraft();
        openShareLink();
        const el = new SessionWizardView().render();
        expect(el.querySelector('.session-draft-recovery')).not.toBeNull();
    });

    it('keeps the draft untouched', () => {
        storeDraft();
        openShareLink();
        new SessionWizardView().render();
        expect(loadSessionDraft()?.state.notes).toBe('my notes');
        expect(loadSessionDraft()?.state.blocks[0].durationSecs).toBe(300);
    });

    it('tells the user the shared plan is waiting', () => {
        storeDraft();
        openShareLink();
        const el = new SessionWizardView().render();
        expect(el.querySelector('.session-share-pending')).not.toBeNull();
    });

    it('opens the shared plan directly when there is no draft', () => {
        openShareLink();
        const el = new SessionWizardView().render();
        expect(el.querySelector('.session-draft-recovery')).toBeNull();
    });
});
