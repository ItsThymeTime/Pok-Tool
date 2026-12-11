import { render } from '@testing-library/react';
import App from '../App';

/** Render the whole app at a hash route, e.g. `#/dex`. */
export function renderApp(hash: string) {
  window.location.hash = hash;
  return render(<App />);
}
