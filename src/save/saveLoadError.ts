/** Why the save couldn't be loaded. Screens show it in place of the save. */
export class SaveLoadError extends Error {
  /**
   * True when the browser's storage failed, so loading again may work. False when the
   * save loaded but failed validation: it's left as it is, and loading again can't help.
   */
  readonly canRetry: boolean;
  /** The stored save as it was read, when it failed validation (so the player can keep a copy). */
  readonly saved: unknown;

  constructor(canRetry: boolean, cause: unknown, saved?: unknown) {
    super("Your saved Pokémon couldn't be opened.", { cause });
    this.name = 'SaveLoadError';
    this.canRetry = canRetry;
    this.saved = saved;
  }
}
