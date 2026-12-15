# 🤖 AGENTS.md - Development Best Practices Guide

## 📋 Purpose
This document establishes the standards and best practices that ALL AI agents must follow when working on this project. Consistency is key.

---

## 🎯 Core Principles

### 1. **Mobile-First Design**
- **ABSOLUTE PRIORITY**: The app is primarily used on mobile while holding the instrument
- Responsive design with main breakpoint at 768px
- Minimum touch targets of 44×44px
- Text readable at 1 metre distance (minimum 16px base)
- Horizontal scroll only when absolutely necessary
- Layouts that adapt vertically on small screens

### 2. **Absolute Visual Consistency — minimalist style**
- **ALL views must follow the same design pattern**
- Cards: class `card` (themed via `--card-bg` / `--card-border`)
- Section titles: class `section-title`; subtitles: `section-subtitle`
- Grid layouts: `grid grid-cols-1 gap-4` (mobile) → `md:grid-cols-2` or `md:grid-cols-3` (desktop)
- Do NOT use HTML tables unless strictly necessary — prefer cards
- Emojis: the current UI uses them in some labels and medals (`stats/medals.ts`). Do not add new decorative ones; keep the existing style consistent
- Orange (`--orange-500`) is reserved for the primary action and the active state
- Use the design tokens in `:root` (`css/styles.css`): `--bg-*`, `--text-primary/secondary/tertiary/muted`, `--border-*`, `--card-bg`, `--card-border`, `--orange-50…700`, `--blue-50…900`, `--info-*`. There are **no** `--accent*`, `--radius-*`, `--focus-ring` or `--ease` tokens — do not use them
- Layout: a floating **hamburger button** (`#hamburgerBtn`) opens the `aside.sidebar`; the theme toggle is a floating button. The document scrolls (not `<main>`) — use `window.scrollTo` / `window.scrollY`
- Only one filled orange button per screen (the main action). Secondary actions use `.btn-secondary`; links to YouTube/tutorials use the outline pill `.songs-yt-btn`
- **Tailwind is NOT loaded.** Utility classes only work if they exist in the "UTILITY CLASSES" block of `css/styles.css` — add the class there before using it

### 3. **Theme System: Light and Dark Mode (MANDATORY)**
- **GOLDEN RULE**: The global CSS (`css/styles.css`) uses **CSS variables** (`var(--card-bg)`, `var(--text-primary)`, etc.) that adapt automatically to the active theme. Hardcoded Tailwind classes like `bg-white` or `text-slate-800` **break** dark mode.
- **✅ CORRECT — Use theme system CSS classes:**
  ```typescript
  // Cards → use class 'card' (uses var(--card-bg) automatically)
  className: 'card p-6 mb-4'
  
  // Section titles → use class 'section-title'
  className: 'section-title'
  
  // Subtitles → use class 'section-subtitle'
  className: 'section-subtitle'
  
  // Secondary/muted text → use class 'text-muted'
  className: 'text-muted italic text-sm'
  
  // Selects → do NOT add bg-white or colours; global CSS already handles them
  className: 'w-full'
  ```
- **❌ INCORRECT — Never hardcode colours without a dark variant:**
  ```typescript
  // ❌ Breaks dark mode
  className: 'bg-white rounded-xl p-6 border-2 border-slate-200'
  className: 'bg-white' // on a select

  // ❌ Does nothing — Tailwind is not loaded, so `dark:` variants are never defined
  className: 'text-slate-800 dark:text-slate-100'

  // ✅ The `text-slate-*` utilities in styles.css already map to theme variables
  className: 'text-slate-800 font-bold'
  ```
- **Available global CSS classes** (defined in `css/styles.css`):
  | Class | Usage |
  |---|---|
  | `.card` | Main section container |
  | `.section-title` | View h2/h3 title |
  | `.section-subtitle` | Descriptive subtitle |
  | `.text-muted` | Secondary/note text |
  | `.btn-primary` | Primary action button (orange) |
  | `.btn-secondary` | Secondary action button (outline) |
  | `.bol-cell` | Matra cell in Taal table |
  | `.taal-row-separator` | Orange separator between vibhag rows — must stay clearly visible |

### 4. **Strict TypeScript**
- All files must be `.ts`
- Use explicit types, no `any`
- Leverage the interfaces and types defined in `src/types.ts`

### 5. **Modularity**
- Each file has ONE responsibility
- Do not mix logic from different domains
- Use ES6 imports/exports

---

## 📁 File Structure (IMMUTABLE)

```
Dholak/
├── src/                    # TypeScript source code
│   ├── types.ts           # ALL type definitions
│   ├── app.ts             # Main entry point
│   ├── i18n/              # 🌐 Internationalisation
│   │   ├── es.ts          # Spanish strings — SOURCE OF TRUTH
│   │   ├── en.ts          # English strings — must mirror es.ts keys
│   │   └── index.ts       # t() / tArray() / setLang() / getLang()
│   ├── data/              # 📝 DATA ONLY (editable weekly) — no UI strings
│   │   ├── bols.ts
│   │   ├── kaydas.ts
│   │   ├── fillers.ts
│   │   ├── lehras.ts
│   │   ├── songs.ts
│   │   ├── defaultTemplates.ts
│   │   └── taals/
│   │       ├── index.ts       # TAALS object (key = taal id)
│   │       ├── lookup.ts      # ACTIVE_TAAL_IDS, blockTaalId(), taalIdFromName(), songsForTaal()
│   │       ├── dadra.ts
│   │       ├── rupak.ts
│   │       ├── keherwa.ts
│   │       ├── ektal.ts
│   │       ├── deepchandi.ts
│   │       ├── addha.ts
│   │       ├── teental.ts
│   │       └── jhaptal.ts
│   ├── core/              # Core (DO NOT TOUCH without reason)
│   │   ├── config.ts
│   │   ├── utils.ts       # createElement (text-safe), escapeHtml, createResourceBox…
│   │   ├── recordingStorage.ts # Supabase Storage upload + public URLs for recordings
│   │   ├── auth.ts        # Shared password check (session save, reviewer sign-in)
│   │   ├── wakeLock.ts    # Keeps the screen on while practising (Screen Wake Lock API)
│   │   └── supabase.ts
│   ├── components/        # Reusable components
│   │   ├── metronome.ts
│   │   ├── navigation.ts
│   │   ├── viewManager.ts
│   │   └── darkModeToggle.ts
│   └── views/             # Application views
│       ├── dashboard.ts
│       ├── glosario.ts
│       ├── taals.ts
│       ├── kaydas.ts
│       ├── fillers.ts
│       ├── songs.ts
│       ├── stats.ts               # Thin orchestrator — imports from stats/
│       ├── stats/
│       │   ├── statsTypes.ts      # SupabaseSession, SupabaseBlock, UserStats, Medal
│       │   ├── statsData.ts       # fetch, transform, timezone helpers, effectiveSecs()
│       │   ├── medals.ts          # computeMedals(), TAAL_META
│       │   ├── medalsRecordings.ts # Recording/review medal data (takes, 5/5, 💯, reviews given)
│       │   ├── medalsSync.ts      # Records newly earned medals in 'medal_awards' (Telegram trigger in Supabase)
│       │   ├── statsCharts.ts     # Chart.js colour palette + mount functions
│       │   ├── statsKPIs.ts       # KPI cards, insight box, this week vs last week, card helpers
│       │   ├── statsHeatmap.ts    # Activity heatmap (minutes per day)
│       │   ├── statsHistory.ts    # Session history: filters, block detail, notes, recordings
│       │   ├── statsMedalsUI.ts   # Next-medal card and medals grid
│       │   ├── statsCompareUI.ts  # Compare view: head-to-head bars, medals grouped by owner
│       │   ├── statsReviews.ts    # Recording reviews: parsing, reviewer identity, per-take summaries
│       │   ├── statsReviewsData.ts # Recording reviews: Supabase table 'recording_reviews'
│       │   ├── statsReviewsUI.ts  # Score, reactions and timestamped comments under each take
│       │   ├── statsStorage.ts    # Supabase space used: %, days-until-full (pure)
│       │   ├── statsStorageData.ts # Supabase space used: storage_usage() RPC
│       │   └── statsStorageUI.ts  # Space-used card and the 80 % warning banner
│       ├── games/
│       │   ├── gamesView.ts       # Mini games section: game menu (GAMES list), stage, onLeave cleanup
│       │   ├── quizEngine.ts      # "Camino a Ustad" questions from the taal data (pure, testable)
│       │   ├── quizView.ts        # Quiz game: setup, question + ladder, lifelines, result (nothing saved)
│       │   ├── ghostEngine.ts     # Ghost metronome: plan, mic onset detector, tempo and Sam judgement (pure)
│       │   ├── ghostView.ts       # Ghost metronome game: settings, clicks + microphone, per-round result
│       │   ├── rainEngine.ts      # Bol rain: waves, speed, points, lives (pure)
│       │   ├── rainView.ts        # Bol rain arcade game: falling lanes, guide then memory, local high score
│       │   ├── pairsEngine.ts     # Theka pairs: deck (no two thekas that sound the same), flips, matches (pure)
│       │   ├── pairsView.ts       # Theka pairs card game: name ↔ theka cards, moves, time, local best
│       │   ├── simonEngine.ts     # Simon says theka: buttons per sound, rounds growing by one bol, lives (pure)
│       │   ├── simonView.ts       # Simon says theka toy game: watch the bols light up, repeat them, local best
│       │   ├── detectiveEngine.ts # Taal detective: cases (one telling vibhag, 4 suspects), clues, points, rank (pure)
│       │   └── detectiveView.ts   # Taal detective noir game: redacted theka, suspects, clues, 8 cases, local best
│       └── riyaz/
│           ├── sessionWizard.ts
│           ├── wizardDraft.ts
│           ├── recordingDraft.ts   # IndexedDB cache of block recordings until the session is saved
│           ├── recordingZone.ts    # Per-block recorder UI (record, preview, keep, download)
│           ├── blockNote.ts        # Per-block comment field (step 2 and step 3)
│           ├── formatTime.ts       # mm:ss formatting shared by step 2, step 3 and recordings
│           ├── variationOptions.ts # Variation dropdown (step 1 + step 2 edit): main pattern + variations (no laggis/tirekite)
│           ├── bolGrid.ts          # Step 2 bol grid (variation and laggi)
│           ├── laggiAid.ts         # Step 2 laggi reading aid (draft only, never saved)
│           ├── lehraRamp.ts        # Step 2 warm-up lehra speed ramp (YouTube IFrame API, beep on each step)
│           ├── wizardStep1.ts
│           ├── wizardStep2.ts
│           └── wizardStep3.ts
├── tests/                  # Vitest + happy-dom (conformance.test.ts enforces this document)
├── scripts/                # backup.mjs (weekly Supabase backup) + SQL run by hand in Supabase
├── docs/superpowers/       # Design specs and implementation plans
├── dist/                   # Compiled JavaScript (GENERATED)
├── css/
│   └── styles.css         # Full styles
├── index.html             # Minimal HTML
├── server.js              # Local static server (npm run serve)
├── vitest.config.ts       # Test config
├── tsconfig.json          # TypeScript config
├── package.json           # Dependencies
└── README.md              # User documentation
```

---

## 🔧 TypeScript Code Conventions

### Imports
```typescript
// ✅ CORRECT - Explicit imports
import { CONFIG } from '../core/config';
import { createElement } from '../core/utils';
import { BOLS } from '../data/bols';
import type { View, Bol } from '../types';

// ❌ INCORRECT - Generic imports
import * as utils from '../core/utils';
```

### Classes
```typescript
// ✅ CORRECT - Class with explicit types
export class DashboardView implements View {
    public render(): HTMLElement {
        // ...
    }
    
    private createCard(): HTMLElement {
        // ...
    }
}

// ❌ INCORRECT - No types
export class DashboardView {
    render() {
        // ...
    }
}
```

### Functions
```typescript
// ✅ CORRECT - Explicit types on parameters and return
export function createElement(
    tag: string,
    attributes: ElementAttributes = {},
    content: string | HTMLElement | HTMLElement[] | null = null
): HTMLElement {
    // ...
}

// ❌ INCORRECT - No types
export function createElement(tag, attributes, content) {
    // ...
}
```

### Constants and Data
```typescript
// ✅ CORRECT - Explicit type and export
export const BOLS: Bol[] = [
    {
        name: 'Na / Ta',
        technique: 'Index finger on the kinar...',
        description: 'Dry, bright sound...',
        badge: 'Kinar - Treble'
    }
];

// ❌ INCORRECT - No type
const BOLS = [
    { name: 'Na / Ta', ... }
];
```

---

## 🎨 CSS Conventions

### Structure
```css
/* ✅ CORRECT - Clearly delimited sections */
/* ============================================
   SECTION NAME
   ============================================ */

.class-name {
    property: value;
}

/* ❌ INCORRECT - No organisation */
.class1 { ... }
.class2 { ... }
```

### Naming
- **Kebab-case**: `.nav-item`, `.bol-cell`, `.metronome-display`
- **BEM when necessary**: `.card__header`, `.card__body`
- **State prefixes**: `.is-active`, `.is-hidden`

### Property Order
1. Positioning (`position`, `top`, `left`, etc.)
2. Box model (`display`, `width`, `height`, `margin`, `padding`)
3. Typography (`font-*`, `text-*`, `line-height`)
4. Visual (`background`, `border`, `box-shadow`)
5. Other (`cursor`, `transition`, `animation`)

---

## 📝 HTML Conventions

### Minimal Structure
```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dholak Riyaz - Practice System</title>
    <link rel="stylesheet" href="css/styles.css">
</head>
<body>
    <!-- Semantic content -->
    <aside class="sidebar">...</aside>
    <main class="main-content" id="mainContent"></main>
    
    <!-- Scripts at the end -->
    <script type="module" src="dist/app.js"></script>
</body>
</html>
```

### Rules
- ✅ Use semantic tags (`<aside>`, `<main>`, `<nav>`, `<section>`)
- ✅ IDs only for JavaScript hooks
- ✅ Classes for styles
- ❌ NO inline styles
- ❌ NO inline scripts

---

## 🔄 Workflow

### 1. Before Modifying Code
```bash
# Verify dist/ exists
ls dist/

# If it doesn't exist, compile
npm run build
```

### 2. When Adding New Features
1. Define types in `src/types.ts`
2. Create/modify files in `src/`
3. **Add any new UI strings to `src/i18n/es.ts` first, then mirror in `src/i18n/en.ts`**
4. Compile: `npm run build`
5. Verify in browser

### 3. When Adding Weekly Data
- **ONLY** edit files in `src/data/`
- Keep the existing type structure
- Compile after editing
---

## ✅ Checklist: Adding a New Taal (MANDATORY)

Every time a new taal is added or activated, these **5 locations must be touched**:

| # | File | What to add |
|---|---|---|
| 1 | `src/data/taals/<name>.ts` | Create the file with the full taal definition. **Split `rows` into sub-arrays per vibhag** (see "Data Conventions: Taal `rows`") |
| 2 | `src/data/taals/index.ts` | Import + entry in the `TAALS` object. **The key is the taal id** (e.g. `jhaptal`) |
| 3 | `src/core/config.ts` → `NAVIGATION` | Item `{ id: '<taal id>', label }` (**ordered by beats ascending**). This is what activates the taal everywhere |
| 4 | `src/core/utils.ts` → `VIBHAG_DIVIDERS` | Entry `beats: [matraAfterWhichDividerAppears]` (desktop dividers and mobile vibhag grouping) |
| 5 | `src/views/stats/medals.ts` → `TAAL_META` **and** `src/views/stats/statsCharts.ts` → `TAAL_COLOR_MAP` | Medal emoji + tag class (`stats-tag--orange/blue/purple/teal/amber`), and a donut/chart colour. Both keyed by **taal id** |

> ✅ **Automatic** — nothing else needs to be touched:
> - `src/components/viewManager.ts` registers a TaalView for every `NAVIGATION` id that exists in `TAALS`
> - `src/data/taals/lookup.ts` → `ACTIVE_TAAL_IDS` (taals in `NAVIGATION`): drives Riyaz practice blocks, "First X" medals and the "all active taals" medal. An inactive taal such as Jhaptal never appears in Riyaz
> - Mobile vibhag grouping (`getVibhagStructure()` in `taals.ts`) is derived from `VIBHAG_DIVIDERS`

> ⚠️ **Taal identity:** sessions store `taal_id` (since v2.6.1) and `taal_name` (display name at save time). Always match a saved block to a taal with `blockTaalId()` from `src/data/taals/lookup.ts` — never compare `taal_name` strings. Older rows only have `taal_name`; `blockTaalId()` falls back to it, so renaming a taal's `name` is safe.

---

## 🥁 Data Conventions: Taal `rows` (vibhags)

### ⚠️ MANDATORY — Split beats into rows according to vibhags

The `rows` field of a `Taal` is an **array of arrays**. Each sub-array represents a **visual row** in the taal table, and the view automatically generates a **coloured separator line** between rows (`taal-row-separator`). If all beats go in a single array, **no separator appears** and the taal looks like a flat, unstructured block.

**Rule:** group beats into rows that reflect the taal's vibhag structure:

| Taal | Beats | Vibhags | Recommended rows |
|---|---|---|---|
| Keherwa | 8 | 2+2+2+2 | 1 row of 8 (or 2×4) |
| Dadra | 6 | 3+3 | 1 row of 6 (or 2×3) |
| Rupak | 7 | 3+2+2 | 1 row of 7 |
| Deepchandi | 14 | 3+4+3+4 | 2 rows of 7 |
| Addha | 16 | 4+4+4+4 | 2 rows of 8 |
| Teental | 16 | 4+4+4+4 | 2 rows of 8 |
| Ektal | 12 | 2+2+2+2+2+2 | 2 rows of 6 |
| Jhaptal | 10 | 2+3+2+3 | 2 rows of 5 |

```typescript
// ❌ INCORRECT — all in one row, no visual separators
rows: [
    [
        { matra: 1, bol: 'Dhin', technique: 'Taali' },
        // ... all 12 beats together
        { matra: 12, bol: 'Na', technique: '' }
    ]
]

// ✅ CORRECT — split into 2 rows (Ektal example)
rows: [
    [
        { matra: 1, bol: 'Dhin',     technique: 'Taali' },
        { matra: 2, bol: 'Dhin',     technique: '' },
        { matra: 3, bol: 'DhaGe',    technique: 'Taali' },
        { matra: 4, bol: 'TireKite', technique: '' },
        { matra: 5, bol: 'Tin',      technique: 'Khali' },
        { matra: 6, bol: 'Na',       technique: '' }
    ],
    [
        { matra: 7,  bol: 'Ke',       technique: 'Taali' },
        { matra: 8,  bol: 'Ta',       technique: '' },
        { matra: 9,  bol: 'DhaGe',    technique: 'Taali' },
        { matra: 10, bol: 'TireKite', technique: '' },
        { matra: 11, bol: 'Dhi',      technique: 'Khali' },
        { matra: 12, bol: 'Na',       technique: '' }
    ]
]
```

The same applies to `variations[].rows` — each variation must also respect the vibhag split.

### ⚠️ MANDATORY — Register the taal in `VIBHAG_DIVIDERS`

One entry drives both the desktop dividers and the mobile grouping:

#### `VIBHAG_DIVIDERS` in `src/core/utils.ts` (orange vertical divider on desktop)
`Record<number, number[]>` exported from **`src/core/utils.ts`**, indexed by beat count. The array contains the matra numbers **after which** the orange right border appears:

```typescript
export const VIBHAG_DIVIDERS: Record<number, number[]> = {
    6:  [3],              // Dadra:          3+3
    7:  [3, 5],           // Rupak:          3+2+2
    8:  [4],              // Keherwa:        4+4
    10: [2, 5, 7],        // Jhaptal:        2+3+2+3
    12: [2, 4, 6, 8, 10], // Ektal:          2+2+2+2+2+2
    14: [3, 7, 10],       // Deepchandi:     3+4+3+4
    16: [4, 8, 12],       // Addha/Teental:  4+4+4+4
};
```

#### Mobile grouping (automatic)
`getVibhagStructure()` in `src/views/taals.ts` splits each row **by matra number** using the same `VIBHAG_DIVIDERS` entry, so it works whether a row holds a full cycle or half a cycle and never produces empty groups. Taals without an entry fall back to groups of 4.

> If not added to `VIBHAG_DIVIDERS`, the orange vertical lines will not appear on desktop and mobile vibhags fall back to groups of 4.

---

## 🥁 Data Conventions: Laggis and Tirekite exercises (`group`)

A variation can carry `group` (`src/types.ts` → `TaalVariation`):

| `group` | Taal view | Riyaz dropdown | Step 2 |
|---|---|---|---|
| _(none)_ | "Variations" chip | listed | — |
| `'laggi'` | "Laggis" chip (chips appear only when the taal has a laggi) | not listed (chosen inside the block) | offered in the laggi reading aid under the variation's bols |
| `'tirekite'` | only under "All", after the "✦ Tirekite" divider | never listed | — |

Add a new laggi as a normal variation in `src/data/taals/<taal>.ts` with `group: 'laggi'` — nothing else to touch. Never rename an existing variation: sessions store its `name` as `variation_name`.

---

## 🥁 Data Conventions: Thapki & Ghisa visual indicators

The taal view automatically renders a **coloured dot** inside a bol cell when the `bol` text contains specific keywords in parentheses. This is parsed by [`applyBolIndicators()`](src/core/utils.ts) — no extra code is needed.

### Syntax — embed the keyword inside the bol string

| Indicator | Keyword in `bol` text | Dot colour | Example |
|---|---|---|---|
| Thapki only | `(thapki)` | 🟡 Gold/amber | `'Dhit (thapki)'` |
| Ghisa only | `(ghisa)` or `(ghuisa)` | 🔵 Blue | `'Dhi (ghisa)'` |
| Both (thapki + ghisa) | both keywords | 🟡+🔵 Two dots | `'Dhit (thapki) (ghisa)'` |

### Rules
- The keyword must be **inside parentheses** and **part of the `bol` field** — it is **not** the `technique` field.
- The display name shown in the cell has the `(thapki)`/`(ghisa)` part **stripped automatically** — the user sees only the clean bol name.
- Capitalisation is ignored (`(Thapki)`, `(THAPKI)` all work), but lowercase is the convention.
- The legend (🟡 Thapki / 🔵 Ghisa) is shown automatically below the taal table whenever at least one indicator is present in that variation.

### ✅ Correct examples

```typescript
// Thapki only
{ matra: 1, bol: 'Dhit (thapki)',         technique: '' }
{ matra: 3, bol: 'Tit (thapki)',           technique: '' }

// Ghisa only
{ matra: 1, bol: 'Ghe (ghisa)',            technique: '' }
{ matra: 1, bol: 'Dhi (ghuisa)',           technique: '' }

// Both on the same bol
{ matra: 1, bol: 'Dhit (thapki) (ghisa)', technique: 'Taali' }

// Thapki inside longer bol name is fine too
{ matra: 2, bol: 'Dha (thapki)',           technique: 'Khali' }
```

### ❌ Incorrect — will NOT show the dot

```typescript
// ❌ technique field — ignored by the indicator parser
{ matra: 1, bol: 'Dhit', technique: 'Thapki' }

// ❌ No parentheses
{ matra: 1, bol: 'Dhit thapki', technique: '' }

// ❌ Wrong spelling
{ matra: 1, bol: 'Dhit (tapki)', technique: '' }
```

---

## 🧩 Modularisation Guidelines (MANDATORY)

### When to split a file
A source file **must be split** when it meets both of these criteria:
- **> ~400–500 lines of code**, AND
- **> 2 distinct responsibilities** (e.g. types + data + business logic + UI all in one file)

If a file is large but cohesive (only one responsibility), splitting is optional.

### Module boundary rules
| Responsibility | Where it lives |
|---|---|
| Type / interface definitions | Separate `*Types.ts` module |
| Database / API fetch + data transformation | Separate `*Data.ts` module |
| Business logic / computation (medals, scores) | Separate named module |
| Chart / visualisation logic | Separate `*Charts.ts` module |
| UI rendering (view class) | The view file itself — thin orchestrator |

### Canonical example — `src/views/stats/`
The `StatsView` (originally 1 887 lines) was split into:
```
src/views/stats/
├── statsTypes.ts    ← SupabaseSession, SupabaseBlock, UserStats, Medal
├── statsData.ts     ← fetch, transform, timezone helpers, emptyStats()
├── medals.ts        ← computeMedals(), TAAL_META, DEFAULT_TAAL_META
└── statsCharts.ts   ← C palette, mountWeeklyChart(), mountCharts(), mountCompareCharts()
```
`src/views/stats.ts` remains as the **thin orchestrator**: imports from all 4 sub-modules,
holds only UI state and DOM building methods (~550 lines).

### Re-exporting public types from the entry point
When a sub-module is introduced and other files already import types from the original file,
**re-export** those types from the original so existing import paths keep working:
```typescript
// stats.ts — keep backward compatibility for consumers of SupabaseSession / SupabaseBlock
export type { SupabaseSession, SupabaseBlock } from './stats/statsTypes.js';
```

### File size budget
| File type | Soft limit | Hard limit |
|---|---|---|
| View orchestrator | 600 lines | 800 lines |
| Data / logic module | 300 lines | 500 lines |
| Type definition module | 80 lines | 150 lines |

If a file exceeds its hard limit, open a refactoring task immediately.

---

## 🔒 Rendering Safety & View Lifecycle

- `createElement(tag, attrs, 'text')` sets **`textContent`**, never `innerHTML`. Values from shared links, localStorage or Supabase are untrusted.
- When building an HTML string for `innerHTML`, wrap every dynamic value in `escapeHtml()` (`src/core/utils.ts`).
- Embedded URLs (iframes) must be YouTube or `https://` — see `toEmbedUrl()` in `wizardStep2.ts`.
- Block recordings are uploaded to the public Supabase Storage bucket `recordings` at `<user>/<YYYY-MM-DD>/<uuid>.<ext>` when the session is saved; the takes are stored as `recordings: [{ path, label? }]` inside the block JSON (a block may hold several takes; `recording_path` is the legacy single-take field from v2.4.0, still read by the history). `getRecordingUrl()` rejects any path that does not match that shape.
- Views that start timers, audio, recorders or Chart.js instances must implement `onLeave()` (optional method on `View`). `ViewManager` calls it before switching views.

---

## 🚫 Common Mistakes to AVOID

### 1. ❌ Mixing JavaScript and TypeScript
```typescript
// ❌ INCORRECT
const data = require('./data.js');

// ✅ CORRECT
import { data } from './data';
```

### 2. ❌ Using `any`
```typescript
// ❌ INCORRECT
function process(data: any): any {
    return data;
}

// ✅ CORRECT
function process(data: Bol[]): HTMLElement {
    return createElement('div', {}, '...');
}
```

### 3. ❌ Forgetting to Compile
```bash
# ❌ INCORRECT - Edit .ts and open the browser directly

# ✅ CORRECT
npm run build  # Compile first
# Then open the browser
```

### 4. ❌ Duplicating Logic
```typescript
// ❌ INCORRECT - Duplicated logic in each view
class View1 {
    createButton() { /* code */ }
}
class View2 {
    createButton() { /* same code */ }
}

// ✅ CORRECT - Reusable function in utils
// src/core/utils.ts
export function createButton(text: string): HTMLElement {
    return createElement('button', { className: 'btn' }, text);
}
```

---

## ⚙️ GitHub Actions — Critical Rules

- **`environment: github-pages` on the `build` job is MANDATORY** — this is what grants access to repository secrets (`SUPABASE_URL`, `SUPABASE_ANON_KEY`). Removing it causes secrets to arrive empty and the app to break at runtime.
- **Never touch the workflow to fix transient GitHub Pages errors** (`Deployment failed, try again`) — these are server-side and resolve on their own. Re-running the workflow is the correct response, not editing the file.
- **Before editing any workflow file**, check `git log` to understand what was working and why. If the same line has been stable for many commits, it is correct — do not change it.

---

## 📝 Git Conventions

### Commits
- **ALWAYS in English** — no exceptions
- Format: `type: short description in English`
- Types: `feat`, `fix`, `data`, `style`, `refactor`, `docs`, `chore`
- Correct examples:
  ```
  feat: add thapki/ghuisa visual indicators on bol cells
  data: add Aaye Ho Meri Zindagi Mein song (Dadra)
  fix: remove trailing space in song URL
  style: improve legend layout for dark mode
  ```
- ❌ NEVER in Spanish: `"añade canción"`, `"corrige error"`, `"mejora diseño"`

### Code Comments
- **ALL comments and output strings must be in English across every file type** — no exceptions
- This applies to: `.ts`, `.css`, `.yml`, `.sh`, `.md` — every file in the repo
- Includes: `//` comments, `/** */` JSDoc, `/* */` CSS comments, `#` shell/YAML comments, `echo` strings in shell scripts
- ❌ NEVER in Spanish: `// Inicializar navegación`, `/* Estilos principales */`, `# Cargar nvm`, `echo "Compilando..."`
- ✅ CORRECT: `// Initialise navigation`, `/* Main styles */`, `# Load nvm`, `echo "Compiling..."`

### ⚠️ Mandatory flow before commit/push
- **NEVER run `git commit` or `git push` automatically.**
- **ALWAYS ask the user** before committing: _"Did you test it locally? Shall I commit and push?"_
- The user must explicitly confirm that the feature was tested in the browser.
- Only then run `git add`, `git commit` and `git push`.

---

## 🎯 Pre-Commit Checklist

Before considering a task complete, verify:

- [ ] ✅ All `.ts` files compile without errors
- [ ] ✅ `npm run build` runs successfully
- [ ] ✅ `npm test` passes — all tests green (651 at v2.11.0). Includes `tests/conformance.test.ts`, which fails on new inline styles, new `any`, `dark:` classes or files over the size budget — fix the code, and **lower** its baseline when you remove a violation (never raise it)
- [ ] ✅ `dist/` folder exists with `.js` files
- [ ] ✅ `index.html` loads `dist/app.js`
- [ ] ✅ CSS has all required classes
- [ ] ✅ App renders correctly in the browser in **both ES and EN**
- [ ] ✅ No errors in the browser console
- [ ] ✅ Navigation works between views
- [ ] ✅ Metronome plays sound
- [ ] ✅ All new UI strings added to both `es.ts` and `en.ts`
- [ ] ✅ README.md is up to date

---

## 🐛 Debugging

### If nothing appears in the browser:

1. **Check the browser console** (F12)
   - Any module errors?
   - Any 404 errors?

2. **Verify dist/ exists**
   ```bash
   ls -la dist/
   ```

3. **Verify app.js exists**
   ```bash
   ls -la dist/app.js
   ```

4. **Rebuild from scratch**
   ```bash
   npm run clean
   npm run build
   ```

5. **Check index.html**
   - Does it load `dist/app.js`?
   - Does it have `type="module"`?

6. **Check CSS**
   - Is it linked correctly?
   - Does it have the required classes?

---

## 📚 Reference Resources

### TypeScript
- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- [TypeScript Do's and Don'ts](https://www.typescriptlang.org/docs/handbook/declaration-files/do-s-and-don-ts.html)

### ES Modules
- [MDN ES Modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)

### Web Audio API
- [MDN Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)

---

## 🔐 Golden Rules

1. **NEVER** change the folder structure without documenting it
2. **ALWAYS** use TypeScript, never plain JavaScript
3. **ALWAYS** compile before testing in the browser
4. **ALWAYS** keep explicit types
5. **ALWAYS** follow the conventions in this document
6. **NEVER** use `any` without extreme justification
7. **ALWAYS** verify the app works before finishing
8. **ALWAYS** update this document if you change conventions
9. **NEVER hardcode data in views** — Data lives in `src/data/`. Views must iterate over it dynamically. If you add a new kayda, taal, song or filler to the data files, it must appear automatically in the UI without touching any view file.
   ```typescript
   // ❌ INCORRECT — hardcoded
   const kayda = KAYDAS.fundamental;
   renderKayda(kayda);

   // ✅ CORRECT — dynamic
   Object.values(KAYDAS).forEach(kayda => renderKayda(kayda));
   ```
10. **When adding a new Taal, update ALL 5 locations in the checklist** — See the "✅ Checklist: Adding a New Taal" section. `viewManager.ts` and the Riyaz wizard pick the taal up automatically from `NAVIGATION`.
11. **NEVER hardcode UI strings** — Every user-visible string must go through `t()` or `tArray()`. No string literals in view files. See the i18n section below.

---

## 🌐 i18n — Internationalisation (MANDATORY)

The app is fully bilingual (Spanish / English). Every new feature **must** follow these rules or strings will appear in Spanish even when the user has selected English.

### Architecture

| File | Role |
|---|---|
| `src/i18n/es.ts` | Source of truth — all strings in Spanish. `export const es = { ... }` |
| `src/i18n/en.ts` | English translation. `export const en: Strings = { ... }` — **must mirror every key in `es.ts`** |
| `src/i18n/index.ts` | Exports `t()`, `tArray()`, `setLang()`, `getLang()`, `lang` |

### Using strings in views

```typescript
import { t, tArray } from '../i18n/index.js';

// Plain string
const label = t('metronome.start');           // 'Start' | 'Iniciar'

// String with dynamic argument (function key)
const counter = t('songs.counter', 42);       // '42 songs' | '42 canciones'

// Array value (month names, day names, tooltip arrays)
// ⚠️ NEVER use t() for arrays — it returns a comma-joined string
const months = tArray('stats.monthsShort');   // ['Jan','Feb',...] | ['Ene','Feb',...]
```

### Adding a new string — step by step

1. Add the key to `src/i18n/es.ts` first (Spanish value):
   ```typescript
   mySection: {
       myLabel: 'Mi etiqueta',
   }
   ```
2. Add the **same key** to `src/i18n/en.ts` (English value):
   ```typescript
   mySection: {
       myLabel: 'My label',
   }
   ```
3. Use `t('mySection.myLabel')` in the view — never the raw string.

### Critical rules

- **`t()` for strings, `tArray()` for arrays.** Using `t()` on an array key calls `String(array)` and returns `"Ene,Feb,..."` — individual characters when indexed. This is a silent bug.
- **Data files (`src/data/`) must never contain UI strings.** If a data file needs a display label (e.g. a dropdown placeholder), it must come from the view via `t()`.
- **Database values stay in Spanish** (canonical storage key). Translate them at render time:
  ```typescript
  // block.variationName is stored as 'Patrón Principal' in the DB — always Spanish
  const display = block.variationName === 'Patrón Principal'
      ? t('step1.blockPatternMain')   // 'Main Pattern' | 'Patrón Principal'
      : block.variationName;
  ```
- **`toLocaleDateString()` must use the active language**, not a hardcoded locale like `'es-ES'`. Use `tArray('stats.monthsFull')` or `getLang()`:
  ```typescript
  // ❌ hardcoded locale
  date.toLocaleDateString('es-ES', { month: 'long' })

  // ✅ use the i18n array
  const MONTH_FULL = tArray('stats.monthsFull');
  label = MONTH_FULL[date.getUTCMonth()];
  ```
- **Function keys** (keys whose value is `(n: number) => string`) are called automatically by `t()`:
  ```typescript
  // es.ts:  counter: (n: number) => `${n} canciones`
  // en.ts:  counter: (n: number) => `${n} songs`
  t('songs.counter', 42)  // → '42 songs' in EN
  ```

---

## 🚀 Release Management (Bob's responsibility)

Bob (AI assistant) is responsible for tracking releases and deciding when to propose a new one. The user must **never** be asked to manage versions manually.

### Current release
| Tag | Date | Summary |
|---|---|---|
| `v2.0.0` | 2026-07-05 | Full practice system — 7 taals, Riyaz planner, Stats, dark mode |
| `v2.2.0` | 2026-07-27 | Tirekite section, tutorial video in practice blocks, cycle counter fix, new data |
| `v2.3.0` | 2026-08-11 | Full ES/EN i18n — all views, stats, session wizard; 80 BPM preset; bug fixes |
| `v2.4.0` | 2026-11-14 | Block recordings and comments saved to session history (Supabase Storage), cross-device playback |
| `v2.5.0` | 2026-11-19 | Recording reviews (score, reactions, timestamped comments), Supabase space used, recording and 200 medals |
| `v2.6.0` | 2026-11-29 | Lehras per taal (Dadra lehra, Keherwa uses Teental ones), safer Riyaz sessions (recordings checkpointed, notes kept, share links never wipe a session), screen kept on while practising, mobile fixes |
| `v2.7.0` | 2026-12-02 | Custom audio player for takes (5 s skip, seek bar, speed), taals identified by id in sessions, AGENTS.md enforced by a conformance test |
| `v2.7.1` | 2026-12-02 | Empty recording takes never kept or uploaded (iOS fix), Laagi Deepchandi/Rupak variation, long bols fit mobile cells, reload keeps the current view |
| `v2.8.0` | 2026-12-02 | Laggis per taal: Variations/Laggis filter in each taal, laggi bols readable under the variation during a Riyaz block (draft only), Keherwa and Dadra laggis, step 2 bols grouped by vibhag on phones |
| `v2.9.0` | 2026-12-05 | Lehra speed ramp in the Riyaz warm-up (from/to speed, step every N min of playback, beep on each change), Keherwa Laggi 2 and tihais |
| `v2.10.0` | 2026-12-08 | Mini games section (Camino a Ustad quiz, Metrónomo fantasma, Lluvia de bols), Telegram notifications for comments, medals, daily riyaz reminder and Sunday summary, time shown on review comments |
| `v2.11.0` | 2026-12-15 | Parejas de thekas, Simón dice theka and Detective de taal mini games, review comments past the 1000-row API cap load again, record button never stuck on iOS, Deepchandi lehra |

### When to propose a new release
Bob must propose a new GitHub release when **any of these thresholds are reached**:
- A new Taal is activated
- 3 or more songs/kaydas/fillers added in a single session
- A significant new feature is implemented (new view, new wizard step, etc.)
- A major bug fix that affected production

### Release workflow (Bob's steps)
1. Propose the release to the user: _"I think we're ready for vX.Y.Z — shall I create the tag and prepare the release notes?"_
2. Wait for user confirmation that it was tested in the browser
3. Run: `git tag -a vX.Y.Z -m "..."` and `git push origin vX.Y.Z`
4. Publish the GitHub release yourself with the release notes: `gh release create vX.Y.Z --title "..." --notes-file <notes.md> --verify-tag` (the user delegates this — do not ask them to paste notes in the GitHub UI)
5. Update the **Current release** table above

### Versioning rules (Semantic Versioning)
- **MAJOR** (`v3.0.0`): Complete redesign or architectural overhaul
- **MINOR** (`v2.1.0`): New taal, new feature, new view
- **PATCH** (`v2.0.1`): Bug fixes, data additions, style tweaks

---

## 📞 Contact

If you find inconsistencies in this document or in the code, document them here for future reference.

---

**Version**: 1.8.0
**Last updated**: 2026-11-29
**Maintainer**: Bob (AI Assistant)
