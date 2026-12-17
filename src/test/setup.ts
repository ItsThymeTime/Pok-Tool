import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { resetDefaultSaveStore } from '../save/store';

// Unmount rendered components between tests (automatic only with Vitest globals).
afterEach(cleanup);

// Every test starts with an empty save (the shared memory store under jsdom).
afterEach(resetDefaultSaveStore);

// Node has a real BroadcastChannel, which would let one test's save sessions warn another's
// ("changed in another tab"). Tests that need it stub a fake.
beforeEach(() => {
  vi.stubGlobal('BroadcastChannel', undefined);
});

// React 19 drops a suspended render (a screen loading data) that starts inside a
// synchronous `act`. Run user events outside `act` so React schedules them normally;
// `findBy…` queries then wait for the data. (userEvent already turns off the act
// environment while it runs, so this doesn't produce act warnings.)
//
// `findBy…` and `waitFor` wait up to 5 s, not 1 s: a full parallel run is slow enough that data
// loads missed the 1 s wait (Colton, 2026-12-17).
configure({ eventWrapper: (cb) => cb(), asyncUtilTimeout: 5_000 });
