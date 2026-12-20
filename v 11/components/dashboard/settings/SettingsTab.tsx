import React from 'react';
import UnifiedSettingsTab from '../tabs/SettingsTab';
import PageShell from '../../layouts/foundation/PageShell';

interface LegacySettingsTabProps {
  showToast: (message: string) => void;
  workspaceId?: string;
  initialView?: 'team' | 'channels' | 'llm' | 'voice';
  onViewChange?: (view: 'team' | 'channels' | 'llm' | 'voice') => void;
}

// Backward-compatible wrapper around the unified settings architecture.
const SettingsTab: React.FC<LegacySettingsTabProps> = ({
  showToast,
  workspaceId,
  initialView = 'llm',
  onViewChange,
}) => {
  return (
    <PageShell
      className="h-full"
      compactOnMobile={false}
      viewportClassName="bg-bg-subtle"
      bodyClassName="p-0"
    >
      <UnifiedSettingsTab
        showToast={showToast}
        workspaceId={workspaceId}
        initialView={initialView}
        onViewChange={onViewChange}
      />
    </PageShell>
  );
};

export default SettingsTab;
