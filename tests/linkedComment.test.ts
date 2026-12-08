/**
 * NOTIFICATION LINK — '#stats=<comment id>' opens the history on that comment
 * sessionHasRecording finds the take's session; revealComment opens its row and scrolls to the comment.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../src/core/supabase', () => ({ db: {} }));

import { revealComment, sessionHasRecording, bindHistoryNotes } from '../src/views/stats/statsHistory';
import type { SupabaseSession } from '../src/views/stats/statsTypes';

const PATH = 'meera/2026-12-07/abc-123.webm';

function session(blocks: Record<string, unknown>[]): SupabaseSession {
    return { id: 's1', user_id: 'meera', saved_at: '2026-12-07T20:00:00Z', total_secs: 600, notes: null, blocks } as unknown as SupabaseSession;
}

describe('sessionHasRecording', () => {
    it('finds a take in the recordings list', () => {
        expect(sessionHasRecording(session([{ type: 'practice', recordings: [{ path: 'x' }, { path: PATH }] }]), PATH)).toBe(true);
    });

    it('finds the legacy single recording_path', () => {
        expect(sessionHasRecording(session([{ type: 'practice', recording_path: PATH }]), PATH)).toBe(true);
    });

    it('is false when no block holds the take', () => {
        expect(sessionHasRecording(session([{ type: 'warmup' }, { type: 'practice', recordings: [{ path: 'other' }] }]), PATH)).toBe(false);
    });
});

describe('revealComment', () => {
    let root: HTMLElement;

    beforeEach(() => {
        Element.prototype.scrollIntoView = () => { /* not implemented by happy-dom */ };
        root = document.createElement('div');
        root.innerHTML = `<table><tbody>
            <tr class="stats-history-row--expandable" data-detail="d1"><td><span class="stats-expand-btn">▶</span></td></tr>
            <tr id="d1" class="stats-detail-row" style="display:none"><td>
                <ul><li class="rec-review-comment" data-review-id="c-1">Nice</li></ul>
            </td></tr>
        </tbody></table>`;
        document.body.appendChild(root);
        bindHistoryNotes(root);
    });

    it('opens the collapsed session row and highlights the comment', () => {
        expect(revealComment(root, 'c-1')).toBe(true);
        expect(root.querySelector<HTMLElement>('#d1')?.style.display).toBe('table-row');
        expect(root.querySelector('.stats-expand-btn')?.classList.contains('stats-expand-btn--open')).toBe(true);
        expect(root.querySelector('.rec-review-comment')?.classList.contains('is-linked')).toBe(true);
    });

    it('returns false when the comment is not on screen (deleted)', () => {
        expect(revealComment(root, 'gone')).toBe(false);
        expect(root.querySelector<HTMLElement>('#d1')?.style.display).toBe('none');
    });
});
