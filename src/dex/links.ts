/** URLs of Dex pages. Move/ability ids can contain `'`, `(`, `%`…, so they're encoded. */
export const pokemonHref = (file: string) => `/dex/pokemon/${file}`;
export const moveHref = (id: string) => `/dex/moves/${encodeURIComponent(id)}`;
export const abilityHref = (id: string) => `/dex/abilities/${encodeURIComponent(id)}`;
export const sheetHref = (uid: string) => `/box/pokemon/${encodeURIComponent(uid)}`;
export const trainerHref = '/box/trainer';
export const backupHref = '/box/backup';
