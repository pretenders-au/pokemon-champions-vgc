import { getNatureFromStats } from '@/features/pokemon/utils/pokemon-natures';
import { useMemo } from 'react';
import type { CalcState, SideState } from './useCalculatorState';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { calculateSmogonDamage } from '../utils/damage-calc';
import { battleField, damageRange, sideMove, sidePokemon } from './useDamageCalc';

export interface ScenarioRange { minPercent: number; maxPercent: number; koChanceText?: string }
export interface DamageScenarios { crit: ScenarioRange | null; maxBulk: ScenarioRange | null; noSp: ScenarioRange | null }

const NULL_SCENARIOS: DamageScenarios = { crit: null, maxBulk: null, noSp: null };
const SP_ZERO = { spHp: 0, spAtk: 0, spDef: 0, spSpa: 0, spSpd: 0, spSpe: 0 };

/**
 * useDamageScenarios — three what-if calcs for the ACTIVE move only:
 * crit, defender at max bulk (32 HP / 32 defending stat, +nature), defender
 * uninvested. ~3 sub-ms @smogon/calc calls, memoized like useDamageCalc.
 * Only mounted by the landscape calculator, so other layouts pay nothing.
 */
export function useDamageScenarios(
  state: CalcState,
  pokemonList: PokemonBaseStats[],
  dir: 'p1' | 'p2',
): DamageScenarios {
  return useMemo(() => {
    const attacker = state[dir];
    const defender = state[dir === 'p1' ? 'p2' : 'p1'];
    const atkBase = pokemonList.find((p) => p.id === attacker.selectedId);
    const defBase = pokemonList.find((p) => p.id === defender.selectedId);
    const moveData = attacker.moves[attacker.activeMoveIndex];
    if (!atkBase || !defBase || !moveData) return NULL_SCENARIOS;

    try {
      const field = battleField(state, attacker, defender);
      const atkMon = sidePokemon(atkBase, attacker);
      const idx = attacker.activeMoveIndex;
      const baseMove = sideMove(attacker, idx, state.isSpreadTarget);
      const critMove = sideMove(attacker, idx, state.isSpreadTarget, true);

      const run = (defSide: SideState, move = baseMove): ScenarioRange => {
        const defMon = sidePokemon(defBase, defSide);
        const result = calculateSmogonDamage(atkMon, defMon, move, field);
        const { minPercent, maxPercent } = damageRange(result, defMon);
        let koChanceText: string | undefined;
        try { koChanceText = result.kochance().text || undefined; } catch { /* ignore */ }
        return { minPercent, maxPercent, koChanceText };
      };

      // Psyshock/Psystrike/Secret Sword are Special but damage against Def —
      // prefer the move's overrideDefensiveStat over its category.
      const defStat = critMove.overrideDefensiveStat
        ?? (critMove.category === 'Physical' ? 'def' : 'spd');
      const investsDef = defStat === 'def';
      const maxBulkSide = {
        ...defender,
        spHp: 32,
        ...(investsDef ? { spDef: 32 } : { spSpd: 32 }),
        nature: getNatureFromStats(investsDef ? 'def' : 'spd', 'atk'),
      } as SideState;
      const noSpSide = { ...defender, ...SP_ZERO, nature: 'Hardy' } as SideState;

      return {
        crit: run(defender, critMove),
        maxBulk: run(maxBulkSide),
        noSp: run(noSpSide),
      };
    } catch {
      return NULL_SCENARIOS;
    }
  }, [state, pokemonList, dir]);
}
