import { useMemo } from 'react';
import type { Pokemon } from '@smogon/calc';
import { SideState, CalcState } from '@/features/damage-calculator/hooks/useCalculatorState';
import { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { TYPE_IDS } from '@/features/pokemon/utils/pokemon-types';
import { calculateSmogonDamage, mapToSmogonPokemon, mapToSmogonField, mapToSmogonMove, getMovePowerModifier, flattenDamage, isCalculable } from '@/features/damage-calculator/utils/damage-calc';
import { AEGISLASH_ID } from '@/features/pokemon/hooks/usePokemonEditor';
import { DamageResult } from '@/components/organisms/ResultsPanel';

/** One side as the damage engine has it. `base` is its row in the dex. */
export const sidePokemon = (base: PokemonBaseStats, side: SideState) => {
  const name = base.id === AEGISLASH_ID && side.form ? `${base.nameEn} (${side.form})` : base.nameEn;
  return mapToSmogonPokemon(side, name, base.type1, base.type2, base.weightKg);
};

export const battleField = (state: CalcState, attacker: SideState, defender: SideState) =>
  mapToSmogonField(
    state.weather, state.isSpreadTarget, state.isFairyAura, state.isDarkAura,
    state.isAuraBreak, state.terrain, state.isGravity, attacker, defender,
  );

/** The move in slot `index`, as its side has it set. */
export const sideMove = (side: SideState, index: number, isSpreadTarget: boolean, isCrit = side.movesForceCrit[index]) => {
  const { nameEn } = side.moves[index]!;
  return mapToSmogonMove(nameEn, isCrit, side.movesHits[index], getMovePowerModifier(nameEn, side), isSpreadTarget);
};

/** The lowest and highest roll, in HP and in percent of all the defender's HP. */
export const damageRange = ({ damage }: ReturnType<typeof calculateSmogonDamage>, defender: Pokemon) => {
  const rolls = flattenDamage(Array.isArray(damage) ? damage : [damage || 0]);
  const minDamage = rolls[0];
  const maxDamage = rolls[rolls.length - 1];
  const percent = (hp: number) => Math.floor((hp * 1000) / defender.maxHP()) / 10 || 0;
  return { minDamage, maxDamage, minPercent: percent(minDamage), maxPercent: percent(maxDamage) };
};

export function useDamageCalc(state: CalcState, pokemonList: PokemonBaseStats[]) {
  const computeResults = (attacker: SideState, defender: SideState): (DamageResult | null)[] => {
    const atkBase = pokemonList.find(p => p.id === attacker.selectedId);
    const defBase = pokemonList.find(p => p.id === defender.selectedId);

    if (!atkBase || !defBase) return [null, null, null, null];

    const attackerPokemon = sidePokemon(atkBase, attacker);
    const defenderPokemon = sidePokemon(defBase, defender);
    const field = battleField(state, attacker, defender);

    return attacker.moves.map((moveData, moveIdx) => {
      if (!moveData || !isCalculable(moveData.nameEn)) return null;

      const result = calculateSmogonDamage(attackerPokemon, defenderPokemon, sideMove(attacker, moveIdx, state.isSpreadTarget), field);
      const range = damageRange(result, defenderPokemon);

      const moveType = TYPE_IDS[result.move.type.toLowerCase()] || moveData.typeId;
      const { type1, type2 } = attacker.isTypeOverridden ? attacker : atkBase;
      const isStab = [type1, type2].some((type) => type && TYPE_IDS[type.toLowerCase()] === moveType);

      const triggeredAbilities: string[] = [];
      let koChanceText = 'Survival';

      if (range.maxDamage !== 0) {
        try {
          const descStr = result.desc();
          for (const { ability } of [result.attacker, result.defender]) {
            if (ability && descStr.includes(ability)) triggeredAbilities.push(ability);
          }
          koChanceText = result.kochance().text || koChanceText;
        } catch (e) {}
      }

      return {
        ...range,
        moveName: moveData.nameEn,
        moveNameZh: moveData.nameZh,
        moveType,
        originalType: moveData.typeId,
        isStab, triggeredAbilities, koChanceText
      };
    });
  };

  const field = [state.weather, state.terrain, state.isGravity, state.isSpreadTarget, state.isFairyAura, state.isDarkAura, state.isAuraBreak];
  const p1Results = useMemo(() => computeResults(state.p1, state.p2), [state.p1, state.p2, pokemonList, ...field]);
  const p2Results = useMemo(() => computeResults(state.p2, state.p1), [state.p2, state.p1, pokemonList, ...field]);

  return { p1Results, p2Results };
}
