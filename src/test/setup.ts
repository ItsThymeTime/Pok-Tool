import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';
import { resetDefaultSaveStore } from '../save/store';

// Unmount rendered components between tests (automatic only with Vitest globals).
afterEach(cleanup);

// Every test starts with an empty save (the shared memory store under jsdom).
afterEach(resetDefaultSaveStore);

// React 19 drops a suspended render (a screen loading data) that starts inside a
// synchronous `act`. Run user events outside `act` so React schedules them normally;
// `findBy…` queries then wait for the data. (userEvent already turns off the act
// environment while it runs, so this doesn't produce act warnings.)
configure({ eventWrapper: (cb) => cb() });
