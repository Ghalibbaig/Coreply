import React from 'react';
import { type Agent } from '../../../../types';
import { type CampaignStats, type OutboundCampaign } from '../../../../lib/callsApi';

interface CallsCampaignsSectionProps {
  campaigns: OutboundCampaign[];
  agents: Agent[];
  campaignStatsById: Record<string, CampaignStats>;
  batchSizeByCampaignId: Record<string, number>;
  newCampaignName: string;
  newCampaignDescription: string;
  newCampaignAgentId: string;
  isLoadingCampaigns: boolean;
  isCreatingCampaign: boolean;
  isRunningCampaignAction: string | null;
  setNewCampaignName: (value: string) => void;
  setNewCampaignDescription: (value: string) => void;
  setNewCampaignAgentId: (value: string) => void;
  setBatchSizeByCampaignId: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  fetchCampaigns: () => Promise<void>;
  createCampaign: () => Promise<void>;
  setCampaignStatus: (campaignId: string, status: OutboundCampaign['status']) => Promise<void>;
  callNextLead: (campaignId: string) => Promise<void>;
  callLeadBatch: (campaignId: string) => Promise<void>;
  formatDuration: (seconds?: number) => string;
}

export function CallsCampaignsSection({
  campaigns,
  agents,
  campaignStatsById,
  batchSizeByCampaignId,
  newCampaignName,
  newCampaignDescription,
  newCampaignAgentId,
  isLoadingCampaigns,
  isCreatingCampaign,
  isRunningCampaignAction,
  setNewCampaignName,
  setNewCampaignDescription,
  setNewCampaignAgentId,
  setBatchSizeByCampaignId,
  fetchCampaigns,
  createCampaign,
  setCampaignStatus,
  callNextLead,
  callLeadBatch,
  formatDuration,
}: CallsCampaignsSectionProps) {
  return (
    <section id="calls-section-campaigns" className="rounded-[28px] border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-6 md:p-7 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">Campaign control</p>
          <h3 className="mt-1 text-xl font-extrabold tracking-tight text-gray-900 dark:text-white">Outbound sales campaigns</h3>
        </div>
        <button
          onClick={() => void fetchCampaigns()}
          disabled={isLoadingCampaigns}
          className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200 disabled:opacity-50"
        >
          {isLoadingCampaigns ? 'Refreshing...' : 'Refresh campaigns'}
        </button>
      </div>

      <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] p-4">
        <p className="text-sm font-bold text-gray-900 dark:text-white">Create campaign</p>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            value={newCampaignName}
            onChange={(e) => setNewCampaignName(e.target.value)}
            placeholder="Campaign name"
            className="md:col-span-1 px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a] text-sm font-medium text-gray-800 dark:text-gray-100"
          />
          <input
            type="text"
            value={newCampaignDescription}
            onChange={(e) => setNewCampaignDescription(e.target.value)}
            placeholder="Short description"
            className="md:col-span-2 px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a] text-sm font-medium text-gray-800 dark:text-gray-100"
          />
          <select
            value={newCampaignAgentId}
            onChange={(e) => setNewCampaignAgentId(e.target.value)}
            className="md:col-span-1 px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a] text-sm font-semibold text-gray-800 dark:text-gray-100"
          >
            <option value="">Assign agent (optional)</option>
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>{agent.name}</option>
            ))}
          </select>
        </div>
        <div className="mt-3">
          <button
            onClick={() => void createCampaign()}
            disabled={isCreatingCampaign}
            className="px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700"
          >
            {isCreatingCampaign ? 'Creating...' : 'Create campaign'}
          </button>
        </div>
      </div>

      {campaigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 dark:border-white/10 p-4 text-sm text-gray-500 dark:text-gray-400">
          {isLoadingCampaigns ? 'Loading campaigns...' : 'No campaigns yet. Create your first sales campaign above.'}
        </div>
      ) : (
        <div className="space-y-3">
          {campaigns.map((campaign) => {
            const stats = campaignStatsById[campaign.id];
            const assignedAgent = agents.find((agent) => agent.id === campaign.assigned_agent_id);
            const isStatusAction = isRunningCampaignAction === `status:${campaign.id}`;
            const isCallAction = isRunningCampaignAction === `call:${campaign.id}`;
            const isBatchAction = isRunningCampaignAction === `batch:${campaign.id}`;

            return (
              <div key={campaign.id} className="rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a] p-4">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                  <div>
                    <h4 className="text-base font-bold text-gray-900 dark:text-white">{campaign.name}</h4>
                    {campaign.description && (
                      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{campaign.description}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span className="px-2 py-1 rounded-full bg-gray-100 dark:bg-white/10">Status: {campaign.status}</span>
                      <span className="px-2 py-1 rounded-full bg-gray-100 dark:bg-white/10">Agent: {assignedAgent?.name || 'Unassigned'}</span>
                      <span className="px-2 py-1 rounded-full bg-gray-100 dark:bg-white/10">Timezone: {campaign.timezone || 'UTC'}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {campaign.status !== 'active' ? (
                      <button
                        onClick={() => void setCampaignStatus(campaign.id, 'active')}
                        disabled={isStatusAction}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700"
                      >
                        {isStatusAction ? 'Updating...' : 'Activate'}
                      </button>
                    ) : (
                      <button
                        onClick={() => void setCampaignStatus(campaign.id, 'paused')}
                        disabled={isStatusAction}
                        className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700"
                      >
                        {isStatusAction ? 'Updating...' : 'Pause'}
                      </button>
                    )}
                    <button
                      onClick={() => void callNextLead(campaign.id)}
                      disabled={isCallAction || !campaign.assigned_agent_id}
                      className="px-3 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700"
                    >
                      {isCallAction ? 'Dialing...' : 'Call next lead'}
                    </button>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={25}
                        value={batchSizeByCampaignId[campaign.id] || 5}
                        onChange={(e) => setBatchSizeByCampaignId((prev) => ({
                          ...prev,
                          [campaign.id]: Number(e.target.value || 5),
                        }))}
                        className="w-16 px-2 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-xs font-semibold text-gray-900 dark:text-white"
                      />
                      <button
                        onClick={() => void callLeadBatch(campaign.id)}
                        disabled={isBatchAction || !campaign.assigned_agent_id}
                        className="px-3 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-semibold disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700"
                      >
                        {isBatchAction ? 'Starting...' : 'Call batch'}
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 md:grid-cols-6 gap-2">
                  <div className="rounded-xl bg-gray-50 dark:bg-white/5 p-2.5">
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Leads</p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{stats?.total_leads ?? '-'}</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 dark:bg-white/5 p-2.5">
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Calls</p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{stats?.total_calls ?? '-'}</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 dark:bg-white/5 p-2.5">
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Connected</p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{stats?.connected_calls ?? '-'}</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 dark:bg-white/5 p-2.5">
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Booked</p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{stats?.booked_leads ?? '-'}</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 dark:bg-white/5 p-2.5">
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Appointments</p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{stats?.appointments ?? '-'}</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 dark:bg-white/5 p-2.5">
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Avg talk</p>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{typeof stats?.average_talk_seconds === 'number' ? formatDuration(stats.average_talk_seconds) : '-'}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}