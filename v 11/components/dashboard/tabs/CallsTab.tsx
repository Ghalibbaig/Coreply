import React, { useEffect } from 'react';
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
import { useCallsSidebarNavigation } from './calls/useCallsSidebarNavigation';

const CallsTab: React.FC<{ workspace: Workspace; showToast: (msg: string) => void }> = ({ workspace, showToast }) => {
  const agents = workspace.agents || [];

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

  const {
    activeSidebarSection,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    sidebarSections,
    scrollToSection,
  } = useCallsSidebarNavigation({
    campaignsCount: campaigns.length,
    selectedCampaignId,
    selectedCampaignLeadsCount: selectedCampaignLeads.length,
    selectedOutboundAgentName: selectedOutboundAgent?.name,
    isProviderConfigured: Boolean(settings?.is_active),
    callHistoryCount: callHistory.length,
  });

  useEffect(() => {
    void fetchVoiceSettings();
    void fetchCallHistory();
    void fetchCampaigns();
  }, [workspace.id]);

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-300">
      <section className="rounded-[30px] border border-gray-200 dark:border-white/10 bg-gradient-to-br from-white via-sky-50/50 to-indigo-50/40 dark:from-[#0f172a] dark:via-[#0b1220] dark:to-[#121a2f] p-6 md:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-200 text-xs font-semibold">
              <PhoneIcon className="w-4 h-4" />
              Calls Workspace App
            </div>
            <h2 className="mt-4 text-2xl md:text-[30px] font-extrabold tracking-tight text-gray-900 dark:text-white">Outbound Voice Operations</h2>
            <p className="mt-2 max-w-3xl text-sm md:text-[15px] font-medium text-gray-600 dark:text-gray-300 leading-relaxed">
              Configure provider credentials, assign the speaking agent, launch outbound calls, and monitor outcomes from a single control center.
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/90 dark:bg-white/[0.04] px-5 py-4 min-w-[280px]">
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">Current setup</p>
            <p className="mt-2 text-sm font-bold text-gray-900 dark:text-white">
              {settings?.is_active ? `${settings.voice_provider} connected` : 'No voice provider connected'}
            </p>
            <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-300">
              Default outbound agent: <span className="font-semibold">{selectedOutboundAgent?.name || 'Not selected'}</span>
            </p>
          </div>
        </div>
      </section>

      <div className={`grid grid-cols-1 gap-6 ${isSidebarCollapsed ? 'xl:grid-cols-[92px,minmax(0,1fr)]' : 'xl:grid-cols-[260px,minmax(0,1fr)]'}`}>
        <aside className="hidden xl:block">
          <div className="sticky top-6 rounded-[24px] border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-3">
            <div className="flex items-center justify-between px-2 pt-1 pb-3">
              {!isSidebarCollapsed && (
                <p className="text-[11px] uppercase tracking-[0.14em] font-black text-gray-500 dark:text-gray-400">Outbound Console</p>
              )}
              <button
                onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                className="ml-auto px-2 py-1 rounded-lg border border-gray-200 dark:border-white/10 text-[11px] font-bold text-gray-600 dark:text-gray-300"
              >
                {isSidebarCollapsed ? '>>' : '<<'}
              </button>
            </div>
            <div className="space-y-1">
              {sidebarSections.map((section) => (
                <button
                  key={section.id}
                  onClick={() => scrollToSection(section.id)}
                  className={`w-full text-left rounded-xl px-3 py-2.5 transition-colors border ${activeSidebarSection === section.id ? 'border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10' : 'border-transparent hover:border-gray-200 dark:hover:border-white/10 hover:bg-gray-50 dark:hover:bg-white/[0.04]'}`}
                >
                  {isSidebarCollapsed ? (
                    <div className="flex items-center justify-center">
                      <span className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-[11px] font-black ${activeSidebarSection === section.id ? 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200' : 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-200'}`}>
                        {section.short}
                      </span>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-xs font-bold ${activeSidebarSection === section.id ? 'text-sky-700 dark:text-sky-200' : 'text-gray-800 dark:text-gray-100'}`}>{section.label}</p>
                        <span className="text-[10px] font-black text-gray-500 dark:text-gray-400">{section.shortcut}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">{section.hint}</p>
                    </div>
                  )}
                </button>
              ))}
            </div>
            {!isSidebarCollapsed && (
              <p className="mt-3 px-2 text-[10px] font-semibold text-gray-500 dark:text-gray-400">Shortcuts: `1-5`</p>
            )}
          </div>
        </aside>

        <div className="space-y-6">
          <div className="xl:hidden rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-3">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {sidebarSections.map((section) => (
                <button
                  key={section.id}
                  onClick={() => scrollToSection(section.id)}
                  className={`shrink-0 px-3 py-2 rounded-xl text-xs font-semibold border ${activeSidebarSection === section.id ? 'border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-200' : 'border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300'}`}
                >
                  <span>{section.label}</span>
                  <span className="ml-1 text-[10px] opacity-80">{section.shortcut}</span>
                </button>
              ))}
            </div>
          </div>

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
        />

      {isLoading && (
        <div className="rounded-3xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-6 text-sm font-semibold text-gray-500 dark:text-gray-400">
          Loading call settings...
        </div>
      )}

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
        </div>
      </div>

      {selectedCall && (
        <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm p-4 flex items-center justify-center xl:hidden">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0b0f1a] p-6">
            <CallDetailContent call={selectedCall} onClose={() => setSelectedCall(null)} formatDuration={formatCallDuration} />
          </div>
        </div>
      )}
    </div>
  );
};

export default CallsTab;