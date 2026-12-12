/** Words for the move tags, shared by the move list and the last-roll result. */

/** Never Miss is only shown, never applied to the roll (Colton, 2026-12-11). */
export const NEVER_MISS_TAG = 'Never Miss';

/** "−1 Low Accuracy" (a true minus sign). */
export function lowAccuracyText(n: number): string {
  return `−${n} Low Accuracy`;
}
