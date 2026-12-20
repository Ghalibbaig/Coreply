import React, { useEffect, useMemo, useState } from 'react';
import { cn } from '../../../lib/cn';
import { SPLIT_PANEL_WIDTHS, Z_INDEX_SCALE } from './layoutTokens';

export type SplitPane = 'left' | 'center' | 'right';

interface PaneSection {
  header?: React.ReactNode;
  content: React.ReactNode;
  className?: string;
}

export interface SplitPanelLayoutProps {
  left: PaneSection;
  center: PaneSection;
  right?: PaneSection;
  className?: string;
  leftWidthClassName?: string;
  leftVisibilityClassName?: string;
  rightWidthClassName?: string;
  leftWidthStyle?: React.CSSProperties;
  rightWidthStyle?: React.CSSProperties;
  showLeftPane?: boolean;
  showRightPane?: boolean;
  showMobilePaneSwitcher?: boolean;
  defaultMobilePane?: SplitPane;
  mobilePane?: SplitPane;
  onMobilePaneChange?: (pane: SplitPane) => void;
  paneLabels?: Partial<Record<SplitPane, string>>;
}

const PaneContainer: React.FC<{
  header?: React.ReactNode;
  content: React.ReactNode;
  className?: string;
}> = ({ header, content, className }) => (
  <section className={cn('flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-surface', className)}>
    {header && (
      <div className={cn('sticky top-0 shrink-0 border-b border-border-default bg-surface px-4 py-3', Z_INDEX_SCALE.sticky)}>
        {header}
      </div>
    )}
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">{content}</div>
  </section>
);

const SplitPanelLayout: React.FC<SplitPanelLayoutProps> = ({
  left,
  center,
  right,
  className,
  leftWidthClassName = SPLIT_PANEL_WIDTHS.left,
  leftVisibilityClassName = 'xl:flex',
  rightWidthClassName = SPLIT_PANEL_WIDTHS.right,
  leftWidthStyle,
  rightWidthStyle,
  showLeftPane = true,
  showRightPane = true,
  showMobilePaneSwitcher = true,
  defaultMobilePane = 'center',
  mobilePane,
  onMobilePaneChange,
  paneLabels,
}) => {
  const [internalPane, setInternalPane] = useState<SplitPane>(defaultMobilePane);
  const [isDesktopLayout, setIsDesktopLayout] = useState(() => window.innerWidth >= 1024);
  const currentMobilePane = mobilePane ?? internalPane;

  useEffect(() => {
    const updateLayout = () => setIsDesktopLayout(window.innerWidth >= 1024);
    window.addEventListener('resize', updateLayout);
    return () => window.removeEventListener('resize', updateLayout);
  }, []);

  const setPane = (pane: SplitPane) => {
    if (mobilePane === undefined) {
      setInternalPane(pane);
    }
    onMobilePaneChange?.(pane);
  };

  const labels = useMemo(
    () => ({
      left: paneLabels?.left ?? 'List',
      center: paneLabels?.center ?? 'Detail',
      right: paneLabels?.right ?? 'Context',
    }),
    [paneLabels]
  );

  return (
    <div className={cn('relative flex h-full min-h-0 min-w-0 overflow-hidden rounded-xl border border-border-default', className)}>
      {isDesktopLayout && <div className="hidden h-full min-h-0 min-w-0 flex-1 overflow-hidden lg:flex">
        {showLeftPane && (
          <div className={cn('hidden min-h-0 shrink-0 border-r border-border-default', leftVisibilityClassName, leftWidthClassName)} style={leftWidthStyle}>
            <PaneContainer header={left.header} content={left.content} className={left.className} />
          </div>
        )}

        <div className={cn('flex h-full min-h-0 min-w-0 flex-1', showRightPane && right ? 'border-r border-border-default xl:border-r' : '')}>
          <PaneContainer header={center.header} content={center.content} className={center.className} />
        </div>

        {right && showRightPane && (
          <div className={cn('hidden min-h-0 shrink-0 xl:flex', rightWidthClassName)} style={rightWidthStyle}>
            <PaneContainer header={right.header} content={right.content} className={right.className} />
          </div>
        )}
      </div>}

      {right && showRightPane && (
        <aside
          className={cn(
            'pointer-events-none absolute inset-y-0 right-0 hidden w-[360px] max-w-[92vw] translate-x-full border-l border-border-default bg-surface shadow-elev-3 transition-transform duration-200 lg:block xl:hidden',
            Z_INDEX_SCALE.drawer,
            currentMobilePane === 'right' && 'pointer-events-auto translate-x-0'
          )}
          style={rightWidthStyle}
          aria-hidden={currentMobilePane !== 'right'}
        >
          <PaneContainer header={right.header} content={right.content} className={right.className} />
        </aside>
      )}

      {!isDesktopLayout && <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col lg:hidden">
        {showMobilePaneSwitcher && (
          <div className={cn('sticky top-0 shrink-0 border-b border-border-default bg-surface p-2', Z_INDEX_SCALE.pageHeader)}>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                className={cn(
                  'min-h-11 rounded-lg px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30',
                  currentMobilePane === 'left' ? 'bg-primary-500 text-white' : 'bg-bg-muted text-fg-secondary'
                )}
                onClick={() => setPane('left')}
              >
                {labels.left}
              </button>
              <button
                type="button"
                className={cn(
                  'min-h-11 rounded-lg px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30',
                  currentMobilePane === 'center' ? 'bg-primary-500 text-white' : 'bg-bg-muted text-fg-secondary'
                )}
                onClick={() => setPane('center')}
              >
                {labels.center}
              </button>
              <button
                type="button"
                disabled={!right}
                className={cn(
                  'min-h-11 rounded-lg px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 disabled:cursor-not-allowed disabled:opacity-40',
                  currentMobilePane === 'right' ? 'bg-primary-500 text-white' : 'bg-bg-muted text-fg-secondary'
                )}
                onClick={() => setPane('right')}
              >
                {labels.right}
              </button>
            </div>
          </div>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          {currentMobilePane === 'left' && <PaneContainer header={left.header} content={left.content} className={left.className} />}
          {currentMobilePane === 'center' && <PaneContainer header={center.header} content={center.content} className={center.className} />}
          {currentMobilePane === 'right' && right && (
            <PaneContainer header={right.header} content={right.content} className={right.className} />
          )}
        </div>
      </div>}
    </div>
  );
};

export default SplitPanelLayout;
