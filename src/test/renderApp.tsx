import { act, render, type RenderResult } from '@testing-library/react';
import App from '../App';

/**
 * Render the whole app at a hash route, e.g. `#/dex`.
 * Awaited: React 19 drops a suspended render (data loading) inside a non-awaited `act`.
 */
export async function renderApp(hash: string): Promise<RenderResult> {
  window.location.hash = hash;
  let result: RenderResult | undefined;
  await act(async () => {
    result = render(<App />);
  });
  return result!;
}
