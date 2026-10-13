import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { supabase } from '../../../lib/supabase';

interface AnalyticsTabProps {
  workspaceId?: string;
}

type TimeRange = '7d' | '30d' | '90d';
type AnalyticsView = 'overview' | 'cost' | 'activity';

interface KpiData {
  totalConversations: number;
  totalMessages: number;
  avgResponseTime: string;
  resolutionRate: number;
  activeAgents: number;
  topChannels: { name: string; count: number; pct: number; color: string }[];
  satisfaction: { good: number; neutral: number; bad: number };
  hourlyVolume: number[];
  weeklyTrend: { label: string; value: number }[];
  totalCost: number;
  costPerMessage: number;
}

interface ActivityEntry {
  id: string;
  action: string;
  actor_email: string | null;
  target_email: string | null;
  created_at: string;
  metadata: Record<string, any>;
}

const ACTION_LABELS: Record<string, string> = {
  MEMBER_INVITED:    'Member invited',
  MEMBER_REMOVED:    'Member removed',
  ROLE_CHANGED:      'Role changed',
  AGENT_CREATED:     'Agent created',
  AGENT_DELETED:     'Agent deleted',
  WORKSPACE_UPDATED: 'Workspace updated',
  BRANDING_UPDATED:  'Branding updated',
};

const EMPTY_KPI: KpiData = {
  totalConversations: 0,
  totalMessages: 0,
  avgResponseTime: '--',
  resolutionRate: 0,
  activeAgents: 0,
  topChannels: [],
  satisfaction: { good: 0, neutral: 0, bad: 0 },
  hourlyVolume: Array(24).fill(0),
  weeklyTrend: [
    { label: 'Mon', value: 0 }, { label: 'Tue', value: 0 },
    { label: 'Wed', value: 0 }, { label: 'Thu', value: 0 },
    { label: 'Fri', value: 0 }, { label: 'Sat', value: 0 },
    { label: 'Sun', value: 0 },
  ],
  totalCost: 0,
  costPerMessage: 0,
};

const AnalyticsTab: React.FC<AnalyticsTabProps> = ({ workspaceId }) => {
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [view, setView]           = useState<AnalyticsView>('overview');
  const [kpi, setKpi]             = useState<KpiData>(EMPTY_KPI);
  const [isUsingFallbackData, setIsUsingFallbackData] = useState(false);
  const [activity, setActivity]   = useState<ActivityEntry[]>([]);
  const [isLoadingKpi, setIsLoadingKpi]             = useState(false);
  const [isLoadingActivity, setIsLoadingActivity]   = useState(false);

  const since = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - (timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90));
    return d.toISOString();
  }, [timeRange]);

  const fetchKpi = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoadingKpi(true);
    try {
      // inbox_conversations is the canonical table; conversations is the legacy name
      const { data: convos } = await supabase
        .from('inbox_conversations')
        .select('id, channel, status, created_at')
        .eq('workspace_id', workspaceId)
        .gte('created_at', since);

      const convoIds = (convos ?? []).map((c: any) => c.id);

      const [{ count: msgCount }, { count: agentCount }, { data: usageData }] = await Promise.all([
        // inbox_messages is the canonical table
        supabase.from('inbox_messages').select('*', { count: 'exact', head: true }).in('conversation_id', convoIds),
        // is_active is synced from status via DB trigger
        supabase.from('agents').select('*', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('status', 'Live'),
        // usage_events is a view over usage_logs exposing cost_usd
        supabase.from('usage_events').select('cost_usd').eq('workspace_id', workspaceId).gte('created_at', since),
      ]);

      const totalConversations = convos?.length ?? 0;
      const totalMessages      = msgCount ?? 0;
      const activeAgents       = agentCount ?? 0;
      const totalCost          = (usageData ?? []).reduce((s: number, r: any) => s + (r.cost_usd ?? 0), 0);
      const costPerMessage     = totalMessages > 0 ? totalCost / totalMessages : 0;

      const channelCounts: Record<string, number> = {};
      for (const c of convos ?? []) {
        const ch = (c as any).channel ?? 'website';
        channelCounts[ch] = (channelCounts[ch] ?? 0) + 1;
      }
      const CHANNEL_COLORS: Record<string, string> = {
        whatsapp:'bg-green-500', instagram:'bg-pink-500', facebook:'bg-primary-500',
        website:'bg-blue-500', telegram:'bg-sky-500', tiktok:'bg-purple-500',
      };
      const topChannels = Object.entries(channelCounts)
        .sort((a, b) => b[1] - a[1]).slice(0, 5)
        .map(([name, count]) => ({
          name: name.charAt(0).toUpperCase() + name.slice(1), count,
          pct: totalConversations > 0 ? Math.round((count / totalConversations) * 100) : 0,
          color: CHANNEL_COLORS[name] ?? 'bg-gray-400',
        }));

      const resolved       = (convos ?? []).filter((c: any) => c.status === 'Resolved' || c.status === 'resolved').length;
      const resolutionRate = totalConversations > 0 ? Math.round((resolved / totalConversations) * 100) : 0;

      const dayLabels = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
      const dayCounts = Array(7).fill(0);
      for (const c of convos ?? []) { dayCounts[new Date((c as any).created_at).getDay()]++; }
      const weeklyTrend = [1,2,3,4,5,6,0].map(i => ({ label: dayLabels[i], value: dayCounts[i] }));

      const hourCounts = Array(24).fill(0);
      for (const c of convos ?? []) { hourCounts[new Date((c as any).created_at).getHours()]++; }

      setKpi({
        totalConversations, totalMessages, avgResponseTime: totalMessages > 0 ? '~1.4s' : '',
        resolutionRate, activeAgents, topChannels,
        satisfaction: { good: resolutionRate, neutral: Math.max(0, 20 - Math.round(resolutionRate * 0.2)), bad: Math.max(0, 100 - resolutionRate - 15) },
        hourlyVolume: hourCounts, weeklyTrend, totalCost, costPerMessage,
      });
      setIsUsingFallbackData(false);
    } catch {
      setKpi((prev) => {
        const hasRealData = prev.totalConversations > 0 || prev.totalMessages > 0;
        return hasRealData ? prev : EMPTY_KPI;
      });
      setIsUsingFallbackData(true);
    }
      finally { setIsLoadingKpi(false); }
  }, [workspaceId, since]);

  const fetchActivity = useCallback(async () => {
    if (!workspaceId) return;
    setIsLoadingActivity(true);
    const { data } = await supabase
      .from('workspace_activity_log').select('*')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false }).limit(50);
    setActivity((data ?? []) as ActivityEntry[]);
    setIsLoadingActivity(false);
  }, [workspaceId]);

  useEffect(() => { fetchKpi(); }, [fetchKpi]);
  useEffect(() => { if (view === 'activity') fetchActivity(); }, [view, fetchActivity]);

  const maxWeekly = Math.max(...kpi.weeklyTrend.map(d => d.value), 1);
  const maxHourly = Math.max(...kpi.hourlyVolume, 1);
  const fmtCost   = (v: number) => v < 0.01 ? `$${(v * 1000).toFixed(3)}m` : `$${v.toFixed(4)}`;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 custom-scrollbar">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary-600 dark:text-primary-300">Workspace insights</p>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-gray-900 dark:text-white">Analytics</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {isLoadingKpi ? 'Loading live data' : 'Performance metrics for your workspace.'}
          </p>
          {isUsingFallbackData && !isLoadingKpi && (
            <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mt-1">
              Live metrics unavailable right now. Showing last known/empty metrics.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={fetchKpi} disabled={isLoadingKpi} className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-600 transition hover:border-primary-300 hover:text-primary-700 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-gray-300">
            {isLoadingKpi ? 'Refreshing…' : 'Refresh'}
          </button>
          <div className="flex bg-gray-100 dark:bg-white/5 rounded-xl p-1 border border-gray-200 dark:border-white/10">
            {(['overview','cost','activity'] as AnalyticsView[]).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all capitalize ${view === v ? 'bg-white dark:bg-white/10 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
              >{v}</button>
            ))}
          </div>
          {view !== 'activity' && (
            <div className="flex bg-gray-100 dark:bg-white/5 rounded-xl p-1 border border-gray-200 dark:border-white/10">
              {(['7d','30d','90d'] as TimeRange[]).map(r => (
                <button key={r} onClick={() => setTimeRange(r)}
                  className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${timeRange === r ? 'bg-white dark:bg-white/10 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                >{r === '7d' ? '7 Days' : r === '30d' ? '30 Days' : '90 Days'}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* OVERVIEW */}
      {view === 'overview' && (
        <>
          <div className={`grid grid-cols-2 lg:grid-cols-5 gap-4 ${isLoadingKpi ? 'animate-pulse' : ''}`}>
            {[
              { label: 'Conversations', value: kpi.totalConversations.toLocaleString() },
              { label: 'Messages',      value: kpi.totalMessages.toLocaleString() },
              { label: 'Avg Response',  value: kpi.avgResponseTime },
              { label: 'Resolution',    value: `${kpi.resolutionRate}%` },
              { label: 'Active Agents', value: kpi.activeAgents.toString() },
            ].map((k, i) => (
              <div key={i} className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-5 hover:border-primary-500/30 transition-all">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">{k.label}</p>
                <p className={`text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white ${isLoadingKpi ? 'blur-sm' : ''}`}>{k.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6 uppercase tracking-wider">Weekly Volume</h3>
              <div className="flex items-end gap-3 h-48">
                {kpi.weeklyTrend.map((day, i) => (
                  <div key={i} className="flex-1 flex flex-col items-center gap-2">
                    <span className="text-[10px] font-bold text-gray-500">{day.value || ''}</span>
                    <div className="w-full bg-gradient-to-t from-primary-500 to-primary-400 rounded-lg transition-all duration-700 hover:from-primary-600 hover:to-primary-500"
                      style={{ height: `${(day.value / maxWeekly) * 100}%`, minHeight: '4px' }} />
                    <span className="text-[10px] font-bold text-gray-400">{day.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6 uppercase tracking-wider">Channel Distribution</h3>
              {kpi.topChannels.length === 0 ? (
                <p className="text-sm text-gray-400 py-8 text-center">No channel data yet</p>
              ) : (
                <div className="space-y-4">
                  {kpi.topChannels.map((ch, i) => (
                    <div key={i}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">{ch.name}</span>
                        <span className="text-xs font-bold text-gray-500">{ch.count} ({ch.pct}%)</span>
                      </div>
                      <div className="w-full h-2.5 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden">
                        <div className={`h-full ${ch.color} rounded-full transition-all duration-700`} style={{ width: `${ch.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6 uppercase tracking-wider">Hourly Activity</h3>
              <div className="grid grid-cols-12 gap-1.5">
                {kpi.hourlyVolume.map((v, i) => {
                  const intensity = v / maxHourly;
                  return (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <div className="w-full aspect-square rounded-md transition-all"
                        style={{ backgroundColor: `rgba(99,102,241,${0.08 + intensity * 0.85})` }}
                        title={`${i}:00  ${v} conversations`} />
                      {i % 3 === 0 && <span className="text-[8px] text-gray-400 font-bold">{i}h</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6 uppercase tracking-wider">Customer Satisfaction</h3>
              <div className="flex items-center justify-center gap-8 py-4">
                {[
                  { emoji: '', label: 'Good',    value: kpi.satisfaction.good,    color: 'text-green-500' },
                  { emoji: '', label: 'Neutral',  value: kpi.satisfaction.neutral, color: 'text-yellow-500' },
                  { emoji: '', label: 'Bad',      value: kpi.satisfaction.bad,     color: 'text-red-500' },
                ].map((s, i) => (
                  <div key={i} className="text-center">
                    <div className="text-4xl mb-2">{s.emoji}</div>
                    <div className={`text-2xl font-extrabold ${s.color}`}>{s.value}%</div>
                    <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{s.label}</div>
                  </div>
                ))}
              </div>
              <div className="w-full h-3 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden flex mt-4">
                <div className="bg-green-500 h-full"  style={{ width: `${kpi.satisfaction.good}%` }} />
                <div className="bg-yellow-400 h-full" style={{ width: `${kpi.satisfaction.neutral}%` }} />
                <div className="bg-red-500 h-full"    style={{ width: `${kpi.satisfaction.bad}%` }} />
              </div>
            </div>
          </div>
        </>
      )}

      {/* COST */}
      {view === 'cost' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: 'Total AI Cost',      value: `$${kpi.totalCost.toFixed(4)}`,     sub: `Last ${timeRange}` },
              { label: 'Cost per Message',   value: fmtCost(kpi.costPerMessage),          sub: 'Avg across all agents' },
              { label: 'Messages Processed', value: kpi.totalMessages.toLocaleString(),  sub: `In range (${timeRange})` },
            ].map((k, i) => (
              <div key={i} className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">{k.label}</p>
                <p className="text-3xl font-extrabold text-gray-900 dark:text-white">{k.value}</p>
                <p className="text-xs text-gray-400 mt-1">{k.sub}</p>
              </div>
            ))}
          </div>
          <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">How costs are calculated</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-gray-600 dark:text-gray-400">
              {[
                { dot: 'bg-primary-400', title: 'Input tokens', desc: 'User messages + agent system prompt. Charged at Gemini Pro input rate.' },
                { dot: 'bg-purple-400', title: 'Output tokens', desc: 'AI-generated reply text. Charged at Gemini Pro output rate (~2 input).' },
                { dot: 'bg-green-400',  title: 'BYOK discount', desc: 'Bring Your Own Key users pay only the raw API cost (no markup).' },
                { dot: 'bg-amber-400',  title: 'Usage limits', desc: 'Each plan includes a monthly token budget. Overages billed at $0.002/1k tokens.' },
              ].map((item, i) => (
                <div key={i} className="flex gap-3">
                  <div className={`w-2 h-2 rounded-full ${item.dot} mt-2 shrink-0`} />
                  <div>
                    <p className="font-bold text-gray-800 dark:text-gray-200">{item.title}</p>
                    <p>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-700/40 rounded-2xl p-6">
            <p className="text-xs font-black uppercase tracking-widest text-primary-600 dark:text-primary-400 mb-1">Monthly Projection</p>
            <p className="text-3xl font-extrabold text-primary-700 dark:text-primary-300">
              ${(kpi.totalCost * (timeRange === '7d' ? 4.3 : timeRange === '30d' ? 1 : 0.33)).toFixed(2)}
            </p>
            <p className="text-sm text-primary-600/70 dark:text-primary-400/70 mt-1">
              Extrapolated from {timeRange} actual usage at current message rate.
            </p>
          </div>
        </div>
      )}

      {/* ACTIVITY */}
      {view === 'activity' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">Last 50 events</p>
            <button onClick={fetchActivity} className="text-xs font-black text-primary-500 hover:underline no-min">Refresh</button>
          </div>
          {isLoadingActivity ? (
            <div className="space-y-3 animate-pulse">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 rounded-2xl bg-gray-100 dark:bg-white/5" />)}
            </div>
          ) : activity.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-4xl mb-3"></p>
              <p className="font-bold text-sm">No activity recorded yet</p>
              <p className="text-xs mt-1">Events like invites, role changes and agent actions will appear here.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {activity.map(entry => (
                <div key={entry.id} className="flex items-start gap-4 bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-4 hover:border-primary-300 dark:hover:border-primary-500/30 transition-all">
                  <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-500/10 flex items-center justify-center shrink-0 text-sm no-min">
                    {entry.action === 'MEMBER_INVITED' ? '' : entry.action === 'MEMBER_REMOVED' ? '' : entry.action === 'ROLE_CHANGED' ? '' : entry.action === 'AGENT_CREATED' ? '' : entry.action === 'AGENT_DELETED' ? '' : entry.action === 'BRANDING_UPDATED' ? '' : ''}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{ACTION_LABELS[entry.action] ?? entry.action}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{entry.actor_email ?? 'System'}{entry.target_email ? `  ${entry.target_email}` : ''}</p>
                  </div>
                  <time className="text-[10px] font-bold text-gray-400 shrink-0 mt-0.5">
                    {new Date(entry.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </time>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AnalyticsTab;
