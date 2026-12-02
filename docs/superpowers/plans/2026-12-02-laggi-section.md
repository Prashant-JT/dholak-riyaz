# Laggis per Taal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tag laggis as a kind of variation, filter them in the taal view, group them in the Riyaz dropdown, and let a running block show a laggi's bols under the variation as a reading aid.

**Architecture:** `TaalVariation.special` becomes `group?: 'laggi' | 'tirekite'`. The taal view gets filter chips; the two Riyaz variation dropdowns share one option builder; step 2 gets a laggi selector whose choice lives in `SessionBlock.laggiName` (draft only — never written to Supabase). The practice-block bol grid moves out of the oversized `wizardStep2.ts` into a shared module.

**Tech Stack:** TypeScript, Vitest + happy-dom, plain DOM via `createElement`.

**Spec:** `docs/superpowers/specs/2026-12-02-laggi-section-design.md`

> **Revised after the first build (user):** laggis are not listed in the Riyaz dropdown (Task 3 now lists only main + variations; a laggi already chosen in an older block stays selectable). Dadra got a laggi, so it now shows chips too. Step 2 grids split by vibhag on phones (`splitIntoVibhags()` in `core/utils.ts`).

## Global Constraints

- New UI strings in `src/i18n/es.ts` first, mirrored in `src/i18n/en.ts`; views use `t()`.
- `tests/conformance.test.ts`: no new inline styles, no `any`, file sizes. Only **lower** baselines (`src/views/taals.ts` style 7, `src/views/riyaz/wizardStep2.ts` style 24 and size 897, `src/types.ts` size 249). `src/types.ts` must stay ≤ 249 lines — use the inline union, no extra type alias.
- Tailwind is not loaded: any new utility class goes in the "UTILITY CLASSES" block of `css/styles.css`.
- Existing variation `name` values must not change (`variation_name` in saved sessions).
- `laggiName` must never appear in `toSessionBlock()` output (`src/views/riyaz/wizardStep3.ts:31`).
- Touch targets ≥ 44×44 px; orange only for the active chip.
- Comments/commits in English; no commit/push until the user confirms the browser test.

## Review Focus

- Reload mid-block with a laggi chosen: the selector and its bols come back (Task 4 test renders from a block that already has `laggiName`).
- Editing a block to another taal leaves a stale `laggiName`: the aid treats an unknown name as "none" (Task 4 test).
- Chip + search together: a laggi card hidden by search stays hidden under the Laggis chip; switching back to "All" respects the search (Task 2 test).
- Tirekite divider in Dadra: visible only under "All" and only while one of its cards matches the search (Task 2 test).
- Long bols ("TirekiteTak", 11 chars) in the step 2 grid on a phone — checked by hand in Task 4 Step 5.

---

### Task 1: `group` tag and laggi data

**Files:**
- Modify: `src/types.ts:48` — `special?: boolean` → `group?: 'laggi' | 'tirekite';` (comment: shown under its own filter/divider)
- Modify: `src/data/taals/dadra.ts:177,223` — `special: true` → `group: 'tirekite'`
- Modify: `src/data/taals/deepchandi.ts:200` — add `group: 'laggi'` to "Laagi Deepchandi/Rupak" (name unchanged)
- Modify: `src/data/taals/keherwa.ts` — append the new laggi as the last variation
- Modify: `src/views/taals.ts:53-54`, `src/views/riyaz/wizardStep1.ts:539`, `src/views/riyaz/wizardStep2.ts:739` — `v.special` → `v.group === 'tirekite'` (keeps behaviour; later tasks replace these lines)
- Test: `tests/data.test.ts`

**Interfaces:**
- Produces: `TaalVariation.group?: 'laggi' | 'tirekite'`.
- Produces: Keherwa variation named exactly `'Laggi 1 (Dha TirekiteTak TaGe Tirekite)'`.

- [ ] **Step 1: Write the failing test** in `tests/data.test.ts`

```ts
describe('laggis', () => {
    it('Deepchandi and Keherwa each have a laggi', () => {
        expect(TAALS.deepchandi.variations?.some(v => v.group === 'laggi')).toBe(true);
        expect(TAALS.keherwa.variations?.some(v => v.group === 'laggi')).toBe(true);
    });
    it('Keherwa Laggi 1 has the bols from the tutorial', () => {
        const v = TAALS.keherwa.variations!.find(x => x.name === 'Laggi 1 (Dha TirekiteTak TaGe Tirekite)')!;
        expect(v.rows.map(r => r.map(m => m.bol))).toEqual([
            ['Dha', 'TirekiteTak', 'TaGe', 'Tirekite'], ['Ta', 'TirekiteTak', 'TaGe', 'Tirekite']]);
        expect(v.tutorials).toEqual(['https://www.youtube.com/watch?v=_7liupukDpY']);
    });
    it('Dadra keeps its two tirekite exercises', () => {
        expect(TAALS.dadra.variations!.filter(v => v.group === 'tirekite').map(v => v.name))
            .toEqual(['Tirekite Take', 'Take Tirekite']);
    });
});
```

- [ ] **Step 2: Run it** — `npx vitest run tests/data.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** the type change, the call-site swaps and the data. Keherwa laggi: `name` and `name_en` as above, `group: 'laggi'`, matras 1–4 in row 1 and 5–8 in row 2, all `technique: ''`, `description` / `description_en`: `'4 + 4 — Dha TirekiteTak TaGe Tirekite / Ta TirekiteTak TaGe Tirekite'`.

- [ ] **Step 4: Verify** — `npm run build && npm test` — Expected: all green.

- [ ] **Step 5: Commit** (after user confirmation, see Task 4 Step 5)
`git commit -m "data: tag laggi variations and add Keherwa Laggi 1"`

### Task 2: Filter chips in the taal view

**Files:**
- Modify: `src/views/taals.ts:52-123`
- Modify: `src/i18n/es.ts` / `en.ts` (`taal` section)
- Modify: `css/styles.css` (new "TAAL VARIATION FILTER" section)
- Modify: `tests/conformance.test.ts` (lower `taals.ts` style baseline to the new count)
- Create: `tests/taalFilter.test.ts`

**Interfaces:**
- Consumes: `TaalVariation.group` (Task 1).
- Produces: i18n keys `taal.filterAll` (`'Todas'` / `'All'`), `taal.filterVariations` (`'Variaciones'` / `'Variations'`), `taal.filterLaggis` (`'Laggis'` / `'Laggis'`). Task 3 reuses `taal.filterLaggis`.
- Produces: DOM — `.variation-filter` container with `button.variation-filter__chip[data-filter="all"|"variation"|"laggi"]`; active chip has `is-active` and `aria-pressed="true"`.

- [ ] **Step 1: Write the failing test** `tests/taalFilter.test.ts`

`vi.mock('../src/data/taals/index', ...)` with `TAALS = { fixture, plain }` (8 beats). `fixture.variations` in this order: `Normal A`, `Tir 1` (`group: 'tirekite'`), `Lag 1` (`group: 'laggi'`), `Normal B`. `plain` has one normal variation. Helpers: `visibleTitles(el)` = titles of variation cards without class `hidden`; `click(el, filter)`; `search(el, text)` (set value + dispatch `input`); `tirekiteDividerHidden(el)`.

```ts
it('shows no chips when the taal has no laggi', () => {
    expect(new TaalView('plain').render().querySelector('.variation-filter')).toBeNull();
});
it('starts on All with every variation and the tirekite divider', () => {
    const el = new TaalView('fixture').render();
    expect(visibleTitles(el)).toEqual(['Normal A', 'Normal B', 'Lag 1', 'Tir 1']);
    expect(tirekiteDividerHidden(el)).toBe(false);
});
it('Laggis shows only laggis and hides the tirekite divider', () => {
    const el = new TaalView('fixture').render(); click(el, 'laggi');
    expect(visibleTitles(el)).toEqual(['Lag 1']);
    expect(tirekiteDividerHidden(el)).toBe(true);
});
it('Variations shows only untagged variations', () => {
    const el = new TaalView('fixture').render(); click(el, 'variation');
    expect(visibleTitles(el)).toEqual(['Normal A', 'Normal B']);
});
it('combines chip and search, and All respects the search', () => {
    const el = new TaalView('fixture').render();
    search(el, 'Normal B'); click(el, 'laggi');
    expect(visibleTitles(el)).toEqual([]);
    click(el, 'all');
    expect(visibleTitles(el)).toEqual(['Normal B']);
    expect(tirekiteDividerHidden(el)).toBe(true);
});
it('marks the active chip', () => {
    const el = new TaalView('fixture').render(); click(el, 'laggi');
    const chip = el.querySelector('[data-filter="laggi"]')!;
    expect(chip.classList.contains('is-active')).toBe(true);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
});
```

Card order: untagged first, then laggis, then the tirekite divider and tirekite cards.

- [ ] **Step 2: Run it** — `npx vitest run tests/taalFilter.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement**

In `taals.ts`: chips row (only if any `group === 'laggi'`) before the search box; one `applyFilter()` that computes per card `matchesSearch && matchesChip` and toggles the `hidden` class (replace every `style.display` toggle in this block, including `emptyMsg`, with `hidden`). The tirekite divider is visible only when the chip is `all` and one tirekite card is visible. CSS: `.variation-filter` (flex, wrap, gap), `.variation-filter__chip` (outline pill, `min-height: 44px`, theme variables), `.variation-filter__chip.is-active` (`--orange-500`). Lower the `taals.ts` style baseline.

- [ ] **Step 4: Verify** — `npm run build && npm test` — Expected: all green.

- [ ] **Step 5: Commit** (after user confirmation)
`git commit -m "feat: filter taal variations by Variations / Laggis"`

### Task 3: Laggis grouped in the Riyaz variation dropdown

**Files:**
- Create: `src/views/riyaz/variationOptions.ts`
- Modify: `src/views/riyaz/wizardStep1.ts:535-541`, `src/views/riyaz/wizardStep2.ts:735-748`
- Create: `tests/variationOptions.test.ts`

**Interfaces:**
- Consumes: `TaalVariation.group`, `t('taal.filterLaggis')`, `t('step1.blockPatternMain')`.
- Produces: `export function fillVariationOptions(select: HTMLSelectElement, taalId: string, selectedName?: string): void` — clears the select, appends `__main__` (main pattern), then untagged variations, then one `<optgroup label="Laggis">` with the laggis (omitted if none). Tirekite is never listed. Selects `selectedName` when it matches an option, the main pattern when `selectedName` is `MAIN_PATTERN_NAME` or the translated main label, otherwise the first option.

- [ ] **Step 1: Write the failing test** `tests/variationOptions.test.ts` (real `TAALS`)

```ts
it('lists main, then variations, then a Laggis group', () => {
    const s = document.createElement('select'); fillVariationOptions(s, 'keherwa');
    expect(s.options[0].value).toBe('__main__');
    const group = s.querySelector('optgroup')!;
    expect(group.label).toBe(t('taal.filterLaggis'));
    expect([...group.querySelectorAll('option')].map(o => o.value)).toEqual(['Laggi 1 (Dha TirekiteTak TaGe Tirekite)']);
    expect(s.lastElementChild).toBe(group);
});
it('never lists tirekite exercises', () => {
    const s = document.createElement('select'); fillVariationOptions(s, 'dadra');
    expect([...s.options].map(o => o.value)).not.toContain('Tirekite Take');
});
it('has no optgroup when the taal has no laggi', () => {
    const s = document.createElement('select'); fillVariationOptions(s, 'rupak');
    expect(s.querySelector('optgroup')).toBeNull();
});
it('keeps the selected variation', () => {
    const s = document.createElement('select');
    fillVariationOptions(s, 'keherwa', 'Laggi 1 (Dha TirekiteTak TaGe Tirekite)');
    expect(s.value).toBe('Laggi 1 (Dha TirekiteTak TaGe Tirekite)');
});
```

- [ ] **Step 2: Run it** — Expected: FAIL (module missing).

- [ ] **Step 3: Implement** `fillVariationOptions` and replace both `refreshVariations` loops with it (step 2 passes `currentVarName ?? block.variationName`). Lower the `wizardStep2.ts` size baseline if its line count dropped.

- [ ] **Step 4: Verify** — `npm run build && npm test` — Expected: all green.

- [ ] **Step 5: Commit** (after user confirmation)
`git commit -m "feat: group laggis in the Riyaz variation dropdown"`

### Task 4: Laggi reading aid in the running block

**Files:**
- Create: `src/views/riyaz/bolGrid.ts`
- Create: `src/views/riyaz/laggiAid.ts`
- Modify: `src/types.ts` (`SessionBlock`, after `variationName`): `laggiName?: string; // step 2 reading aid only — kept in the draft, never saved`
- Modify: `src/views/riyaz/wizardStep2.ts:513-549` (practice grid → `renderBolGrid`) and `:142` (append the aid)
- Modify: `src/views/riyaz/wizardDraft.ts:87` — add `'laggiName'` to the `ShareableBlock` `Omit`
- Modify: `src/i18n/es.ts` / `en.ts` (`step2` section)
- Modify: `css/styles.css` — utility classes `.grid-cols-6`, `.grid-cols-7`, `.grid-cols-8`, `.grid-cols-10` (next to `.grid-cols-5`), `.bol-cell--vibhag-end` (orange right border + `padding-right: 0.5rem`), `.session-laggi-aid` (top margin, spacing)
- Modify: `tests/conformance.test.ts` (lower `wizardStep2.ts` style and size baselines)
- Create: `tests/laggiAid.test.ts`

**Interfaces:**
- Consumes: `TaalVariation.group` (Task 1).
- Produces: `export function renderBolGrid(rows: Matra[][], beats: number): HTMLElement` — one `.taal-row-separator` per row containing `.grid.gap-4.pt-6.grid-cols-<row.length>` of `.bol-cell` (matra number, `applyBolIndicators`, technique badge as today); on desktop, cells listed in `VIBHAG_DIVIDERS[beats]` get `.bol-cell--vibhag-end`. No inline styles.
- Produces: i18n `step2.laggiLabel` (`'Laggi'` / `'Laggi'`), `step2.laggiNone` (`'— ninguna —'` / `'— none —'`).
- Produces: `export function renderLaggiAid(block: SessionBlock, onChange: () => void): HTMLElement | null` — returns `null` when the block is not `practice`, its taal has no laggi, or `block.variationName` is itself a laggi. Otherwise a `.session-laggi-aid` with a labelled `<select>` (`''` = none, then the laggi names), and below it the selected laggi's `renderBolGrid`. Initial value = `block.laggiName` if it names a laggi of `block.taalId`, else none. On change: set `block.laggiName` (`undefined` for none), redraw the grid, call `onChange()`.

- [ ] **Step 1: Write the failing test** `tests/laggiAid.test.ts` (real `TAALS`; `vi.mock('../src/core/supabase', () => ({ db: {} }))`)

```ts
const LAGGI = 'Laggi 1 (Dha TirekiteTak TaGe Tirekite)';
const base: SessionBlock = { id: 'b', type: 'practice', taalId: 'keherwa', taalName: 'Keherwa Taal',
    variationName: 'Patrón Principal', supportType: 'metronome', timerMode: 'free' };

it('is absent for a taal without laggis, a pickup, or when the block is already a laggi', () => {
    expect(renderLaggiAid({ ...base, taalId: 'rupak' }, () => {})).toBeNull();
    expect(renderLaggiAid({ ...base, type: 'pickup' }, () => {})).toBeNull();
    expect(renderLaggiAid({ ...base, variationName: LAGGI }, () => {})).toBeNull();
});
it('choosing a laggi stores it, shows its 8 bols and saves the draft', () => {
    const block = { ...base }; const onChange = vi.fn();
    const el = renderLaggiAid(block, onChange)!;
    const sel = el.querySelector('select')!; sel.value = LAGGI; sel.dispatchEvent(new Event('change'));
    expect(block.laggiName).toBe(LAGGI);
    expect(el.querySelectorAll('.bol-cell')).toHaveLength(8);
    expect(onChange).toHaveBeenCalledOnce();
});
it('restores the laggi after a reload', () => {
    const el = renderLaggiAid({ ...base, laggiName: LAGGI }, () => {})!;
    expect(el.querySelector('select')!.value).toBe(LAGGI);
    expect(el.querySelectorAll('.bol-cell')).toHaveLength(8);
});
it('treats a laggi from another taal as none', () => {
    const el = renderLaggiAid({ ...base, laggiName: 'Laagi Deepchandi/Rupak' }, () => {})!;
    expect(el.querySelector('select')!.value).toBe('');
    expect(el.querySelectorAll('.bol-cell')).toHaveLength(0);
});
it('never sends the laggi to Supabase', () => {
    expect(toSessionBlock({ ...base, laggiName: LAGGI }, undefined)).not.toHaveProperty('laggi_name');
    expect(Object.values(toSessionBlock({ ...base, laggiName: LAGGI }, undefined))).not.toContain(LAGGI);
});
```

- [ ] **Step 2: Run it** — `npx vitest run tests/laggiAid.test.ts` — Expected: FAIL (modules missing).

- [ ] **Step 3: Implement** `bolGrid.ts`, `laggiAid.ts`, the type field, the `ShareableBlock` omit and the strings. In `wizardStep2.ts`, replace the practice-row loop with `card.appendChild(renderBolGrid(rows, taalBeats))`. Make `renderPatternZone` return the card and, in `renderStep2`, append `renderLaggiAid(block, () => saveSessionDraft(sessionState, blockStartTime))` into it when not null. Lower the `wizardStep2.ts` style and size baselines to the new counts. Leave the warm-up kayda grid as is.

- [ ] **Step 4: Verify** — `npm run build && npm test` — Expected: all green, `taalLayout` included.

- [ ] **Step 5: Browser check with the user, then update README and commit**

`npm run serve`; in ES and EN, on desktop and at phone width:
- Keherwa / Deepchandi: chips appear, filter works with search; Dadra: no chips, Tirekite section as before.
- Riyaz step 1: Keherwa dropdown ends with the "Laggis" group; Dadra has no Tirekite options.
- Start a Keherwa theka block → "Laggi" selector under the bols → choose Laggi 1 → bols appear, "TirekiteTak" readable on a phone → reload the page → still there → finish and save the session → history shows only the variation.
- Desktop: orange vibhag dividers still in the step 2 grid.

Update README (taal view filter + step 2 laggi aid). Ask: _"Did you test it locally? Shall I commit and push?"_ Then:
`git commit -m "feat: show a laggi's bols under the variation during a Riyaz block"` (and the earlier tasks' commits, plus `docs/superpowers/`).
