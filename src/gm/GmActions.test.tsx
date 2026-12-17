import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { files } from '../backup/download';
import { parseExport } from '../backup/file';
import type { MoveRecord, PokemonRecord } from '../data/records';
import { pokemonText } from '../game/generatorOutput';
import {
  attributeBase,
  attributeCap,
  createSheet,
  deriveSheet,
  type PokemonSheet,
} from '../game/pokemonSheet';
import { BOX_COUNT, BOX_SLOTS, DEFAULT_OPTIONS, PARTY_SIZE, POKEMON_ATTRIBUTES } from '../rules';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

/** Waits for data loading: the 1 s default is too short under a full parallel run. */
const LOAD_WAIT = { timeout: 5_000 };
/** Longer than LOAD_WAIT, so a missing element fails with its own message. */
const APP_TEST_TIMEOUT_MS = 20_000;

const form = async () =>
  within(await screen.findByRole('form', { name: 'Generate a Pokémon' }, LOAD_WAIT));

async function generate(name: string, rank: string) {
  const f = await form();
  await userEvent.clear(f.getByLabelText('Pokémon'));
  await userEvent.type(f.getByLabelText('Pokémon'), name);
  await userEvent.selectOptions(f.getByLabelText('Rank'), rank);
  await userEvent.click(f.getByRole('button', { name: 'Generate' }));
  await screen.findByRole('button', { name: 'Send to Box' }, LOAD_WAIT);
}

describe('the GM actions', { timeout: APP_TEST_TIMEOUT_MS }, () => {
  const data = useFixtureData();
  const record = (file: string) =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/${file}.json`, 'utf8')) as PokemonRecord;
  const moves = () => JSON.parse(readFileSync(`${data.outDir}/moves.json`, 'utf8')) as MoveRecord[];

  const writeText = vi.fn<(text: string) => Promise<void>>();
  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
    vi.restoreAllMocks();
  });

  /** Presses Copy as text and returns what it copied. */
  async function copied(): Promise<string> {
    writeText.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Copy as text' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    return writeText.mock.calls[0][0];
  }

  const textOf = (sheet: PokemonSheet, species: PokemonRecord) =>
    pokemonText(
      { sheet, species, derived: deriveSheet(sheet, species, DEFAULT_OPTIONS.defense) },
      moves(),
      sheet.natureId === null ? null : 'Adamant',
    );

  it('send to box saves the build', async () => {
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    const shown = await copied();
    await userEvent.click(screen.getByRole('button', { name: 'Send to Box' }));
    await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(1));
    const saved = (await readSave()).pokemon[0];
    expect(saved.speciesId).toBe('snover');
    expect(saved.slot).toEqual({ area: 'party', index: 0 });
    expect(textOf(saved, record('snover'))).toBe(shown);
    expect(await screen.findByText(/^Sent to Party ·/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open sheet' })).toHaveAttribute(
      'href',
      `#/box/pokemon/${saved.uid}`,
    );
    // The GM's result is still on screen.
    expect(screen.getByRole('heading', { name: 'Snover' })).toBeInTheDocument();
  });

  it('send twice adds a copy with a new uid', async () => {
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    const send = screen.getByRole('button', { name: 'Send to Box' });
    await userEvent.click(send);
    await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(1));
    await userEvent.click(send);
    await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(2));
    const [a, b] = (await readSave()).pokemon;
    expect(a.uid).not.toBe(b.uid);
    expect(b.slot).toEqual({ area: 'party', index: 1 });
  });

  it('a Mega arrives in the Box as its normal form', async () => {
    await renderApp('#/gm');
    await generate('Abomasnow (Mega Form)', 'Expert');
    await userEvent.click(screen.getByRole('button', { name: 'Send to Box' }));
    await waitFor(async () => expect((await readSave()).pokemon).toHaveLength(1));
    const saved = (await readSave()).pokemon[0];
    expect(saved.speciesId).toBe('abomasnow');
    expect(saved.speciesName).toBe('Abomasnow');
    const normal = record('abomasnow');
    for (const a of POKEMON_ATTRIBUTES)
      expect(attributeBase(normal, a) + saved.attributePoints[a]).toBeLessThanOrEqual(
        attributeCap(normal, a, saved.rank),
      );
    expect(['Snow Warning', 'Soundproof']).toContain(saved.ability);
    // The GM's result stays a Mega.
    expect(screen.getByRole('heading', { name: 'Abomasnow (Mega Form)' })).toBeInTheDocument();
  });

  it('send to box when everything is full', async () => {
    const snover = record('snover');
    const slots = [
      ...Array.from({ length: PARTY_SIZE }, (_, index) => ({ area: 'party' as const, index })),
      ...Array.from({ length: BOX_COUNT * BOX_SLOTS }, (_, i) => ({
        area: 'box' as const,
        box: Math.floor(i / BOX_SLOTS),
        index: i % BOX_SLOTS,
      })),
    ];
    seedSave({ pokemon: slots.map((slot, i) => createSheet(snover, 'Rookie', `p${i}`, slot)) });
    await renderApp('#/gm');
    const before = await waitFor(readSave);
    await generate('Snover', 'Rookie');
    await userEvent.click(screen.getByRole('button', { name: 'Send to Box' }));
    expect(await screen.findByText('Your party and boxes are full.')).toBeInTheDocument();
    expect(await readSave()).toEqual(before);
    expect(screen.getByRole('heading', { name: 'Snover' })).toBeInTheDocument();
  });

  it('there is no Re-roll: Generate makes another (Colton, 2026-12-17)', async () => {
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    expect(screen.queryByRole('button', { name: 'Re-roll' })).not.toBeInTheDocument();
  });

  it('Generate again replaces the result', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    const first = await copied();
    random.mockClear().mockReturnValue(0.99);
    await userEvent.click((await form()).getByRole('button', { name: 'Generate' }));
    await waitFor(() => expect(random).toHaveBeenCalled(), LOAD_WAIT);
    await waitFor(async () => expect(await copied()).not.toBe(first));
  });

  it('Generate again replaces edits without asking', async () => {
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    await userEvent.click(screen.getByRole('button', { name: 'Raise Happiness' }));
    expect(screen.getByText('Happiness 3 / 5')).toBeInTheDocument();
    await userEvent.click((await form()).getByRole('button', { name: 'Generate' }));
    expect(await screen.findByText('Happiness 2 / 5', {}, LOAD_WAIT)).toBeInTheDocument();
  });

  it('export downloads a Pokémon file', async () => {
    const download = vi.spyOn(files, 'download').mockImplementation(() => {});
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    const parsed = parseExport(download.mock.calls[0][1]);
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.content.kind).toBe('pokemon');
    expect(parsed.content.kind === 'pokemon' && parsed.content.data.speciesId).toBe('snover');
  });

  it('copy as text writes the summary', async () => {
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    expect(await copied()).toMatch(/^Snover, Rookie\n/);
    expect(await screen.findByText('Copied.')).toBeInTheDocument();
  });

  it('copy shows a message when blocked', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    await userEvent.click(screen.getByRole('button', { name: 'Copy as text' }));
    expect(await screen.findByText("Couldn't copy: your browser blocked it.")).toBeInTheDocument();
  });

  it('copy shows a message when there is no clipboard', async () => {
    Reflect.deleteProperty(navigator, 'clipboard');
    await renderApp('#/gm');
    await generate('Snover', 'Rookie');
    await userEvent.click(screen.getByRole('button', { name: 'Copy as text' }));
    expect(await screen.findByText("Couldn't copy: your browser blocked it.")).toBeInTheDocument();
  });
});
