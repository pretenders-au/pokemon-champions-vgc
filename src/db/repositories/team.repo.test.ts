// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { teamRepository as repo, TEAMS_KEY, type TeamWithMembers } from './team.repo';
import type { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';

const mon = (selectedId: number) => ({ selectedId, nature: 'Hardy' } as PokemonConfig);
const names = async () => (await repo.getAllTeams()).map((t) => t.name).sort();

/** What the floating window (or another tab) does: save to the shared storage behind this page's back. */
const saveElsewhere = (name: string) => {
  const stored = JSON.parse(localStorage.getItem(TEAMS_KEY) ?? '[]') as TeamWithMembers[];
  const team = { id: `elsewhere-${name}`, name, createdAt: new Date(), members: [] };
  localStorage.setItem(TEAMS_KEY, JSON.stringify([team, ...stored]));
};

describe('team store', () => {
  beforeEach(() => localStorage.clear());

  it('creating, editing and deleting a team keeps the ones another window saved', async () => {
    const mine = await repo.createTeam('Mine', [mon(445)]);
    const spare = await repo.createTeam('Spare');

    saveElsewhere('A');
    await repo.createTeam('New');
    expect(await names()).toEqual(['A', 'Mine', 'New', 'Spare']);

    saveElsewhere('B');
    await repo.updateTeam(mine, () => ({ name: 'Renamed', members: [mon(445)] }));
    expect(await names()).toEqual(['A', 'B', 'New', 'Renamed', 'Spare']);

    saveElsewhere('C');
    await repo.deleteTeam(spare);
    expect(await names()).toEqual(['A', 'B', 'C', 'New', 'Renamed']);
  });

  it('gives a Floette saved with the ordinary one\'s base stats those of the Eternal one', async () => {
    const saved = { ...mon(670), baseHp: 54, baseAtk: 45, baseDef: 47, baseSpa: 75, baseSpd: 98, baseSpe: 52, spSpa: 32 };
    const id = await repo.createTeam('Flowers', [saved, mon(445)]);
    const [floette, garchomp] = (await repo.getTeamById(id))!.members.map((m) => m.configuration);
    expect(floette).toEqual({ ...saved, baseHp: 74, baseAtk: 65, baseDef: 67, baseSpa: 125, baseSpd: 128, baseSpe: 92 });
    expect(garchomp).toEqual(mon(445));
  });

  it('lists the newest team first, with real dates and members in order', async () => {
    const at = (iso: string, name: string) => ({ id: name, name, createdAt: new Date(iso), members: [] });
    localStorage.setItem(TEAMS_KEY, JSON.stringify([at('2026-01-01', 'old'), at('2026-06-01', 'new')]));
    const teams = await repo.getAllTeams();
    expect(teams.map((t) => t.name)).toEqual(['new', 'old']);
    expect(teams[0].createdAt).toEqual(new Date('2026-06-01'));

    const id = await repo.createTeam('Team', [mon(445), mon(983)]);
    const team = await repo.getTeamById(id);
    expect(team?.members.map((m) => [m.order, m.configuration.selectedId])).toEqual([[0, 445], [1, 983]]);
  });

  it('editing a team replaces its name and members and keeps its date', async () => {
    const createdAt = new Date('2026-01-01');
    localStorage.setItem(TEAMS_KEY, JSON.stringify([{ id: 'team', name: 'Before', createdAt, members: [] }]));
    await repo.updateTeam('team', () => ({ name: 'After', members: [mon(6)] }));
    const team = (await repo.getTeamById('team'))!;
    expect(team).toMatchObject({ name: 'After', createdAt });
    expect(team.members.map((m) => m.configuration.selectedId)).toEqual([6]);
  });

  it('a Pokémon keeps its id while it stays in the team, so an editor open on it still finds it', async () => {
    const id = await repo.createTeam('Rain', [mon(445), mon(6), mon(6)]);
    const ids = async () => (await repo.getTeamById(id))!.members.map((m) => m.id);
    const [garchomp, first, second] = await ids();

    // Garchomp taken out, the second Charizard changed, a Pelipper added.
    await repo.updateTeam(id, () => ({ name: 'Rain', members: [mon(6), { ...mon(6), nature: 'Timid' }, mon(279)] }));
    const [a, b, added] = await ids();
    expect([a, b]).toEqual([first, second]);
    expect([garchomp, first, second]).not.toContain(added);
  });

  it('saving an edit brings back a team that was deleted elsewhere, rather than dropping the edit', async () => {
    const id = await repo.createTeam('Mine', [mon(445)]);
    localStorage.setItem(TEAMS_KEY, '[]');
    await repo.updateTeam(id, () => ({ name: 'Mine', members: [mon(445), mon(983)] }));
    expect((await repo.getTeamById(id))?.members).toHaveLength(2);
  });

  it('a seventh Pokémon is refused, and nothing is saved', async () => {
    const id = await repo.createTeam('Full', Array(6).fill(mon(445)));
    expect(await repo.updateTeam(id, () => ({ name: 'Seven', members: Array(7).fill(mon(445)) }))).toBe(false);
    expect(await repo.getTeamById(id)).toMatchObject({ name: 'Full', members: { length: 6 } });
  });

  it('deleting the last team leaves none', async () => {
    await repo.deleteTeam(await repo.createTeam('Only'));
    expect(await repo.getAllTeams()).toEqual([]);
  });

  it('never writes over a stored list it cannot read', async () => {
    localStorage.setItem(TEAMS_KEY, '[{"id":');
    await expect(repo.createTeam('New')).rejects.toThrow();
    expect(localStorage.getItem(TEAMS_KEY)).toBe('[{"id":');
  });
});
