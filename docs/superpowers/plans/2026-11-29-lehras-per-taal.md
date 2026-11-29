# Lehras per Taal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tag every lehra with its taal, add the first Dadra lehra, filter Riyaz practice-block lehras by the block's taal and group the other selectors by taal.

**Architecture:** `Lehra` gets a `taal` id field. Two pure-ish helpers in `src/core/utils.ts` (`lehrasForTaal`, `fillLehraSelect`) are the single place that filters and renders lehra `<option>`s; the Dashboard, the warm-up forms and the practice-block support selectors in `wizardStep1.ts` / `wizardStep2.ts` all call them instead of looping over `LEHRAS` themselves.

**Tech Stack:** TypeScript (tsc, no bundler), Vitest + happy-dom.

**Spec:** `docs/superpowers/specs/2026-11-29-lehras-per-taal-design.md`

## Global Constraints

- New lehra exactly: `{ taal: 'dadra', label: '80 BPM - 9 mins', url: 'https://www.youtube.com/embed/yQMJTiumpJo' }`. All 8 existing lehras get `taal: 'teental'`; labels and URLs unchanged.
- `taal` values are keys of `TAALS` (`src/data/taals/index.ts`), e.g. `'teental'`, `'dadra'`.
- Empty-state copy — `step1.lehraNone`: ES `'No hay lehras para este taal'`, EN `'No lehras for this taal'`. Add to `es.ts` first, mirror in `en.ts`.
- Optgroup labels are `TAALS[id].name` (data names, already shown untranslated elsewhere — e.g. `'Teental'`, `'Dadra Taal'`).
- No `any`; imports with `.js` suffix as in the surrounding files; no new files under `src/`.
- Saved sessions keep their stored `lehraLabel` / `supportRef`; `defaultTemplates.ts` unchanged.
- Per AGENTS.md: never `git commit` without the user confirming they tested in the browser.

## Review Focus

1. Taal with no lehras (e.g. Keherwa) in a practice block, then "Add" / "Confirm" pressed → no block saved with an empty lehra URL; the user must pick another support or taal. (Task 2, manual check.)
2. Changing the taal while support = Lehra → lehra list refreshes to the new taal (step 1 and step 2 edit panel). (Task 2, manual check.)
3. Editing an existing block during a session whose lehra belongs to its taal → that lehra stays preselected. (Task 1 test `fillLehraSelect preselects selectedUrl`; Task 2 wiring.)
4. Lehra tagged with a taal id that isn't in `TAALS` (typo when adding weekly data) → caught by test. (Task 1 data test.)
5. Grouped selector order is stable and readable: groups by beats ascending (Dadra 6 before Teental 16). (Task 1 test.)

---

### Task 1: Tagged lehra data, helpers, Dashboard grouping

**Files:**
- Modify: `src/types.ts:114-117` (`Lehra`)
- Modify: `src/data/lehras.ts`
- Modify: `src/core/utils.ts` (append helpers)
- Modify: `src/i18n/es.ts` / `src/i18n/en.ts` (`step1.lehraNone`, next to `supportLehra`)
- Modify: `src/views/dashboard.ts:238-243`
- Test: `tests/data.test.ts`, `tests/utils.test.ts`

**Interfaces:**
- Produces:
  - `Lehra { taal: string; label: string; url: string }`
  - `lehrasForTaal(taalId: string): Lehra[]` — `LEHRAS` filtered by `taal === taalId` and non-empty `url`, original order.
  - `fillLehraSelect(select: HTMLSelectElement, lehras: Lehra[], options?: { selectedUrl?: string; grouped?: boolean }): void` — appends (does not clear) options; `value = url`, text = `label`; option whose url equals `selectedUrl` is `selected`. `grouped: true` wraps them in `<optgroup label={TAALS[taal]?.name ?? taal}>`, groups ordered by `TAALS[taal].beats` ascending (unknown taals last). Empty `lehras` → appends one `<option value="" disabled selected>` with `t('step1.lehraNone')`.

- [ ] **Step 1: Write failing tests**

`tests/data.test.ts` — new `describe('LEHRAS data integrity')`:
- `every lehra has a taal that exists in TAALS` → `expect(Object.keys(TAALS)).toContain(l.taal)` for each.
- `every lehra url is a YouTube embed` → `/^https:\/\/www\.youtube\.com\/embed\/[\w-]+$/`.
- `has the Dadra 80 BPM lehra` → `LEHRAS.find(l => l.taal === 'dadra')` equals the Global Constraints object.

`tests/utils.test.ts`:
- `lehrasForTaal('dadra')` → length 1, url `https://www.youtube.com/embed/yQMJTiumpJo`; `lehrasForTaal('teental')` → length 8; `lehrasForTaal('keherwa')` → `[]`.
- `fillLehraSelect preselects selectedUrl` → with teental lehras and `selectedUrl` = the 200 BPM url (`https://www.youtube.com/embed/_iPJmUH0zqA`), `select.value` equals it.
- `fillLehraSelect empty list shows disabled none option` → one option, `value === ''`, `disabled === true`.
- `fillLehraSelect grouped orders groups by beats` → with `LEHRAS`, `optgroup` labels equal `[TAALS.dadra.name, TAALS.teental.name]`; Dadra group has 1 option, Teental 8.
- `fillLehraSelect appends after existing options` → pre-add a placeholder option; it is still `options[0]`.

- [ ] **Step 2: Run tests, verify they fail**

Run: `npx vitest run tests/data.test.ts tests/utils.test.ts`
Expected: FAIL (`lehrasForTaal` / `fillLehraSelect` not exported, `taal` undefined).

- [ ] **Step 3: Implement**

Add `taal` to `Lehra`; tag data and add the Dadra entry (put it first in the array); add the i18n key; implement both helpers in `utils.ts` (import `LEHRAS` and `TAALS` — neither imports `utils`, so no cycle). In `dashboard.ts` replace the `LEHRAS.forEach` loop with `fillLehraSelect(select as HTMLSelectElement, LEHRAS, { grouped: true })`, keeping the placeholder option before it.

- [ ] **Step 4: Run tests, build**

Run: `npm test && npm run build`
Expected: all tests pass (446 + new), tsc exits 0 — `wizardStep1.ts`/`wizardStep2.ts` still compile because they only read `label`/`url`.

---

### Task 2: Riyaz — filter practice-block lehras by taal, group warm-up lehras

**Files:**
- Modify: `src/views/riyaz/wizardStep1.ts` — warm-up form (~384-391), practice support `refreshSubSelector` lehra branch (~625-632), `taalSelect` change listener (~636-638), add handler (~641-655)
- Modify: `src/views/riyaz/wizardStep2.ts` — warm-up edit panel (~629-637), practice `refreshSubSelector` lehra branch (~846-855), `taalSelect` change listener (~858-860), confirm handler (~864-873)

**Interfaces:**
- Consumes: `lehrasForTaal`, `fillLehraSelect` from Task 1 (`../../core/utils.js`).

- [ ] **Step 1: Warm-up selectors** — replace both `LEHRAS.filter(l => l.url).forEach(...)` loops with `fillLehraSelect(lehraSelect, LEHRAS.filter(l => l.url), { grouped: true, selectedUrl: block.lehraUrl })` (step 1 has no `selectedUrl`). The existing `LEHRAS.findIndex` label lookup stays.

- [ ] **Step 2: Practice support lehra branch** — in both files build the `data-sub-select="lehra"` select with `fillLehraSelect(sel, lehrasForTaal(taalSelect.value), { selectedUrl })` (step 2 passes `currentUrl ?? block.supportUrl`).

- [ ] **Step 3: Refresh on taal change** — extend both `taalSelect` change listeners so support `'lehra'` also calls `refreshSubSelector('lehra')`, like `'song'` does today.

- [ ] **Step 4: Block the empty case** — in the step 1 add handler and the step 2 confirm handler: if `supportType === 'lehra' && !subSel?.value`, return without saving (the disabled "none" option already tells the user why). No new string.

- [ ] **Step 5: Build and test**

Run: `npm test && npm run build`
Expected: all green, tsc exits 0.

- [ ] **Step 6: Manual check in the browser (`npm start`), ES and EN**
- Dashboard → Lehras selector shows "Dadra Taal" group (1) then "Teental" group (8); Dadra plays.
- Riyaz step 1, practice block, Dadra + Lehra → only "80 BPM - 9 mins"; switch taal to Teental → 8 Teental lehras; Keherwa → disabled "No hay lehras para este taal" / "No lehras for this taal", "Add" does nothing.
- Warm-up selector grouped; default template session still starts with the 200 BPM warm-up lehra.
- During a session, edit a Dadra lehra block → its lehra preselected; change taal → list refreshes.
- No console errors.

- [ ] **Step 7: README + ask before commit**

README line 17/116: mention lehras are tagged by taal. Then ask the user: _"Did you test it locally? Shall I commit and push?"_ Only on yes:

```bash
git add src tests README.md docs/superpowers
git commit -m "data: add Dadra lehra and filter lehras by taal"
```
