import React from 'react';
import { supabase } from '../../lib/supabase';

interface WorkflowMonitorPanelProps {
    agentId: string;
    workspaceId: string;
}

const CHAN_DOT: Record<string, string> = {
    whatsapp: 'bg-green-500',
    facebook: 'bg-blue-600',
    instagram: 'bg-pink-500',
    web: 'bg-violet-500',
    telegram: 'bg-sky-500',
    email: 'bg-emerald-600',
    voice: 'bg-amber-500',
    tiktok: 'bg-gray-800',
};

const WorkflowMonitorPanel: React.FC<WorkflowMonitorPanelProps> = ({ agentId, workspaceId }) => {
    const [conversations, setConversations] = React.useState<any[]>([]);
    const [selectedConvId, setSelectedConvId] = React.useState<string | null>(null);
    const [messages, setMessages] = React.useState<any[]>([]);
    const [isLoading, setIsLoading] = React.useState(true);

    React.useEffect(() => {
        const load = async () => {
            setIsLoading(true);
            let query = supabase
                .from('inbox_conversations')
                .select('id, contact_name, channel, status, last_message_preview, updated_at, unread, workspace_id')
                .eq('agent_id', agentId)
                .order('updated_at', { ascending: false })
                .limit(50);
            if (workspaceId) {
                query = query.eq('workspace_id', workspaceId);
            }
            const { data } = await query;
            setConversations(data || []);
            setIsLoading(false);
        };
        load();
        const sub = supabase
            .channel(`wf-monitor-${agentId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations', filter: `agent_id=eq.${agentId}` }, load)
            .subscribe();
        return () => { supabase.removeChannel(sub); };
    }, [agentId, workspaceId]);

    React.useEffect(() => {
        if (!selectedConvId) return;
        if (!conversations.some(c => c.id === selectedConvId)) {
            setSelectedConvId(null);
            setMessages([]);
        }
    }, [conversations, selectedConvId]);

    React.useEffect(() => {
        if (!selectedConvId) {
            setMessages([]);
            return;
        }
        const loadMsgs = async () => {
            const { data } = await supabase
                .from('inbox_messages')
                .select('*')
                .eq('conversation_id', selectedConvId)
                .order('created_at', { ascending: true });
            setMessages(data || []);
        };
        loadMsgs();
        const sub = supabase
            .channel(`wf-msgs-${selectedConvId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_messages', filter: `conversation_id=eq.${selectedConvId}` }, loadMsgs)
            .subscribe();
        return () => { supabase.removeChannel(sub); };
    }, [selectedConvId]);

    const selConv = conversations.find(c => c.id === selectedConvId);

    return (
        <div className="h-full flex overflow-hidden bg-gray-50 dark:bg-[#08090D]">
            {/* Conversation list */}
            <div className="w-72 shrink-0 border-r border-gray-200 dark:border-white/5 flex flex-col bg-white dark:bg-[#0D1117]">
                <div className="px-5 py-4 border-b border-gray-200 dark:border-white/5">
                    <h2 className="text-[10px] font-black text-primary-600 dark:text-primary-400 uppercase tracking-[0.2em]">Workflow Monitor</h2>
                    <p className="text-[9px] text-gray-400 mt-0.5 uppercase tracking-widest">{conversations.length} conversations</p>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {isLoading ? (
                        <div className="flex items-center justify-center h-32">
                            <div className="w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                        </div>
                    ) : conversations.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-32 gap-1 px-4 text-center">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">No traffic yet</p>
                            <p className="text-[9px] text-gray-400">Live conversations will appear once messages arrive</p>
                        </div>
                    ) : conversations.map(c => (
                        <button
                            key={c.id}
                            onClick={() => setSelectedConvId(c.id)}
                            className={`w-full text-left px-4 py-3.5 border-b border-gray-100 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${
                                selectedConvId === c.id ? 'bg-primary-50 dark:bg-primary-900/20 border-l-2 border-l-primary-500' : ''
                            }`}
                        >
                            <div className="flex items-center gap-2.5">
                                <div className={`w-2 h-2 rounded-full shrink-0 ${CHAN_DOT[c.channel] || 'bg-gray-400'}`} />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <p className="text-[10px] font-black text-gray-900 dark:text-white truncate uppercase">
                                            {c.contact_name || 'Visitor'}
                                        </p>
                                        {c.unread && <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />}
                                    </div>
                                    <p className="text-[9px] text-gray-400 truncate mt-0.5">{c.last_message_preview || '...'}</p>
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Message timeline */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {!selectedConvId ? (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="text-center">
                            <div className="w-16 h-16 rounded-2xl bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center mx-auto mb-4">
                                <svg className="w-8 h-8 text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                </svg>
                            </div>
                            <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest">Select a conversation</p>
                            <p className="text-[9px] text-gray-400 mt-1">Message timeline trace will appear here</p>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="px-6 py-3 border-b border-gray-200 dark:border-white/5 bg-white dark:bg-[#0D1117] flex items-center justify-between shrink-0">
                            <div>
                                <p className="text-[10px] font-black text-gray-900 dark:text-white uppercase tracking-widest">
                                    {selConv?.contact_name || 'Visitor'}
                                </p>
                                <p className="text-[9px] text-gray-400 uppercase tracking-wider">
                                    {selConv?.channel} · {messages.length} messages
                                </p>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest ${
                                selConv?.status === 'open' || selConv?.status === 'Open'
                                    ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600'
                                    : 'bg-gray-100 dark:bg-white/10 text-gray-500'
                            }`}>
                                {selConv?.status || 'open'}
                            </span>
                        </div>
                        <div className="flex-1 overflow-y-auto px-6 py-5 custom-scrollbar space-y-3">
                            {messages.map((msg, idx) => {
                                const isUser = msg.role === 'user';
                                const isNote = msg.type === 'note';
                                const time = new Date(msg.created_at).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    second: '2-digit',
                                });
                                return (
                                    <div key={msg.id} className="flex gap-3 items-start">
                                        <div className={`mt-2 w-2.5 h-2.5 rounded-full shrink-0 ${
                                            isNote ? 'bg-amber-400' : isUser ? 'bg-blue-500' : 'bg-emerald-500'
                                        }`} />
                                        <div className={`flex-1 rounded-2xl border px-4 py-3 ${
                                            isNote
                                                ? 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800/30'
                                                : isUser
                                                    ? 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800/30'
                                                    : 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/30'
                                        }`}>
                                            <div className="flex items-center gap-2 mb-1.5">
                                                <span className={`text-[9px] font-black uppercase tracking-widest ${
                                                    isNote ? 'text-amber-600' : isUser ? 'text-blue-600' : 'text-emerald-600'
                                                }`}>
                                                    {isNote ? '📝 Internal Note' : isUser ? '↙ User' : '↗ Agent'}
                                                </span>
                                                <span className="text-[9px] text-gray-400 font-mono">{time}</span>
                                                {idx === 0 && (
                                                    <span className="px-1.5 py-0.5 rounded bg-primary-50 dark:bg-primary-900/20 text-[8px] text-primary-500 font-black">
                                                        START
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-gray-800 dark:text-gray-200 leading-relaxed">
                                                {msg.content}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                            {messages.length === 0 && (
                                <p className="text-center py-8 text-[10px] text-gray-400 uppercase tracking-widest">
                                    No messages in this conversation
                                </p>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default WorkflowMonitorPanel;
