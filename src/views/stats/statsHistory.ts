/**
 * STATS — History card with filters, pagination, expandable block detail rows
 */

import { createElement, escapeHtml, variationLabel } from '../../core/utils.js';
import { t, tArray } from '../../i18n/index.js';
import type { UserStats, SupabaseSession, SupabaseBlock, ReviewStore } from './statsTypes.js';
import { gcDateStr } from './statsData.js';
import { TAAL_META, DEFAULT_TAAL_META } from './medals.js';
import { taalIdFromName } from '../../data/taals/lookup.js';
import { cardEl, cardTitle } from './statsKPIs.js';
import { effectiveSecs } from './statsData.js';
import { CONFIG } from '../../core/config.js';
import { getRecordingUrl, canPlayRecording } from '../../core/recordingStorage.js';
import { buildReviewHeader, mountReviews } from './statsReviewsUI.js';
import { enhanceAllAudio } from '../../components/audioPlayer.js';

const GC_TZ = CONFIG.TIMEZONE;

/**
 * @param focusPath - recording to show on the first render (notification link): opens the page of its session
 */
export function buildHistoryCard(
    d: UserStats, reviews: ReviewStore, onReviewerChange: () => void, focusPath: string | null = null
): HTMLElement {
    const PAGE_SIZE = 5;
    const card = cardEl();
    card.appendChild(cardTitle(t('stats.historyTitle')));

    const reviewHead = buildReviewHeader(reviews, onReviewerChange);
    card.appendChild(reviewHead);
    const onAuthNeeded = () => {
        reviewHead.scrollIntoView({ behavior: 'smooth', block: 'center' });
        reviewHead.classList.remove('is-flash');
        void reviewHead.offsetWidth;   // restart the animation
        reviewHead.classList.add('is-flash');
    };

    const filterRow = createElement('div', { className: 'stats-hist-filters' });

    const taalSel   = createElement('select', { className: 'stats-hist-filter-sel' }) as HTMLSelectElement;
    const taalNames = [t('stats.historyTaalAll'), ...Array.from(
        new Set(d.rawSessions.flatMap(s => s.blocks.map(b => b.taal_name).filter(Boolean)))
    ).sort()];
    taalNames.forEach((name, i) => {
        taalSel.appendChild(createElement('option', { value: i === 0 ? '' : name! }, name!) as HTMLOptionElement);
    });
    filterRow.appendChild(taalSel);

    const MONTH_FULL = tArray('stats.monthsFull');
    const monthSel   = createElement('select', { className: 'stats-hist-filter-sel' }) as HTMLSelectElement;
    monthSel.appendChild(createElement('option', { value: '' }, t('stats.historyMonthAll')) as HTMLOptionElement);
    const monthsSeen = new Set<string>();
    d.rawSessions.forEach(s => {
        const gc = gcDateStr(s.saved_at);
        monthsSeen.add(`${gc.slice(0, 4)}-${String(parseInt(gc.slice(5, 7)) - 1).padStart(2, '0')}`);
    });
    [...monthsSeen].sort().reverse().forEach(key => {
        const [yr, mo] = key.split('-');
        monthSel.appendChild(createElement('option', { value: key },
            `${MONTH_FULL[parseInt(mo)]} ${yr}`) as HTMLOptionElement);
    });
    filterRow.appendChild(monthSel);

    const resultCount = createElement('span', { className: 'stats-hist-count text-muted' });
    filterRow.appendChild(resultCount);
    card.appendChild(filterRow);

    const tableWrap  = createElement('div', { style: { overflowX: 'auto' } });
    card.appendChild(tableWrap);

    const pagination = createElement('div', { className: 'stats-hist-pagination' });
    card.appendChild(pagination);

    const MONTH_SHORT = tArray('stats.monthsShort');
    let currentPage   = 0;

    const renderPage = (filtered: SupabaseSession[]) => {
        const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
        if (currentPage >= totalPages) currentPage = totalPages - 1;
        const shown = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

        const start = filtered.length === 0 ? 0 : currentPage * PAGE_SIZE + 1;
        const end   = Math.min((currentPage + 1) * PAGE_SIZE, filtered.length);
        resultCount.textContent = filtered.length === 0
            ? t('stats.historyCountZero')
            : t('stats.historyCount', start, end, filtered.length);

        tableWrap.innerHTML = buildHistoryHTML(shown, MONTH_SHORT, reviews.enabled);
        enhanceAllAudio(tableWrap, 'audio.stats-block-audio');
        bindHistoryNotes(tableWrap);
        mountReviews(tableWrap, reviews, onAuthNeeded);

        pagination.innerHTML = '';
        if (totalPages <= 1) return;

        const prevBtn = createElement('button', { className: `stats-page-btn${currentPage === 0 ? ' stats-page-btn--disabled' : ''}` }, '‹');
        if (currentPage > 0) {
            prevBtn.addEventListener('click', () => { currentPage--; renderPage(filtered); });
        }
        pagination.appendChild(prevBtn);

        const range = 2;
        const from  = Math.max(0, currentPage - range);
        const to    = Math.min(totalPages - 1, currentPage + range);
        if (from > 0) pagination.appendChild(createElement('span', { className: 'stats-page-ellipsis' }, '…'));
        for (let pg = from; pg <= to; pg++) {
            const btn  = createElement('button', {
                className: `stats-page-btn${pg === currentPage ? ' stats-page-btn--active' : ''}`
            }, String(pg + 1));
            const page = pg;
            btn.addEventListener('click', () => { currentPage = page; renderPage(filtered); });
            pagination.appendChild(btn);
        }
        if (to < totalPages - 1) pagination.appendChild(createElement('span', { className: 'stats-page-ellipsis' }, '…'));

        const nextBtn = createElement('button', { className: `stats-page-btn${currentPage === totalPages - 1 ? ' stats-page-btn--disabled' : ''}` }, '›');
        if (currentPage < totalPages - 1) {
            nextBtn.addEventListener('click', () => { currentPage++; renderPage(filtered); });
        }
        pagination.appendChild(nextBtn);
    };

    const applyFilters = () => {
        const taalFilter  = taalSel.value;
        const monthFilter = monthSel.value;
        let filtered = [...d.rawSessions].reverse();
        if (taalFilter) {
            filtered = filtered.filter(s => s.blocks.some(b => b.taal_name === taalFilter));
        }
        if (monthFilter) {
            const [yr, mo] = monthFilter.split('-').map(Number);
            filtered = filtered.filter(s => {
                const gc = gcDateStr(s.saved_at);
                return parseInt(gc.slice(0, 4)) === yr && parseInt(gc.slice(5, 7)) - 1 === mo;
            });
        }
        currentPage = 0;
        renderPage(filtered);
    };

    taalSel.addEventListener('change', applyFilters);
    monthSel.addEventListener('change', applyFilters);

    // First render: newest first, on the page of the linked take if any
    const newestFirst = [...d.rawSessions].reverse();
    const focusIdx = focusPath ? newestFirst.findIndex(s => sessionHasRecording(s, focusPath)) : -1;
    currentPage = focusIdx > 0 ? Math.floor(focusIdx / PAGE_SIZE) : 0;
    renderPage(newestFirst);

    return card;
}

export function buildHistoryHTML(sessions: SupabaseSession[], monthNames: string[], withReviews = false): string {
    if (sessions.length === 0) {
        return `<p class="text-muted text-sm" style="padding:12px 0">${t('stats.historyNoData')}</p>`;
    }

    const tagCls = (name: string) => {
        if (name === 'Warm Up' || name === 'Pickup') return 'stats-tag--slate';
        const match = taalIdFromName(name);
        return (match ? TAAL_META[match] : undefined)?.tagCls ?? DEFAULT_TAAL_META.tagCls;
    };

    const supportLabel = (b: SupabaseBlock): string => {
        if (!b.support_type) return '';
        if (b.support_type === 'metronome') return t('stats.historySupMetronome');
        if (b.support_type === 'song')      return t('stats.historySupSong',  b.support_ref ?? t('stats.historyPractice'));
        if (b.support_type === 'lehra')     return t('stats.historySupLehra', b.support_ref ?? 'Lehra');
        return b.support_type;
    };

    const rows = sessions.map((s: import('./statsTypes.js').SupabaseSession, i: number) => {
        const gcStr  = gcDateStr(s.saved_at);
        const date2  = new Date(gcStr + 'T12:00:00Z');
        const date   = `${date2.getUTCDate()} ${monthNames[date2.getUTCMonth()]} ${date2.getUTCFullYear()}`;
        const timeStr = new Intl.DateTimeFormat('en-GB', {
            timeZone: GC_TZ, hour: '2-digit', minute: '2-digit', hour12: false
        }).format(new Date(s.saved_at));
        const dur = `${Math.round(effectiveSecs(s) / 60)} min`;

        const blockNames = s.blocks.map(b =>
            b.type === 'warmup'  ? t('stats.historyWarmUp')
            : b.type === 'pickup' ? t('stats.historyPickup')
            : (b.taal_name ?? t('stats.historyPractice'))
        );
        const tags = blockNames.map(b => `<span class="stats-tag ${tagCls(b)}">${escapeHtml(b)}</span>`).join('');

        const noteHtml = s.notes ? `<div class="stats-block-note">${escapeHtml(s.notes)}</div>` : '';

        const detailId = `stats-detail-row-${i}`;
        const blockDetailRows = s.blocks.map((b, bi) => {
            const blockLabel = b.type === 'warmup' ? t('stats.historyWarmUp')
                : b.type === 'pickup' ? `${t('stats.historyPickup')}: ${b.pickup_name ?? ''}`
                : `${b.taal_name ?? t('stats.historyPractice')}${b.variation_name ? ` · ${variationLabel(b.variation_name)}` : ''}`;
            const kayda  = b.kayda_name ? `<span class="stats-block-meta-item">${escapeHtml(b.kayda_name)}</span>` : '';
            // DB values are untrusted (rows can be edited by hand): only render real numbers
            const num = (v: unknown): string => (typeof v === 'number' && Number.isFinite(v) ? String(v) : '?');
            const bpmStr = (b.bpm_start || b.bpm_end)
                ? `<span class="stats-block-meta-item">${num(b.bpm_start)} → ${num(b.bpm_end)} BPM</span>` : '';
            const durStr = typeof b.duration_secs === 'number' && b.duration_secs > 0
                ? `<span class="stats-block-meta-item">${Math.round(b.duration_secs / 60)} min</span>` : '';
            const cycStr = typeof b.cycles_completed === 'number' && b.cycles_completed > 0
                ? `<span class="stats-block-meta-item">${escapeHtml(t('stats.historyCycles', b.cycles_completed))}</span>` : '';
            const supStr = b.support_type
                ? `<span class="stats-block-meta-item">${escapeHtml(supportLabel(b))}</span>` : '';
            const recStr = blockRecordings(b).map((rec, ri, all) => {
                const recUrl = getRecordingUrl(rec.path);
                if (!recUrl) return '';
                const label = rec.label || (all.length > 1 ? t('stats.historyTake', ri + 1) : t('stats.historyRecording'));
                // Fallback: if this browser cannot play the format, offer a download instead
                const player = canPlayRecording(rec.path)
                    ? `<audio class="stats-block-audio" controls preload="none" src="${escapeHtml(recUrl)}" aria-label="${escapeHtml(label)}"></audio>`
                    : `<div class="stats-block-rec-fallback">
                            <span class="text-muted text-sm">${escapeHtml(t('stats.historyRecUnsupported'))}</span>
                            <a class="btn-secondary stats-block-rec-dl" href="${escapeHtml(recUrl)}?download" target="_blank" rel="noopener">${escapeHtml(t('stats.historyRecDownload'))}</a>
                       </div>`;
                // Filled by mountReviews (reactions + timestamped comments)
                const reviewSlot = withReviews
                    ? `<div class="rec-review" data-rec-path="${escapeHtml(rec.path)}"></div>` : '';
                return `<div class="stats-block-rec">
                        <span class="stats-block-rec__label">${escapeHtml(label)}</span>
                        ${player}
                        ${reviewSlot}
                    </div>`;
            }).join('');
            return `<div class="stats-block-detail-row">
                    <span class="stats-block-detail-num">${bi + 1}</span>
                    <div class="stats-block-detail-body">
                        <span class="stats-block-detail-label">${escapeHtml(blockLabel)}</span>
                        <div class="stats-block-meta">${bpmStr}${durStr}${cycStr}${kayda}${supStr}</div>
                        ${b.note ? `<p class="stats-block-detail-note">${escapeHtml(b.note)}</p>` : ''}
                        ${recStr}
                    </div>
                </div>`;
        }).join('');

        const detailRow = `<tr id="${detailId}" class="stats-detail-row" style="display:none">
                <td colspan="4" class="stats-detail-cell">
                    <div class="stats-detail-inner">${blockDetailRows}${noteHtml}</div>
                </td>
            </tr>`;

        return `<tr class="stats-history-row--expandable" data-detail="${detailId}">
                <td class="stats-hist-date">${date}<br><span class="stats-hist-time">${t('stats.historyTimeAt')} ${timeStr}</span></td>
                <td class="stats-hist-dur">${dur}</td>
                <td>${tags}</td>
                <td><span class="stats-expand-btn" title="${t('stats.expandBlocks')}">▶</span></td>
            </tr>${detailRow}`;
    }).join('');

    return `<table class="stats-history-table">
            <thead><tr>
                <th>${t('stats.historyColDate')}</th><th>${t('stats.historyColDur')}</th><th>${t('stats.historyColBlocks')}</th><th></th>
            </tr></thead>
            <tbody>${rows}</tbody>
        </table>`;
}

/** True when one of the session's blocks holds this recording. */
export function sessionHasRecording(s: SupabaseSession, path: string): boolean {
    return s.blocks.some(b => blockRecordings(b).some(r => r.path === path));
}

/**
 * Opens the history row holding a comment, scrolls to it and flashes it.
 * @returns false when the comment is not on screen (deleted, or the take was not found)
 */
export function revealComment(root: HTMLElement, reviewId: string): boolean {
    const el = Array.from(root.querySelectorAll<HTMLElement>('.rec-review-comment'))
        .find(c => c.dataset.reviewId === reviewId);
    if (!el) return false;
    // Same toggle as a tap on the session row (bindHistoryNotes)
    const row = el.closest('tr.stats-detail-row')?.previousElementSibling;
    const isOpen = row?.querySelector('.stats-expand-btn--open') !== null;
    if (row instanceof HTMLElement && !isOpen) row.click();
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('is-linked');
    window.setTimeout(() => el.classList.remove('is-linked'), 2600);
    return true;
}

/** Recordings of a block: the takes list, or the single legacy path from v2.4.0. */
function blockRecordings(b: SupabaseBlock): { path: string; label?: string }[] {
    if (Array.isArray(b.recordings)) {
        return b.recordings.filter(r => r && typeof r.path === 'string')
            .map(r => ({ path: r.path, label: typeof r.label === 'string' ? r.label : undefined }));
    }
    return typeof b.recording_path === 'string' ? [{ path: b.recording_path }] : [];
}

export function bindHistoryNotes(container: HTMLElement): void {
    container.querySelectorAll<HTMLTableRowElement>('.stats-history-row--expandable').forEach(row => {
        row.addEventListener('click', () => {
            const targetId = row.dataset.detail ?? '';
            const detail   = document.getElementById(targetId);
            if (!detail) return;
            const isOpen = detail.style.display !== 'none';
            detail.style.display = isOpen ? 'none' : 'table-row';
            const btn = row.querySelector<HTMLElement>('.stats-expand-btn');
            if (btn) btn.classList.toggle('stats-expand-btn--open', !isOpen);
        });
    });
}
