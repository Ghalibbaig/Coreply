import React from 'react';
import { McpConnection } from '../../types';
import AddMcpDialog from './AddMcpDialog';
import { useConfig } from '../../context/ConfigContext';

const BUILTIN_TOOLS = [
  { id: 'crm_lookup', name: 'CRM Lookup', description: 'Query CRM records by customer id' },
  { id: 'calendar', name: 'Calendar', description: 'Read/Write calendar events' },
  { id: 'send_email', name: 'Send Email', description: 'Dispatch templated emails' },
  { id: 'kb_search', name: 'Knowledge Search', description: 'Search knowledge base' },
];

const ToolsMcpTab: React.FC = () => {
  const { config, setConfig } = useConfig();
  const toolsEnabled: Record<string, boolean> = (config.integrationConfig?.builder_tools_enabled) || { crm_lookup: true, calendar: true, send_email: false, kb_search: true };
  const mcpList: McpConnection[] = (config.integrationConfig?.mcpConnections) || [];
  const [showAdd, setShowAdd] = React.useState(false);

  const toggleTool = (id: string) => {
    const next = { ...toolsEnabled, [id]: !toolsEnabled[id] };
    setConfig(prev => ({
      ...prev,
      integrationConfig: {
        ...(prev.integrationConfig || {}),
        builder_tools_enabled: next
      }
    }));
  };

  const addMcp = (c: McpConnection) => {
    const next = [...mcpList, c];
    setConfig(prev => ({
      ...prev,
      integrationConfig: {
        ...(prev.integrationConfig || {}),
        mcpConnections: next
      }
    }));
  };

  const toggleMcp = (id: string) => {
    const next = mcpList.map(m => m.id === id ? { ...m, enabled: !m.enabled } : m);
    setConfig(prev => ({
      ...prev,
      integrationConfig: {
        ...(prev.integrationConfig || {}),
        mcpConnections: next
      }
    }));
  };

  return (
    <div className="p-4">
      <h3 className="font-bold text-lg mb-2">Built-in Tools</h3>
      <p className="text-sm text-gray-500 mb-4">Enable or disable built-in tools for this agent.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {BUILTIN_TOOLS.map(t => (
          <div key={t.id} className="flex items-center justify-between p-3 border rounded-lg bg-white dark:bg-[#0B0C0F] border-gray-200 dark:border-white/5">
            <div>
              <div className="font-bold text-sm">{t.name}</div>
              <div className="text-xs text-gray-500">{t.description}</div>
            </div>
            <label className="switch">
              <input type="checkbox" checked={!!toolsEnabled[t.id]} onChange={() => toggleTool(t.id)} />
              <span className="slider" />
            </label>
          </div>
        ))}
      </div>

      <hr className="my-6" />

      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-lg">MCP Connectors</h3>
        <button onClick={() => setShowAdd(true)} className="px-3 py-1.5 bg-primary-600 text-white rounded-lg">Add MCP server</button>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {mcpList.length === 0 && <div className="text-sm text-gray-500">No MCP servers connected yet.</div>}
        {mcpList.map(m => (
          <div key={m.id} className="flex items-center justify-between p-3 border rounded-lg bg-white dark:bg-[#0B0C0F] border-gray-200 dark:border-white/5">
            <div>
              <div className="font-bold">{m.name}</div>
              <div className="text-xs text-gray-500">{m.url} • {m.transport.toUpperCase()}</div>
            </div>
            <div className="flex items-center gap-3">
              <div className={`text-xs px-2 py-1 rounded ${m.status === 'ready' ? 'bg-green-100 text-green-700' : m.status === 'authenticating' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>{m.status}</div>
              <label className="switch">
                <input type="checkbox" checked={!!m.enabled} onChange={() => toggleMcp(m.id)} />
                <span className="slider" />
              </label>
            </div>
          </div>
        ))}
      </div>

      {showAdd && <AddMcpDialog onClose={() => setShowAdd(false)} onAdd={addMcp} />}
    </div>
  );
};

export default ToolsMcpTab;
