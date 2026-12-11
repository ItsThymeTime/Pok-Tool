import { describe, expect, it } from 'vitest';
import { defensiveProfile } from './typeChart';

describe('defensiveProfile', () => {
  it('Rock/Ground takes extremely effective from Water and Grass', () => {
    const p = defensiveProfile(['Rock', 'Ground']);
    expect(p.extremely).toEqual(expect.arrayContaining(['Water', 'Grass']));
  });
  it('Steel/Water takes mostly ineffective from Ice', () => {
    expect(defensiveProfile(['Steel', 'Water']).mostlyIneffective).toContain('Ice');
  });
  it('Ghost is immune to Normal and Fighting', () => {
    expect(defensiveProfile(['Ghost']).immune).toEqual(expect.arrayContaining(['Normal', 'Fighting']));
  });
  it('Grass/Ice (Snover) is extremely weak to Fire', () => {
    expect(defensiveProfile(['Grass', 'Ice']).extremely).toContain('Fire');
  });
  it('a weakness and a resistance cancel out', () => {
    // Water is weak to Grass; Flying resists it.
    const p = defensiveProfile(['Water', 'Flying']);
    const all = [...p.extremely, ...p.super, ...p.notVery, ...p.mostlyIneffective, ...p.immune];
    expect(all).not.toContain('Grass');
    // Water/Ground: Grass hits both, so it is extremely effective.
    expect(defensiveProfile(['Water', 'Ground']).extremely).toContain('Grass');
  });
  it('ignores unknown type strings', () => {
    expect(defensiveProfile(['Ghost', ''])).toEqual(defensiveProfile(['Ghost']));
  });
});
