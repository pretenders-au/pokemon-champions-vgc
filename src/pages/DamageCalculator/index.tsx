import React, { useReducer, useMemo, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DamageCalculatorTemplate from '@/components/templates/DamageCalculatorTemplate';
import ResultsPanel, { DamageResult } from '@/components/organisms/ResultsPanel';
import { calculateHP, calculateStat, calculateSmogonDamage, mapToSmogonPokemon, mapToSmogonField, mapToSmogonMove, getMovePowerModifier } from '@/features/damage-calculator/utils/damage-calc';
import { usePokemonList, useMoveList } from '@/features/pokemon/hooks/useDex';
import { fetchTypeEfficacy, calculateEffectiveness, TypeEfficacyMap } from '@/features/pokemon/utils/type-effectiveness';
import { TYPE_IDS, REVERSE_TYPE_IDS } from '@/features/pokemon/utils/pokemon-types';
import { POKEMON_PRESETS, PokemonPreset } from '@/features/pokemon/utils/pokemon-presets';
import { getNatureFromStats } from '@/features/pokemon/utils/pokemon-natures';
import { ParsedShowdownSet } from '@/features/pokemon/utils/showdown-parser';
import { AEGISLASH_ID } from '@/features/pokemon/hooks/usePokemonEditor';

import { useFormat } from '@/features/formats/FormatContext';
import { useCalculatorState, SideState } from '@/features/damage-calculator/hooks/useCalculatorState';
import { useCalculatorActions } from '@/features/damage-calculator/hooks/useCalculatorActions';
import { useDamageCalc } from '@/features/damage-calculator/hooks/useDamageCalc';
import SidePanel from '@/features/damage-calculator/components/SidePanel';
import { ResultSummary } from '@/features/damage-calculator/components/ResultSummary';
import { LazyView, ScanTeamModal } from '@/components/templates/LazyView';
import OneTapCaptureToggle from '@/features/scan/OneTapCaptureToggle';
import { useBattleRoster } from '@/features/scan/useBattleRoster';
import OpponentRosterChips from '@/features/scan/OpponentRosterChips';
import MyTeamChips from '@/features/scan/MyTeamChips';
import { useMyTeam } from '@/features/scan/useMyTeam';
import { SAVED_BUILDS_KEY, loadSavedBuild, saveBuild, clearBuild, changedElsewhere, type SavedBuild } from '@/features/damage-calculator/utils/build-store';
import type { Spread } from '@/features/damage-calculator/utils/common-spreads';
import { useTeams } from '@/features/teams/hooks/useTeams';
import { resolveSets, KIND_LABEL } from '@/features/pokemon/utils/showdown-import';
import { appDex } from '@/features/pokemon/utils/appDex';
import { useToast } from '@/hooks/useToast';
import { useStorageChange } from '@/hooks/useStorageChange';
import { ToastNotification } from '@/components/atoms/ToastNotification';
import { useViewportMode } from '@/hooks/useViewportMode';
import { ArenaCalculator } from '@/features/damage-calculator/components/mobile/ArenaCalculator';
import { ArenaCalculatorLandscape } from '@/features/damage-calculator/components/mobile/ArenaCalculatorLandscape';

const speciesNameOf = (side: SideState, list: { id: number; nameEn: string }[]) =>
  list.find((p) => p.id === side.selectedId)?.nameEn ?? null;
const buildOf = (side: SideState): SavedBuild => ({
  nature: side.nature, ability: side.activeAbility, item: side.item,
  sp: { hp: side.spHp, atk: side.spAtk, def: side.spDef, spa: side.spSpa, spd: side.spSpd, spe: side.spSpe },
});
const isDefaultBuild = (side: SideState) =>
  side.spHp === 0 && side.spAtk === 0 && side.spDef === 0 && side.spSpa === 0 && side.spSpd === 0 && side.spSpe === 0
  && side.nature === 'Hardy' && side.item == null && side.activeAbility === (side.abilities[0] ?? null);

export interface OverlayDefender { id: number; hpPercent: number | null; seq: number }
interface DamageCalculatorPageProps {
  /** Overlay mode: defender to load (re-applied whenever seq changes). */
  overlayDefender?: OverlayDefender | null;
  /** Overlay mode: told which defender is loaded, for the strip to mark. Has to be stable. */
  onDefenderChange?: (id: number | null) => void;
  /** Hosted in the floating overlay: hides the in-app scan-page entry points. */
  overlayHosted?: boolean;
}

const DamageCalculatorPage: React.FC<DamageCalculatorPageProps> = ({ overlayDefender, onDefenderChange, overlayHosted }) => {
  const navigate = useNavigate();
  const { state, dispatch } = useCalculatorState();
  const { format } = useFormat();
  const pokemonList = usePokemonList(format);
  const moveList = useMoveList();
  const [efficacyMap, setEfficacyMap] = useState<TypeEfficacyMap>({});
  const [isScanModalOpen, setIsScanModalOpen] = useState<boolean>(); // undefined until first opened: not fetched yet
  const { teams, createTeam } = useTeams();
  const actions = useCalculatorActions(dispatch, pokemonList, moveList);
  const { toast } = useToast();
  const mode = useViewportMode();
  const isMobile = mode !== 'desktop';
  const { roster: battleRoster, battleId, confirmRoster, clearRoster } = useBattleRoster();
  const pokemonById = useMemo(() => new Map(pokemonList.map((p) => [p.id, p])), [pokemonList]);
  const { team: myTeam, selectTeam, clearTeam } = useMyTeam(teams);
  const myTeamIds = useMemo(
    () => (myTeam ? myTeam.members.map((m) => m.configuration.selectedId).filter((n): n is number => n != null) : null),
    [myTeam],
  );

  // Type efficacy is not format-scoped and not a dex table, so it keeps its own load.
  useEffect(() => {
    let cancelled = false;
    fetchTypeEfficacy()
      .then((m) => { if (!cancelled) setEfficacyMap(m); })
      .catch((e) => console.error('Failed to fetch type efficacy:', e));
    return () => { cancelled = true; };
  }, []);

  const { p1MaxHp, p2MaxHp, p1Results, p2Results } = useDamageCalc(state, pokemonList, efficacyMap);

  const handleLoadDefender = async (pokemonId: number, opts?: { hpPercent?: number | null }) => {
    const p = pokemonList.find((p) => p.id === pokemonId);
    if (!p) return;
    await actions.handleSelectPokemon('p2', p);
    if (opts?.hpPercent != null) dispatch({ type: 'SET_HP_PERCENT', payload: { side: 'p2', val: opts.hpPercent } });
    const build = loadSavedBuild(p.nameEn);
    if (build) dispatch({ type: 'APPLY_SAVED_BUILD', payload: { side: 'p2', build } });
    dispatch({ type: 'SET_SCAN_LOADED', payload: { side: 'p2', val: true } });
  };

  const handleLoadAttacker = async (pokemonId: number, opts?: { hpPercent?: number | null }) => {
    const p = pokemonList.find((p) => p.id === pokemonId);
    if (!p) return;
    await actions.handleSelectPokemon('p1', p);
    if (opts?.hpPercent != null) dispatch({ type: 'SET_HP_PERCENT', payload: { side: 'p1', val: opts.hpPercent } });
    const build = loadSavedBuild(p.nameEn);
    if (build) dispatch({ type: 'APPLY_SAVED_BUILD', payload: { side: 'p1', build } });
    dispatch({ type: 'SET_SCAN_LOADED', payload: { side: 'p1', val: true } });
  };

  // Confirming an opponent team starts a new battle.
  useEffect(() => { dispatch({ type: 'START_BATTLE', payload: battleId }); }, [battleId, dispatch]);

  // Each side as last seen here. What the page opens with is saved already, and the floating window may have saved newer ones.
  const seen = useRef(state);

  // The floating window or the app may have saved or reset the build of a Pokémon that is loaded here.
  const [savedElsewhere, onSavedElsewhere] = useReducer((n: number) => n + 1, 0);
  useStorageChange(SAVED_BUILDS_KEY, onSavedElsewhere);
  useEffect(() => {
    for (const side of ['p2', 'p1'] as const) {
      const species = state[side].loadedFromScan ? speciesNameOf(state[side], pokemonList) : null;
      if (!species || !changedElsewhere(species)) continue;
      const build = loadSavedBuild(species);
      dispatch(build ? { type: 'APPLY_SAVED_BUILD', payload: { side, build } } : { type: 'RESET_BUILD', payload: { side } });
      seen.current = { ...seen.current, [side]: state[side] }; // what it replaces must not be saved over it
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedElsewhere, pokemonList.length]);

  // Overlay scan result: (re)apply the detected defender + HP once data is up.
  useEffect(() => {
    if (!overlayDefender || pokemonList.length === 0) return;
    dispatch({ type: 'SET_DIRECTION', payload: 'p1' });
    void handleLoadDefender(overlayDefender.id, { hpPercent: overlayDefender.hpPercent });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlayDefender?.seq, pokemonList.length]);

  useEffect(() => { onDefenderChange?.(state.p2.selectedId); }, [onDefenderChange, state.p2.selectedId]);

  const persistIfScanLoaded = (key: 'p1' | 'p2') => {
    const side = state[key];
    const before = seen.current[key];
    seen.current = { ...seen.current, [key]: side };
    const species = side !== before && side.loadedFromScan ? speciesNameOf(side, pokemonList) : null;
    if (!species) return;
    const build = isDefaultBuild(side) ? null : buildOf(side);
    // One that has just Mega Evolved, or gone back, may have a build saved for that form. Another window's newer one is
    // shown instead; if nothing was set here, an older one stays as it is until something is changed.
    if (side.selectedId !== before.selectedId) {
      const newer = changedElsewhere(species) ? loadSavedBuild(species) : null;
      if (newer) dispatch({ type: 'APPLY_SAVED_BUILD', payload: { side: key, build: newer } });
      if (newer || !build) return;
    }
    saveBuild(species, build);
  };
  useEffect(() => { persistIfScanLoaded('p1'); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.p1.loadedFromScan, state.p1.abilities, state.p1.nature, state.p1.item, state.p1.activeAbility,
     state.p1.spHp, state.p1.spAtk, state.p1.spDef, state.p1.spSpa, state.p1.spSpd, state.p1.spSpe]);
  useEffect(() => { persistIfScanLoaded('p2'); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.p2.loadedFromScan, state.p2.abilities, state.p2.nature, state.p2.item, state.p2.activeAbility,
     state.p2.spHp, state.p2.spAtk, state.p2.spDef, state.p2.spSpa, state.p2.spSpd, state.p2.spSpe]);

  const rosterChips = battleRoster && battleRoster.length > 0 ? (
    <OpponentRosterChips
      roster={battleRoster}
      byId={pokemonById}
      activeId={state.p2.selectedId}
      onPick={(id) => void handleLoadDefender(id)}
      onClear={clearRoster}
    />
  ) : null;

  const myTeamChips = (
    <MyTeamChips
      teams={teams}
      team={myTeam}
      byId={pokemonById}
      activeId={state.p1.selectedId}
      onSelectTeam={selectTeam}
      onPick={(member) => void actions.handleLoadConfig('p1', member.configuration)}
      onClear={clearTeam}
    />
  );

  const handleApplySpread = (side: 'p1' | 'p2', spread: Spread) =>
    dispatch({ type: 'APPLY_SPREAD', payload: { side, sp: spread.sp, nature: spread.nature } });
  const handleResetBuild = (side: 'p1' | 'p2') => {
    const species = state[side].loadedFromScan ? speciesNameOf(state[side], pokemonList) : null;
    if (species) clearBuild(species);
    dispatch({ type: 'RESET_BUILD', payload: { side } });
  };

  const handleSaveOppTeam = async (sets: ParsedShowdownSet[]) => {
    const { members: newMembers, corrections, errors } = await resolveSets(sets.slice(0, 6), appDex(pokemonList, moveList));

    if (errors.length > 0) {
      alert(`The following terms could not be recognized:\n${errors.map((e) => `${KIND_LABEL[e.kind]}: ${e.value}`).join('\n')}`);
    }

    if (newMembers.length === 0) {
      alert('Could not find any Pokémon from the scanned team in our database.');
      return;
    }

    const teamName = sets[0].species + "'s Team";
    await createTeam(teamName, newMembers);

    if (corrections.length > 0) {
      window.dispatchEvent(new CustomEvent('showdown-imported', { detail: { side: 'opponent-scan', corrections } }));
    }
  };

  const MobileCalc = mode === 'arena-landscape' ? ArenaCalculatorLandscape : ArenaCalculator;

  // The mobile and desktop branches below render the same modal, so it is built once here
  // — the host cannot drift between the two paths.
  const scanModal = isScanModalOpen !== undefined && (
    <LazyView>
      <ScanTeamModal
        isOpen={isScanModalOpen}
        onClose={() => setIsScanModalOpen(false)}
        pokemonList={pokemonList}
        host={{
          kind: 'calc',
          onLoadDefender: handleLoadDefender,
          onLoadAttacker: handleLoadAttacker,
          onSaveTeam: handleSaveOppTeam,
          onConfirmRoster: confirmRoster,
          battleRoster,
          myTeamIds,
        }}
      />
    </LazyView>
  );

  if (isMobile) {
    return (
      <>
        <MobileCalc
          state={state}
          dispatch={dispatch}
          pokemonList={pokemonList}
          moveList={moveList}
          p1Results={p1Results}
          p2Results={p2Results}
          p1MaxHp={p1MaxHp}
          p2MaxHp={p2MaxHp}
          actions={actions}
          onApplySpread={handleApplySpread}
          onResetBuild={handleResetBuild}
          onOpenScan={overlayHosted ? undefined : () => navigate('/scan')}
          defenderExtra={rosterChips}
          attackerExtra={myTeamChips}
        />
        {scanModal}
        <ToastNotification message={toast} />
      </>
    );
  }

  return (
    <>
    <DamageCalculatorTemplate
      activeWeather={state.weather}
      onWeatherChange={(w) => dispatch({ type: 'SET_WEATHER', payload: w })}
      activeTerrain={state.terrain}
      onTerrainChange={(t) => dispatch({ type: 'SET_TERRAIN', payload: t })}
      isGravity={state.isGravity}
      onToggleGravity={() => dispatch({ type: 'TOGGLE_GRAVITY' })}
      isSpreadTarget={state.isSpreadTarget}
      onSpreadTargetChange={(isSpread) => dispatch({ type: 'SET_SPREAD_TARGET', payload: isSpread })}
      isFairyAura={state.isFairyAura}
      isDarkAura={state.isDarkAura}
      isAuraBreak={state.isAuraBreak}
      onToggleFieldAura={(aura) => dispatch({ type: 'TOGGLE_FIELD_AURA', payload: aura })}
      resultsPanel={
        <ResultSummary 
          state={state} 
          dispatch={dispatch} 
          p1Results={p1Results} 
          p2Results={p2Results} 
          p1MaxHp={p1MaxHp} 
          p2MaxHp={p2MaxHp} 
        />
      }
      attackerPanel={
        <SidePanel
          side="p1"
          state={state}
          dispatch={dispatch}
          pokemonList={pokemonList}
          moveList={moveList}
          onApplySpread={(spread) => handleApplySpread('p1', spread)}
          onResetBuild={() => handleResetBuild('p1')}
          extra={myTeamChips}
        />
      }
      defenderPanel={
        <div className="space-y-3">
          <div className="flex justify-end gap-2">
            <OneTapCaptureToggle />
            <button
              onClick={() => setIsScanModalOpen(true)}
              className="px-4 py-2 rounded bg-inset text-ink-1 border border-line-2 text-sm font-semibold hover:bg-raise transition-colors"
            >
              Scan opponent
            </button>
          </div>
          <SidePanel
            side="p2"
            state={state}
            dispatch={dispatch}
            pokemonList={pokemonList}
            moveList={moveList}
            onApplySpread={(spread) => handleApplySpread('p2', spread)}
            onResetBuild={() => handleResetBuild('p2')}
            extra={rosterChips}
          />
        </div>
      }
    />
    {scanModal}
    <ToastNotification message={toast} />
    </>
  );
};

export default DamageCalculatorPage;
