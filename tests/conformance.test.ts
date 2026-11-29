/**
 * CONFORMANCE TESTS
 * Enforces AGENTS.md rules that the compiler cannot check.
 *
 * Existing violations are frozen in BASELINE and may only go DOWN: when you fix
 * some, lower the number here. A new violation (or a new file with one) fails.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..');
const SRC  = join(ROOT, 'src');

function tsFiles(dir: string): string[] {
    return readdirSync(dir).flatMap(name => {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) return tsFiles(p);
        return p.endsWith('.ts') ? [p] : [];
    });
}

// src/core/supabase.ts is gitignored and generated differently locally and in CI: not checked
const UNTRACKED = new Set(['src/core/supabase.ts']);

const FILES = tsFiles(SRC)
    .map(p => ({ path: relative(ROOT, p), text: readFileSync(p, 'utf8') }))
    .filter(f => !UNTRACKED.has(f.path));

const count = (text: string, re: RegExp): number => (text.match(re) ?? []).length;

// Inline styles: style: {...}, el.style.x = ..., style.cssText
const INLINE_STYLE = /style: \{|\.style\.[a-zA-Z]+ *=|style\.cssText/g;
// `any` in type positions
const ANY = /:\s*any\b|<any>|as any\b|any\[\]/g;
// Tailwind dark: variants (Tailwind is not loaded — these classes do nothing)
const DARK_VARIANT = /['"`][^'"`]*\bdark:[a-z][^'"`]*['"`]/g;

/** Frozen counts per file (AGENTS.md: "NO inline styles", "no any"). Only lower these. */
const BASELINE: Record<string, { style?: number; any?: number }> = {
    'src/components/viewManager.ts':      { style: 3 },
    'src/core/utils.ts':                  { style: 2 },
    'src/i18n/index.ts':                  { any: 3 },
    'src/types.ts':                       { any: 1 },
    'src/views/dashboard.ts':             { style: 1 },
    'src/views/fillers.ts':               { style: 4 },
    'src/views/kaydas.ts':                { style: 4 },
    'src/views/riyaz/recordingZone.ts':   { style: 1 },
    'src/views/riyaz/sessionWizard.ts':   { style: 5 },
    'src/views/riyaz/wizardDraft.ts':     { style: 2 },
    'src/views/riyaz/wizardStep1.ts':     { style: 8 },
    'src/views/riyaz/wizardStep2.ts':     { style: 24 },
    'src/views/riyaz/wizardStep3.ts':     { style: 22 },
    'src/views/songs.ts':                 { style: 1 },
    'src/views/stats.ts':                 { style: 24, any: 3 },
    'src/views/stats/statsCharts.ts':     { style: 1, any: 12 },
    'src/views/stats/statsCompareUI.ts':  { style: 2 },
    'src/views/stats/statsHeatmap.ts':    { style: 2 },
    'src/views/stats/statsHistory.ts':    { style: 2 },
    'src/views/stats/statsKPIs.ts':       { style: 6 },
    'src/views/stats/statsMedalsUI.ts':   { style: 5 },
    'src/views/stats/statsReviewsUI.ts':  { style: 5 },
    'src/views/stats/statsStorageUI.ts':  { style: 1 },
    'src/views/taals.ts':                 { style: 7, any: 1 },
};

/** AGENTS.md "File size budget" hard limits, with today's oversize files frozen. */
const HARD_LIMIT = { view: 800, logic: 500, types: 150 };
const SIZE_BASELINE: Record<string, number> = {
    'src/views/riyaz/wizardStep2.ts': 897,
    'src/types.ts': 249,
};

function sizeLimit(path: string): number | null {
    if (path.startsWith('src/data/') || path.startsWith('src/i18n/')) return null;   // data, strings
    if (path === 'src/types.ts' || path.endsWith('Types.ts')) return HARD_LIMIT.types;
    if (path.startsWith('src/views/')) return HARD_LIMIT.view;
    return HARD_LIMIT.logic;
}

describe('AGENTS.md conformance', () => {
    it('no new inline styles', () => {
        const over = FILES
            .map(f => ({ f: f.path, n: count(f.text, INLINE_STYLE), max: BASELINE[f.path]?.style ?? 0 }))
            .filter(x => x.n > x.max)
            .map(x => `${x.f}: ${x.n} inline styles (baseline ${x.max}) — use a CSS class in css/styles.css`);
        expect(over).toEqual([]);
    });

    it('no new `any`', () => {
        const over = FILES
            .map(f => ({ f: f.path, n: count(f.text, ANY), max: BASELINE[f.path]?.any ?? 0 }))
            .filter(x => x.n > x.max)
            .map(x => `${x.f}: ${x.n} any (baseline ${x.max})`);
        expect(over).toEqual([]);
    });

    it('no Tailwind dark: classes (Tailwind is not loaded)', () => {
        const found = FILES.filter(f => count(f.text, DARK_VARIANT) > 0).map(f => f.path);
        expect(found).toEqual([]);
    });

    it('files stay within the size budget', () => {
        const over = FILES.flatMap(f => {
            const limit = sizeLimit(f.path);
            if (limit === null) return [];
            const lines = f.text.split('\n').length;
            const max = Math.max(limit, SIZE_BASELINE[f.path] ?? 0);
            return lines > max ? [`${f.path}: ${lines} lines (limit ${max})`] : [];
        });
        expect(over).toEqual([]);
    });

    it('baselines are not stale (lower them when you fix violations)', () => {
        const stale = Object.entries(BASELINE).flatMap(([path, b]) => {
            const f = FILES.find(x => x.path === path);
            if (!f) return [`${path}: file no longer exists, remove it from BASELINE`];
            const out: string[] = [];
            if (b.style !== undefined && count(f.text, INLINE_STYLE) < b.style) out.push(`${path}: style ${count(f.text, INLINE_STYLE)} < baseline ${b.style}`);
            if (b.any !== undefined && count(f.text, ANY) < b.any) out.push(`${path}: any ${count(f.text, ANY)} < baseline ${b.any}`);
            return out;
        });
        expect(stale).toEqual([]);
    });
});
