# Mini games — "Camino a Ustad" (design)

**Date:** 2026-12-08 · **Size:** small project · **Status:** approved in conversation, first version to try out

## Intent
Help Prashant and Meera remember thekas (Meera often forgets them) with a quiz that feels like a TV game
show, not a test. Own name and look (inspired by the genre, not a copy of any show). It is a trial: see if it is fun before tying it to anything else.

## Goals
- New menu section **Mini juegos** with one game: *Camino a Ustad*. No emojis in the menu or the game.
- One game, many question types, mixed at random (never the same type twice in a row):
  - **Completa el theka** (pick the right one) — gaps in the theka, four options, one bol per gap each
  - **Encuentra el intruso** (pick the wrong ones) — bols swapped for different-sounding ones; mark them
  - **Ordena el theka** (rebuild) — consecutive vibhags blanked, their bols given shuffled
- Difficulty rises with the level: levels 1–3 put 1 bol / 1 vibhag at stake, 4–6 two, 7–10 three (order: 7–10 bols);
  short thekas first, long ones later
- New question types can be added to the same game (one builder in the engine + one renderer in the view)
- Ladder of titles instead of money (Aprendiz → … → Ustad), safe levels at 3 and 7, a wrong answer ends the game
- Lifelines, once each: 50:50, pregunta al público, cambiar pregunta
- Choose "all taals" or a single taal before starting
- Bols that sound the same count as correct; Dhi where Dhit goes counts but shows a thapki note
- The theka is shown as bol chips grouped by vibhag with the orange vibhag divider (not the full taal table)

## Non-goals (this version)
- Not linked to Riyaz sessions (sessions matter more; kept separate on purpose)
- Nothing saved: no Supabase table, no Telegram, no medals
- No timer
- The "guess the taal of a song" game and the metronome games

## Constraints
- Questions are generated from `src/data/taals/` (active taals in `NAVIGATION`, main pattern + variations,
  no `tirekite` exercises). A new variation shows up in the game with no other change.
- Same-sound groups (confirmed by Prashant): Na = Ta · Ghe = Ge = Gha = Ga · Ke = Ka · Tin = Ti · Dhin = Dhi.
  **Ti ≠ Te.** Dhit = Dhi + thapki (accepted, with a note).
- Bol text is shown without the `(thapki)` / `(ghisa)` markers; silences (`—`, `_`) are never asked.
- AGENTS.md: TypeScript, no `any`, no inline styles, every string in `es.ts` + `en.ts`, mobile first (44 px targets).

## Approaches
1. **Generate questions in the app from the taal data (chosen)** — one pure module builds questions; a view plays them.
2. Hand-written question list — rejected: Prashant does not want lists to maintain.
3. Generate in Supabase — rejected: taals live in the app code, not in the database.

## Design
- `src/views/games/quizEngine.ts` — pure, testable: bol normalisation, theka pool, `BUILDERS` per question type, ladder.
- `src/views/games/quizView.ts` — `MiniGamesView`: setup → question panel + answers + ladder → end.
- Answer reveal like a show: the chosen answer turns gold, then green / red after a short pause; every asked bol is revealed.

## Builder's calls
- Complete keeps at least two bols visible; intruder swaps at most a third of the bols.
- Pregunta al público (replaced the taal-tip hint, which did not help, and a 2 s peek, which gave the answer away):
  a made-up vote in percents. Complete → per visible option; intruder → which vibhag hides a change; order → the next bol.
  The audience backs the right answer ~90 % of the time on levels 1–3, ~75 % on 4–6, ~60 % on 7–10.
- 50:50: complete → two wrong options; intruder → one decoy left per intruder; order → two bols placed.
