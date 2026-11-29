/**
 * Formats seconds as mm:ss for the block timer, recordings and the summary.
 * Lives on its own so recordingZone and step 3 do not import all of step 2.
 */
export function formatTime(totalSecs: number): string {
    const m = Math.floor(totalSecs / 60).toString().padStart(2, '0');
    const s = (totalSecs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}
