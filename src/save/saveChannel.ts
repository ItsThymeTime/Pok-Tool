/** Tells other open tabs when this one has written the save, and hears when they have. */

const CHANNEL_NAME = 'poketool-save';

export interface SaveChannel {
  /** Tell the other tabs that the save was just written. */
  announce(): void;
}

/**
 * Opens the channel, calling `onOtherTabSave` whenever another tab writes the save.
 * Null where BroadcastChannel doesn't exist; then tabs can't warn each other.
 */
export function openSaveChannel(onOtherTabSave: () => void): SaveChannel | null {
  if (typeof globalThis.BroadcastChannel === 'undefined') return null;
  const channel = new BroadcastChannel(CHANNEL_NAME);
  // A channel doesn't hear its own messages, and there's one save session per tab.
  channel.onmessage = onOtherTabSave;
  return { announce: () => channel.postMessage({ type: 'saved' }) };
}
