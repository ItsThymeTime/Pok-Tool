import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { createTrainer } from '../game/trainerSheet';
import { defaultSaveStore } from '../save/store';
import { emptySave, type SaveData } from '../save/types';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave } from '../test/save';
import { files } from './download';
import { exportText, pokemonContent, saveContent, type ExportContent } from './file';

const snover = {
  _id: 'snover',
  Name: 'Snover',
  Ability1: 'Snow Warning',
  Ability2: '',
  HiddenAbility: '',
  EventAbilities: '',
} as unknown as PokemonRecord;

const mon = (uid: string, nickname: string): PokemonSheet => ({
  ...createSheet(snover, 'Starter', uid, { area: 'party', index: 0 }),
  nickname,
});

const AT = new Date('2026-12-16T19:30:00.000Z');
const NO_NAMES = { species: {}, moves: {}, abilities: {}, items: {}, natures: {} };
const toFile = (text: string) => new File([text], 'x.json', { type: 'application/json' });
const exported = (content: ExportContent) => toFile(exportText(content, NO_NAMES, AT));
const backup = (data: Partial<SaveData>) => exported(saveContent({ ...emptySave(), ...data }));

/** What a save from some other version might look like: it fails the save's own check. */
const BROKEN = { version: 99, pokemon: 'lots' };

const button = (name: string) => screen.findByRole('button', { name });
const press = async (name: string) => userEvent.click(await button(name));

/** Opens the Box on a save that can't be read, and chooses Replace with a backup file. */
async function openBroken() {
  // The memory store keeps whatever it's given, as a damaged IndexedDB record would.
  void defaultSaveStore().save(BROKEN as unknown as SaveData);
  await renderApp('#/box');
  await press('Replace with a backup file');
}

const choose = async (file: File) =>
  userEvent.upload(await screen.findByLabelText('Choose a backup file'), file);

describe('replacing a save that can’t be opened', () => {
  useFixtureData();
  const download = vi.spyOn(files, 'download');
  let logged: MockInstance;

  beforeEach(() => {
    download.mockReset().mockImplementation(() => {});
    // React logs errors that a boundary catches; keep the test output clean.
    logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => logged.mockRestore());

  it('a full save replaces it after a confirmation, and the Box opens', async () => {
    await openBroken();
    await choose(
      backup({ trainer: { ...createTrainer(), name: 'Ash' }, pokemon: [mon('f', 'Frosty')] }),
    );
    expect(await screen.findByText(/^Ash and 1 Pokémon/)).toBeInTheDocument();
    expect(screen.getByText(/The save that can't be opened will be lost/)).toBeInTheDocument();
    // Nothing is written until the player confirms.
    expect(await defaultSaveStore().load()).toEqual(BROKEN);

    await press('Replace save');
    expect(await screen.findByRole('button', { name: 'Frosty, Starter' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const saved = await readSave();
    expect(saved.pokemon.map((p) => p.nickname)).toEqual(['Frosty']);
    expect(saved.trainer?.name).toBe('Ash');
    // The file is a backup, so nothing is waiting to be backed up.
    expect(saved.backup).toEqual({ exportedAt: AT.toISOString() });
  });

  it('Cancel leaves the save as it is', async () => {
    await openBroken();
    await choose(backup({ pokemon: [mon('f', 'Frosty')] }));
    await press('Cancel');
    expect(screen.queryByRole('button', { name: 'Replace save' })).not.toBeInTheDocument();
    expect(await button('Replace with a backup file')).toBeInTheDocument();
    expect(await defaultSaveStore().load()).toEqual(BROKEN);
  });

  it('only a full save can replace it', async () => {
    await openBroken();
    await choose(exported(pokemonContent(mon('f', 'Frosty'))));
    expect(
      await screen.findByText('That file holds one Pokémon. Choose a full save export.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Replace save' })).not.toBeInTheDocument();

    await choose(exported({ kind: 'trainer', data: createTrainer() }));
    expect(
      await screen.findByText('That file holds a trainer. Choose a full save export.'),
    ).toBeInTheDocument();

    await choose(toFile('not json'));
    expect(await screen.findByText("That isn't a PokéTool file.")).toBeInTheDocument();
    expect(await defaultSaveStore().load()).toEqual(BROKEN);
  });

  it('a copy of the old save can be kept first', async () => {
    await openBroken();
    await choose(backup({ pokemon: [mon('f', 'Frosty')] }));
    await press('Keep a copy of the old save');
    expect(download).toHaveBeenCalledOnce();
    const [name, text] = download.mock.calls[0];
    expect(name).toMatch(/^poketool-old-save-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(text)).toEqual(BROKEN);
  });

  it('a failed write says so and changes nothing', async () => {
    await openBroken();
    vi.spyOn(defaultSaveStore(), 'save').mockRejectedValueOnce(new Error('disk full'));
    await choose(backup({ pokemon: [mon('f', 'Frosty')] }));
    await press('Replace save');
    expect(
      await screen.findByText("The browser couldn't save it, so nothing changed. Try again."),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent("Your saved Pokémon couldn't be opened.");
    await waitFor(async () => expect(await defaultSaveStore().load()).toEqual(BROKEN));
  });

  it('a storage failure offers Retry, not a replacement', async () => {
    vi.spyOn(defaultSaveStore(), 'load').mockRejectedValueOnce(new Error('IndexedDB broke'));
    await renderApp('#/box');
    const alert = within(await screen.findByRole('alert'));
    expect(alert.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(alert.queryByRole('button', { name: 'Replace with a backup file' })).toBeNull();
  });
});
