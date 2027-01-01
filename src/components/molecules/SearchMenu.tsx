import React, { useState, useMemo, useRef, useEffect } from 'react';

interface SearchMenuProps<T> {
  /** What is in the box. The host keeps it, as each leaves something else there after a choice. */
  text: string;
  onTextChange: (text: string) => void;
  placeholder: string;
  inputClassName: string;
  list: T[];
  /** Whether the lower-case `term` finds `entry`. Like `list`, the same one on every render. */
  matches: (entry: T, term: string) => boolean;
  limit: number;
  /** Listed while the box is empty. Without it nothing is. */
  suggestions?: T[];
  onSelect: (entry: T) => void;
  rowKey: (entry: T) => React.Key;
  renderRow: (entry: T, isActive: boolean) => React.ReactNode;
}

/** A text box with the matching entries below it, for mouse and keyboard. Needs a `relative` parent. */
function SearchMenu<T>({
  text, onTextChange, placeholder, inputClassName, list, matches, limit, suggestions, onSelect, rowKey, renderRow,
}: SearchMenuProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const term = text.toLowerCase();
    const found = term ? list.filter((entry) => matches(entry, term)).slice(0, limit) : suggestions;
    if (!found) return [];
    setActiveIndex(found.length > 0 ? 0 : -1);
    return found;
  }, [text, list, matches, limit, suggestions]);

  const select = (entry: T) => {
    onSelect(entry);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      select(results[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    scrollContainerRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  return (
    <>
      <div className="relative">
        <input
          type="text"
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            onTextChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          className={`w-full bg-inset border border-line-2 focus:border-accent text-sm ${inputClassName}`}
        />
        {isOpen && results.length > 0 && (
          <div
            ref={scrollContainerRef}
            className="absolute z-10 w-full mt-1 bg-card border border-line rounded-md shadow-[var(--shadow-pop)] max-h-60 overflow-y-auto"
          >
            {results.map((entry, index) => (
              <button
                key={rowKey(entry)}
                type="button"
                onClick={() => select(entry)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors border-b last:border-0 border-line ${index === activeIndex ? 'bg-accent-soft text-accent' : 'hover:bg-raise text-ink-1'}`}
              >
                {renderRow(entry, index === activeIndex)}
              </button>
            ))}
          </div>
        )}
      </div>
      {/* Click outside to close */}
      {isOpen && (
        <div
          className="fixed inset-0 z-0"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
}

export default SearchMenu;
