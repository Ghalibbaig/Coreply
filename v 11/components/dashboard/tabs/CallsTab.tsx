import React, { useEffect, useMemo, useState } from 'react';
import { Workspace } from '../../../types';
import { PhoneIcon } from '../../icons/PhoneIcon';
import { CallDetailContent } from './calls/CallDetailContent';
import { CallsAnalyticsSection } from './calls/CallsAnalyticsSection';
import { CallsCampaignsSection } from './calls/CallsCampaignsSection';
import { CallsDialerSection } from './calls/CallsDialerSection';
import { CallsInfrastructureSection } from './calls/CallsInfrastructureSection';
import { CallsLeadsSection } from './calls/CallsLeadsSection';
import { formatCallDuration, getCallStatusTone } from './calls/callsUiHelpers';
import { useCallsCampaignState } from './calls/useCallsCampaignState';
import { useCallsHistoryState } from './calls/useCallsHistoryState';
import { useCallsInfrastructureState } from './calls/useCallsInfrastructureState';
import { AsyncStateFrame, PageShell, SplitPanelLayout } from '../../layouts';

type CallsWorkspaceTab = 'campaigns' | 'leads' | 'dialer' | 'infrastructure' | 'analytics';

const CallsTab: React.FC<{ workspace: Workspace; showToast: (msg: string) => void }> = ({ workspace, showToast }) => {
  const agents = workspace.agents || [];
  const [activeTab, setActiveTab] = useState<CallsWorkspaceTab>('campaigns');

  const {
    callHistory,
    isLoadingHistory,
    selectedCall,
    isLoadingCallDetail,
    retryingCallSid,
    historyStatusFilter,
    historyPhoneFilter,
    isCompactView,
    setSelectedCall,
    setHistoryStatusFilter,
    setHistoryPhoneFilter,
    setIsCompactView,
    fetchCallHistory,
    fetchCallDetail,
    retryCall,
    filteredCallHistory,
    historyStats,
    exportCallHistoryCsv,
  } = useCallsHistoryState({
    workspaceId: workspace.id,
    showToast,
  });

  const {
    campaigns,
    isLoadingCampaigns,
    campaignStatsById,
    isCreatingCampaign,
    newCampaignName,
    newCampaignDescription,
    newCampaignAgentId,
    isRunningCampaignAction,
    selectedCampaignId,
    campaignLeadsById,
    isLoadingCampaignLeads,
    isImportingLeads,
    leadImportText,
    batchSizeByCampaignId,
    isSavingIntegrations,
    integrationWebhooks,
    setNewCampaignName,
    setNewCampaignDescription,
    setNewCampaignAgentId,
    setSelectedCampaignId,
    setLeadImportText,
    setBatchSizeByCampaignId,
    setIntegrationWebhooks,
    selectedCampaignLeads,
    selectedCampaign,
    fetchCampaigns,
    fetchCampaignLeads,
    createCampaign,
    setCampaignStatus,
    callNextLead,
    callLeadBatch,
    importLeadsToCampaign,
    exportCampaignLeadsCsv,
    saveCampaignIntegrations,
  } = useCallsCampaignState({
    workspaceId: workspace.id,
    showToast,
    refetchCallHistory: fetchCallHistory,
  });

  const {
    providers,
    settings,
    isLoading,
    isSaving,
    isValidating,
    isCalling,
    isLoadingDiagnostics,
    diagnosticsChecks,
    selectedProvider,
    credentials,
    greetingMessage,
    systemPrompt,
    defaultOutboundAgentId,
    testNumber,
    fromNumber,
    infraTab,
    currentProvider,
    selectedOutboundAgent,
    setSelectedProvider,
    setCredentials,
    setGreetingMessage,
    setSystemPrompt,
    setDefaultOutboundAgentId,
    setTestNumber,
    setFromNumber,
    setInfraTab,
    fetchVoiceSettings,
    fetchDiagnostics,
    handleCredentialChange,
    handleValidate,
    handleSave,
    handleTestCall,
  } = useCallsInfrastructureState({
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    agents,
    showToast,
    refetchCallHistory: fetchCallHistory,
  });

  // Removed legacy sidebar collapse state; SplitPanelLayout now manages pane widths

  const sidebarSections = useMemo(
    () => [
      {
        id: 'campaigns' as const,
        label: 'Campaigns',
        short: 'CP',
        shortcut: '1',
        hint: `${campaigns.length} campaigns`,
      },
      {
        id: 'leads' as const,
        label: 'Leads',
        short: 'LD',
        shortcut: '2',
        hint: selectedCampaign ? `${selectedCampaignLeads.length} leads` : 'Select campaign',
      },
      {
        id: 'dialer' as const,
        label: 'Dialer',
        short: 'DL',
        shortcut: '3',
        hint: selectedOutboundAgent ? selectedOutboundAgent.name : 'Agent not selected',
      },
      {
        id: 'infrastructure' as const,
        label: 'Provider setup',
        short: 'IF',
        shortcut: '4',
        hint: settings?.is_active ? `${settings.voice_provider} connected` : 'Connect a voice provider',
      },
      {
        id: 'analytics' as const,
        label: 'Analytics',
        short: 'AN',
        shortcut: '5',
        hint: `${callHistory.length} recent calls`,
      },
    ],
    [campaigns.length, selectedCampaign, selectedCampaignLeads.length, selectedOutboundAgent, settings?.is_active, settings?.voice_provider, callHistory.length]
  );

  useEffect(() => {
    void Promise.all([
      fetchVoiceSettings(),
      fetchDiagnostics(),
      fetchCallHistory(),
      fetchCampaigns(),
    ]);
  }, [workspace.id]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (event.key === '1') setActiveTab('campaigns');
      if (event.key === '2') setActiveTab('leads');
      if (event.key === '3') setActiveTab('dialer');
      if (event.key === '4') setActiveTab('infrastructure');
      if (event.key === '5') setActiveTab('analytics');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const renderActiveSection = () => {
    if (activeTab === 'campaigns') {
      return (
        <CallsCampaignsSection
          campaigns={campaigns}
          agents={agents}
          campaignStatsById={campaignStatsById}
          batchSizeByCampaignId={batchSizeByCampaignId}
          newCampaignName={newCampaignName}
          newCampaignDescription={newCampaignDescription}
          newCampaignAgentId={newCampaignAgentId}
          isLoadingCampaigns={isLoadingCampaigns}
          isCreatingCampaign={isCreatingCampaign}
          isRunningCampaignAction={isRunningCampaignAction}
          setNewCampaignName={setNewCampaignName}
          setNewCampaignDescription={setNewCampaignDescription}
          setNewCampaignAgentId={setNewCampaignAgentId}
          setBatchSizeByCampaignId={setBatchSizeByCampaignId}
          fetchCampaigns={fetchCampaigns}
          createCampaign={createCampaign}
          setCampaignStatus={setCampaignStatus}
          callNextLead={callNextLead}
          callLeadBatch={callLeadBatch}
          formatDuration={formatCallDuration}
        />
      );
    }

    if (activeTab === 'leads') {
      return (
        <CallsLeadsSection
          campaigns={campaigns}
          selectedCampaignId={selectedCampaignId}
          selectedCampaignLeads={selectedCampaignLeads}
          leadImportText={leadImportText}
          integrationWebhooks={integrationWebhooks}
          isImportingLeads={isImportingLeads}
          isSavingIntegrations={isSavingIntegrations}
          isLoadingCampaignLeads={isLoadingCampaignLeads}
          setSelectedCampaignId={setSelectedCampaignId}
          setLeadImportText={setLeadImportText}
          setIntegrationWebhooks={setIntegrationWebhooks}
          fetchCampaignLeads={fetchCampaignLeads}
          exportCampaignLeadsCsv={exportCampaignLeadsCsv}
          importLeadsToCampaign={importLeadsToCampaign}
          saveCampaignIntegrations={saveCampaignIntegrations}
        />
      );
    }

    if (activeTab === 'dialer') {
      return (
        <CallsDialerSection
          agents={agents}
          defaultOutboundAgentId={defaultOutboundAgentId}
          fromNumber={fromNumber}
          testNumber={testNumber}
          isCalling={isCalling}
          settings={settings}
          setDefaultOutboundAgentId={setDefaultOutboundAgentId}
          setFromNumber={setFromNumber}
          setTestNumber={setTestNumber}
          handleTestCall={handleTestCall}
        />
      );
    }

    if (activeTab === 'infrastructure') {
      return (
        <>
          <CallsInfrastructureSection
            infraTab={infraTab}
            selectedProvider={selectedProvider}
            currentProvider={currentProvider}
            settings={settings}
            credentials={credentials}
            greetingMessage={greetingMessage}
            systemPrompt={systemPrompt}
            isValidating={isValidating}
            isSaving={isSaving}
            providers={providers}
            setInfraTab={setInfraTab}
            setSelectedProvider={setSelectedProvider}
            setCredentials={setCredentials}
            setGreetingMessage={setGreetingMessage}
            setSystemPrompt={setSystemPrompt}
            handleCredentialChange={handleCredentialChange}
            handleValidate={handleValidate}
            handleSave={handleSave}
            isLoadingDiagnostics={isLoadingDiagnostics}
            diagnosticsChecks={diagnosticsChecks}
            refreshDiagnostics={fetchDiagnostics}
          />
          {isLoading && (
            <div className="rounded-3xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-6 text-sm font-semibold text-gray-500 dark:text-gray-400">
              Loading call settings...
            </div>
          )}
        </>
      );
    }

    return (
      <CallsAnalyticsSection
        isCompactView={isCompactView}
        isLoadingHistory={isLoadingHistory}
        isLoadingCallDetail={isLoadingCallDetail}
        retryingCallSid={retryingCallSid}
        historyStatusFilter={historyStatusFilter}
        historyPhoneFilter={historyPhoneFilter}
        filteredCallHistory={filteredCallHistory}
        selectedCall={selectedCall}
        historyStats={historyStats}
        setIsCompactView={setIsCompactView}
        setHistoryStatusFilter={setHistoryStatusFilter}
        setHistoryPhoneFilter={setHistoryPhoneFilter}
        exportCallHistoryCsv={exportCallHistoryCsv}
        fetchCallHistory={fetchCallHistory}
        fetchCallDetail={fetchCallDetail}
        retryCall={retryCall}
        formatDuration={formatCallDuration}
        getStatusTone={getCallStatusTone}
        renderCallDetailContent={(call) => (
          <CallDetailContent call={call} onClose={() => setSelectedCall(null)} formatDuration={formatCallDuration} />
        )}
      />
    );
  };

  const activeSectionLoading =
    (activeTab === 'campaigns' && isLoadingCampaigns) ||
    (activeTab === 'leads' && isLoadingCampaignLeads) ||
    (activeTab === 'infrastructure' && isLoading) ||
    (activeTab === 'analytics' && isLoadingHistory);

  const activeSectionEmpty =
    (activeTab === 'campaigns' && !isLoadingCampaigns && campaigns.length === 0) ||
    (activeTab === 'analytics' && !isLoadingHistory && callHistory.length === 0);

  const activeSectionEmptyFallback =
    activeTab === 'campaigns'
      ? (
        <div className="rounded-xl border border-border-default bg-surface p-6 md:p-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-lg shadow-primary-500/25">
              <PhoneIcon className="h-7 w-7" />
            </div>
            <h3 className="mt-5 text-xl font-semibold tracking-tight text-fg-primary">Your voice workspace is ready</h3>
            <p className="mt-2 text-sm leading-6 text-fg-secondary">
              Set up the provider once, choose the speaking agent, then create a campaign to start your first outbound call.
            </p>
          </div>
          <div className="mt-7 grid gap-3 md:grid-cols-3">
            {[
              { step: '01', title: 'Connect provider', detail: 'Add and validate your voice provider.', tab: 'infrastructure' as const },
              { step: '02', title: 'Choose dialer', detail: 'Select an agent and test number.', tab: 'dialer' as const },
              { step: '03', title: 'Create campaign', detail: 'Import leads and launch calls.', tab: 'campaigns' as const },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => setActiveTab(item.tab)}
                className="rounded-lg border border-border-default bg-surface-raised p-4 text-left transition-colors hover:border-primary-400 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="text-xs font-medium text-primary-700 dark:text-primary-300">{item.step}</span>
                <p className="mt-2 text-sm font-semibold text-fg-primary">{item.title}</p>
                <p className="mt-1 text-sm leading-5 text-fg-secondary">{item.detail}</p>
              </button>
            ))}
          </div>
        </div>
      )
      : (
        <div className="rounded-xl border border-border-default bg-surface p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300">
            <PhoneIcon className="h-7 w-7" />
          </div>
          <h3 className="mt-5 text-xl font-semibold tracking-tight text-fg-primary">No call history yet</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-fg-secondary">Run a test call from the Dialer to populate response time, completion, and channel analytics.</p>
          <button type="button" onClick={() => setActiveTab('dialer')} className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-primary-600 px-4 text-sm font-medium text-white transition-colors hover:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            Open dialer
          </button>
        </div>
      );

  const leftPaneContent = (
    <div className="h-full overflow-y-auto p-3">
      <div className="rounded-xl border border-border-default bg-surface p-3">
        <div className="flex items-center px-2 pt-1 pb-3">
          <p className="text-xs font-semibold text-fg-muted">Call sections</p>
        </div>
        <div className="space-y-1">
          {sidebarSections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => setActiveTab(section.id)}
              aria-current={activeTab === section.id ? 'page' : undefined}
              className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${activeTab === section.id ? 'border-primary-200 bg-primary-50 dark:border-primary-500/30 dark:bg-primary-500/10' : 'border-transparent hover:border-border-default hover:bg-bg-subtle'}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-sm font-medium ${activeTab === section.id ? 'text-primary-700 dark:text-primary-200' : 'text-fg-primary'}`}>{section.label}</p>
                  <span className="text-xs font-medium text-fg-muted">{section.shortcut}</span>
                </div>
                <p className="mt-0.5 text-xs text-fg-muted">{section.hint}</p>
              </div>
            </button>
          ))}
        </div>
        <p className="mt-3 px-2 text-xs text-fg-muted">Shortcuts: 1-5</p>
      </div>
    </div>
  );

  const centerPaneContent = (
    <div className="h-full space-y-6 overflow-y-auto p-3 md:p-4">
      <div className="rounded-xl border border-border-default bg-surface p-3 xl:hidden">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {sidebarSections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => setActiveTab(section.id)}
              aria-current={activeTab === section.id ? 'page' : undefined}
              className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${activeTab === section.id ? 'border-primary-200 bg-primary-50 text-primary-700 dark:border-primary-500/30 dark:bg-primary-500/10 dark:text-primary-200' : 'border-border-default text-fg-secondary hover:bg-bg-subtle'}`}
            >
              <span>{section.label}</span>
              <span className="ml-1 text-[10px] opacity-80">{section.shortcut}</span>
            </button>
          ))}
        </div>
      </div>

      <section className="h-[calc(100vh-240px)] min-h-[420px] max-h-[calc(100vh-180px)] overflow-hidden rounded-xl border border-border-default bg-surface">
        <div className="h-full overflow-y-auto custom-scrollbar p-3 md:p-4">
          <AsyncStateFrame
            isLoading={!!activeSectionLoading}
            isEmpty={activeSectionEmpty}
            emptyFallback={activeSectionEmptyFallback}
            onRetry={() => {
              if (activeTab === 'campaigns') {
                void fetchCampaigns();
                return;
              }
              if (activeTab === 'leads' && selectedCampaignId) {
                void fetchCampaignLeads(selectedCampaignId);
                return;
              }
              if (activeTab === 'infrastructure') {
                void Promise.all([fetchVoiceSettings(), fetchDiagnostics()]);
                return;
              }
              if (activeTab === 'analytics') {
                void fetchCallHistory();
              }
            }}
          >
            {renderActiveSection()}
          </AsyncStateFrame>
        </div>
      </section>
    </div>
  );

  const rightPaneContent = selectedCall ? (
    <div className="h-full overflow-y-auto p-4">
      <CallDetailContent call={selectedCall} onClose={() => setSelectedCall(null)} formatDuration={formatCallDuration} />
    </div>
  ) : null;

  return (
    <PageShell
      title="Outbound Voice Operations"
      subtitle="Configure provider credentials, assign speaking agents, launch calls, and monitor outcomes from a single control center."
      className="mx-auto w-full max-w-7xl animate-in fade-in duration-300"
      viewportClassName="overflow-visible"
      bodyClassName="space-y-6"
      actions={
        <div className="w-full max-w-sm rounded-xl border border-border-default bg-surface px-4 py-3">
          <p className="text-xs font-medium text-fg-muted">Current setup</p>
          <p className="mt-1 text-sm font-semibold text-fg-primary">
            {settings?.is_active ? `${settings.voice_provider} connected` : 'No voice provider connected'}
          </p>
          <p className="mt-1 text-sm text-fg-secondary">
            Default outbound agent: <span className="font-semibold">{selectedOutboundAgent?.name || 'Not selected'}</span>
          </p>
        </div>
      }
    >
      <div className="h-[calc(100vh-220px)] min-h-[620px]">
        <SplitPanelLayout
          className="h-full bg-transparent"
          left={{ content: leftPaneContent }}
          center={{ content: centerPaneContent }}
          right={rightPaneContent ? { content: rightPaneContent } : undefined}
          leftWidthClassName="xl:w-[260px]"
          rightWidthClassName="xl:w-[360px]"
          showRightPane={!!selectedCall}
          paneLabels={{ left: 'Sections', center: 'Workspace', right: 'Call detail' }}
        />
      </div>

      {selectedCall && (
        <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm p-4 flex items-center justify-center xl:hidden">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-border-default bg-surface p-6">
            <CallDetailContent call={selectedCall} onClose={() => setSelectedCall(null)} formatDuration={formatCallDuration} />
          </div>
        </div>
      )}
    </PageShell>
  );
};

export default CallsTab;