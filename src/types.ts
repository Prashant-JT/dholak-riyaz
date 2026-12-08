/** TYPE DEFINITIONS — global type definitions for the application */

// ── BOLS TYPES ───────────────────────────────────────────────────────────────

export interface Bol {
    name: string;
    technique: string;
    description: string;
    badge: string;
    thapki?: boolean;   // The bol supports a thapki variation
    ghuisa?: boolean;   // The bol supports a ghuisa (slide) variation
    technique_en?: string;
    description_en?: string;
    badge_en?: string;
}

// ── TAALS TYPES ──────────────────────────────────────────────────────────────

export interface Matra {
    matra: number;
    bol: string;
    technique: string;
}

export interface TaalTip {
    title: string;
    text: string;
    color: 'emerald' | 'purple' | 'amber' | 'blue' | 'indigo';
    title_en?: string;
    text_en?: string;
}

export interface Song {
    title: string;
    url: string;
}

export interface TaalVariation {
    name: string;
    rows: Matra[][];
    description?: string;
    songs?: Song[];
    tutorials?: string[];
    notes?: string[];
    group?: 'laggi' | 'tirekite';  // laggi: own filter chip; tirekite: exercise shown at the end with a divider
    name_en?: string;
    description_en?: string;
    notes_en?: string[];
}

export interface TaalTheory {
    title: string;
    concepts: {
        term: string;
        definition: string;
    }[];
}

export interface TaalMetronomeConfig {
    compas: string;
    relation: string;
    suggestedBPM: number;
}

export interface Taal {
    name: string;
    beats: number;
    description: string;
    subtitle: string;
    rows: Matra[][];
    tip: TaalTip;
    variations?: TaalVariation[];
    theory?: TaalTheory;
    metronomeConfig?: TaalMetronomeConfig;
    tutorial?: string;
    songs?: Song[];
    notes?: string[];
    description_en?: string;
    subtitle_en?: string;
    notes_en?: string[];
}

export interface TaalsData {
    [key: string]: Taal;
}

// ── KAYDAS TYPES ─────────────────────────────────────────────────────────────

export interface KaydaRow {
    label: string;
    label_en?: string;
    matras: Matra[];
}

export interface Kayda {
    name: string;
    taal: string;
    beats: number;
    description: string;
    description_en?: string;
    rows: KaydaRow[];
    tutorial?: string;
}

export interface KaydasData {
    [key: string]: Kayda;
}

// ── LEHRAS TYPES ─────────────────────────────────────────────────────────────

export interface Lehra {
    taal: string;   // taal id — key of TAALS (e.g. 'teental', 'dadra')
    label: string;
    url: string;
}
// ── FILLERS TYPES ────────────────────────────────────────────────────────────

export interface FillerPattern {
    name: string;
    link?: string | null;
    hasAudio?: boolean;
    note?: string;
    note_en?: string;
    special?: boolean;  // Featured pattern, shown at the end separated by a divider
}

export interface Filler {
    category: string;
    patterns: FillerPattern[];
}

// ── CONFIG TYPES ─────────────────────────────────────────────────────────────

export interface MetronomeConfig {
    MIN_BPM: number;          // lowest tempo anywhere (engine, Riyaz blocks, shared links)
    SLIDER_MIN_BPM: number;   // lowest tempo on the dashboard slider
    MAX_BPM: number;
    DEFAULT_BPM: number;
    SCHEDULE_AHEAD_TIME: number;
    LOOKAHEAD: number;
    CLICK_FREQUENCY: number;
    CLICK_DURATION: number;
    CLICK_VOLUME: number;
}

export interface ViewsConfig {
    DASHBOARD: string;
    GLOSARIO: string;
    KAYDAS: string;
    FILLERS: string;
    SONGS: string;
    RIYAZ: string;
    STATS: string;
    GAMES: string;   // mini games section
}

export interface NavigationItem {
    id: string;
    label: string;
    separator?: boolean; // Divider line AFTER this item
    disabled?: boolean;  // Item visible but not navigable (e.g. "Coming soon")
}

export interface AppConfig {
    METRONOME: MetronomeConfig;
    VIEWS: ViewsConfig;
    NAVIGATION: NavigationItem[];
    MOBILE_BREAKPOINT: number;
    SCROLL_TOP_THRESHOLD: number;
    TIMEZONE: string;
    BPM_MARKS: number[];
    BPM_PRESETS: number[];
    LS_SEEDED_KEY: string;
}

// ── VIEW TYPES ───────────────────────────────────────────────────────────────

export interface View {
    render(): HTMLElement;
    /** Called before the view is swapped out: stop timers, audio, charts. */
    onLeave?(): void;
}

// ── NAVIGATION EVENT TYPES ───────────────────────────────────────────────────

export interface NavigateEventDetail {
    viewId: string;
}

// ── ELEMENT ATTRIBUTES TYPES ─────────────────────────────────────────────────

export interface ElementAttributes {
    className?: string;
    id?: string;
    dataset?: Record<string, string>;
    style?: Partial<CSSStyleDeclaration>;
    [key: string]: any;
}

// ── RIYAZ SESSION TYPES ──────────────────────────────────────────────────────

export interface SessionBlock {
    id: string;                     // unique local identifier (crypto.randomUUID)
    type: 'warmup' | 'practice' | 'pickup';

    // Warm Up
    lehraLabel?: string;
    lehraUrl?: string;
    kaydaId?: string;
    kaydaName?: string;

    // Practice
    taalId?: string;
    taalName?: string;
    variationName?: string;         // 'Patrón Principal' or variation name
    laggiName?: string;             // step 2 reading aid only — kept in the draft, never saved
    tutorialUrl?: string;           // first tutorial URL of the selected variation (metronome only)
    supportType?: 'metronome' | 'song' | 'lehra';
    supportRef?: string;            // song title or lehra label
    supportUrl?: string;            // URL YouTube
    bpmStart?: number;
    bpmEnd?: number;                // BPM at the end of the block (may change)

    // Pickup
    pickupName?: string;            // pattern name (e.g. 'Na Na Ti (x2) Na')
    pickupTaalCategory?: string;    // filler category (e.g. 'Keherwa')
    pickupVideoUrl?: string;        // YouTube tutorial URL (optional)

    // Timer
    timerMode: 'free' | 'fixed';
    timerMinutes?: number;          // only when timerMode === 'fixed'

    // Result (filled in when the block is completed during execution)
    durationSecs?: number;
    completedAt?: number;           // timestamp Date.now()
    cyclesCompleted?: number;       // only if supportType === 'metronome'
    note?: string;                  // free comment on how the block went
}

export interface SessionState {
    startedAt: number;              // timestamp Date.now()
    blocks: SessionBlock[];
    currentBlockIndex: number;
    notes: string;
    joint?: boolean;                // "practised together" toggle in step 3
}
