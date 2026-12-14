import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { defaultSaveStore } from '../save/store';
import { useFixtureData } from '../test/fixtureData';
import { renderApp } from '../test/renderApp';
import { readSave, seedSave } from '../test/save';
import { BOX_NAME_MAX_LENGTH } from './limits';

describe('renaming boxes', () => {
  useFixtureData();

  it('renaming a box saves and shows the name', async () => {
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Rename Box 1' }));
    const input = screen.getByRole('textbox', { name: 'Box name' });
    expect(input).toHaveFocus();
    expect(input).toHaveValue('Box 1');
    expect(input).toHaveAttribute('maxLength', String(BOX_NAME_MAX_LENGTH));
    await userEvent.clear(input);
    await userEvent.type(input, 'Fire types{Enter}');
    expect(await screen.findByRole('region', { name: 'Fire types' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rename Fire types' })).toBeInTheDocument();
    await waitFor(async () => expect((await readSave()).boxNames?.[0]).toBe('Fire types'));
  });

  it('blur saves', async () => {
    await renderApp('#/box?box=2');
    await userEvent.click(await screen.findByRole('button', { name: 'Rename Box 2' }));
    const input = screen.getByRole('textbox', { name: 'Box name' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Water');
    await userEvent.tab();
    expect(await screen.findByRole('region', { name: 'Water' })).toBeInTheDocument();
    await waitFor(async () => expect((await readSave()).boxNames).toEqual(['', 'Water']));
  });

  it('Escape cancels', async () => {
    seedSave({ boxNames: ['Fire types'] });
    const save = vi.spyOn(defaultSaveStore(), 'save');
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Rename Fire types' }));
    const input = screen.getByRole('textbox', { name: 'Box name' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Oops{Escape}');
    expect(screen.queryByRole('textbox', { name: 'Box name' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Fire types' })).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it('a blank name falls back to Box N', async () => {
    seedSave({ boxNames: ['Fire types'] });
    await renderApp('#/box');
    await userEvent.click(await screen.findByRole('button', { name: 'Rename Fire types' }));
    const input = screen.getByRole('textbox', { name: 'Box name' });
    await userEvent.clear(input);
    await userEvent.type(input, '   {Enter}');
    expect(await screen.findByRole('region', { name: 'Box 1' })).toBeInTheDocument();
    await waitFor(async () => expect((await readSave()).boxNames).toEqual(['']));
  });
});
