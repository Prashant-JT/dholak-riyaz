/**
 * SESSION WIZARD VIEW — Orchestrator
 * Three steps: Set up → Practise (block by block) → Summary.
 *
 *   - wizardDraft.ts   → draft persistence, templates, share URL
 *   - wizardStep1.ts   → session setup
 *   - wizardStep2.ts   → block-by-block practice
 *   - wizardStep3.ts   → summary and save to Supabase
 */

import { createElement, variationLabel } from '../../core/utils.js';
import { t } from '../../i18n/index.js';
import type { View, SessionBlock, SessionState } from '../../types.js';

import {
    saveSessionDraft,
    loadSessionDraft,
    clearSessionDraft,
    seedDefaultTemplates,
    hashToBlocks,
    type SessionDraft,
} from './wizardDraft.js';
export { updateSessionBadge } from './wizardDraft.js';

import {
    renderStep1,
    extractShareHash,
} from './wizardStep1.js';

import {
    renderStep2,
    stopTimer,
    stopMetronome,
    releaseRecorders,
    type Step2State,
    type Step2Callbacks,
} from './wizardStep2.js';

import { renderStep3 } from './wizardStep3.js';
import { clearRecordings } from './recordingDraft.js';
import { releaseScreen } from '../../core/wakeLock.js';
import { releaseLehraRamp } from './lehraRamp.js';

export class SessionWizardView implements View {
    private container!: HTMLElement;
    private sessionState!: SessionState;
    private blockStartTime: number = 0;
    /** A shared plan opened while an unsaved session exists: shown once that session is dealt with. */
    private pendingShare: { name: string; blocks: SessionBlock[] } | null = null;

    // Step2 state — managed here so it can be passed by reference
    private step2State: Step2State = {
        metronome:     null,
        timerInterval: null,
        cycleCount:    0,
    };

    public onLeave(): void {
        this.cleanupStep2();
    }

    /** Stop the block timer and metronome left over from Step 2. */
    private cleanupStep2(): void {
        const cleanupCb = {
            getState:   () => this.step2State,
            setState:   (patch: Partial<Step2State>) => { Object.assign(this.step2State, patch); },
            onComplete: () => { /* no-op for cleanup */ },
            onJump:     () => { /* no-op for cleanup */ },
        };
        stopTimer(cleanupCb);
        stopMetronome(cleanupCb);
        releaseRecorders();
        releaseLehraRamp();
        void releaseScreen('riyaz');
    }

    public render(): HTMLElement {
        // Clean up anything left over from a previous render
        this.cleanupStep2();

        seedDefaultTemplates();
        this.container = createElement('section', { id: 'riyaz', className: 'view-section' });

        const hashParam = extractShareHash();
        const share = hashParam ? hashToBlocks(hashParam) : null;
        const draft = loadSessionDraft();

        // 1. An unsaved session comes first: opening a shared link must never wipe it.
        //    The shared plan waits until that session is saved or discarded.
        if (draft) {
            if (share) this.pendingShare = share;
            this.renderDraftRecovery(draft);
            return this.container;
        }

        // 2. Shared link
        if (hashParam) {
            this.doStep1([], share);
            return this.container;
        }

        this.doStep1();
        return this.container;
    }

    // ── Step coordination ────────────────────────────────────────────────────

    private doStep1(blocks: SessionBlock[] = [], share: { name: string; blocks: SessionBlock[] } | null = null): void {
        // A shared plan held back by the recovery banner is offered as soon as step 1 opens
        if (!share && this.pendingShare) {
            share = this.pendingShare;
            this.pendingShare = null;
        }
        renderStep1(this.container, {
            onStart:  (b) => this.startSession(b),
            onStep1:  (b) => this.doStep1(b ?? []),
        }, blocks, share);
    }

    private startSession(blocks: SessionBlock[]): void {
        // Leftovers from an abandoned session must not attach to the new blocks
        void clearRecordings();
        this.sessionState = {
            startedAt: Date.now(),
            blocks: blocks.map(b => ({ ...b })),
            currentBlockIndex: 0,
            notes: '',
        };
        this.blockStartTime = Date.now();
        saveSessionDraft(this.sessionState, this.blockStartTime);
        this.doStep2();
    }

    private doStep2(): void {
        this.step2State.cycleCount = 0;
        window.scrollTo(0, 0);
        renderStep2(
            this.container,
            this.sessionState,
            this.blockStartTime,
            this.makeStep2Callbacks(),
        );
    }

    private makeStep2Callbacks(): Step2Callbacks {
        return {
            onComplete: () => {
                // currentBlockIndex was already incremented by completeCurrentBlock.
                // If the index exceeds the last block, the session is done.
                const done = this.sessionState.currentBlockIndex >= this.sessionState.blocks.length;
                if (!done) {
                    // Resume from any time already recorded on the next block (e.g. after a jump back)
                    const next = this.sessionState.blocks[this.sessionState.currentBlockIndex];
                    this.blockStartTime = Date.now() - (next?.durationSecs ?? 0) * 1000;
                    this.doStep2();
                } else {
                    this.doStep3();
                }
            },
            onJump: (targetIndex, newBlockStartTime) => {
                this.sessionState.currentBlockIndex = targetIndex;
                this.blockStartTime = newBlockStartTime;
                this.step2State.cycleCount = this.sessionState.blocks[targetIndex]?.cyclesCompleted ?? 0;
                this.doStep2();
            },
            getState: () => this.step2State,
            setState: (patch) => { Object.assign(this.step2State, patch); },
        };
    }

    private doStep3(): void {
        // Stop a recording still running on the last block so its take is stored
        releaseRecorders();
        void releaseScreen('riyaz');
        // Blocks never played (0 s, e.g. skipped by jumping to the last block) are
        // not part of the session: saving them would award medals for taals never played
        this.sessionState.blocks = this.sessionState.blocks.filter(b => (b.durationSecs ?? 0) > 0);
        window.scrollTo(0, 0);
        renderStep3(this.container, this.sessionState, {
            onNewSession: () => {
                clearSessionDraft();
                this.doStep1();
            },
        });
    }

    // ── Interrupted session recovery banner ──────────────────────────────────

    private renderDraftRecovery(draft: SessionDraft): void {
        this.container.innerHTML = '';

        if (draft.completed) {
            this.sessionState = draft.state;
            this.blockStartTime = 0;
            this.doStep3();
            return;
        }

        const allBlocksDone = draft.state.currentBlockIndex >= draft.state.blocks.length;

        const elapsedMin = Math.round((Date.now() - draft.savedAt) / 60000);
        const timeLabel = elapsedMin < 1 ? t('recovery.timeAgoLessThan1')
            : elapsedMin === 1 ? t('recovery.timeAgo1')
            : t('recovery.timeAgoN', elapsedMin);

        const completedCount = draft.state.blocks.filter(b => b.completedAt !== undefined).length;
        const totalBlocks = draft.state.blocks.length;

        const card = createElement('div', { className: 'session-draft-recovery' });
        if (this.pendingShare) {
            card.appendChild(createElement('p', { className: 'session-share-pending text-muted text-sm' },
                t('recovery.sharePending', this.pendingShare.name)));
        }
        card.appendChild(createElement('div', { className: 'session-draft-recovery__icon' }, allBlocksDone ? '🎉' : '🔄'));
        card.appendChild(createElement('h3', { className: 'session-draft-recovery__title' },
            allBlocksDone ? t('recovery.doneTitle') : t('recovery.interTitle')));
        card.appendChild(createElement('p', { className: 'session-draft-recovery__meta' },
            allBlocksDone
                ? t('recovery.doneBlocks', totalBlocks, timeLabel)
                : t('recovery.interMeta', completedCount, totalBlocks, draft.state.currentBlockIndex + 1, timeLabel)));

        const list = createElement('ul', { className: 'session-draft-recovery__list' });
        draft.state.blocks.forEach((b, i) => {
            const isCurrent = !allBlocksDone && i === draft.state.currentBlockIndex;
            const isDone = b.completedAt !== undefined;
            const label = b.type === 'warmup'
                ? `${t('step3.warmUp')} — ${b.kaydaName ?? ''}`
                : b.type === 'pickup'
                    ? `${t('step3.pickup')} — ${b.pickupName ?? ''}`
                    : `${b.taalName ?? ''} · ${variationLabel(b.variationName)}`;
            const prefix = isCurrent ? '▶ ' : isDone ? '✓ ' : '';
            const li = createElement('li', {
                className: isCurrent ? 'session-draft-recovery__list-item--current' : ''
            }, `${prefix}${label}${b.durationSecs ? ` (${Math.floor(b.durationSecs / 60)}:${String(b.durationSecs % 60).padStart(2, '0')})` : ''}`);
            list.appendChild(li);
        });
        card.appendChild(list);

        const actions = createElement('div', { className: 'session-draft-recovery__actions' });

        if (allBlocksDone) {
            // All blocks done but session was not saved — go straight to summary
            const finishBtn = createElement('button', { className: 'btn-primary' }, t('recovery.finishBtn'));
            finishBtn.addEventListener('click', () => {
                this.sessionState = draft.state;
                this.blockStartTime = 0;
                this.doStep3();
            });
            actions.appendChild(finishBtn);
        } else {
            // Session still in progress — offer continue or finish early
            const continueBtn = createElement('button', { className: 'btn-primary' }, t('recovery.continueBtn'));
            continueBtn.addEventListener('click', () => {
                this.sessionState = draft.state;
                this.blockStartTime = Date.now() - draft.elapsedSecs * 1000;
                this.doStep2();
            });
            actions.appendChild(continueBtn);

            // Escape hatch: finish early with the blocks already done
            if (completedCount > 0) {
                const finishEarlyBtn = createElement('button', { className: 'session-draft-recovery__finish-early' }, t('recovery.finishEarly', completedCount));
                finishEarlyBtn.addEventListener('click', () => {
                    // Keep only the blocks actually practised: unplayed blocks would be
                    // saved with 0 s and award "First <taal>" medals for taals never played
                    this.sessionState = {
                        ...draft.state,
                        blocks: draft.state.blocks.filter(b => b.completedAt !== undefined),
                    };
                    this.blockStartTime = 0;
                    this.doStep3();
                });
                actions.appendChild(finishEarlyBtn);
            }
        }

        const discardWrapper = createElement('div', { className: 'session-draft-recovery__discard-wrapper' });
        const discardBtn = createElement('button', { className: 'session-draft-recovery__discard' }, t('recovery.discardBtn'));
        const confirmRow = createElement('div', { className: 'session-discard-confirm', style: { display: 'none' } });
        confirmRow.appendChild(createElement('span', { className: 'text-muted text-sm' }, t('recovery.discardConfirm')));
        const confirmBtns = createElement('div', { className: 'flex gap-3 mt-3' });
        const yesBtn = createElement('button', { className: 'btn-danger flex-1' }, t('recovery.discardYes'));
        yesBtn.addEventListener('click', () => {
            clearSessionDraft();
            this.doStep1();
        });
        const noBtn = createElement('button', { className: 'btn-secondary flex-1' }, t('recovery.discardNo'));
        noBtn.addEventListener('click', () => {
            confirmRow.style.display = 'none';
            discardBtn.style.display = '';
        });
        confirmBtns.appendChild(yesBtn);
        confirmBtns.appendChild(noBtn);
        confirmRow.appendChild(confirmBtns);
        discardBtn.addEventListener('click', () => {
            discardBtn.style.display = 'none';
            confirmRow.style.display = '';
        });
        discardWrapper.appendChild(discardBtn);
        discardWrapper.appendChild(confirmRow);
        actions.appendChild(discardWrapper);

        card.appendChild(actions);
        this.container.appendChild(card);
    }
}
