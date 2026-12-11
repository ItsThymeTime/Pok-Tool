import { createContext, useContext } from 'react';

const noop = () => {};

/** Scrolls the device screen back to the top. DeviceShell provides it. */
export const ScrollScreenToTopContext = createContext<() => void>(noop);

/** Scroll the device screen back to the top (e.g. to show a new search's first results). */
export function useScrollScreenToTop(): () => void {
  return useContext(ScrollScreenToTopContext);
}
