import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
import { failNextFetch, useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';
import { files } from './download';
import { parseExport } from './file';

const OLD = '2026-01-05T12:00:00.000Z';
const ash = () => ({ ...createTrainer(), name: 'Ash' });

describe('exporting', () => {
  const data = useFixtureData();
  const frosty = (): PokemonSheet => {
    const record = readFileSync(`${data.outDir}/pokemon/snover.json`, 'utf8');
    const slot = { area: 'party', index: 0 } as const;
    const sheet = createSheet(JSON.parse(record) as PokemonRecord, 'Rookie', 'f', slot);
    return { ...sheet, nickname: 'Frosty' };
  };
  const download = vi.spyOn(files, 'download');
  beforeEach(() => void download.mockReset().mockImplementation(() => {}));
  afterEach(() => void Reflect.deleteProperty(navigator, 'storage'));

  /** The one downloaded file, read back. */
  async function downloaded() {
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    const [name, text] = download.mock.calls[0];
    const parsed = parseExport(text);
    if (!parsed.ok) throw new Error(parsed.reason);
    return { name, content: parsed.content, names: JSON.parse(text).names };
  }

  it('Export everything downloads the save and dates it', async () => {
    seedSave({ pokemon: [frosty()], trainer: ash(), backup: { changedAt: OLD } });
    await renderApp('#/box/backup');
    expect(await screen.findByText("You haven't exported this save yet.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Export everything' }));
    const { name, content, names } = await downloaded();
    expect(name).toMatch(/^poketool-save-\d{4}-\d\d-\d\d\.json$/);
    const { backup: _, ...saved } = await readSave();
    expect(content).toEqual({ kind: 'save', data: saved });
    expect(names.species).toEqual({ snover: 'Snover' });
    await waitFor(async () =>
      expect((await readSave()).backup).toEqual({ exportedAt: expect.any(String) }),
    );
    expect(await screen.findByText(/^Last exported: /)).toBeInTheDocument();
  });

  it('shows when the save was last exported', async () => {
    seedSave({ backup: { exportedAt: OLD } });
    await renderApp('#/box/backup');
    expect(await screen.findByText('Last exported: 5 Jan 2026')).toBeInTheDocument();
  });

  it('Export trainer downloads the trainer, which is not a backup of the save', async () => {
    seedSave({ trainer: ash(), backup: { changedAt: OLD } });
    await renderApp('#/box/backup');
    await userEvent.click(await screen.findByRole('button', { name: 'Export trainer' }));
    expect((await downloaded()).content).toEqual({ kind: 'trainer', data: ash() });
    expect((await readSave()).backup).toEqual({ changedAt: OLD });
  });

  it('there is no Export trainer without a trainer', async () => {
    seedSave({ pokemon: [frosty()] });
    await renderApp('#/box/backup');
    await screen.findByRole('button', { name: 'Export everything' });
    expect(screen.queryByRole('button', { name: 'Export trainer' })).not.toBeInTheDocument();
  });

  it('the trainer sheet exports the trainer', async () => {
    seedSave({ trainer: ash() });
    await renderApp('#/box/trainer');
    await userEvent.click(await screen.findByRole('button', { name: 'Export trainer' }));
    expect((await downloaded()).name).toContain('poketool-trainer-ash-');
  });

  it('a sheet exports its Pokémon, with names', async () => {
    seedSave({ pokemon: [frosty()] });
    await renderApp('#/box/pokemon/f');
    await userEvent.click(await screen.findByRole('button', { name: 'Export' }));
    const { name, content, names } = await downloaded();
    expect(name).toContain('poketool-frosty-');
    expect(content).toMatchObject({ kind: 'pokemon', data: { uid: 'f', nickname: 'Frosty' } });
    expect(names.species).toEqual({ snover: 'Snover' });
  });

  it('a Pokémon that left the Pokédex can still be exported', async () => {
    seedSave({ pokemon: [{ ...frosty(), speciesId: 'gone', speciesName: 'Gone' }] });
    await renderApp('#/box/pokemon/f');
    await userEvent.click(await screen.findByRole('button', { name: 'Export' }));
    expect((await downloaded()).names.species).toEqual({ gone: 'Gone' });
  });

  it('exports without names when the data fails', async () => {
    seedSave({ trainer: { ...ash(), natureId: 'bold' } });
    await renderApp('#/box/backup');
    const button = await screen.findByRole('button', { name: 'Export everything' });
    for (let n = 0; n < 5; n++) failNextFetch();
    await userEvent.click(button);
    const { content, names } = await downloaded();
    expect(content.kind).toBe('save');
    expect(names.natures).toEqual({});
  });

  it('the Box and Options link to Backup', async () => {
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('link', { name: 'Export / Import' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Backup' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Options' }));
    await userEvent.click(await screen.findByRole('link', { name: 'Backup' }));
    expect(window.location.hash).toBe('#/box/backup');
  });

  it('the storage status can ask again', async () => {
    let kept = false;
    const persist = vi.fn(async () => (kept = true));
    // jsdom has no navigator.storage; afterEach takes this one away again.
    const storage = { persisted: async () => kept, persist };
    Object.defineProperty(navigator, 'storage', { configurable: true, value: storage });
    await renderApp('#/box/backup');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Ask the browser to keep it' }),
    );
    expect(
      await screen.findByText('This browser has agreed to keep your save.'),
    ).toBeInTheDocument();
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('the storage status says when the browser cannot say', async () => {
    await renderApp('#/box/backup');
    expect(
      await screen.findByText(/^This browser can't say whether it will keep your save\./),
    ).toBeInTheDocument();
  });
});
