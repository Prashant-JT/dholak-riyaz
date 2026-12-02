# Laggis per taal — design

**Date:** 2026-12-02
**Size:** small change

## Intent
Laggis are being added to each taal one by one. When practising, the user plays the theka and
then goes into the laggi (like a song lifting into its chorus), or sometimes only the theka, or
only the laggi. They want to find laggis quickly in the taal view and to have the laggi's bols on
screen during a Riyaz block, **without making block setup any slower**.

## Goals / non-goals
- Goal: filter a taal's variations by kind (Variations / Laggis).
- Goal: during a practice block, optionally show a laggi's bols under the variation's bols, as a
  reading aid.
- Non-goal: storing the laggi in the database, the history or the stats. The block's saved
  `variation_name` is unchanged.
- Anti-goal: an extra required choice when setting up a block.

## Approaches
1. **Separate section at the end of the taal + combined theka→laggi block stored in the DB** —
   rejected by the user: too much to choose, and too much change.
2. **Laggis are variations with a tag; filter chips in the taal view; reading-aid laggi selector
   inside the running block (chosen).** No DB change.
3. **Two consecutive blocks (theka, then laggi)** — splits the transition being practised across
   two recordings and timers.

## Design
- **Type:** `TaalVariation.special?: boolean` → `group?: 'laggi' | 'tirekite'`. Dadra's
  "Tirekite Take" and "Take Tirekite" become `group: 'tirekite'`.
- **Taal view:** chips above the search box: `Todas / Variaciones / Laggis`. Chips appear only
  when the taal has at least one laggi. Chips and search combine. Tirekite has no chip: those
  cards show only under "Todas", at the end after their "✦ Tirekite" divider, as today.
- **Riyaz block setup (step 1 and the step 2 edit panel):** the variation dropdown lists only the
  main pattern and the untagged variations. Laggis are not in it — the laggi aid inside the block
  covers them (revised with the user after the first build). Tirekite stays out, as today.
- **Running block (step 2):** if the taal has laggis and the block is a practice block, a
  "Laggi" selector (`— ninguna —` + the taal's laggis) appears under the variation's bols — the
  only place a laggi is chosen in Riyaz.
  Choosing one shows its bols below. Stored as `SessionBlock.laggiName`, which lives in the
  session draft (survives a page reload) but is **not** written by `toSessionBlock()`, so it never
  reaches Supabase.
- **Data:** Deepchandi "Laagi Deepchandi/Rupak" gets `group: 'laggi'` (name unchanged — sessions
  reference it). Keherwa gets "Laggi 1 (Dha TirekiteTak TaGe Tirekite)": 8 matras, rows
  `Dha | TirekiteTak | TaGe | Tirekite` and `Ta | TirekiteTak | TaGe | Tirekite`, tutorial
  https://www.youtube.com/watch?v=_7liupukDpY. Dadra gets "Laggi 1 (Dha Tirekite Ta Tirekite)":
  6 matras, `Dha | Tirekite | Ta | Tirekite | Dha | Tirekite`.

## Constraints
- `wizardStep2.ts` is over the view size budget and frozen by `tests/conformance.test.ts`; the
  practice-block bol grid moves to a shared module used for both the variation and the laggi.
- No new inline styles; new UI strings in `es.ts` then `en.ts`.

## Calls made by the assistant
- Tirekite gets no chip (only two cards, only in Dadra).
- The step 2 laggi selector is hidden when the block's own variation is already a laggi.
- Visible text uses "Laggi"; the existing "Laagi" Deepchandi name stays.
