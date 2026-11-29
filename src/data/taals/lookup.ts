/**
 * TAAL LOOKUPS
 * Shared answers to "which taals are active" and "which taal is this".
 * Taals are identified by id (key of TAALS). Sessions saved before v2.6.1 only
 * stored the display name, so name lookups stay as a fallback.
 */

import { TAALS } from './index.js';
import { CONFIG } from '../../core/config.js';
import { SONGS, type Song } from '../songs.js';

/** Taals shown in the menu (and offered in Riyaz), in menu order. */
export const ACTIVE_TAAL_IDS: string[] = CONFIG.NAVIGATION
    .map(item => item.id)
    .filter(id => id in TAALS);

/** Lowercased display name without a trailing "Taal": 'Dadra Taal' → 'dadra'. */
function normaliseName(name: string): string {
    return name.trim().toLowerCase().replace(/\s+taal$/, '');
}

const ID_BY_NAME: Record<string, string> = Object.fromEntries(
    Object.entries(TAALS).map(([id, taal]) => [normaliseName(taal.name), id])
);

/** Taal id of a display name (current or older spelling), or undefined. */
export function taalIdFromName(name: string | undefined): string | undefined {
    if (!name) return undefined;
    return ID_BY_NAME[normaliseName(name)] ?? (normaliseName(name) in TAALS ? normaliseName(name) : undefined);
}

/** Taal id of a saved practice block: taal_id when stored, else its name. */
export function blockTaalId(block: { type: string; taal_id?: string; taal_name?: string }): string | undefined {
    if (block.type !== 'practice') return undefined;
    if (block.taal_id && block.taal_id in TAALS) return block.taal_id;
    return taalIdFromName(block.taal_name);
}

/** Songs of one taal (songs.ts stores the taal as e.g. "Dadra (6 beats)"). */
export function songsForTaal(taalId: string): Song[] {
    return SONGS.filter(s => taalIdFromName(s.taal.split(' (')[0]) === taalId);
}
