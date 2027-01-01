import React, { useState } from 'react';
import Modal from '@/components/atoms/Modal';
import { formatShowdownTeam } from '@/features/pokemon/utils/showdown-formatter';
import type { TeamWithMembers } from '@/db/repositories/team.repo';
import { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';

interface TeamExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  team: TeamWithMembers;
  pokemonList: PokemonBaseStats[];
}

const TeamExportModal: React.FC<TeamExportModalProps> = ({ isOpen, onClose, team, pokemonList }) => {
  const [copied, setCopied] = useState(false);
  const showdownText = formatShowdownTeam(team.members.map((m) => ({
    configuration: m.configuration,
    speciesName: pokemonList.find((p) => p.id === m.configuration.selectedId)?.nameEn || 'Unknown',
  })));

  const handleCopy = () => {
    navigator.clipboard.writeText(showdownText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Export ${team.name}`} maxWidth="max-w-xl">
      <div className="space-y-4">
        <textarea
          readOnly
          value={showdownText}
          className="w-full h-96 p-4 font-mono bg-inset border border-line-2 text-ink-1 rounded-lg text-xs"
        />
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-ink-3 hover:bg-raise rounded-lg"
          >
            Close
          </button>
          <button
            onClick={handleCopy}
            className={`px-4 py-2 rounded-lg font-bold transition-colors ${
              copied ? 'bg-safe-soft text-safe' : 'bg-accent text-accent-ink hover:bg-accent-hover'
            }`}
          >
            {copied ? 'Copied!' : 'Copy to Clipboard'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default TeamExportModal;
