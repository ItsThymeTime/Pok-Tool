import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet, type Slot } from '../game/pokemonSheet';
import { createTrainer, type TrainerSheet } from '../game/trainerSheet';
import { BOX_COUNT, BOX_SLOTS, PARTY_SIZE } from '../rules';
import { defaultSaveStore } from '../save/store';
import { emptySave, type SaveData } from '../save/types';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';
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

const PARTY_1: Slot = { area: 'party', index: 0 };
const BOX_2: Slot = { area: 'box', box: 1, index: 4 };
const mon = (uid: string, nickname: string, slot: Slot = PARTY_1): PokemonSheet => ({
  ...createSheet(snover, 'Starter', uid, slot),
  nickname,
});
const trainer = (name: string): TrainerSheet => ({ ...createTrainer(), name });

const AT = new Date('2026-12-16T19:30:00.000Z');
const NO_NAMES = { species: {}, moves: {}, abilities: {}, items: {}, natures: {} };
const toFile = (text: string) => new File([text], 'x.json', { type: 'application/json' });
const exported = (content: ExportContent) => toFile(exportText(content, NO_NAMES, AT));
const exportedSave = (data: Partial<SaveData>) =>
  exported(saveContent({ ...emptySave(), ...data }));

const button = (name: string) => screen.findByRole('button', { name });
const press = async (name: string) => userEvent.click(await button(name));
const choose = async (file: File) =>
  userEvent.upload(await screen.findByLabelText('Import a file'), file);

/** Opens the Backup screen on this save and chooses the file. */
async function open(save: Partial<SaveData>, file?: File) {
  seedSave(save);
  await renderApp('#/box/backup');
  if (file) await choose(file);
}

const nicknames = async () => (await readSave()).pokemon.map((p) => p.nickname);

describe('importing', () => {
  useFixtureData();
  const download = vi.spyOn(files, 'download');
  beforeEach(() => void download.mockReset().mockImplementation(() => {}));

  it('a new Pokémon is added', async () => {
    await open({ pokemon: [mon('a', 'Old')] }, exported(pokemonContent(mon('f', 'Frosty'))));
    expect(await screen.findByText('Frosty (Snover), Starter')).toBeInTheDocument();
    await press('Add to Box');
    expect(await screen.findByText(/^Added Frosty to your Party\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open sheet' })).toHaveAttribute(
      'href',
      '#/box/pokemon/f',
    );
    await waitFor(async () => expect(await nicknames()).toEqual(['Old', 'Frosty']));
  });

  it('a duplicate can replace', async () => {
    await open(
      { pokemon: [mon('f', 'Old', BOX_2)], boxNames: ['', 'Ice'] },
      exported(pokemonContent(mon('f', 'New'))),
    );
    expect(
      await screen.findByText('You already have this Pokémon: Old, in Ice.'),
    ).toBeInTheDocument();
    await press('Replace it');
    expect(await screen.findByText('Replaced Old.')).toBeInTheDocument();
    await waitFor(async () => expect(await nicknames()).toEqual(['New']));
    expect((await readSave()).pokemon[0].slot).toEqual(BOX_2);
  });

  it('a duplicate can be added as a copy', async () => {
    await open({ pokemon: [mon('f', 'Old')] }, exported(pokemonContent(mon('f', 'New'))));
    expect(
      await screen.findByText('You already have this Pokémon: Old, in your party.'),
    ).toBeInTheDocument();
    await press('Add a copy');
    await waitFor(async () => expect(await nicknames()).toEqual(['Old', 'New']));
  });

  it('a full Box says so', async () => {
    const pokemon = Array.from({ length: PARTY_SIZE }, (_, index) =>
      mon(`p${index}`, '', { area: 'party', index }),
    );
    for (let box = 0; box < BOX_COUNT; box++) {
      for (let index = 0; index < BOX_SLOTS; index++) {
        pokemon.push(mon(`b${box}-${index}`, '', { area: 'box', box, index }));
      }
    }
    await open({ pokemon }, exported(pokemonContent(mon('f', 'Frosty'))));
    await press('Add to Box');
    expect(
      await screen.findByText(`Your party and all ${BOX_COUNT} boxes are full.`),
    ).toBeInTheDocument();
    expect((await readSave()).pokemon).toHaveLength(pokemon.length);
  });

  it('a first trainer is imported', async () => {
    await open({}, exported({ kind: 'trainer', data: trainer('Ash') }));
    expect(await screen.findByText('Trainer: Ash')).toBeInTheDocument();
    await press('Import trainer');
    expect(await screen.findByText('Imported your trainer.')).toBeInTheDocument();
    await waitFor(async () => expect((await readSave()).trainer?.name).toBe('Ash'));
  });

  it('a trainer replaces the current one after confirming', async () => {
    await open({ trainer: trainer('Gary') }, exported({ kind: 'trainer', data: trainer('Ash') }));
    expect(
      await screen.findByText("This replaces your trainer, Gary. This can't be undone."),
    ).toBeInTheDocument();
    expect((await readSave()).trainer?.name).toBe('Gary');
    await press('Replace trainer');
    await waitFor(async () => expect((await readSave()).trainer?.name).toBe('Ash'));
  });

  it('a save goes straight into an empty one', async () => {
    await open({}, exportedSave({ trainer: trainer('Ash'), pokemon: [mon('a', 'A')] }));
    expect(await screen.findByText('Ash and 1 Pokémon')).toBeInTheDocument();
    await press('Import save');
    expect(await screen.findByText('Imported your save.')).toBeInTheDocument();
    await waitFor(async () => expect(await nicknames()).toEqual(['A']));
  });

  it('a save replaces everything after confirming', async () => {
    const file = exportedSave({
      options: { defense: 'vitality-insight', lethalDamage: true },
      pokemon: [mon('a', 'A', BOX_2)],
      trainer: trainer('Ash'),
      boxNames: ['Fire'],
    });
    await open({ trainer: trainer('Gary'), pokemon: [mon('z', 'Z')] }, file);
    expect(
      await screen.findByText(
        "This replaces everything: Gary and 1 Pokémon. This can't be undone.",
      ),
    ).toBeInTheDocument();
    await press('Export current save first');
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(download.mock.calls[0][1]).toContain('Gary');
    await press('Replace everything');
    await waitFor(async () =>
      expect(await readSave()).toEqual({
        version: 1,
        options: { defense: 'vitality-insight', lethalDamage: true },
        pokemon: [mon('a', 'A', BOX_2)],
        trainer: trainer('Ash'),
        boxNames: ['Fire'],
        backup: { exportedAt: AT.toISOString() },
      }),
    );
  });

  it('Cancel changes nothing', async () => {
    await open({ trainer: trainer('Gary') }, exportedSave({ trainer: trainer('Ash') }));
    const write = vi.spyOn(defaultSaveStore(), 'save');
    await press('Cancel');
    expect(screen.queryByRole('button', { name: 'Replace everything' })).not.toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
  });

  it.each([
    ['hello', "That isn't a PokéTool file."],
    [
      '{"format":"poketool","version":2}',
      'That file is from a newer version of PokéTool. Reload the page to update, then try again.',
    ],
    ['{"format":"poketool","version":1}', 'That file is damaged, so nothing was imported.'],
  ])('a bad file changes nothing: %s', async (text, message) => {
    await open({ trainer: trainer('Gary') });
    const write = vi.spyOn(defaultSaveStore(), 'save');
    await choose(toFile(text));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
  });

  it('the same file can be chosen again', async () => {
    const file = exported({ kind: 'trainer', data: trainer('Ash') });
    await open({}, file);
    await press('Cancel');
    // A browser sends no change event for the file the input already holds.
    expect(screen.getByLabelText<HTMLInputElement>('Import a file').value).toBe('');
    await choose(file);
    expect(await screen.findByText('Trainer: Ash')).toBeInTheDocument();
  });
});

describe('starting over', () => {
  useFixtureData();

  it('erases everything after confirming', async () => {
    await open({
      pokemon: [mon('a', 'A'), mon('b', 'B', BOX_2)],
      options: { defense: 'vitality-both', lethalDamage: true },
      backup: { exportedAt: AT.toISOString() },
    });
    await press('Start over');
    expect(
      await screen.findByText("Erase 2 Pokémon, box names and options? This can't be undone."),
    ).toBeInTheDocument();
    expect(await button('Export current save first')).toBeInTheDocument();
    expect((await readSave()).pokemon).toHaveLength(2);
    await press('Erase everything');
    expect(await screen.findByText('Started a new save.')).toBeInTheDocument();
    await waitFor(async () => expect(await readSave()).toEqual(emptySave()));
  });

  it('Cancel keeps everything', async () => {
    await open({ pokemon: [mon('a', 'A')] });
    await press('Start over');
    await press('Cancel');
    expect(await button('Start over')).toBeInTheDocument();
    expect((await readSave()).pokemon).toHaveLength(1);
  });

  it('is not offered when there is nothing to erase', async () => {
    await open({});
    await button('Export everything');
    expect(screen.queryByRole('button', { name: 'Start over' })).not.toBeInTheDocument();
  });
});
