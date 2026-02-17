
import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ConfigProvider } from '../context/ConfigContext';
import ChatbotPreview from './ChatbotPreview';
import { Agent, ChatbotConfig } from '../types';
import { BotIcon } from './icons/BotIcon';

interface PublicAgentChatProps {
    agentId: string;
}

const PublicAgentChat: React.FC<PublicAgentChatProps> = ({ agentId }) => {
    const [config, setConfig] = useState<ChatbotConfig | null>(null);
    const [workspaceId, setWorkspaceId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    // Start minimized by default so the button shows in the small iframe
    const [isMinimized, setIsMinimized] = useState(true);

    useEffect(() => {
        const fetchAgentData = async () => {
            // FIX: Guard clause for invalid IDs
            if (!agentId || agentId === 'null' || agentId === 'undefined') {
                setError("Invalid Agent ID provided.");
                setIsLoading(false);
                return;
            }

            try {
                // Fetch public agent details
                const { data, error } = await supabase
                    .from('agents')
                    .select('config, workspace_id')
                    .eq('id', agentId)
                    .single();

                if (error) throw error;
                if (!data) throw new Error("Agent not found");

                setConfig(data.config as ChatbotConfig);
                setWorkspaceId(data.workspace_id);
            } catch (err: any) {
                console.error("Public Chat Load Error:", err);
                setError(err.message || "Failed to load assistant.");
            } finally {
                setIsLoading(false);
            }
        };

        fetchAgentData();
    }, [agentId]);

    // Listen for messages from parent window (widget.js)
    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.data === 'open') {
                setIsMinimized(false);
            }
            if (event.data === 'close') {
                setIsMinimized(true);
            }
        };
        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, []);

    const toggleMinimize = (minimized: boolean) => {
        setIsMinimized(minimized);
        // Communicate change to parent widget.js to resize iframe container
        if (window.parent) {
            window.parent.postMessage(minimized ? 'collapse' : 'expand', '*');
        }
    };

    const handleGreetingVisibilityChange = (visible: boolean) => {
        if (window.parent) {
            window.parent.postMessage(visible ? 'greeting-expand' : 'greeting-collapse', '*');
        }
    };

    if (isLoading) {
        return (
            <div className="h-screen w-full flex flex-col items-center justify-center bg-transparent text-gray-500">
                <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4"></div>
            </div>
        );
    }

    if (error || !config || !workspaceId) {
        return (
            <div className="h-screen w-full flex flex-col items-center justify-center bg-white dark:bg-[#020617] p-6 text-center border border-red-100 rounded-2xl shadow-xl">
                <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center text-red-500 mb-6">
                    <BotIcon className="w-8 h-8" />
                </div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Unavailable</h1>
                <p className="text-gray-500 dark:text-gray-400 max-w-md text-sm">{error}</p>
            </div>
        );
    }

    return (
        <ConfigProvider initialConfig={config} agentId={agentId}>
            <div className={`w-full h-full bg-transparent flex justify-end items-end`}>
                <div className={`w-full h-full transition-all duration-300 ${isMinimized ? 'flex items-end justify-end' : ''}`}>
                    <ChatbotPreview 
                        agentId={agentId} 
                        workspaceId={workspaceId} 
                        isMinimized={isMinimized} 
                        onMinimize={toggleMinimize} 
                        onGreetingVisibilityChange={handleGreetingVisibilityChange}
                        viewMode="mobile"
                        channel="web"
                        isParentSidebarOpen={false}
                    />
                </div>
            </div>
        </ConfigProvider>
    );
};

export default PublicAgentChat;
