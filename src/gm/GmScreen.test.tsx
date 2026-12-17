import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PokemonRecord } from '../data/records';
import { GENERATED_SLOT } from '../game/generatorBuild';
import { createSheet, deriveSheet } from '../game/pokemonSheet';
import { BOND_TRAIT_MAX } from '../rules';
import { species } from '../test/generatorFixtures';
import { failNextFetch, useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';
import { cappedNotice } from './useGeneratedView';

/** Waits for data loading: the 1 s default is too short under a full parallel run. */
const LOAD_WAIT = { timeout: 5_000 };
/** Longer than LOAD_WAIT, so a missing element fails with its own message. */
const APP_TEST_TIMEOUT_MS = 20_000;

/** The generator form: the sheet below it has its own Rank select. */
const form = async () =>
  within(await screen.findByRole('form', { name: 'Generate a Pokémon' }, LOAD_WAIT));

async function generate(name: string, rank?: string) {
  const f = await form();
  const input = f.getByLabelText('Pokémon');
  await userEvent.clear(input);
  if (name !== '') await userEvent.type(input, name);
  if (rank) await userEvent.selectOptions(f.getByLabelText('Rank'), rank);
  await userEvent.click(f.getByRole('button', { name: 'Generate' }));
}

describe('the GM generator screen', { timeout: APP_TEST_TIMEOUT_MS }, () => {
  useFixtureData();
  afterEach(() => vi.restoreAllMocks());

  it('generates a chosen Pokémon at a chosen rank', async () => {
    await renderApp('#/gm');
    await generate('Snover', 'Advanced');
    expect(await screen.findByRole('heading', { name: 'Snover' }, LOAD_WAIT)).toBeInTheDocument();
    expect(screen.getByText('Snover · Advanced · Random')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Attributes 0 points left' })).toBeInTheDocument();
  });

  it('a blank Pokémon and rank still generate', async () => {
    await renderApp('#/gm');
    await screen.findByLabelText('Pokémon', {}, LOAD_WAIT);
    const random = vi.spyOn(Math, 'random');
    for (const value of [0, 0.3, 0.6, 0.99]) {
      random.mockClear().mockReturnValue(value);
      await userEvent.click(screen.getByRole('button', { name: 'Generate' }));
      // The mode line doesn't change between runs: wait for this run to have rolled.
      await waitFor(() => expect(random).toHaveBeenCalled(), LOAD_WAIT);
      expect(
        await screen.findByText('Random Pokémon · Random rank · Random', {}, LOAD_WAIT),
      ).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Abomasnow (Mega Form)' })).toBeNull();
    }
  });

  it('says Generating… while the data loads', async () => {
    await renderApp('#/gm');
    const f = await form();
    // Hold back Snover's data file until the test lets it through.
    const served = globalThis.fetch;
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    vi.stubGlobal('fetch', async (url: string | URL) => {
      if (String(url).endsWith('/pokemon/snover.json')) await held;
      return served(url);
    });
    await userEvent.type(f.getByLabelText('Pokémon'), 'Snover');
    await userEvent.click(f.getByRole('button', { name: 'Generate' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Generating…');
    expect(f.getByRole('button', { name: 'Generate' })).toBeEnabled();
    release();
    expect(await screen.findByRole('heading', { name: 'Snover' }, LOAD_WAIT)).toBeInTheDocument();
    expect(screen.queryByText('Generating…')).not.toBeInTheDocument();
  });

  it('a failed load says so, and Generate tries again', async () => {
    await renderApp('#/gm');
    const f = await form();
    await userEvent.type(f.getByLabelText('Pokémon'), 'Snover');
    failNextFetch();
    await userEvent.click(f.getByRole('button', { name: 'Generate' }));
    expect(
      await screen.findByText(
        "Couldn't load the Pokédex data. Check your connection and press Generate again.",
        {},
        LOAD_WAIT,
      ),
    ).toBeInTheDocument();
    await userEvent.click(f.getByRole('button', { name: 'Generate' }));
    expect(await screen.findByRole('heading', { name: 'Snover' }, LOAD_WAIT)).toBeInTheDocument();
  });

  it('an unknown name disables Generate', async () => {
    await renderApp('#/gm');
    await userEvent.type(await screen.findByLabelText('Pokémon', {}, LOAD_WAIT), 'Snov');
    expect(screen.getByText('No Pokémon called "Snov".')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate' })).toBeDisabled();
  });

  it('a name matches whatever its case or accents', async () => {
    await renderApp('#/gm');
    await generate('flabebe');
    expect(await screen.findByRole('heading', { name: 'Flabébé' }, LOAD_WAIT)).toBeInTheDocument();
  });

  it('optimized mode shows in the mode line', async () => {
    await renderApp('#/gm');
    await userEvent.click(await screen.findByRole('button', { name: 'Optimized' }, LOAD_WAIT));
    expect(screen.getByRole('button', { name: 'Optimized' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Random' })).toHaveAttribute('aria-pressed', 'false');
    await generate('Snover');
    expect(
      await screen.findByText('Snover · Random rank · Optimized', {}, LOAD_WAIT),
    ).toBeInTheDocument();
  });

  it('the GM screen hides Evolve, the battle form row and Release', async () => {
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    await screen.findByRole('heading', { name: 'Snover' }, LOAD_WAIT);
    // Enough Training Points that a saved Snover would show Evolve.
    const tp = screen.getByLabelText('Training Points');
    await userEvent.clear(tp);
    await userEvent.type(tp, '30');
    expect(screen.queryByRole('button', { name: 'Evolve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Release' })).toBeNull();
    // Abomasnow could Mega Evolve on a saved sheet.
    await generate('Abomasnow', 'Expert');
    await screen.findByRole('heading', { name: 'Abomasnow' }, LOAD_WAIT);
    expect(screen.queryByRole('group', { name: 'Battle form' })).toBeNull();
  });

  it("the result survives navigation and edits don't write the save", async () => {
    seedSave({ pokemon: [] });
    await renderApp('#/gm');
    const before = await waitFor(readSave);
    await generate('Snover', 'Rookie');
    await screen.findByRole('heading', { name: 'Snover' }, LOAD_WAIT);
    await userEvent.click(screen.getByRole('button', { name: 'Raise Happiness' }));
    expect(screen.getByText(`Happiness 3 / ${BOND_TRAIT_MAX}`)).toBeInTheDocument();
    const nav = within(screen.getByRole('navigation', { name: 'Main' }));
    await userEvent.click(nav.getByRole('link', { name: 'Dex' }));
    await screen.findByRole('searchbox', {}, LOAD_WAIT);
    await userEvent.click(nav.getByRole('link', { name: 'GM' }));
    expect(await screen.findByRole('heading', { name: 'Snover' }, LOAD_WAIT)).toBeInTheDocument();
    expect(screen.getByText(`Happiness 3 / ${BOND_TRAIT_MAX}`)).toBeInTheDocument();
    expect(screen.getByText('Snover · Rookie · Random')).toBeInTheDocument();
    expect((await form()).getByLabelText('Pokémon')).toHaveValue('Snover');
    expect(await readSave()).toEqual(before);
  });

  it("doesn't say every attribute is at its limit when one has room", async () => {
    await renderApp('#/gm');
    await generate('Snover', 'Advanced');
    await screen.findByRole('heading', { name: 'Snover' }, LOAD_WAIT);
    expect(screen.queryByText('Every attribute is at its limit.')).toBeNull();
  });
});

describe('cappedNotice', () => {
  const capped = species({
    MaxStrength: 2,
    MaxDexterity: 1,
    MaxVitality: 2,
    MaxSpecial: 2,
    MaxInsight: 2,
  }) as PokemonRecord;
  const derived = (mon: PokemonRecord, rank: 'Starter' | 'Ace') =>
    deriveSheet(createSheet(mon, rank, 'u1', GENERATED_SLOT), mon, 'vitality-both');

  it('says when attribute points can’t be spent', () =>
    expect(cappedNotice(derived(capped, 'Ace'))).toBe(true));

  it('is false when an attribute has room', () =>
    expect(cappedNotice(derived(species(), 'Ace'))).toBe(false));

  it('is false when no points are left', () =>
    expect(cappedNotice(derived(capped, 'Starter'))).toBe(false));
});
