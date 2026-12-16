import { afterEach, describe, expect, it, vi } from 'vitest';
import { askToKeepStorage, storageKept } from './persist';

function stubStorage(storage: Partial<StorageManager> | undefined) {
  vi.stubGlobal('navigator', { storage });
}

afterEach(() => vi.unstubAllGlobals());

describe('keeping the storage', () => {
  it('gives null when the browser has no storage API', async () => {
    stubStorage(undefined);
    expect(await storageKept()).toBeNull();
    expect(await askToKeepStorage()).toBeNull();
  });

  it('does not ask when the storage is already kept', async () => {
    const persist = vi.fn();
    stubStorage({ persisted: async () => true, persist });
    expect(await askToKeepStorage()).toBe(true);
    expect(persist).not.toHaveBeenCalled();
  });

  it("gives the browser's answer when it has to ask", async () => {
    stubStorage({ persisted: async () => false, persist: async () => false });
    expect(await askToKeepStorage()).toBe(false);
    stubStorage({ persisted: async () => false, persist: async () => true });
    expect(await askToKeepStorage()).toBe(true);
  });

  it('gives null when the request fails', async () => {
    const fail = () => Promise.reject(new Error('no'));
    stubStorage({ persisted: fail, persist: fail });
    expect(await storageKept()).toBeNull();
    expect(await askToKeepStorage()).toBeNull();
  });
});
