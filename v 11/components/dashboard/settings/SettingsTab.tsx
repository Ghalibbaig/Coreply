import React from 'react';
import UnifiedSettingsTab from '../tabs/SettingsTab';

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
    <UnifiedSettingsTab
      showToast={showToast}
      workspaceId={workspaceId}
      initialView={initialView}
      onViewChange={onViewChange}
    />
  );
};

export default SettingsTab;
