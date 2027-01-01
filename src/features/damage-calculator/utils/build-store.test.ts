// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SAVED_BUILDS_KEY, loadSavedBuild, saveBuild, clearBuild, changedElsewhere, type SavedBuild } from './build-store';

const build: SavedBuild = {
  nature: 'Bold (+DEF, -ATK)', ability: 'Intimidate', item: 'Sitrus Berry',
  sp: { hp: 32, atk: 0, def: 32, spa: 0, spd: 0, spe: 0 },
};

describe('build-store', () => {
  beforeEach(() => localStorage.clear());
  const elsewhere = (all: Record<string, SavedBuild>) => localStorage.setItem(SAVED_BUILDS_KEY, JSON.stringify(all));

  it('returns null for an unknown species', () => {
    expect(loadSavedBuild('Garchomp')).toBeNull();
  });
  it('round-trips a saved build by species', () => {
    saveBuild('Garchomp', build);
    expect(loadSavedBuild('Garchomp')).toEqual(build);
    expect(loadSavedBuild('Incineroar')).toBeNull();
  });
  it('clears a species without touching others', () => {
    saveBuild('Garchomp', build);
    saveBuild('Incineroar', build);
    clearBuild('Garchomp');
    expect(loadSavedBuild('Garchomp')).toBeNull();
    expect(loadSavedBuild('Incineroar')).toEqual(build);
  });
  it('tells which builds another window has changed since this one opened, or last read or wrote them', async () => {
    const edited = { ...build, item: 'Leftovers' };
    elsewhere({ Pelipper: build });
    expect(changedElsewhere('Pelipper')).toBe(true);
    vi.resetModules();
    const opensNow = await import('./build-store');
    expect(opensNow.changedElsewhere('Pelipper')).toBe(false);

    loadSavedBuild('Pelipper');
    expect(changedElsewhere('Pelipper')).toBe(false);
    elsewhere({ Pelipper: edited });
    expect(changedElsewhere('Pelipper')).toBe(true);
    saveBuild('Pelipper', build); // what this window had: not an edit
    expect(loadSavedBuild('Pelipper')).toEqual(edited);

    elsewhere({});
    expect(changedElsewhere('Pelipper')).toBe(true);
    saveBuild('Pelipper', edited); // nor is this, when it was reset there
    expect(loadSavedBuild('Pelipper')).toBeNull();
    saveBuild('Pelipper', build);
    expect(changedElsewhere('Pelipper')).toBe(false);
  });
  it('opens with nothing saved when what is stored is no list of builds', async () => {
    localStorage.setItem(SAVED_BUILDS_KEY, 'null');
    vi.resetModules();
    expect((await import('./build-store')).loadSavedBuild('Pelipper')).toBeNull();
  });
  it('does not keep the default build, and leaves one saved elsewhere since alone', () => {
    saveBuild('Garchomp', build);
    saveBuild('Garchomp', null);
    expect(localStorage.getItem(SAVED_BUILDS_KEY)).toBe('{}');
    elsewhere({ Garchomp: build });
    saveBuild('Garchomp', null); // what this window had: not an edit
    expect(loadSavedBuild('Garchomp')).toEqual(build);
  });
});
