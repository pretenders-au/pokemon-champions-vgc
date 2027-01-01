import { useState, useCallback, useEffect } from 'react';
import { getDb } from '@/db';
import { teamRepository, TEAMS_KEY, TeamMember, TeamWithMembers } from '@/db/repositories/team.repo';
import { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';
import { useStorageChange } from '@/hooks/useStorageChange';

export type { Team, TeamMember, TeamWithMembers } from '@/db/repositories/team.repo';

export const useTeams = () => {
  const [allTeams, setAllTeams] = useState<TeamWithMembers[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTeams = useCallback(async () => {
    try {
      // Every screen with teams names its Pokémon and reads pastes from the dex, so loading lasts until that is there.
      await getDb();
      const teamsWithMembers = await teamRepository.getAllTeams();
      setAllTeams(teamsWithMembers);
      setError(null);
    } catch (err) {
      console.error("Failed to fetch teams:", err);
      setError(err instanceof Error ? err.message : 'Unknown error occurred');
    } finally {
      setLoading(false);
    }
  }, []);

  const createTeam = useCallback(async (name: string, members: PokemonConfig[] = []) => {
    try {
      const newTeamId = await teamRepository.createTeam(name, members);
      await fetchTeams();
      return newTeamId;
    } catch (err) {
      console.error("Failed to create team:", err);
      throw err;
    }
  }, [fetchTeams]);

  /** Says whether it was saved. */
  const updateTeam = useCallback(async (...change: Parameters<typeof teamRepository.updateTeam>): Promise<boolean> => {
    try {
      const saved = await teamRepository.updateTeam(...change);
      if (!saved) alert('This team already has six Pokémon.');
      await fetchTeams();
      return saved;
    } catch (err) {
      console.error("Failed to update team:", err);
      throw err;
    }
  }, [fetchTeams]);

  const deleteTeam = useCallback(async (teamId: string) => {
    try {
      await teamRepository.deleteTeam(teamId);
      await fetchTeams();
    } catch (err) {
      console.error("Failed to delete team:", err);
      throw err;
    }
  }, [fetchTeams]);

  const getTeam = useCallback(async (teamId: string): Promise<TeamWithMembers | null> => {
    try {
      return await teamRepository.getTeamById(teamId);
    } catch (err) {
      console.error("Failed to get team:", err);
      throw err;
    }
  }, []);

  /**
   * Puts an edited Pokémon back into its team as that is stored now, and says whether it did. Another
   * window may have overtaken the editor: a Pokémon changed there is replaced only if the user says so,
   * one taken out comes back, and so does a deleted team.
   */
  const saveMember = useCallback(async (team: TeamWithMembers, opened: TeamMember | null, config: PokemonConfig): Promise<boolean> => {
    const find = (members: TeamMember[]) => opened && (members.find((m) => m.id === opened.id)
      ?? members.find((m) => m.configuration.selectedId === opened.configuration.selectedId)); // taken out and put back: it has a new id
    const theirs = find(((await getTeam(team.id)) ?? team).members);
    if (theirs && JSON.stringify(theirs.configuration) !== JSON.stringify(opened?.configuration)
      && !window.confirm('This Pokémon was changed in another window. Replace it with what is shown here?')) return false;

    return updateTeam(team.id, ({ name, members } = team) => { // the other window may have saved more while this one asked
      const same = find(members);
      const configs = members.map((m) => (m === same ? config : m.configuration));
      return { name, members: same ? configs : [...configs, config] };
    });
  }, [getTeam, updateTeam]);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  // The floating window and other tabs save to the same list.
  useStorageChange(TEAMS_KEY, fetchTeams);

  return {
    teams: allTeams,
    loading,
    error,
    fetchTeams,
    createTeam,
    updateTeam,
    deleteTeam,
    getTeam,
    saveMember,
  };
};
