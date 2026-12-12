/**
 * Limits for the trainer picture. These are UI choices, not game rules, so they live here
 * and not in src/rules/.
 */

/** The longer side of a stored trainer picture, in pixels. Keeps every save write small. */
export const PICTURE_MAX_SIDE = 256;
/** JPEG quality of the stored picture (0–1). */
export const PICTURE_QUALITY = 0.85;
/** What fills a picture's transparent areas, since JPEG can't keep them (white, like the card). */
export const PICTURE_BACKGROUND = '#ffffff';
