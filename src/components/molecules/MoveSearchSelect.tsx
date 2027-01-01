import React, { useState } from 'react';
import SearchMenu from '@/components/molecules/SearchMenu';

export interface MoveData {
  id: number;
  identifier: string;
  nameEn: string;
  nameJa: string | null;
  nameZh: string | null;
  typeId: number;
  damageClassId: number; // 2: Physical, 3: Special
  power: number | null;
  accuracy: number | null;
  pp: number | null;
  priority: number | null;
}

interface MoveSearchSelectProps {
  label: string;
  moveList: MoveData[];
  onSelect: (move: MoveData) => void;
}

const matches = (m: MoveData, term: string) =>
  m.nameEn.toLowerCase().includes(term) || !!m.nameZh?.includes(term);

const MoveSearchSelect: React.FC<MoveSearchSelectProps> = ({ label, moveList, onSelect }) => {
  const [searchTerm, setSearchTerm] = useState('');

  return (
    <div className="relative">
      <label className="text-[10px] font-black text-ink-3 uppercase tracking-widest mb-1 block">
        {label}
      </label>
      <SearchMenu
        text={searchTerm}
        onTextChange={setSearchTerm}
        placeholder="Search Move..."
        inputClassName="px-2 py-1.5 rounded font-bold text-ink-1 outline-none transition-colors"
        list={moveList}
        matches={matches}
        limit={15}
        onSelect={(m) => {
          onSelect(m);
          setSearchTerm(m.nameEn);
        }}
        rowKey={(m) => m.id}
        renderRow={(m, isActive) => (
          <div className="flex-1 flex items-center justify-between">
            <div className="flex flex-col">
              <span className={`text-sm font-bold ${isActive ? 'text-accent' : 'text-ink-1'}`}>{m.nameEn}</span>
              {m.nameZh && <span className={`text-[10px] font-medium ${isActive ? 'text-accent' : 'text-ink-3'}`}>{m.nameZh}</span>}
              <span className={`text-[10px] uppercase font-black ${isActive ? 'text-accent' : 'text-ink-4'}`}>{m.damageClassId === 2 ? 'Physical' : 'Special'}</span>
            </div>
            <span className={`text-xs font-bold ${isActive ? 'text-accent' : 'text-ink-4'}`}>Pwr: {m.power || '--'}</span>
          </div>
        )}
      />
    </div>
  );
};

export default MoveSearchSelect;
