import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { createTrainer, type PocketEntry } from '../game/trainerSheet';
import { useRealData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const UID = 'mon1';
const SHEET = `#/box/pokemon/${UID}`;
const THUNDER = { kind: 'item', itemId: 'thunder-stone' } as const;

describe('evolution requirements on the sheet (real dataset)', () => {
  const data = useRealData();

  function seed(id: string, changes: Partial<PokemonSheet> = {}, bigPocket?: PocketEntry[]) {
    const species = JSON.parse(
      readFileSync(`${data.outDir}/pokemon/${id}.json`, 'utf8'),
    ) as PokemonRecord;
    const sheet = createSheet(species, 'Master', UID, { area: 'party', index: 0 });
    seedSave({
      pokemon: [{ ...sheet, ...changes }],
      ...(bigPocket ? { trainer: { ...createTrainer(), bigPocket } } : {}),
    });
  }
  const saved = async () => (await readSave()).pokemon[0];
  const openEvolve = async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Evolve' }));
    return within(await screen.findByRole('dialog', { name: 'Evolve' }));
  };

  it('Riolu with Loyalty 3 is locked and says what it needs', async () => {
    seed('riolu', { loyalty: 3 });
    await renderApp(SHEET);
    expect(await screen.findByText('⚠ Lucario: Needs Loyalty 5 (has 3)')).toBeInTheDocument();
    const dialog = await openEvolve();
    expect(dialog.getByText('⚠ Needs Loyalty 5 (has 3)')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  });

  it('Riolu with Loyalty 5 evolves', async () => {
    seed('riolu', { loyalty: 5 });
    await renderApp(SHEET);
    const dialog = await openEvolve();
    // Lucario shares no ability with Riolu.
    await userEvent.selectOptions(dialog.getByRole('combobox', { name: 'Ability' }), 'Steadfast');
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('lucario'));
  });

  it('Pichu needs Happiness 4', async () => {
    seed('pichu', { happiness: 2 });
    await renderApp(SHEET);
    expect(await screen.findByText('⚠ Pikachu: Needs Happiness 4 (has 2)')).toBeInTheDocument();
    expect((await openEvolve()).getByRole('button', { name: 'Confirm' })).toBeDisabled();
  });

  it('Pichu with Happiness 4 evolves', async () => {
    seed('pichu', { happiness: 4 });
    await renderApp(SHEET);
    const dialog = await openEvolve();
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('pikachu'));
  });

  it('Pikachu with no trainer cannot use a Thunder Stone', async () => {
    seed('pikachu');
    await renderApp(SHEET);
    const dialog = await openEvolve();
    const radios = dialog.getAllByRole('radio');
    expect(radios.length).toBeGreaterThanOrEqual(2);
    for (const radio of radios) expect(radio).toBeDisabled();
    expect(dialog.getAllByText(/Needs a Thunder Stone in the bag/).length).toBe(radios.length);
    expect(dialog.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  });

  it('Pikachu uses a Thunder Stone from the bag', async () => {
    seed('pikachu', {}, [{ item: THUNDER, quantity: 2 }]);
    await renderApp(SHEET);
    const dialog = await openEvolve();
    await userEvent.click(dialog.getByRole('radio', { name: /^Raichu$/ }));
    expect(
      dialog.getByText(
        'Evolve into Raichu? This spends 0 Training Points (you have 0) and uses 1 Thunder Stone.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm' }));
    expect(
      await screen.findByText('Pikachu evolved into Raichu! Used 1 Thunder Stone.'),
    ).toBeInTheDocument();
    await waitFor(async () => expect((await saved()).speciesId).toBe('raichu'));
    expect((await readSave()).trainer?.bigPocket).toEqual([{ item: THUNDER, quantity: 1 }]);
  });

  it('the last stone leaves the pocket, typed as free text', async () => {
    seed('pikachu', {}, [{ item: { kind: 'text', text: 'thunder stone' }, quantity: 1 }]);
    await renderApp(SHEET);
    const dialog = await openEvolve();
    await userEvent.click(dialog.getByRole('radio', { name: /^Raichu$/ }));
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('raichu'));
    expect((await readSave()).trainer?.bigPocket).toEqual([]);
  });

  it('Eevee preselects the first evolution it can take', async () => {
    seed('eevee', { loyalty: 5, happiness: 2 }, []);
    await renderApp(SHEET);
    const dialog = await openEvolve();
    const enabled = dialog.getAllByRole('radio').filter((r) => !(r as HTMLInputElement).disabled);
    expect(enabled).toEqual([dialog.getByRole('radio', { name: /^Sylveon/ })]);
    expect(enabled[0]).toBeChecked();
    // Sylveon shares no ability with Eevee.
    await userEvent.selectOptions(dialog.getByRole('combobox', { name: 'Ability' }), 'Pixilate');
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe('sylveon'));
  });

  it('Kirlia evolves into Gardevoir for 30 Training Points with no stone', async () => {
    seed('kirlia', { trainingPoints: 30 });
    await renderApp(SHEET);
    const dialog = await openEvolve();
    expect(dialog.getByRole('radio', { name: /^Gallade/ })).toBeDisabled();
    expect(dialog.getByText(/Needs a Dawn Stone in the bag/)).toBeInTheDocument();
    const gardevoir = dialog.getByRole('radio', { name: /^Gardevoir/ });
    expect(gardevoir).toBeEnabled();
    expect(gardevoir).toBeChecked();
    expect(
      dialog.getByText('Evolve into Gardevoir? This spends 30 Training Points (you have 30).'),
    ).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => {
      const s = await saved();
      expect(s.speciesId).toBe('gardevoir');
      expect(s.trainingPoints).toBe(0);
    });
  });
});
