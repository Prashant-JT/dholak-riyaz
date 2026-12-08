/**
 * STATS — Medal awards sync (table 'medal_awards')
 * Medals are computed in the app (medals.ts). After a session or a review is saved, the newly earned
 * ones are recorded once per user; a Supabase trigger then sends the Telegram message
 * (scripts/telegram_extras.sql, local only, git-ignored).
 */

import { db } from '../../core/supabase.js';
import { computeMedals } from './medals.js';
import { fetchReviews } from './statsReviewsData.js';
import type { Medal, RecordingReview, SupabaseSession } from './statsTypes.js';

const TABLE = 'medal_awards';
export const MEDAL_USERS: readonly string[] = ['prashant', 'meera'];

export interface MedalAwardRow {
    user_id: string;
    medal_id: string;
    emoji: string;
    name: string;
    notify: boolean;
}

interface DbError { message: string; }

interface AwardsQuery extends PromiseLike<{ data: unknown; error: DbError | null }> {
    select: (columns?: string) => AwardsQuery;
    upsert: (rows: object[], opts: { onConflict: string; ignoreDuplicates: boolean }) => AwardsQuery;
    eq: (column: string, value: string) => AwardsQuery;
    order: (column: string, opts?: { ascending: boolean }) => AwardsQuery;
}

function from(table: string): AwardsQuery {
    return (db as unknown as { from: (name: string) => AwardsQuery }).from(table);
}

/**
 * Rows to record for one user. The very first sync records every medal already earned
 * silently (notify = false), so turning the feature on does not send a burst of old medals.
 */
export function newAwardRows(userId: string, medals: Medal[], recorded: ReadonlySet<string>, firstSync: boolean): MedalAwardRow[] {
    return medals
        .filter(m => m.earned && !recorded.has(m.id))
        .map(m => ({ user_id: userId, medal_id: m.id, emoji: m.emoji, name: m.name, notify: !firstSync }));
}

async function fetchSessions(userId: string): Promise<SupabaseSession[]> {
    const { data, error } = await from('sessions').select('*').eq('user_id', userId).order('saved_at', { ascending: true });
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data as SupabaseSession[] : [];
}

async function fetchRecorded(userId: string): Promise<Set<string>> {
    const { data, error } = await from(TABLE).select('medal_id').eq('user_id', userId);
    if (error) throw new Error(error.message);
    const rows = Array.isArray(data) ? data as { medal_id: unknown }[] : [];
    return new Set(rows.map(r => r.medal_id).filter((id): id is string => typeof id === 'string'));
}

/** Records newly earned medals for both users from data already loaded (Stats view). */
export async function syncMedalAwardsFrom(
    sessionsByUser: Record<string, SupabaseSession[]>, reviews: RecordingReview[]
): Promise<void> {
    for (const user of MEDAL_USERS) {
        const other = MEDAL_USERS.find(u => u !== user) ?? '';
        const recorded = await fetchRecorded(user);
        const medals = computeMedals(sessionsByUser[user] ?? [], sessionsByUser[other] ?? [], reviews, user);
        const rows = newAwardRows(user, medals, recorded, recorded.size === 0);
        if (rows.length === 0) continue;
        // A medal already recorded (another device got there first) is skipped, not re-sent
        const { error } = await from(TABLE).upsert(rows, { onConflict: 'user_id,medal_id', ignoreDuplicates: true });
        if (error) throw new Error(error.message);
    }
}

/**
 * Fetches everything and records newly earned medals. Fire-and-forget after a save:
 * a failure (offline, table missing) only means the notification is sent on a later sync.
 */
export function syncMedalAwards(): void {
    void (async () => {
        const [p, m, reviews] = await Promise.all([
            fetchSessions('prashant'), fetchSessions('meera'), fetchReviews().catch(() => [] as RecordingReview[]),
        ]);
        await syncMedalAwardsFrom({ prashant: p, meera: m }, reviews);
    })().catch((err: unknown) => console.warn('Medal awards sync:', err));
}
