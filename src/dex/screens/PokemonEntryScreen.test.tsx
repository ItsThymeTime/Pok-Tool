import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useFixtureData, useRealData } from '../../test/fixtureData';
import { renderApp } from '../../test/renderApp';

const panel = (name: string) => within(screen.getByRole('region', { name }));

describe('Pokédex entry', () => {
  useFixtureData();

  it('shows the scan, base stats and abilities', async () => {
    await renderApp('#/dex/pokemon/charcadet');
    expect(await screen.findByRole('heading', { level: 1, name: 'Charcadet' })).toBeInTheDocument();
    expect(screen.getByText('#0935')).toBeInTheDocument();
    expect(screen.getByText('Fire Child Pokémon')).toBeInTheDocument();
    expect(screen.getByText('0.6 m · 2 ft')).toBeInTheDocument();
    expect(screen.getByText('11 kg · 23 lbs')).toBeInTheDocument();

    const stats = panel('Base stats');
    expect(stats.getByText('Base HP 3')).toBeInTheDocument();
    expect(stats.getByText('Suggested rank: Starter')).toBeInTheDocument();
    expect(stats.getByText('Good starter')).toBeInTheDocument();
    expect(stats.getByLabelText('Strength 2 of 4')).toBeInTheDocument();
    expect(stats.getByLabelText('Insight 1 of 3')).toBeInTheDocument();

    const abilities = panel('Abilities');
    expect(abilities.getByText('Flame Body')).toBeInTheDocument();
    await userEvent.click(abilities.getByText('Flash Fire'));
    expect(
      abilities.getByText(/The first time this Pokemon is hit by a Fire-Type move/),
    ).toBeVisible();
    expect(abilities.getAllByRole('link', { name: 'Ability page' })[0]).toHaveAttribute(
      'href',
      '#/dex/abilities/flash-fire',
    );
  });

  it('shows the learnset by rank, linking known moves', async () => {
    await renderApp('#/dex/pokemon/charcadet');
    const learnset = within(await screen.findByRole('region', { name: 'Learnable moves' }));
    const starter = within(learnset.getByRole('group', { name: 'Starter' }));
    for (const move of ['Ember', 'Leer', 'Fire Blast']) {
      expect(starter.getByRole('link', { name: move })).toBeInTheDocument();
    }
    expect(starter.getByRole('link', { name: 'Fire Blast' })).toHaveAttribute(
      'href',
      '#/dex/moves/fire-blast',
    );
    const ace = within(learnset.getByRole('group', { name: 'Ace' }));
    expect(ace.getByText('Any Move')).toBeInTheDocument();
    expect(ace.queryByRole('link')).toBeNull();
  });

  it('shows the evolution line with methods', async () => {
    await renderApp('#/dex/pokemon/charcadet');
    const evo = within(await screen.findByRole('region', { name: 'Evolution' }));
    expect(evo.getByRole('link', { name: /Armarouge/ })).toHaveAttribute(
      'href',
      '#/dex/pokemon/armarouge',
    );
    expect(evo.getByRole('link', { name: /Ceruledge/ })).toBeInTheDocument();
    expect(evo.getByText('Wearing Auspicious Armor')).toBeInTheDocument();
    expect(evo.getByText('Wearing Malicious Armor')).toBeInTheDocument();
  });

  it('links the neighbors in Dex order', async () => {
    await renderApp('#/dex/pokemon/charcadet');
    expect(await screen.findByRole('link', { name: '◀ #0916' })).toHaveAttribute(
      'href',
      '#/dex/pokemon/oinkologne-male-form',
    );
    expect(screen.getByRole('link', { name: '#0936 ▶' })).toHaveAttribute(
      'href',
      '#/dex/pokemon/armarouge',
    );
  });

  it('has no previous link on the first entry', async () => {
    await renderApp('#/dex/pokemon/farfetch-d');
    expect(
      await screen.findByRole('heading', { level: 1, name: "Farfetch'd" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /◀/ })).toBeNull();
    expect(panel('Evolution').getByText('Does not evolve.')).toBeInTheDocument();
  });

  it('shows mega evolution and level-up speed', async () => {
    await renderApp('#/dex/pokemon/abomasnow');
    const evo = within(await screen.findByRole('region', { name: 'Evolution' }));
    expect(evo.getByRole('link', { name: /^Snover/ })).toBeInTheDocument();
    expect(evo.getByRole('link', { name: /^Abomasnow$/ })).toHaveAttribute('aria-current', 'page');
    expect(evo.getByRole('link', { name: /Abomasnow \(Mega Form\)/ })).toBeInTheDocument();
    expect(evo.getByText('Mega Evolution')).toBeInTheDocument();
    expect(evo.getByText('Abomasite')).toBeInTheDocument();
    expect(evo.getByText('Speed: Medium')).toBeInTheDocument();
  });

  it('names an evolution missing from the data without linking it', async () => {
    await renderApp('#/dex/pokemon/floette');
    const evo = within(await screen.findByRole('region', { name: 'Evolution' }));
    expect(evo.getByText('Florges')).toBeInTheDocument();
    expect(evo.queryByRole('link', { name: /Florges/ })).toBeNull();
    expect(evo.getByText('Stone')).toBeInTheDocument();
    expect(evo.getByText('Shiny Stone')).toBeInTheDocument();
  });

  it('links other forms and tags hidden abilities', async () => {
    await renderApp('#/dex/pokemon/oinkologne-female-form');
    const forms = within(await screen.findByRole('region', { name: 'Forms' }));
    expect(forms.getByRole('link', { name: /Oinkologne \(Male Form\)/ })).toBeInTheDocument();
    const gluttony = panel('Abilities').getByText('Gluttony').closest('summary')!;
    expect(within(gluttony).getByText('Hidden')).toBeInTheDocument();
  });

  it('explains an unknown entry', async () => {
    await renderApp('#/dex/pokemon/nope');
    expect(await screen.findByRole('heading', { name: 'No entry found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the Pokédex' })).toHaveAttribute(
      'href',
      '#/dex',
    );
  });

  it('returns to the same search after Back', async () => {
    await renderApp('#/dex');
    await userEvent.type(await screen.findByLabelText('Search Pokémon'), 'char');
    await userEvent.click(await screen.findByRole('link', { name: /Charcadet/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Charcadet' })).toBeInTheDocument();
    window.history.back();
    await waitFor(() => expect(screen.getByLabelText('Search Pokémon')).toHaveValue('char'));
  });
});

describe('Pokédex entry (real dataset)', () => {
  useRealData();

  it('shows Charizard', async () => {
    await renderApp('#/dex/pokemon/charizard');
    expect(await screen.findByRole('heading', { level: 1, name: 'Charizard' })).toBeInTheDocument();
    const evo = panel('Evolution');
    expect(evo.getByRole('link', { name: /Charmeleon/ })).toBeInTheDocument();
    expect(evo.getByRole('link', { name: /Charizard \(Mega X Form\)/ })).toBeInTheDocument();
    expect(evo.getAllByText('Speed: Medium').length).toBeGreaterThan(0);
    expect(
      panel('Learnable moves').getByRole('link', { name: 'Flamethrower' }),
    ).toBeInTheDocument();
  });

  it('shows all four Ogerpon masks (a family with no root)', async () => {
    await renderApp('#/dex/pokemon/ogerpon-teal-mask-form');
    const evo = within(await screen.findByRole('region', { name: 'Evolution' }));
    for (const mask of ['Cornerstone', 'Hearthflame', 'Teal', 'Wellspring']) {
      expect(evo.getByRole('link', { name: new RegExp(mask) })).toBeInTheDocument();
    }
  });
});
