import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MoveRecord, PokemonRecord } from '../data/records';
import { createSheet, type PokemonSheet } from '../game/pokemonSheet';
import { DEFAULT_OPTIONS } from '../rules';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';

const UID = 'snover1';
const SHEET = `#/box/pokemon/${UID}`;
/** A Math.random value that rolls a 6. */
const SIX = 0.99;

describe('moves and the combat panel', () => {
  const data = useFixtureData();
  const snover = () =>
    JSON.parse(readFileSync(`${data.outDir}/pokemon/snover.json`, 'utf8')) as PokemonRecord;

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Seed Snover at Rookie knowing Powder Snow and Leer, with changes to its sheet. */
  function seedSnover(change: (sheet: PokemonSheet) => Partial<PokemonSheet> = () => ({})) {
    const sheet: PokemonSheet = {
      ...createSheet(snover(), 'Rookie', UID, { area: 'party', index: 0 }),
      moves: [{ moveId: 'powder-snow' }, { moveId: 'leer' }],
    };
    seedSave({ options: DEFAULT_OPTIONS, pokemon: [{ ...sheet, ...change(sheet) }] });
  }

  const saved = async () => (await readSave()).pokemon[0];
  const button = (name: string) => screen.getByRole('button', { name });
  const lastRoll = () => screen.getByRole('status', { name: 'Last roll' });
  const facesIn = (group: string) =>
    within(within(lastRoll()).getByRole('group', { name: group })).getAllByRole('listitem');
  const rollWith = (value: number) => vi.spyOn(Math, 'random').mockReturnValue(value);

  /** Serve moves.json with these test-only moves added (the fixture moves stay unchanged). */
  function serveExtraMoves(...extra: MoveRecord[]) {
    const fixtureFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string | URL) => {
      const response = await fixtureFetch(url);
      if (!String(url).endsWith('/moves.json')) return response;
      const moves = (await response.json()) as MoveRecord[];
      return new Response(JSON.stringify([...moves, ...extra]), { status: 200 });
    });
  }

  /** A physical Strength move, with changes. */
  const testMove = (over: Partial<MoveRecord> & Pick<MoveRecord, 'Name' | '_id'>): MoveRecord => ({
    Type: 'Normal',
    Power: 2,
    Damage1: 'Strength',
    Damage2: '',
    Accuracy1: 'Strength',
    Accuracy2: 'Brawl',
    Target: 'Foe',
    Effect: 'Single Target.',
    Description: '',
    Category: 'Physical',
    ...over,
  });
  const moveItem = async (name: string) =>
    within(await screen.findByRole('list', { name: 'Known moves' })).getByRole('listitem', {
      name,
    });

  it('using a move rolls it, counts the action and greys it out', async () => {
    rollWith(SIX);
    seedSnover();
    await renderApp(SHEET);
    expect(await screen.findByText('Actions: 0 / 5')).toBeInTheDocument();
    await userEvent.click(button('Use Powder Snow'));
    expect(screen.getByText('Actions: 1 / 5')).toBeInTheDocument();
    expect(button('Use Powder Snow')).toBeDisabled();
    expect(button('Use Leer')).toBeEnabled();
    expect(within(lastRoll()).getByText('Hit! 1 success (needed 1).')).toBeInTheDocument();
    expect(within(lastRoll()).getByText('Damage: 5 (before type effects)')).toBeInTheDocument();
    await waitFor(async () =>
      expect((await saved()).combat).toEqual({
        actionsUsed: 1,
        used: ['move:powder-snow'],
        battleBondUsed: false,
      }),
    );
  });

  it('the second action needs 2 successes', async () => {
    rollWith(SIX);
    seedSnover();
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Use Leer' }));
    expect(within(lastRoll()).getByText('Hit! 1 success (needed 1).')).toBeInTheDocument();
    await userEvent.click(button('Use Powder Snow'));
    expect(within(lastRoll()).getByText('Missed: 1 success (needed 2).')).toBeInTheDocument();
    // A miss rolls no damage.
    expect(within(lastRoll()).queryByText(/^Damage:/)).toBeNull();
    expect(screen.getByText('Actions: 2 / 5')).toBeInTheDocument();
  });

  it('a used move button is disabled', async () => {
    rollWith(SIX);
    seedSnover();
    await renderApp(SHEET);
    const use = await screen.findByRole('button', { name: 'Use Powder Snow' });
    await userEvent.click(use);
    await userEvent.click(use);
    await userEvent.click(use);
    expect(screen.getByText('Actions: 1 / 5')).toBeInTheDocument();
    await waitFor(async () => expect((await saved()).combat.actionsUsed).toBe(1));
  });

  it('five actions disable everything', async () => {
    seedSnover(() => ({ combat: { actionsUsed: 5, used: [], battleBondUsed: false } }));
    await renderApp(SHEET);
    expect(await screen.findByText('Actions: 5 / 5')).toBeInTheDocument();
    for (const name of [
      'Use Powder Snow',
      'Use Leer',
      'Evasion',
      'Clash (physical)',
      'Clash (special)',
    ]) {
      expect(button(name)).toBeDisabled();
    }
  });

  it('New round re-enables moves', async () => {
    rollWith(SIX);
    seedSnover();
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Use Powder Snow' }));
    await userEvent.click(button('Clash (physical)'));
    expect(button('Clash (special)')).toBeDisabled();
    await userEvent.click(button('Close dice'));
    await userEvent.click(button('New round'));
    expect(screen.getByText('Actions: 0 / 5')).toBeInTheDocument();
    expect(button('Use Powder Snow')).toBeEnabled();
    expect(button('Clash (special)')).toBeEnabled();
    await waitFor(async () => expect((await saved()).combat.used).toEqual([]));
  });

  it('a critical hit adds the dice', async () => {
    rollWith(SIX);
    // Dexterity 3 + Channel 2: 5 accuracy dice, so 5 successes against 1 needed.
    seedSnover((s) => ({
      attributePoints: { ...s.attributePoints, Dexterity: 2 },
      skills: { ...s.skills, Channel: 2 },
    }));
    await renderApp(SHEET);
    const moves = await screen.findByRole('list', { name: 'Known moves' });
    const powderSnow = within(moves).getByRole('listitem', { name: 'Powder Snow' });
    expect(within(powderSnow).getByText('Accuracy: Dexterity + Channel (5)')).toBeInTheDocument();
    expect(within(powderSnow).getByText('Damage: Special + 2 (5, STAB)')).toBeInTheDocument();
    await userEvent.click(button('Use Powder Snow'));
    expect(within(lastRoll()).getByText('Hit! 5 successes (needed 1).')).toBeInTheDocument();
    expect(within(lastRoll()).getByText('Critical hit! +2 damage dice.')).toBeInTheDocument();
    expect(facesIn('Accuracy dice')).toHaveLength(5);
    expect(facesIn('Damage dice')).toHaveLength(5 + 2);
    expect(within(lastRoll()).getByText('Damage: 7 (before type effects)')).toBeInTheDocument();
  });

  it('Evasion opens the drawer with Dexterity + Evasion', async () => {
    seedSnover((s) => ({ skills: { ...s.skills, Evasion: 2 } }));
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Evasion' }));
    const drawer = screen.getByRole('dialog', { name: 'Dice' });
    expect(within(drawer).getByLabelText('Number of dice')).toHaveValue(3);
    expect(within(drawer).getByLabelText('Successes needed')).toHaveValue('0');
    expect(within(drawer).getByText('Snover · Dexterity + Evasion')).toBeInTheDocument();
    await userEvent.click(within(drawer).getByRole('button', { name: 'Close dice' }));
    expect(screen.getByText('Actions: 1 / 5')).toBeInTheDocument();
    expect(button('Evasion')).toBeDisabled();
  });

  it('a move whose pool is unknown uses its action and opens the drawer for a hand roll', async () => {
    // The fixture moves can all be worked out, so serve one more like the dataset's Z-Moves.
    const blitz: MoveRecord = {
      Name: 'Breakneck Blitz',
      Type: 'Normal',
      Power: 'Happiness + Loyalty',
      Damage1: 'SameAsBasePower',
      Damage2: '',
      Accuracy1: 'SameAsBaseMove',
      Accuracy2: '',
      Target: 'Foe',
      Effect: 'Single Target.',
      Description: '',
      _id: 'breakneck_blitz',
      Category: 'Physical',
    };
    serveExtraMoves(blitz);
    seedSnover((s) => ({
      combat: { actionsUsed: 1, used: ['evasion'], battleBondUsed: false },
      moves: [...s.moves, { moveId: blitz._id }],
    }));
    await renderApp(SHEET);
    const moves = await screen.findByRole('list', { name: 'Known moves' });
    const item = within(moves).getByRole('listitem', { name: 'Breakneck Blitz' });
    expect(within(item).getByText('Accuracy: SameAsBaseMove (roll by hand)')).toBeInTheDocument();
    await userEvent.click(button('Use Breakneck Blitz'));
    const drawer = screen.getByRole('dialog', { name: 'Dice' });
    expect(within(drawer).getByLabelText('Number of dice')).toHaveValue(0);
    expect(within(drawer).getByLabelText('Successes needed')).toHaveValue('2');
    expect(within(drawer).getByText('Snover: Breakneck Blitz accuracy')).toBeInTheDocument();
    expect(button('Use Breakneck Blitz')).toBeDisabled();
    await waitFor(async () => expect((await saved()).combat.actionsUsed).toBe(2));
  });

  it('Low Accuracy removes successes from the accuracy roll', async () => {
    rollWith(SIX);
    const aquaTail = testMove({
      Name: 'Aqua Tail',
      _id: 'aqua-tail',
      Type: 'Water',
      Power: 3,
      Attributes: { AccuracyReduction: -1 },
    });
    serveExtraMoves(aquaTail);
    seedSnover(() => ({ moves: [{ moveId: aquaTail._id }, { moveId: 'leer' }] }));
    await renderApp(SHEET);
    // Strength 2 + Brawl 0.
    expect(
      within(await moveItem('Aqua Tail')).getByText(
        'Accuracy: Strength + Brawl (2) (−1 Low Accuracy)',
      ),
    ).toBeInTheDocument();
    await userEvent.click(button('Use Aqua Tail'));
    expect(facesIn('Accuracy dice')).toHaveLength(2);
    expect(
      within(lastRoll()).getByText('Hit! 1 success (needed 1, −1 Low Accuracy).'),
    ).toBeInTheDocument();
    await userEvent.click(button('Use Leer'));
    await userEvent.click(button('New round'));
    await userEvent.click(button('Use Leer'));
    // The 2nd action needs 2 successes: 2 rolled, 1 taken away, so it misses.
    await userEvent.click(button('Use Aqua Tail'));
    expect(
      within(lastRoll()).getByText('Missed: 1 success (needed 2, −1 Low Accuracy).'),
    ).toBeInTheDocument();
  });

  it('Always Crit makes a hit critical; Never Miss is a reminder only', async () => {
    const flowerTrick = testMove({
      Name: 'Flower Trick',
      _id: 'flower-trick',
      Type: 'Grass',
      Accuracy1: 'Dexterity',
      Accuracy2: 'Stealth',
      Attributes: { AlwaysCrit: true, NeverMiss: true },
    });
    serveExtraMoves(flowerTrick);
    seedSnover(() => ({ moves: [{ moveId: flowerTrick._id }] }));
    rollWith(SIX);
    await renderApp(SHEET);
    expect(within(await moveItem('Flower Trick')).getByText('Never Miss')).toBeInTheDocument();
    // Dexterity 1 + Stealth 0: 1 success against 1 needed, yet a critical.
    await userEvent.click(button('Use Flower Trick'));
    expect(within(lastRoll()).getByText('Hit! 1 success (needed 1).')).toBeInTheDocument();
    expect(within(lastRoll()).getByText('Critical hit! +2 damage dice.')).toBeInTheDocument();
    // Strength 2 + Power 2 + 1 STAB (Snover is Grass), + 2 for the critical.
    expect(facesIn('Damage dice')).toHaveLength(2 + 2 + 1 + 2);
    expect(within(lastRoll()).getByText('Reminder: Never Miss.')).toBeInTheDocument();

    // A failed roll still misses: Never Miss isn't applied for the player.
    rollWith(0);
    await userEvent.click(button('New round'));
    await userEvent.click(button('Use Flower Trick'));
    expect(within(lastRoll()).getByText('Missed: 0 successes (needed 1).')).toBeInTheDocument();
    expect(within(lastRoll()).queryByText(/Critical hit/)).toBeNull();
    expect(within(lastRoll()).getByText('Reminder: Never Miss.')).toBeInTheDocument();
  });

  it("Ignore Defenses rolls the full damage pool whatever the foe's defense", async () => {
    rollWith(SIX);
    const chipAway = testMove({
      Name: 'Chip Away',
      _id: 'chip-away',
      Accuracy1: 'Insight',
      Accuracy2: 'Stealth',
      Attributes: { IgnoreDefenses: true },
    });
    serveExtraMoves(chipAway);
    seedSnover(() => ({ moves: [{ moveId: chipAway._id }] }));
    await renderApp(SHEET);
    const foe = await screen.findByLabelText("Foe's Def/Sp. Def");
    await userEvent.clear(foe);
    await userEvent.type(foe, '3');
    // Insight 2 + Stealth 0: 2 successes against 1 needed, not a critical.
    await userEvent.click(button('Use Chip Away'));
    expect(within(lastRoll()).queryByText(/Critical hit/)).toBeNull();
    // Strength 2 + Power 2, nothing taken off for the foe's defense.
    expect(facesIn('Damage dice')).toHaveLength(2 + 2);
    expect(
      within(lastRoll()).getByText("Ignore Defenses: the foe's Def/Sp. Def isn't subtracted."),
    ).toBeInTheDocument();
  });

  it('foe defense lowers the damage pool but not below 1 die', async () => {
    rollWith(SIX);
    seedSnover();
    await renderApp(SHEET);
    const foe = await screen.findByLabelText("Foe's Def/Sp. Def");
    expect(foe).toHaveValue(0);
    await userEvent.clear(foe);
    await userEvent.type(foe, '3');
    await userEvent.click(button('Use Powder Snow'));
    expect(facesIn('Damage dice')).toHaveLength(5 - 3);
    await userEvent.click(button('New round'));
    await userEvent.clear(foe);
    await userEvent.type(foe, '10');
    await userEvent.click(button('Use Powder Snow'));
    expect(facesIn('Damage dice')).toHaveLength(1);
    expect(within(lastRoll()).getByText('Damage: 1 (before type effects)')).toBeInTheDocument();
  });

  it('rolls are recorded in the dice history', async () => {
    rollWith(SIX);
    seedSnover();
    await renderApp(SHEET);
    await userEvent.click(await screen.findByRole('button', { name: 'Use Powder Snow' }));
    await userEvent.click(button('Use Leer'));
    await userEvent.click(screen.getByRole('button', { name: /Roll dice/ }));
    const history = screen.getByRole('list', { name: 'Roll history' });
    const labels = within(history)
      .getAllByRole('listitem')
      .filter((li) => li.parentElement === history)
      .map((li) => li.firstChild?.textContent);
    // Newest first. Leer missed its 2 needed successes, so it rolled no damage.
    expect(labels).toEqual([
      'Snover: Leer accuracy',
      'Snover: Powder Snow damage',
      'Snover: Powder Snow accuracy',
    ]);
  });

  it('Battle Bond heals once per battle', async () => {
    seedSnover(() => ({ happiness: 5, loyalty: 5, damage: 3, statuses: ['Sleep'] }));
    await renderApp(SHEET);
    expect(await screen.findByText('HP 2/5')).toBeInTheDocument();
    await userEvent.click(button('Battle Bond'));
    expect(screen.getByText('HP 5/5')).toBeInTheDocument();
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Battle Bond! Fully healed. It stays conscious at 0 HP until the end of the Round.',
      ),
    ).toBeInTheDocument();
    expect(button('Battle Bond')).toBeDisabled();
    await waitFor(async () => {
      const s = await saved();
      expect([s.damage, s.lethalDamage, s.willSpent, s.statuses, s.combat.battleBondUsed]).toEqual([
        0,
        0,
        0,
        [],
        true,
      ]);
    });
    await userEvent.click(button('New round'));
    expect(button('Battle Bond')).toBeDisabled();
    await userEvent.click(button('New battle'));
    expect(button('Battle Bond')).toBeEnabled();
  });

  it('Battle Bond needs level 5', async () => {
    seedSnover(() => ({ happiness: 5, loyalty: 4 }));
    await renderApp(SHEET);
    await screen.findByText('Actions: 0 / 5');
    expect(screen.queryByRole('button', { name: 'Battle Bond' })).toBeNull();
  });

  it('adding a move from the learnset and the limit warning', async () => {
    // Insight 4 (Snover's max) allows 7 moves; it knows 8.
    seedSnover((s) => ({
      attributePoints: { ...s.attributePoints, Insight: 2 },
      moves: [
        'powder-snow',
        'leer',
        'tackle',
        'ember',
        'peck',
        'vine-whip',
        'astonish',
        'sand-attack',
      ].map((moveId) => ({ moveId })),
    }));
    await renderApp(SHEET);
    expect(
      await screen.findByText('Knows 8 moves; the limit is 7 (Insight + 3).'),
    ).toBeInTheDocument();

    await userEvent.click(button('Add move'));
    const learnset = screen.getByRole('group', { name: 'Learnset (up to Rookie)' });
    const all = screen.getByRole('group', { name: 'All moves' });
    // Known moves are left out.
    expect(
      within(learnset)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Leafage']);
    expect(within(all).queryByRole('button', { name: 'Add Tackle' })).toBeNull();
    await userEvent.type(screen.getByLabelText('Find a move'), 'fai');
    expect(
      within(all)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Fairy Wind']);
    await userEvent.clear(screen.getByLabelText('Find a move'));

    await userEvent.click(within(learnset).getByRole('button', { name: 'Add Leafage' }));
    const moves = screen.getByRole('list', { name: 'Known moves' });
    expect(within(moves).getByRole('listitem', { name: 'Leafage' })).toBeInTheDocument();
    expect(screen.getByText('Knows 9 moves; the limit is 7 (Insight + 3).')).toBeInTheDocument();
    await waitFor(async () => expect((await saved()).moves).toHaveLength(9));

    await userEvent.click(within(moves).getByRole('button', { name: 'Remove Tackle' }));
    expect(within(moves).queryByRole('listitem', { name: 'Tackle' })).toBeNull();
    await waitFor(async () =>
      expect((await saved()).moves.map((m) => m.moveId)).not.toContain('tackle'),
    );
  });

  it('a move outside the learnset is tagged', async () => {
    seedSnover((s) => ({ rank: 'Starter', moves: [...s.moves, { moveId: 'leafage' }] }));
    await renderApp(SHEET);
    const moves = await screen.findByRole('list', { name: 'Known moves' });
    // Leafage is learned at Rookie; this Snover is a Starter.
    const leafage = within(moves).getByRole('listitem', { name: 'Leafage' });
    expect(within(leafage).getByText('Not in learnset')).toBeInTheDocument();
    const powderSnow = within(moves).getByRole('listitem', { name: 'Powder Snow' });
    expect(within(powderSnow).queryByText('Not in learnset')).toBeNull();
  });

  it('a move with a choice of attribute can switch it', async () => {
    seedSnover((s) => ({
      attributePoints: { ...s.attributePoints, Strength: 2 },
      moves: [{ moveId: 'tackle' }],
    }));
    await renderApp(SHEET);
    const moves = await screen.findByRole('list', { name: 'Known moves' });
    const tackle = within(moves).getByRole('listitem', { name: 'Tackle' });
    // Strength 4 beats Dexterity 1, so it's picked first.
    expect(within(tackle).getByText('Accuracy: Strength + Athletic (4)')).toBeInTheDocument();
    const select = within(tackle).getByRole('combobox', { name: 'Accuracy attribute for Tackle' });
    await userEvent.selectOptions(select, 'Dexterity');
    expect(within(tackle).getByText('Accuracy: Dexterity + Athletic (1)')).toBeInTheDocument();
    await waitFor(async () =>
      expect((await saved()).moves[0].choice).toEqual({ accuracy: 'Dexterity' }),
    );
  });
});
