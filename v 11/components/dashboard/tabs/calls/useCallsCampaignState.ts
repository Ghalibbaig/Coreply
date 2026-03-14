import { useEffect, useMemo, useState } from 'react';
import { parseLeadImportText } from '../../../../utils/leadCsvParser';
import {
  type CampaignLead,
  type CampaignStats,
  type OutboundCampaign,
  createCampaign as createOutboundCampaign,
  exportCampaignLeads,
  getCampaignStats,
  importCampaignLeads,
  listCampaignLeads,
  listCampaigns,
  startCampaignBatch,
  startNextCampaignCall,
  updateCampaign,
  updateCampaignStatus,
} from '../../../../lib/callsApi';

interface UseCallsCampaignStateArgs {
  workspaceId: string;
  showToast: (msg: string) => void;
  refetchCallHistory: () => Promise<void>;
}

export function useCallsCampaignState({ workspaceId, showToast, refetchCallHistory }: UseCallsCampaignStateArgs) {
  const [campaigns, setCampaigns] = useState<OutboundCampaign[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(false);
  const [campaignStatsById, setCampaignStatsById] = useState<Record<string, CampaignStats>>({});
  const [isCreatingCampaign, setIsCreatingCampaign] = useState(false);
  const [newCampaignName, setNewCampaignName] = useState('');
  const [newCampaignDescription, setNewCampaignDescription] = useState('');
  const [newCampaignAgentId, setNewCampaignAgentId] = useState('');
  const [isRunningCampaignAction, setIsRunningCampaignAction] = useState<string | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [campaignLeadsById, setCampaignLeadsById] = useState<Record<string, CampaignLead[]>>({});
  const [isLoadingCampaignLeads, setIsLoadingCampaignLeads] = useState<string | null>(null);
  const [isImportingLeads, setIsImportingLeads] = useState(false);
  const [leadImportText, setLeadImportText] = useState('');
  const [batchSizeByCampaignId, setBatchSizeByCampaignId] = useState<Record<string, number>>({});
  const [isSavingIntegrations, setIsSavingIntegrations] = useState(false);
  const [integrationWebhooks, setIntegrationWebhooks] = useState({ crm: '', calendar: '', form: '' });

  const selectedCampaignLeads = useMemo(
    () => (selectedCampaignId ? campaignLeadsById[selectedCampaignId] || [] : []),
    [campaignLeadsById, selectedCampaignId]
  );

  const selectedCampaign = useMemo(
    () => campaigns.find((campaign) => campaign.id === selectedCampaignId) || null,
    [campaigns, selectedCampaignId]
  );

  useEffect(() => {
    if (!selectedCampaignId || campaignLeadsById[selectedCampaignId]) {
      return;
    }
    void fetchCampaignLeads(selectedCampaignId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCampaignId]);

  useEffect(() => {
    const hooks = selectedCampaign?.metadata?.integration_webhooks || {};
    setIntegrationWebhooks({
      crm: hooks.crm || '',
      calendar: hooks.calendar || '',
      form: hooks.form || '',
    });
  }, [selectedCampaign]);

  const fetchCampaignStats = async (campaignId: string) => {
    try {
      const data = await getCampaignStats(campaignId, workspaceId);
      if (!data) return;
      setCampaignStatsById((prev) => ({ ...prev, [campaignId]: data }));
    } catch (error) {
      console.error('Error loading campaign stats:', error);
    }
  };

  const fetchCampaigns = async () => {
    try {
      setIsLoadingCampaigns(true);
      const items = await listCampaigns(workspaceId);
      setCampaigns(items);
      if (items.length > 0 && !selectedCampaignId) {
        setSelectedCampaignId(items[0].id);
      }
      await Promise.all(items.slice(0, 8).map((c) => fetchCampaignStats(c.id)));
    } catch (error) {
      console.error('Error fetching campaigns:', error);
      setCampaigns([]);
    } finally {
      setIsLoadingCampaigns(false);
    }
  };

  const createCampaign = async () => {
    if (!newCampaignName.trim()) {
      showToast('Campaign name is required');
      return;
    }
    try {
      setIsCreatingCampaign(true);
      await createOutboundCampaign({
        name: newCampaignName.trim(),
        description: newCampaignDescription.trim() || null,
        assigned_agent_id: newCampaignAgentId || null,
      }, workspaceId);
      setNewCampaignName('');
      setNewCampaignDescription('');
      setNewCampaignAgentId('');
      showToast('Campaign created');
      await fetchCampaigns();
    } catch (error) {
      console.error('Error creating campaign:', error);
      showToast('Failed to create campaign');
    } finally {
      setIsCreatingCampaign(false);
    }
  };

  const setCampaignStatus = async (campaignId: string, status: OutboundCampaign['status']) => {
    try {
      setIsRunningCampaignAction(`status:${campaignId}`);
      await updateCampaignStatus(campaignId, status, workspaceId);
      await fetchCampaigns();
      showToast(`Campaign ${status}`);
    } catch (error) {
      console.error('Error updating campaign status:', error);
      showToast('Failed to update campaign status');
    } finally {
      setIsRunningCampaignAction(null);
    }
  };

  const callNextLead = async (campaignId: string) => {
    try {
      setIsRunningCampaignAction(`call:${campaignId}`);
      await startNextCampaignCall(campaignId, workspaceId);
      showToast('Next lead call started');
      await Promise.all([fetchCampaignStats(campaignId), refetchCallHistory()]);
    } catch (error) {
      console.error('Error calling next lead:', error);
      showToast('Could not call next lead');
    } finally {
      setIsRunningCampaignAction(null);
    }
  };

  const callLeadBatch = async (campaignId: string) => {
    try {
      const size = Math.max(1, Math.min(25, Number(batchSizeByCampaignId[campaignId] || 5)));
      setIsRunningCampaignAction(`batch:${campaignId}`);
      const startedCount = await startCampaignBatch(campaignId, size, workspaceId);
      showToast(`Batch started: ${startedCount} calls`);
      await Promise.all([
        fetchCampaignStats(campaignId),
        refetchCallHistory(),
        fetchCampaignLeads(campaignId),
      ]);
    } catch (error) {
      console.error('Error running call batch:', error);
      showToast('Failed to run call batch');
    } finally {
      setIsRunningCampaignAction(null);
    }
  };

  const fetchCampaignLeads = async (campaignId: string) => {
    if (!campaignId) return;
    try {
      setIsLoadingCampaignLeads(campaignId);
      const data = await listCampaignLeads(campaignId, workspaceId);
      setCampaignLeadsById((prev) => ({ ...prev, [campaignId]: data }));
    } catch (error) {
      console.error('Error fetching campaign leads:', error);
      showToast('Failed to load campaign leads');
    } finally {
      setIsLoadingCampaignLeads(null);
    }
  };

  const importLeadsToCampaign = async () => {
    if (!selectedCampaignId) {
      showToast('Select a campaign first');
      return;
    }
    const leads = parseLeadImportText(leadImportText);
    if (leads.length === 0) {
      showToast('Add CSV rows first. Format: name,phone,email,company');
      return;
    }
    try {
      setIsImportingLeads(true);
      const imported = await importCampaignLeads(selectedCampaignId, leads, workspaceId);
      showToast(`Imported ${imported} leads`);
      setLeadImportText('');
      await Promise.all([
        fetchCampaignLeads(selectedCampaignId),
        fetchCampaignStats(selectedCampaignId),
      ]);
    } catch (error) {
      console.error('Error importing leads:', error);
      showToast('Failed to import leads');
    } finally {
      setIsImportingLeads(false);
    }
  };

  const exportCampaignLeadsCsv = async () => {
    if (!selectedCampaignId) {
      showToast('Select a campaign first');
      return;
    }
    try {
      const blob = await exportCampaignLeads(selectedCampaignId, workspaceId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `campaign-${selectedCampaignId}-leads.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      showToast('Leads CSV downloaded');
    } catch (error) {
      console.error('Error exporting leads CSV:', error);
      showToast('Failed to export leads CSV');
    }
  };

  const saveCampaignIntegrations = async () => {
    if (!selectedCampaignId) {
      showToast('Select a campaign first');
      return;
    }
    try {
      setIsSavingIntegrations(true);
      await updateCampaign(selectedCampaignId, {
        integration_webhooks: {
          crm: integrationWebhooks.crm.trim() || null,
          calendar: integrationWebhooks.calendar.trim() || null,
          form: integrationWebhooks.form.trim() || null,
        },
      }, workspaceId);
      showToast('Integration webhooks saved');
      await fetchCampaigns();
    } catch (error) {
      console.error('Error saving integrations:', error);
      showToast('Failed to save integrations');
    } finally {
      setIsSavingIntegrations(false);
    }
  };

  return {
    // state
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
    // setters
    setNewCampaignName,
    setNewCampaignDescription,
    setNewCampaignAgentId,
    setSelectedCampaignId,
    setLeadImportText,
    setBatchSizeByCampaignId,
    setIntegrationWebhooks,
    // derived
    selectedCampaignLeads,
    selectedCampaign,
    // handlers
    fetchCampaigns,
    fetchCampaignStats,
    fetchCampaignLeads,
    createCampaign,
    setCampaignStatus,
    callNextLead,
    callLeadBatch,
    importLeadsToCampaign,
    exportCampaignLeadsCsv,
    saveCampaignIntegrations,
  };
}
