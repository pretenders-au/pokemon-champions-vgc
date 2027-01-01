import { useState, useEffect, useCallback } from 'react';
import { useTeams, TeamWithMembers } from '@/features/teams/hooks/useTeams';
import { pokemonRepository } from '@/db/repositories/pokemon.repo';
import { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { MoveData } from '@/components/molecules/MoveSearchSelect';
import { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';
import { ParsedShowdownSet } from '@/features/pokemon/utils/showdown-parser';
import { useModalRegistry } from '@/hooks/useModalRegistry';
import { formatShowdownSet } from '@/features/pokemon/utils/showdown-formatter';
import { useFormat } from '@/features/formats/FormatContext';
import { resolveSet, resolveSets, toConfig, KIND_LABEL } from '@/features/pokemon/utils/showdown-import';
import { appDex } from '@/features/pokemon/utils/appDex';
import { useStorageChange } from '@/hooks/useStorageChange';
import { TEAMS_KEY, type TeamMember } from '@/db/repositories/team.repo';

export function useTeamDetail(id: string | undefined) {
  const { getTeam, updateTeam, saveMember, loading: teamsLoading, error: teamsError } = useTeams();
  const { format } = useFormat();
  
  const [team, setTeam] = useState<TeamWithMembers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [pokemonList, setPokemonList] = useState<PokemonBaseStats[]>([]);
  const [moveList, setMoveList] = useState<MoveData[]>([]);

  const dex = () => appDex(pokemonList, moveList);
  
  const modals = useModalRegistry({
    editor: false,
    export: false,
    exportSingle: false,
    importTeam: false,
    importSingle: false
  });
  
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [currentConfig, setCurrentConfig] = useState<PokemonConfig | null>(null);
  const [exportText, setExportText] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [pokeResult, moveResult] = await Promise.all([
          pokemonRepository.getPokemonListByFormat(format),
          pokemonRepository.getAllMoves()
        ]);
        setPokemonList(pokeResult);
        setMoveList(moveResult);
      } catch (error) {
        console.error('Failed to fetch initial data:', error);
      }
    };
    fetchData();
  }, [format]);

  useEffect(() => {
    const loadTeam = async () => {
      if (!id || teamsLoading) return;
      try {
        setLoading(true);
        const fetchedTeam = await getTeam(id);
        if (fetchedTeam) {
          setTeam(fetchedTeam);
        } else {
          setError('Team not found');
        }
      } catch (err) {
        setError('Failed to load team');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadTeam();
  }, [id, getTeam, teamsLoading]);

  // Another tab may save the same team: this page shows that, and builds every save on what is stored
  // now. A team deleted there stays on screen, and the next save brings it back.
  const followStore = useCallback(async () => {
    const stored = id ? await getTeam(id) : null;
    if (stored) setTeam(stored);
  }, [id, getTeam]);
  useStorageChange(TEAMS_KEY, followStore);

  const saveTeam = useCallback(async (edit: (members: TeamMember[]) => PokemonConfig[], newName?: string) => {
    if (!team) return;
    await updateTeam(team.id, ({ name, members } = team) => ({ name: newName ?? name, members: edit(members) }));
    setTeam(await getTeam(team.id));
  }, [team, getTeam, updateTeam]);

  const handleAddPokemonClick = async (p: PokemonBaseStats) => {
    let abilityNames: string[] = [];
    try {
      abilityNames = await pokemonRepository.getPokemonAbilities(p.id);
    } catch (e) {
      console.error('Failed to fetch abilities:', e);
    }

    const initialConfig: PokemonConfig = {
      selectedId: p.id,
      type1: p.type1,
      type2: p.type2,
      baseHp: p.baseHp,
      baseAtk: p.baseAttack,
      baseDef: p.baseDefense,
      baseSpa: p.baseSpAtk,
      baseSpd: p.baseSpDef,
      baseSpe: p.baseSpeed,
      spHp: 0, spAtk: 0, spDef: 0, spSpa: 0, spSpd: 0, spSpe: 0,
      nature: 'Hardy',
      moves: [null, null, null, null],
      activeMoveIndex: 0,
      abilities: abilityNames,
      activeAbility: abilityNames[0] || null,
      item: null,
      hpPercent: 100,
      isTypeOverridden: false,
    };
    
    setEditingMember(null);
    setCurrentConfig(initialConfig);
    modals.openModal('editor');
  };

  const handleEditPokemonClick = useCallback((index: number) => {
    if (!team) return;
    setEditingMember(team.members[index]);
    setCurrentConfig(team.members[index].configuration);
    modals.openModal('editor');
  }, [team, modals]);

  /** Whether it was saved: if not, the editor stays open. */
  const handleSaveMember = async (config: PokemonConfig): Promise<boolean> => {
    if (!team) return false;
    try {
      const saved = await saveMember(team, editingMember, config);
      if (saved) setTeam(await getTeam(team.id));
      return saved;
    } catch (err) {
      console.error('Failed to save team member:', err);
      return false;
    }
  };

  const handleRenameTeam = async (newName: string) => {
    try {
      await saveTeam((members) => members.map((m) => m.configuration), newName);
    } catch (err) {
      console.error('Failed to rename team:', err);
    }
  };

  const handleExportIndividual = useCallback((index: number) => {
    if (!team) return;
    const member = team.members[index];
    const speciesName = pokemonList.find(p => p.id === member.configuration.selectedId)?.nameEn || 'Unknown';
    const text = formatShowdownSet(member.configuration, speciesName);
    setExportText(text);
    modals.openModal('exportSingle');
  }, [team, pokemonList, modals]);

  const handleRemovePokemon = useCallback(async (orderToRemove: number) => {
    if (!team) return;

    if (window.confirm('Remove this Pokémon from the team?')) {
      try {
        const removed = team.members.find((m) => m.order === orderToRemove)?.id;
        await saveTeam((members) => members.filter((m) => m.id !== removed).map((m) => m.configuration));
      } catch (err) {
        console.error('Failed to remove Pokémon:', err);
      }
    }
  }, [team, saveTeam]);

  const handleImportTeamShowdown = async (sets: ParsedShowdownSet[]) => {
    if (!team) return;

    const { members: newMembers, corrections, errors } = await resolveSets(sets.slice(0, 6), dex());

    if (errors.length > 0) {
      alert(`The following terms could not be recognized:\n${errors.map((e) => `${KIND_LABEL[e.kind]}: ${e.value}`).join('\n')}`);
    }

    if (newMembers.length === 0) {
      alert('Could not find any Pokémon from the import text in our database.');
      return;
    }

    if (window.confirm(`Found ${newMembers.length} Pokémon. This will OVERWRITE your current team. Proceed?`)) {
      try {
        await saveTeam(() => newMembers);
      } catch (err) {
        console.error('Failed to import team:', err);
      }

      if (corrections.length > 0) {
        window.dispatchEvent(new CustomEvent('showdown-imported', { detail: { side: 'team', corrections } }));
      }
    }
  };

  const handleImportSingleShowdown = async (set: ParsedShowdownSet) => {
    if (!team) return;

    const result = await resolveSet(set, dex());

    // Single-set import aborts on the first failure, in the order set resolution
    // reports them: species, ability, item, nature, then moves.
    if (!result.ok || result.errors.length > 0) {
      const { kind, value } = result.errors[0];
      alert(`Could not find ${KIND_LABEL[kind]} matching "${value}"`);
      return;
    }
    const { resolved, corrections } = result;

    const newConfig = toConfig(set, resolved);
    try {
      await saveTeam((members) => [...members.map((m) => m.configuration), newConfig]);
    } catch (err) {
      console.error('Failed to add Pokémon via Showdown:', err);
    }

    if (corrections.length > 0) {
      window.dispatchEvent(new CustomEvent('showdown-imported', { detail: { side: 'single', corrections } }));
    }

    return corrections;
  };

  return {
    team,
    loading,
    error: error ?? teamsError,
    pokemonList,
    moveList,
    modals,
    currentConfig,
    exportText,
    handleAddPokemonClick,
    handleEditPokemonClick,
    handleSaveMember,
    handleRenameTeam,
    handleExportIndividual,
    handleRemovePokemon,
    handleImportTeamShowdown,
    handleImportSingleShowdown
  };
}
