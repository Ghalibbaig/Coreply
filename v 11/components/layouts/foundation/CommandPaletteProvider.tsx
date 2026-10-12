import React, { useState, useCallback, useMemo } from 'react';
import DesktopCommandPalette, { CommandPaletteItem } from '../desktop/DesktopCommandPalette';

export interface CommandPaletteProviderProps {
  children: React.ReactNode;
}

export interface CommandPaletteContextValue {
  open: () => void;
  close: () => void;
  setItems: (items: CommandPaletteItem[]) => void;
}

export const CommandPaletteContext = React.createContext<CommandPaletteContextValue | undefined>(undefined);

export const CommandPaletteProvider: React.FC<CommandPaletteProviderProps> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<CommandPaletteItem[]>([]);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const contextValue = useMemo(() => ({ open, close, setItems }), [open, close]);

  return (
    <CommandPaletteContext.Provider value={contextValue}>
      {children}
      <DesktopCommandPalette isOpen={isOpen} items={items} onClose={close} />
    </CommandPaletteContext.Provider>
  );
};

export function useCommandPalette() {
  const ctx = React.useContext(CommandPaletteContext);
  if (!ctx) throw new Error('useCommandPalette must be used within CommandPaletteProvider');
  return ctx;
}
