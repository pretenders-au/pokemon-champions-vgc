import React, { useState } from 'react';
import { Generations } from '@smogon/calc';
import ItemImage from '@/components/atoms/ItemImage';
import SearchMenu from '@/components/molecules/SearchMenu';

// Extract all valid items for Generation 9
const gen = Generations.get(9);
const allItems = Array.from(gen.items).map(item => item.name).sort();
const popularItems = ['Choice Band', 'Choice Specs', 'Choice Scarf', 'Life Orb', 'Assault Vest', 'Focus Sash', 'Leftovers', 'Sitrus Berry', 'Booster Energy'];

const matches = (name: string, term: string) => name.toLowerCase().includes(term);

interface ItemSearchSelectProps {
  /** Shown above the box, next to the button that clears it. Neither is there without it. */
  label?: string;
  selectedItem: string | null;
  onSelect: (item: string | null) => void;
}

const ItemSearchSelect: React.FC<ItemSearchSelectProps> = ({ label, selectedItem, onSelect }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const select = (item: string | null) => {
    onSelect(item);
    setSearchTerm('');
  };

  return (
    <div className="relative">
      {label && (
        <div className="flex justify-between items-end mb-1 min-h-[16px]">
          <label className="text-[10px] font-black text-ink-4 uppercase tracking-widest px-0.5">
            {label}
          </label>
          {selectedItem && (
            <button
              type="button"
              className="text-[10px] font-black text-danger hover:text-danger uppercase tracking-widest px-0.5"
              onClick={() => select(null)}
            >
              Clear
            </button>
          )}
        </div>
      )}
      <SearchMenu
        text={searchTerm}
        onTextChange={setSearchTerm}
        placeholder={selectedItem || "Search Item..."}
        inputClassName={`px-3 py-2 rounded-md focus:ring-accent font-medium ${selectedItem ? 'text-accent' : 'text-ink-1'}`}
        list={allItems}
        matches={matches}
        limit={50}
        suggestions={popularItems}
        onSelect={select}
        rowKey={(name) => name}
        renderRow={(name) => (
          <>
            <ItemImage name={name} className="w-6 h-6" />
            <span className="text-sm font-semibold">{name}</span>
          </>
        )}
      />
    </div>
  );
};

export default ItemSearchSelect;
