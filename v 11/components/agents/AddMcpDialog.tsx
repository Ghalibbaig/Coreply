import React, { useState } from 'react';
import { McpConnection } from '../../types';

const AddMcpDialog: React.FC<{ onClose: () => void; onAdd: (c: McpConnection) => void }> = ({ onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [transport, setTransport] = useState<'http' | 'sse' | 'websocket'>('http');
  const [authType, setAuthType] = useState<'none' | 'basic' | 'bearer' | 'apiKey'>('none');
  const [authValue, setAuthValue] = useState('');

  const submit = () => {
    const conn: McpConnection = {
      id: `mcp-${Date.now()}`,
      name: name || 'MCP Server',
      url,
      transport,
      auth: authType === 'none' ? undefined : { type: authType, value: authValue },
      status: 'authenticating',
      toolCount: 0,
      enabled: true,
    };
    onAdd(conn);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md bg-white dark:bg-[#0B0C0F] rounded-2xl p-6 border border-gray-200 dark:border-white/10">
        <h3 className="font-bold text-lg mb-2">Add MCP Server</h3>
        <p className="text-sm text-gray-500 mb-4">Provide the MCP server details to connect it as a tool source.</p>
        <div className="flex flex-col gap-3">
          <input className="input" placeholder="Name" value={name} onChange={e => setName(e.target.value)} />
          <input className="input" placeholder="https://example.com/mcp" value={url} onChange={e => setUrl(e.target.value)} />
          <div className="flex gap-2">
            <select className="input flex-1" value={transport} onChange={e => setTransport(e.target.value as any)}>
              <option value="http">HTTP</option>
              <option value="sse">SSE</option>
              <option value="websocket">WebSocket</option>
            </select>
            <select className="input w-36" value={authType} onChange={e => setAuthType(e.target.value as any)}>
              <option value="none">No auth</option>
              <option value="basic">Basic</option>
              <option value="bearer">Bearer</option>
              <option value="apiKey">API Key</option>
            </select>
          </div>
          {authType !== 'none' && (
            <input className="input" placeholder="Auth value" value={authValue} onChange={e => setAuthValue(e.target.value)} />
          )}
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2 rounded-lg bg-gray-100">Cancel</button>
          <button onClick={submit} className="px-4 py-2 rounded-lg bg-primary-600 text-white">Add</button>
        </div>
      </div>
    </div>
  );
};

export default AddMcpDialog;
