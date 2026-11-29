# Lehras per taal — design

**Date:** 2026-11-29
**Size:** small change

## Intent
Practise each taal over a lehra in that taal. Today all 8 lehras are Teentaal and are
not tagged, so a Dadra block could be given a 16-beat lehra by mistake. First new
lehra: Dadra Lehra, Madhya laya, 80 BPM (ShubhaSur Creations, ~9 min,
https://www.youtube.com/watch?v=yQMJTiumpJo). More taals will follow.

## Approaches
1. Append the Dadra lehra with the taal in its label — one line, list stays mixed.
2. **(Chosen by the user)** Tag every lehra with a taal id and filter by it, like songs.
   Scales to future Keherwa/Rupak/... lehras.

## Design
- `Lehra` gains `taal: string` (taal id, e.g. `'teental'`, `'dadra'`). Existing 8 → `'teental'`.
  New entry: `{ taal: 'dadra', label: '80 BPM - 9 mins', url: 'https://www.youtube.com/embed/yQMJTiumpJo' }`.
- Riyaz practice block support "Lehra" (step 1 add form, step 2 edit panel): only lehras of the
  selected taal; refreshes on taal change. Empty → disabled option "No lehras for this taal".
- Dashboard selector and warm-up selectors: all lehras, grouped with `<optgroup>` by taal name.
- Saved sessions keep their stored `lehraLabel` / `supportRef`; default templates unchanged.
- New strings in `es.ts` and `en.ts`.

## Calls made by the builder (correctable)
- Short label "80 BPM - 9 mins" (cycle count unknown).
- Empty-state message instead of falling back to other taals.
- Warm-up keeps showing all lehras (warm-up has no taal).
