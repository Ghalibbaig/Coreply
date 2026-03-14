import React from 'react';
import { type CampaignLead, type OutboundCampaign } from '../../../../lib/callsApi';

interface IntegrationWebhooks {
  crm: string;
  calendar: string;
  form: string;
}

interface CallsLeadsSectionProps {
  campaigns: OutboundCampaign[];
  selectedCampaignId: string;
  selectedCampaignLeads: CampaignLead[];
  leadImportText: string;
  integrationWebhooks: IntegrationWebhooks;
  isImportingLeads: boolean;
  isSavingIntegrations: boolean;
  isLoadingCampaignLeads: string | null;
  setSelectedCampaignId: (campaignId: string) => void;
  setLeadImportText: (value: string) => void;
  setIntegrationWebhooks: React.Dispatch<React.SetStateAction<IntegrationWebhooks>>;
  fetchCampaignLeads: (campaignId: string) => Promise<void>;
  exportCampaignLeadsCsv: () => Promise<void>;
  importLeadsToCampaign: () => Promise<void>;
  saveCampaignIntegrations: () => Promise<void>;
}

export function CallsLeadsSection({
  campaigns,
  selectedCampaignId,
  selectedCampaignLeads,
  leadImportText,
  integrationWebhooks,
  isImportingLeads,
  isSavingIntegrations,
  isLoadingCampaignLeads,
  setSelectedCampaignId,
  setLeadImportText,
  setIntegrationWebhooks,
  fetchCampaignLeads,
  exportCampaignLeadsCsv,
  importLeadsToCampaign,
  saveCampaignIntegrations,
}: CallsLeadsSectionProps) {
  return (
    <section id="calls-section-leads" className="rounded-[28px] border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-6 md:p-7 space-y-5">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">Lead operations</p>
          <h3 className="mt-1 text-xl font-extrabold tracking-tight text-gray-900 dark:text-white">Import and manage campaign leads</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => selectedCampaignId && void fetchCampaignLeads(selectedCampaignId)}
            disabled={!selectedCampaignId || isLoadingCampaignLeads === selectedCampaignId}
            className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200 disabled:opacity-50"
          >
            {isLoadingCampaignLeads === selectedCampaignId ? 'Loading leads...' : 'Load leads'}
          </button>
          <button
            onClick={() => void exportCampaignLeadsCsv()}
            disabled={!selectedCampaignId}
            className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200 disabled:opacity-50"
          >
            Export leads CSV
          </button>
          <button
            onClick={() => void importLeadsToCampaign()}
            disabled={!selectedCampaignId || isImportingLeads || !leadImportText.trim()}
            className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700"
          >
            {isImportingLeads ? 'Importing...' : 'Import leads'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] p-4 space-y-3">
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">Campaign</label>
          <select
            value={selectedCampaignId}
            onChange={(e) => setSelectedCampaignId(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a] text-sm font-semibold text-gray-900 dark:text-white"
          >
            <option value="">Select a campaign</option>
            {campaigns.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>{campaign.name}</option>
            ))}
          </select>
          <p className="text-xs text-gray-500 dark:text-gray-400">CSV format: `name,phone,email,company` (header optional).</p>
          <textarea
            rows={7}
            value={leadImportText}
            onChange={(e) => setLeadImportText(e.target.value)}
            placeholder={'name,phone,email,company\nJohn Smith,+15551234567,john@example.com,Acme'}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a] text-sm font-medium text-gray-900 dark:text-white resize-y"
          />
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-gray-900 dark:text-white">Selected campaign leads</p>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              {selectedCampaignLeads.length} lead{selectedCampaignLeads.length === 1 ? '' : 's'}
            </p>
          </div>
          {!selectedCampaignId ? (
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Select a campaign to view and manage leads.</p>
          ) : selectedCampaignLeads.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">No leads yet for this campaign.</p>
          ) : (
            <div className="mt-3 max-h-72 overflow-auto rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a]">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Name</th>
                    <th className="px-3 py-2 font-semibold">Phone</th>
                    <th className="px-3 py-2 font-semibold">Stage</th>
                    <th className="px-3 py-2 font-semibold">Attempts</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedCampaignLeads.map((lead) => (
                    <tr key={lead.id} className="border-t border-gray-100 dark:border-white/10 text-gray-700 dark:text-gray-200">
                      <td className="px-3 py-2 font-medium">{lead.full_name || 'Unknown'}</td>
                      <td className="px-3 py-2">{lead.phone}</td>
                      <td className="px-3 py-2">{lead.stage || '-'}</td>
                      <td className="px-3 py-2">{lead.call_attempts ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] p-4 space-y-3">
        <p className="text-sm font-bold text-gray-900 dark:text-white">Tools integrations (CRM / Calendar / Form)</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">Completed outbound calls will POST structured payloads to these URLs.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="url"
            value={integrationWebhooks.crm}
            onChange={(e) => setIntegrationWebhooks((prev) => ({ ...prev, crm: e.target.value }))}
            placeholder="CRM webhook URL"
            className="px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a] text-xs font-medium text-gray-900 dark:text-white"
          />
          <input
            type="url"
            value={integrationWebhooks.calendar}
            onChange={(e) => setIntegrationWebhooks((prev) => ({ ...prev, calendar: e.target.value }))}
            placeholder="Calendar webhook URL"
            className="px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a] text-xs font-medium text-gray-900 dark:text-white"
          />
          <input
            type="url"
            value={integrationWebhooks.form}
            onChange={(e) => setIntegrationWebhooks((prev) => ({ ...prev, form: e.target.value }))}
            placeholder="Form webhook URL"
            className="px-4 py-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0f172a] text-xs font-medium text-gray-900 dark:text-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void saveCampaignIntegrations()}
            disabled={!selectedCampaignId || isSavingIntegrations}
            className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700"
          >
            {isSavingIntegrations ? 'Saving...' : 'Save integrations'}
          </button>
          {!selectedCampaignId && (
            <p className="text-xs text-gray-500 dark:text-gray-400">Select a campaign to save URLs.</p>
          )}
        </div>
      </div>
    </section>
  );
}