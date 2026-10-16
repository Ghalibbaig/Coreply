import React, { useRef } from 'react';

export interface Tab {
  id:       string;
  label:    string;
  icon?:    React.ReactNode;
  badge?:   number | string;
  panelId?: string;
  disabled?: boolean;
}

type TabsVariant = 'underline' | 'pill' | 'segment';
type TabsSize    = 'sm' | 'md' | 'lg';

export interface TabsProps {
  tabs:       Tab[];
  activeTab:  string;
  onChange:   (id: string) => void;
  variant?:   TabsVariant;
  size?:      TabsSize;
  fullWidth?: boolean;
  ariaLabel?: string;
  className?: string;
  children?:  React.ReactNode;
}

const sizeMap: Record<TabsSize, string> = {
  sm: 'text-[10px] h-7  px-2.5 gap-1',
  md: 'text-xs     h-9  px-3   gap-1.5',
  lg: 'text-sm     h-11 px-4   gap-2',
};

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  variant   = 'underline',
  size      = 'md',
  fullWidth = false,
  ariaLabel = 'Content sections',
  className = '',
  children,
}) => {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const enabledIndexes = tabs.reduce<number[]>((indexes, tab, tabIndex) => {
      if (!tab.disabled) indexes.push(tabIndex);
      return indexes;
    }, []);
    if (enabledIndexes.length === 0) return;

    const activePosition = enabledIndexes.indexOf(index);
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = enabledIndexes[(activePosition + 1) % enabledIndexes.length];
    if (event.key === 'ArrowLeft') nextIndex = enabledIndexes[(activePosition - 1 + enabledIndexes.length) % enabledIndexes.length];
    if (event.key === 'Home') nextIndex = enabledIndexes[0];
    if (event.key === 'End') nextIndex = enabledIndexes[enabledIndexes.length - 1];
    if (nextIndex === null) return;
    event.preventDefault();
    tabRefs.current[nextIndex]?.focus();
    onChange(tabs[nextIndex].id);
  };

  const isUnderline = variant === 'underline';
  const isPill      = variant === 'pill';
  const isSegment   = variant === 'segment';

  const containerCls = [
    'flex items-center',
    isUnderline ? 'border-b border-border-default gap-0' : 'gap-1',
    isSegment   ? 'bg-bg-muted rounded-lg p-1' : '',
    fullWidth   ? 'w-full' : '',
    className,
  ].join(' ');

  return (
    <>
      <div role="tablist" aria-label={ariaLabel} className={containerCls}>
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeTab;

          const tabCls = [
            'inline-flex items-center font-medium whitespace-nowrap',
            'transition-colors duration-150 cursor-pointer select-none',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40',
            sizeMap[size],
            fullWidth ? 'flex-1 justify-center' : '',

            isUnderline && isActive  ? 'text-primary-700 dark:text-primary-300 border-b-2 border-primary-600 -mb-px' : '',
            isUnderline && !isActive ? 'text-fg-muted hover:text-fg-primary border-b-2 border-transparent -mb-px' : '',

            isPill && isActive  ? 'bg-primary-600 text-white rounded-lg shadow-sm' : '',
            isPill && !isActive ? 'text-fg-secondary hover:text-fg-primary hover:bg-bg-muted rounded-lg' : '',

            isSegment && isActive  ? 'bg-surface text-fg-primary rounded-md shadow-sm' : '',
            isSegment && !isActive ? 'text-fg-secondary hover:text-fg-primary rounded-md' : '',

            tab.disabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : '',
          ].join(' ');

          return (
            <button
              key={tab.id}
              ref={(element) => { tabRefs.current[index] = element; }}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-disabled={!!tab.disabled}
              aria-controls={tab.panelId}
              onClick={() => !tab.disabled && onChange(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              disabled={tab.disabled}
              className={tabCls}
              tabIndex={isActive ? 0 : -1}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-black flex items-center justify-center
                  ${isActive ? 'bg-white/20 text-white' : 'bg-bg-muted text-fg-muted'}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Panel — rendered by caller through children pattern */}
      {children}
    </>
  );
};

export default Tabs;
