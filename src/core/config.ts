/**
 * APPLICATION CONFIGURATION
 * Global application configuration
 */

import type { AppConfig } from '../types';

export const CONFIG: AppConfig = {
    METRONOME: {
        MIN_BPM: 40,
        SLIDER_MIN_BPM: 60,
        MAX_BPM: 400,
        DEFAULT_BPM: 120,
        SCHEDULE_AHEAD_TIME: 0.1,
        LOOKAHEAD: 25.0,
        CLICK_FREQUENCY: 1000,
        CLICK_DURATION: 0.03,
        CLICK_VOLUME: 0.3
    },
    
    // Fixed (non-taal) views. Taal views are registered from NAVIGATION ids.
    VIEWS: {
        DASHBOARD: 'dashboard',
        GLOSARIO: 'glosario',
        KAYDAS: 'kaydas',
        FILLERS: 'fillers',
        SONGS: 'songs',
        RIYAZ: 'riyaz',
        STATS: 'stats',
        GAMES: 'games'
    },
    
    MOBILE_BREAKPOINT: 768,
    SCROLL_TOP_THRESHOLD: 300,
    TIMEZONE: 'Atlantic/Canary',
    BPM_MARKS: [60, 80, 120, 180, 240, 300, 400],
    BPM_PRESETS: [60, 80, 120, 180, 240],
    LS_SEEDED_KEY: 'dholak_templates_seeded_v3',

    NAVIGATION: [
        { id: 'riyaz', label: 'Sesión Riyaz' },
        { id: 'stats', label: 'Estadísticas' },
        { id: 'games', label: 'Mini juegos', separator: true },
        { id: 'dashboard', label: 'Metrónomo' },
        { id: 'glosario', label: 'Teoría', separator: true },
        { id: 'dadra', label: 'Dadra (6B)' },
        { id: 'rupak', label: 'Rupak (7B)' },
        { id: 'keherwa', label: 'Keherwa (8B)' },
        { id: 'ektal', label: 'Ektal (12B)' },
        { id: 'deepchandi', label: 'Deepchandi (14B)' },
        { id: 'addha', label: 'Addha (16B)' },
        { id: 'teental', label: 'Teental (16B)', separator: true },
        { id: 'kaydas', label: 'Kaydas' },
        { id: 'fillers', label: 'Pickups/Fillers' },
        { id: 'songs', label: 'Canciones' }
    ]
};
