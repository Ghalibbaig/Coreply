import React, { useId } from 'react';

export interface Tab {
  id:       string;
  label:    string;
  icon?:    React.ReactNode;
  badge?:   number | string;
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
  className = '',
  children,
}) => {
  const id = useId();

  const isUnderline = variant === 'underline';
  const isPill      = variant === 'pill';
  const isSegment   = variant === 'segment';

  const containerCls = [
    'flex items-center',
    isUnderline ? 'border-b border-white/8 gap-0' : 'gap-1',
    isSegment   ? 'bg-white/5 rounded-2xl p-1' : '',
    fullWidth   ? 'w-full' : '',
    className,
  ].join(' ');

  return (
    <>
      <div role="tablist" aria-labelledby={id} className={containerCls}>
        {tabs.map(tab => {
          const isActive = tab.id === activeTab;

          const tabCls = [
            'inline-flex items-center font-black uppercase tracking-widest whitespace-nowrap',
            'transition-all duration-200 cursor-pointer select-none',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60',
            sizeMap[size],
            fullWidth ? 'flex-1 justify-center' : '',

            isUnderline && isActive  ? 'text-white border-b-2 border-primary-500 -mb-px' : '',
            isUnderline && !isActive ? 'text-gray-400 hover:text-gray-200 border-b-2 border-transparent -mb-px' : '',

            isPill && isActive  ? 'bg-primary-600 text-white rounded-xl shadow-lg shadow-primary-500/25' : '',
            isPill && !isActive ? 'text-gray-400 hover:text-gray-200 hover:bg-white/5 rounded-xl' : '',

            isSegment && isActive  ? 'bg-white/10 text-white rounded-xl shadow-sm' : '',
            isSegment && !isActive ? 'text-gray-400 hover:text-gray-200 rounded-xl' : '',

            tab.disabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : '',
          ].join(' ');

          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              aria-controls={`${id}-panel-${tab.id}`}
              onClick={() => !tab.disabled && onChange(tab.id)}
              className={tabCls}
              tabIndex={isActive ? 0 : -1}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[9px] font-black flex items-center justify-center
                  ${isActive ? 'bg-white/20 text-white' : 'bg-white/8 text-gray-400'}`}>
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
