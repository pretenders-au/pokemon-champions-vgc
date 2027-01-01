import React, { useState, useEffect, useMemo } from 'react';
import { pokemonRepository } from '@/db/repositories/pokemon.repo';
import SpeedTierTemplate from '@/components/templates/SpeedTierTemplate';
import TierSection from '@/components/organisms/TierSection';
import PokemonDetailModal, { FullPokemonDetail } from '@/components/organisms/PokemonDetailModal';
import { useFormat } from '@/features/formats/FormatContext';
import { useViewportMode } from '@/hooks/useViewportMode';
import { ArenaSpeedTiers } from './ArenaSpeedTiers';
import { ArenaSpeedTiersLandscape } from './ArenaSpeedTiersLandscape';

export interface PokemonWithSpeeds {
  id: number;
  name: string;
  nameZh: string | null;
  baseSpeed: number;
  maxPlus: number;
  maxNeutral: number;
  uninvested: number;
  minMinus: number;
}

const SpeedTierPage: React.FC = () => {
  const { format } = useFormat();
  const [pokemonData, setPokemonData] = useState<PokemonWithSpeeds[]>([]);
  const [selectedPokemonId, setSelectedPokemonId] = useState<number | null>(null);
  const [detailedPokemon, setDetailedPokemon] = useState<FullPokemonDetail | null>(null);
  const [otherForms, setOtherForms] = useState<{ id: number; name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const mode = useViewportMode();
  const isMobile = mode === 'arena';

  const handleSelectPokemon = (id: number) => {
    setSelectedPokemonId(id);
  };

  const handleCloseModal = () => {
    setSelectedPokemonId(null);
    setDetailedPokemon(null);
    setOtherForms([]);
  };

  useEffect(() => {
    const fetchDetails = async () => {
      if (!selectedPokemonId) return;

      try {
        const details = await pokemonRepository.getPokemonById(selectedPokemonId);

        if (details) {
          setDetailedPokemon(details);
          setOtherForms(await pokemonRepository.getForms(details.identifier));
        }
      } catch (error) {
        console.error('Error fetching pokemon details:', error);
      }
    };

    fetchDetails();
  }, [selectedPokemonId]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        setPokemonData(await pokemonRepository.getSpeedTiers(format));
      } catch (error) {
        console.error('Error fetching speed tiers:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [format]);

  const groupedPokemon = useMemo(() => {
    const groups: Record<number, PokemonWithSpeeds[]> = {};

    pokemonData.forEach((p) => {
      if (!groups[p.baseSpeed]) {
        groups[p.baseSpeed] = [];
      }
      groups[p.baseSpeed].push(p);
    });

    return Object.entries(groups)
      .sort(([a], [b]) => Number(b) - Number(a)) // Sort base speed descending
      .map(([baseSpeed, pokemon]) => ({
        baseSpeed: Number(baseSpeed),
        pokemon,
      }));
  }, [pokemonData]);

  if (mode === 'arena-landscape') {
    return (
      <ArenaSpeedTiersLandscape
        groups={groupedPokemon.map(g => ({ baseSpeed: g.baseSpeed, pokemon: g.pokemon }))}
        isLoading={isLoading}
        format={format}
      />
    );
  }

  if (isMobile) {
    return (
      <ArenaSpeedTiers
        groups={groupedPokemon.map(g => ({ baseSpeed: g.baseSpeed, pokemon: g.pokemon }))}
        isLoading={isLoading}
        onSelect={handleSelectPokemon}
        detail={detailedPokemon}
        otherForms={otherForms}
        onCloseDetail={handleCloseModal}
        onFormSelect={handleSelectPokemon}
      />
    );
  }

  return (
    <SpeedTierTemplate
      title={`${format} Speed Tiers`}
      isLoading={isLoading}
      isEmpty={groupedPokemon.length === 0}
      emptyMessage={`No speed data found for ${format}.`}
    >
      {groupedPokemon.map((group) => (
        <TierSection 
          key={group.baseSpeed} 
          baseSpeed={group.baseSpeed} 
          pokemon={group.pokemon} 
          onSelectPokemon={handleSelectPokemon}
        />
      ))}

      {detailedPokemon && (
        <PokemonDetailModal 
          pokemon={detailedPokemon} 
          otherForms={otherForms} 
          onClose={handleCloseModal}
          onFormSelect={handleSelectPokemon}
        />
      )}
    </SpeedTierTemplate>
  );
};

export default SpeedTierPage;
