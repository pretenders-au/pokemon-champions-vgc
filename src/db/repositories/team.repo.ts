import { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';

export interface Team {
  id: string;
  name: string;
  createdAt: Date;
}

export interface TeamMember {
  id: string;
  teamId: string;
  configuration: PokemonConfig;
  order: number;
}

export interface TeamWithMembers extends Team {
  members: TeamMember[];
}

// localStorage is the only store: what getDb loads is a read-only file.
// The app and the Android floating window are two pages sharing it (so are two tabs), so every
// write starts from what is stored now, never from what this page read earlier.
export const TEAMS_KEY = 'vgc_teams';

/** A team keeps its Pokémon's base stats. Until 2027-01-02 the dex had the ordinary Floette's, not those of Champions' Eternal one. */
const withEternalFloette = (c: PokemonConfig): PokemonConfig => c.selectedId !== 670 ? c
  : { ...c, baseHp: 74, baseAtk: 65, baseDef: 67, baseSpa: 125, baseSpd: 128, baseSpe: 92 };

const readAll = async (): Promise<TeamWithMembers[]> => {
  // A page stands still while it asks something, and hears what was saved elsewhere meanwhile only after giving the browser a turn.
  await new Promise((done) => setTimeout(done));
  return (JSON.parse(localStorage.getItem(TEAMS_KEY) ?? '[]') as TeamWithMembers[])
    .map((t) => ({
      ...t, createdAt: new Date(t.createdAt),
      members: t.members.map((m) => ({ ...m, configuration: withEternalFloette(m.configuration) })),
    }));
};

const writeAll = (teams: TeamWithMembers[]) => localStorage.setItem(TEAMS_KEY, JSON.stringify(teams));

/** A Pokémon keeps its id while it stays in the team as what it is, so an editor left open on it, here or in another window, still finds it. */
const toMembers = (teamId: string, members: PokemonConfig[], before: TeamMember[] = []): TeamMember[] => {
  const left = [...before];
  const take = (is: (m: TeamMember) => boolean) => {
    const i = left.findIndex(is);
    return i < 0 ? undefined : left.splice(i, 1)[0].id;
  };
  const same = members.map((c) => take((m) => JSON.stringify(m.configuration) === JSON.stringify(c)));
  return members.map((configuration, order) => ({
    id: same[order] ?? take((m) => m.configuration.selectedId === configuration.selectedId) ?? crypto.randomUUID(),
    teamId, configuration, order,
  }));
};

export const teamRepository = {
  async getAllTeams(): Promise<TeamWithMembers[]> {
    return (await readAll()).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  },

  async getTeamById(teamId: string): Promise<TeamWithMembers | null> {
    return (await readAll()).find((t) => t.id === teamId) ?? null;
  },

  async createTeam(name: string, members: PokemonConfig[] = []): Promise<string> {
    const id = crypto.randomUUID();
    writeAll([...await readAll(), { id, name, createdAt: new Date(), members: toMembers(id, members) }]);
    return id;
  },

  /**
   * `edit` gets the team as it is stored now, or nothing if it was deleted elsewhere in the meantime: it
   * comes back then, as saving an edit must not drop it. False, and nothing saved, for more than six Pokémon.
   */
  async updateTeam(teamId: string, edit: (stored?: TeamWithMembers) => { name: string; members: PokemonConfig[] }): Promise<boolean> {
    const teams = await readAll();
    const before = teams.find((t) => t.id === teamId);
    const { name, members } = edit(before);
    if (members.length > 6) return false;
    writeAll([...teams.filter((t) => t.id !== teamId), { id: teamId, name, createdAt: before?.createdAt ?? new Date(), members: toMembers(teamId, members, before?.members) }]);
    return true;
  },

  async deleteTeam(teamId: string): Promise<void> {
    writeAll((await readAll()).filter((t) => t.id !== teamId));
  },
};
