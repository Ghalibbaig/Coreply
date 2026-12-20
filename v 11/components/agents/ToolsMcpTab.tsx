import React from 'react';
import { BookOpen, CalendarDays, Mail, UsersRound } from 'lucide-react';
import { McpConnection } from '../../types';
import { useConfig } from '../../context/ConfigContext';

const BUILTIN_TOOLS = [
  { id: 'crm_lookup', name: 'CRM Lookup', description: 'Query CRM records by customer id', icon: UsersRound },
  { id: 'calendar', name: 'Calendar', description: 'Read/Write calendar events', icon: CalendarDays },
  { id: 'send_email', name: 'Send Email', description: 'Dispatch templated emails', icon: Mail },
  { id: 'kb_search', name: 'Knowledge Search', description: 'Search knowledge base', icon: BookOpen },
];

const ToolsMcpTab: React.FC = () => {
  const { config, setConfig } = useConfig();
  const toolsEnabled: Record<string, boolean> = (config.integrationConfig?.builder_tools_enabled) || { crm_lookup: true, calendar: true, send_email: false, kb_search: true };
  const mcpList: McpConnection[] = (config.integrationConfig?.mcpConnections) || [];
  const removeMcp = (id: string) => {
    setConfig(prev => ({
      ...prev,
      integrationConfig: {
        ...(prev.integrationConfig || {}),
        mcpConnections: mcpList.filter(m => m.id !== id)
      }
    }));
  };

  return (
    <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
      <h3 className="font-bold text-lg mb-2">Built-in Tools</h3>
      <p className="text-sm text-gray-500 mb-4">These tool switches are not connected to the agent runtime yet. Existing selections are shown for reference and do not control the agent.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {BUILTIN_TOOLS.map(t => (
          <label key={t.id} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-white/10 dark:bg-[#0B0C0F]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300"><t.icon className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-sm">{t.name}</div>
              <div className="text-xs text-gray-500">{t.description}</div>
            </div>
            <input aria-label={t.name} type="checkbox" checked={!!toolsEnabled[t.id]} disabled className="h-4 w-4 shrink-0 accent-primary-600" />
          </label>
        ))}
      </div>

      <hr className="my-6" />

      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-lg">MCP Connectors</h3>
      </div>
      <p className="text-sm text-gray-500 mb-3">MCP connections are not supported yet. Existing entries are unverified and cannot run. Remove an entry and save to delete it from this agent's configuration.</p>
      <div className="grid grid-cols-1 gap-3">
        {mcpList.length === 0 && <div className="text-sm text-gray-500">No MCP server entries.</div>}
        {mcpList.map(m => (
          <div key={m.id} className="flex items-center justify-between p-3 border rounded-lg bg-white dark:bg-[#0B0C0F] border-gray-200 dark:border-white/5">
            <div>
              <div className="font-bold">{m.name}</div>
              <div className="text-xs text-gray-500">{m.url} • {m.transport.toUpperCase()}</div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-500">Unverified</span>
              <button type="button" onClick={() => removeMcp(m.id)} aria-label={`Remove ${m.name}`} className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-red-600 dark:border-white/10">Remove</button>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};

export default ToolsMcpTab;
