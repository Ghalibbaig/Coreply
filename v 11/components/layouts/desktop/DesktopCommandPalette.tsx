import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface CommandPaletteItem {
  id: string;
  label: string;
  hint?: string;
  onSelect: () => void;
}

interface DesktopCommandPaletteProps {
  isOpen: boolean;
  items: CommandPaletteItem[];
  onClose: () => void;
}

const DesktopCommandPalette: React.FC<DesktopCommandPaletteProps> = ({ isOpen, items, onClose }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return items;

    return items.filter((item) => {
      const label = item.label.toLowerCase();
      const hint = (item.hint || '').toLowerCase();
      return label.includes(normalized) || hint.includes(normalized);
    });
  }, [items, query]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] bg-black/45 backdrop-blur-sm flex items-start justify-center pt-20 px-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0b1220] shadow-2xl overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-gray-200 dark:border-white/10">
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search modules, actions, and navigation"
            className="w-full bg-transparent text-sm text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 outline-none"
            aria-label="Command palette search"
          />
        </div>

        <div className="max-h-[420px] overflow-y-auto custom-scrollbar p-2">
          {filtered.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-gray-500 dark:text-gray-400">No results found.</div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  item.onSelect();
                  onClose();
                }}
                className="w-full text-left rounded-xl px-3 py-2.5 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
              >
                <div className="text-sm font-semibold text-gray-900 dark:text-white">{item.label}</div>
                {item.hint ? <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{item.hint}</div> : null}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default DesktopCommandPalette;
