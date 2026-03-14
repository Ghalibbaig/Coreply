import React from 'react';
import { type Agent } from '../../../../types';
import { type VoiceSettingsRecord } from '../../../../lib/callsApi';

interface CallsDialerSectionProps {
  agents: Agent[];
  defaultOutboundAgentId: string;
  fromNumber: string;
  testNumber: string;
  isCalling: boolean;
  settings: VoiceSettingsRecord | null;
  setDefaultOutboundAgentId: (value: string) => void;
  setFromNumber: (value: string) => void;
  setTestNumber: (value: string) => void;
  handleTestCall: () => Promise<void>;
}

export function CallsDialerSection({
  agents,
  defaultOutboundAgentId,
  fromNumber,
  testNumber,
  isCalling,
  settings,
  setDefaultOutboundAgentId,
  setFromNumber,
  setTestNumber,
  handleTestCall,
}: CallsDialerSectionProps) {
  return (
    <section id="calls-section-dialer" className="rounded-[28px] border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-6 md:p-7 space-y-6">
      <div>
        <p className="text-xs font-semibold text-sky-600 dark:text-sky-300">Outbound dialer</p>
        <h3 className="mt-1.5 text-xl font-extrabold tracking-tight text-gray-900 dark:text-white">Choose agent and place calls</h3>
        <p className="mt-2 text-sm md:text-[15px] text-gray-600 dark:text-gray-400 leading-relaxed">
          Outbound calling is a workspace tool. Pick the agent that should speak on the call, then dial a test number or use this same setup later for campaigns.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">Outbound agent</label>
          <select
            value={defaultOutboundAgentId}
            onChange={(e) => setDefaultOutboundAgentId(e.target.value)}
            className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-sm font-semibold text-gray-900 dark:text-white outline-none"
          >
            <option value="">Select an agent</option>
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>{agent.name}</option>
            ))}
          </select>
          <p className="mt-2 text-xs font-medium text-gray-500 dark:text-gray-400 leading-relaxed">
            This agent's system prompt is used for outbound calls.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">Caller ID override</label>
          <input
            type="tel"
            value={fromNumber}
            onChange={(e) => setFromNumber(e.target.value)}
            placeholder="Optional: +1 555 123 4567"
            className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-sm font-semibold text-gray-900 dark:text-white outline-none"
          />
          <p className="mt-2 text-xs font-medium text-gray-500 dark:text-gray-400 leading-relaxed">
            Leave blank to use the primary provider number.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2">Call target</label>
          <input
            type="tel"
            value={testNumber}
            onChange={(e) => setTestNumber(e.target.value)}
            placeholder="+1 555 222 9999"
            className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-sm font-semibold text-gray-900 dark:text-white outline-none"
          />
        </div>

        <div className="flex items-end">
          <button
            onClick={() => void handleTestCall()}
            disabled={isCalling || !settings?.is_active || !defaultOutboundAgentId}
            className="w-full px-4 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700 text-white text-sm font-bold transition-colors"
          >
            {isCalling ? 'Calling...' : 'Call now'}
          </button>
        </div>
      </div>

      <div className="rounded-3xl border border-sky-100 dark:border-sky-500/20 bg-sky-50/70 dark:bg-sky-900/10 p-5">
        <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">What belongs where</p>
        <div className="mt-3 space-y-1 text-sm font-medium text-sky-900 dark:text-sky-100">
          <p>Inbound: Agent Builder Phone Call channel.</p>
          <p>Outbound + Credentials: this Calls tab.</p>
        </div>
      </div>
    </section>
  );
}