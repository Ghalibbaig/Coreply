import React from 'react';
import { Agent, AgentChannel } from '../../types';

const channelDisplay = (channel: AgentChannel) => {
    switch (channel) {
        case 'web': return 'Website Chat Widget';
        case 'whatsapp': return 'WhatsApp';
        case 'facebook': return 'Facebook Messenger';
        case 'instagram': return 'Instagram';
        case 'voice': return 'Voice / Phone';
        case 'telegram': return 'Telegram';
        case 'email': return 'Email';
        default: return String(channel).toUpperCase();
    }
};

const channelSetupNote = (channel: AgentChannel) => {
    switch (channel) {
        case 'whatsapp':
        case 'facebook':
        case 'instagram':
            return 'Connect and manage credentials from the Integrations tab, then assign this channel in Build. Do not install the website widget for social messaging.';
        case 'telegram':
            return 'Connect a Telegram bot in Integrations. CoReply verifies the token and registers a protected webhook automatically; assign Telegram in Build to route messages to this agent.';
        case 'email':
            return 'Email behavior can be configured in Build. Email delivery credentials are not configured by this publishing screen.';
        case 'voice':
            return 'Configure the voice provider and phone number in the voice settings before publishing.';
        default:
            return 'This channel does not use the website chat widget. Complete its channel-specific connection and assignment before publishing.';
    }
};

interface DeployPanelProps {
    agentId: string;
    channel: AgentChannel;
    workspaceId?: string;
    status: Agent['status'];
    isChangingStatus: boolean;
    onStatusChange: (status: Agent['status']) => void;
    showToast: (message: string) => void;
}

const DeployPanel: React.FC<DeployPanelProps> = ({ agentId, channel, status, isChangingStatus, onStatusChange, showToast }) => {
    const isLive = status === 'Live';
    const isWebsiteWidget = channel === 'web';
    const origin = typeof window === 'undefined' ? '' : window.location.origin;
    const snippet = `<script async src="${origin}/widget.js" data-agent-id="${agentId}"></script>`;
    const previewUrl = `${origin}/?chat=${encodeURIComponent(agentId)}`;

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(snippet);
            showToast('Widget snippet copied.');
        } catch (error) {
            console.error('Could not copy widget snippet:', error);
            showToast('Could not copy the widget snippet. Select and copy it manually.');
        }
    };

    return (
        <div className="p-6 bg-white dark:bg-[#0B0C10] rounded-2xl border border-gray-100 dark:border-white/10 shadow-sm">
            <div className="mb-6 flex flex-col gap-4 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <h3 className="text-lg font-black">Agent status</h3>
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${isLive
                                ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                                : 'bg-gray-200 text-gray-700 dark:bg-white/10 dark:text-gray-300'}`}
                        >
                            {status}
                        </span>
                    </div>
                    <p className="mt-1 text-sm text-gray-500">
                        {isLive
                            ? 'This agent answers on the website widget, voice and connected channels.'
                            : 'Only the builder preview works until the agent is live. The website widget, voice and connected channels stay off.'}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => onStatusChange(isLive ? 'Draft' : 'Live')}
                    disabled={isChangingStatus}
                    className={`shrink-0 rounded-lg px-4 py-2 font-bold disabled:opacity-50 ${isLive
                        ? 'bg-gray-200 text-gray-800 dark:bg-white/10 dark:text-gray-100'
                        : 'bg-green-600 text-white'}`}
                >
                    {isChangingStatus ? 'Updating…' : isLive ? 'Take offline' : 'Go Live'}
                </button>
            </div>
            <h3 className="text-lg font-black mb-2">Deploy: {channelDisplay(channel)}</h3>
            {isWebsiteWidget ? (
                <>
                    <p className="text-sm text-gray-500 mb-4">Add this script to your website to load the CoReply chat widget.</p>
                    <div className="mb-4">
                        <label htmlFor="agent-widget-snippet" className="text-xs font-bold uppercase text-gray-500">Embed Snippet</label>
                        <textarea
                            id="agent-widget-snippet"
                            readOnly
                            rows={3}
                            value={snippet}
                            onFocus={event => event.currentTarget.select()}
                            className="w-full mt-2 p-3 rounded-lg border bg-gray-50 dark:bg-[#07080A] text-xs font-mono"
                        />
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={handleCopy} className="px-4 py-2 bg-primary-600 text-white rounded-lg font-bold">Copy Snippet</button>
                        <a href={previewUrl} target="_blank" rel="noreferrer" className="px-4 py-2 bg-gray-100 dark:bg-white/5 rounded-lg font-bold">Open Preview</a>
                    </div>
                </>
            ) : (
                <div role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
                    <h4 className="font-bold mb-1">Channel-specific setup</h4>
                    <p>{channelSetupNote(channel)}</p>
                </div>
            )}
        </div>
    );
};

export default DeployPanel;
