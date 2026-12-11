import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useFixtureData } from '../../test/fixtureData';
import { renderApp } from '../../test/renderApp';
import { TypeBadge } from '../components/TypeBadge';

const results = () => within(screen.getByRole('list', { name: 'Results' }));
/** The value next to a fact's label on a move page. */
const fact = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling;

describe('move search', () => {
  useFixtureData();

  it('lists, searches and filters moves', async () => {
    await renderApp('#/dex/moves');
    expect(await screen.findByRole('heading', { name: /Moves/ })).toHaveTextContent('13 moves');
    await userEvent.type(screen.getByLabelText('Search moves'), 'ember');
    await screen.findByRole('heading', { name: /\b1 move\b/ });
    expect(results().getByRole('link', { name: /Ember/ })).toHaveAttribute(
      'href',
      '#/dex/moves/ember',
    );
  });

  it('filters by category, in the URL', async () => {
    await renderApp('#/dex/moves');
    await userEvent.selectOptions(await screen.findByLabelText('Category'), 'Support');
    await screen.findByRole('heading', { name: /\b3 moves\b/ });
    expect(
      results()
        .getAllByRole('link')
        .map((a) => a.querySelector('[data-name]')?.textContent),
    ).toEqual(['Leer', 'Sand Attack', 'Tail Whip']);
    expect(window.location.hash).toContain('category=Support');
    expect(
      within(screen.getByRole('navigation', { name: 'Pokédex sections' })).getByRole('link', {
        name: 'Moves',
      }),
    ).toHaveAttribute('aria-current', 'page');
  });
});

describe('move page', () => {
  useFixtureData();

  it('shows the move and every Pokémon that learns it, by rank', async () => {
    await renderApp('#/dex/moves/ember');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ember' })).toBeInTheDocument();
    expect(fact('Type')).toHaveTextContent('Fire');
    expect(fact('Category')).toHaveTextContent('Special');
    expect(fact('Power')).toHaveTextContent('2');
    expect(fact('Accuracy')).toHaveTextContent('Dexterity + Channel');
    expect(fact('Damage')).toHaveTextContent('Special');
    expect(fact('Target')).toHaveTextContent('Foe');
    const learners = within(screen.getByRole('region', { name: 'Learned by 3 Pokémon' }));
    const starter = within(learners.getByRole('group', { name: 'Starter' }));
    expect(starter.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '#/dex/pokemon/charcadet',
      '#/dex/pokemon/armarouge',
      '#/dex/pokemon/ceruledge',
    ]);
  });

  it('counts learners whose learnset misspells the move', async () => {
    await renderApp('#/dex/moves/fire-blast');
    const learners = within(await screen.findByRole('region', { name: 'Learned by 1 Pokémon' }));
    expect(
      within(learners.getByRole('group', { name: 'Starter' })).getByRole('link', {
        name: /Charcadet/,
      }),
    ).toBeInTheDocument();
  });

  it('shows a dash for a move with no damage pool', async () => {
    await renderApp('#/dex/moves/leer');
    await screen.findByRole('heading', { level: 1, name: 'Leer' });
    expect(fact('Damage')).toHaveTextContent('—');
  });

  it('explains an unknown move', async () => {
    await renderApp('#/dex/moves/nope');
    expect(await screen.findByRole('heading', { name: 'No entry found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to moves' })).toHaveAttribute(
      'href',
      '#/dex/moves',
    );
  });
});

describe('TypeBadge', () => {
  it('colors move-only types', () => {
    render(<TypeBadge type="Typeless" />);
    expect(screen.getByText('Typeless').getAttribute('style')).toContain('#8c8c80');
  });
});
