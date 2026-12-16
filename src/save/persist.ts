/**
 * Asking the browser to keep the save. Without that promise, a browser may clear a site's
 * storage when the device runs short of space. Nothing in the app depends on the answer.
 */

/** Whether the browser has promised to keep the save; null when it can't say. */
export async function storageKept(): Promise<boolean | null> {
  try {
    return (await navigator.storage?.persisted?.()) ?? null;
  } catch {
    return null;
  }
}

/** Asks for the promise unless it's already given. Never rejects; null when there's no answer. */
export async function askToKeepStorage(): Promise<boolean | null> {
  if (await storageKept()) return true;
  try {
    return (await navigator.storage?.persist?.()) ?? null;
  } catch {
    return null;
  }
}
