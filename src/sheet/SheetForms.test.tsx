import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { useRealData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const UID = 'mon1';
const SHEET = `#/box/pokemon/${UID}`;

describe('changing form from the sheet (real dataset)', () => {
  const data = useRealData();

  function seed(id: string, changes: Partial<PokemonSheet> = {}) {
    const index = JSON.parse(readFileSync(`${data.outDir}/pokemon-index.json`, 'utf8')) as {
      id: string;
      file: string;
    }[];
    const file = index.find((s) => s.id === id)?.file;
    const species = JSON.parse(
      readFileSync(`${data.outDir}/pokemon/${file}.json`, 'utf8'),
    ) as PokemonRecord;
    const sheet = createSheet(species, 'Rookie', UID, { area: 'party', index: 0 });
    seedSave({ pokemon: [{ ...sheet, ...changes }] });
  }

  const saved = async () => (await readSave()).pokemon[0];
  const points = (p: Partial<PokemonSheet['attributePoints']> = {}) => ({
    Strength: 0,
    Dexterity: 0,
    Vitality: 0,
    Special: 0,
    Insight: 0,
    ...p,
  });

  /** Open Change Form and confirm the only other form. */
  async function changeToOtherForm(expectedId: string) {
    await userEvent.click(await screen.findByRole('button', { name: 'Change Form' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change Form' });
    expect(within(dialog).queryByRole('combobox', { name: 'Ability' })).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => expect((await saved()).speciesId).toBe(expectedId));
  }

  it('Rotom can change to Heat Rotom and back', async () => {
    seed('rotom');
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Change Form' }));
    let dialog = await screen.findByRole('dialog', { name: 'Change Form' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /Heat/ }));
    expect(
      within(dialog).getByText(/^Change to .*Heat.*\? This costs nothing\.$/),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(async () =>
      expect((await readSave()).pokemon[0].speciesId).toBe('rotom-heat-form'),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Change Form' }));
    dialog = await screen.findByRole('dialog', { name: 'Change Form' });
    await userEvent.click(within(dialog).getByRole('radio', { name: /^Rotom$/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(async () => expect((await readSave()).pokemon[0].speciesId).toBe('rotom'));
  });

  it('Aegislash keeps a build per form: Shield → Blade → Shield → Blade', async () => {
    // Shield's Vitality goes to 8 (4 + 4), Blade's to 4 (2 + 2).
    seed('aegislash', { rank: 'Standard', attributePoints: points({ Vitality: 3, Insight: 1 }) });
    await renderApp(SHEET);
    await changeToOtherForm('aegislash-blade-form');
    // First visit: trimmed to Blade's limits.
    expect((await saved()).attributePoints).toEqual(points({ Vitality: 2, Insight: 1 }));
    await userEvent.click(await screen.findByRole('button', { name: 'Raise Strength' }));
    await waitFor(async () => expect((await saved()).attributePoints.Strength).toBe(1));

    await changeToOtherForm('aegislash');
    expect((await saved()).attributePoints).toEqual(points({ Vitality: 3, Insight: 1 }));
    await changeToOtherForm('aegislash-blade-form');
    expect((await saved()).attributePoints).toEqual(
      points({ Strength: 1, Vitality: 2, Insight: 1 }),
    );
    expect((await saved()).ability).toBe('Stance Change');
  });

  it("a remembered form's ability comes back without asking", async () => {
    seed('aegislash-blade-form', {
      ability: 'Not An Aegislash Ability',
      formBuilds: {
        aegislash: { attributePoints: points({ Vitality: 2 }), ability: 'Stance Change' },
      },
    });
    await renderApp(SHEET);
    await changeToOtherForm('aegislash');
    const back = await saved();
    expect(back.ability).toBe('Stance Change');
    expect(back.attributePoints).toEqual(points({ Vitality: 2 }));
    expect(back.formBuilds).toEqual({
      'aegislash-blade-form': { attributePoints: points(), ability: 'Not An Aegislash Ability' },
    });
  });

  it('Oricorio has no Change Form button', async () => {
    seed('oricorio-baile-form');
    await renderApp(SHEET);
    await screen.findByRole('textbox', { name: 'Nickname' });
    expect(screen.queryByRole('button', { name: 'Change Form' })).toBeNull();
  });

  it('a form without the current ability asks for one before changing', async () => {
    seed('rotom', { ability: 'Not A Rotom Ability' });
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Change Form' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change Form' });
    const confirm = within(dialog).getByRole('button', { name: 'Confirm' });
    expect(confirm).toBeDisabled();
    const ability = within(dialog).getByRole('combobox', { name: 'Ability' });
    await userEvent.selectOptions(ability, within(ability).getAllByRole('option')[1]);
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    await waitFor(async () => {
      const saved = (await readSave()).pokemon[0];
      expect(saved.speciesId).not.toBe('rotom');
      expect(saved.ability).not.toBe('Not A Rotom Ability');
    });
  });
});
