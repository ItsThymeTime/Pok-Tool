import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// Unmount rendered components between tests (automatic only with Vitest globals).
afterEach(cleanup);

// React 19 drops a suspended render (a screen loading data) that starts inside a
// synchronous `act`. Run user events outside `act` so React schedules them normally;
// `findBy…` queries then wait for the data. (userEvent already turns off the act
// environment while it runs, so this doesn't produce act warnings.)
configure({ eventWrapper: (cb) => cb() });

// jsdom doesn't implement scrolling; ScrollRestoration calls it on every navigation.
if (typeof window !== 'undefined') window.scrollTo = () => {};
