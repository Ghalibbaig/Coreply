import React from 'react';
import { AgentChannel } from '../../types';

const channelDisplay = (c: AgentChannel) => {
    switch (c) {
        case 'web': return 'Website Chat Widget';
        case 'whatsapp': return 'WhatsApp';
        case 'facebook': return 'Facebook Messenger';
        case 'instagram': return 'Instagram';
        case 'voice': return 'Voice / Phone';
        case 'telegram': return 'Telegram';
        case 'email': return 'Email';
        default: return String(c).toUpperCase();
    }
}

const DeployPanel: React.FC<{ agentId: string; channel: AgentChannel; workspaceId?: string }> = ({ agentId, channel }) => {
    const snippet = `<script async src=\"https://example.com/widget.js\"></script>\n<script>window.initAgent && window.initAgent('${agentId}', { channel: '${channel}' });</script>`;

    return (
        <div className="p-6 bg-white dark:bg-[#0B0C10] rounded-2xl border border-gray-100 dark:border-white/10 shadow-sm">
            <h3 className="text-lg font-black mb-2">Deploy: {channelDisplay(channel)}</h3>
            <p className="text-sm text-gray-500 mb-4">Embed this snippet on your site or share the channel-specific integration instructions.</p>

            <div className="mb-4">
                <label className="text-xs font-bold uppercase text-gray-500">Embed Snippet</label>
                <textarea readOnly rows={5} className="w-full mt-2 p-3 rounded-lg border bg-gray-50 dark:bg-[#07080A] text-xs font-mono">{snippet}</textarea>
            </div>

            <div className="flex items-center gap-3">
                <button onClick={() => { navigator.clipboard.writeText(snippet); }} className="px-4 py-2 bg-primary-600 text-white rounded-lg font-bold">Copy Snippet</button>
                <a href={`https://example.com/preview/${agentId}?channel=${channel}`} target="_blank" rel="noreferrer" className="px-4 py-2 bg-gray-100 dark:bg-white/5 rounded-lg font-bold">Open Preview</a>
            </div>
        </div>
    );
}

export default DeployPanel;
