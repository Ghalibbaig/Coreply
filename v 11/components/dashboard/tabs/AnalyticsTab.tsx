import React, { useState, useMemo } from 'react';

interface AnalyticsTabProps {
  workspaceId?: string;
}

type TimeRange = '7d' | '30d' | '90d';

const AnalyticsTab: React.FC<AnalyticsTabProps> = () => {
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');

  // Simulated analytics data — in production, fetch from Supabase
  const data = useMemo(() => ({
    totalConversations: 1_247,
    totalMessages: 8_932,
    avgResponseTime: '1.2s',
    resolutionRate: 87,
    activeAgents: 4,
    topChannels: [
      { name: 'WhatsApp', count: 523, pct: 42, color: 'bg-green-500' },
      { name: 'Instagram', count: 312, pct: 25, color: 'bg-pink-500' },
      { name: 'Website', count: 287, pct: 23, color: 'bg-blue-500' },
      { name: 'Facebook', count: 125, pct: 10, color: 'bg-indigo-500' },
    ],
    satisfaction: { good: 72, neutral: 18, bad: 10 },
    hourlyVolume: [12, 8, 5, 3, 2, 4, 15, 35, 52, 48, 42, 38, 45, 50, 47, 40, 35, 42, 38, 28, 22, 18, 15, 13],
    weeklyTrend: [
      { label: 'Mon', value: 186 },
      { label: 'Tue', value: 215 },
      { label: 'Wed', value: 198 },
      { label: 'Thu', value: 242 },
      { label: 'Fri', value: 178 },
      { label: 'Sat', value: 95 },
      { label: 'Sun', value: 72 },
    ],
  }), [timeRange]);

  const maxWeekly = Math.max(...data.weeklyTrend.map(d => d.value));
  const maxHourly = Math.max(...data.hourlyVolume);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 custom-scrollbar">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white">Analytics</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Real-time performance metrics for your workspace.</p>
        </div>
        <div className="flex bg-gray-100 dark:bg-white/5 rounded-xl p-1 border border-gray-200 dark:border-white/10">
          {(['7d', '30d', '90d'] as TimeRange[]).map(range => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                timeRange === range
                  ? 'bg-white dark:bg-white/10 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
            >
              {range === '7d' ? '7 Days' : range === '30d' ? '30 Days' : '90 Days'}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Conversations', value: data.totalConversations.toLocaleString(), change: '+12%', positive: true },
          { label: 'Messages', value: data.totalMessages.toLocaleString(), change: '+8%', positive: true },
          { label: 'Avg Response', value: data.avgResponseTime, change: '-0.3s', positive: true },
          { label: 'Resolution Rate', value: `${data.resolutionRate}%`, change: '+5%', positive: true },
          { label: 'Active Agents', value: data.activeAgents.toString(), change: '+1', positive: true },
        ].map((kpi, i) => (
          <div key={i} className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-5 hover:border-indigo-500/30 transition-all group">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">{kpi.label}</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">{kpi.value}</p>
            <p className={`text-xs font-semibold mt-1 ${kpi.positive ? 'text-green-600' : 'text-red-500'}`}>
              {kpi.change} vs prev
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Conversations Bar Chart */}
        <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6 uppercase tracking-wider">Weekly Volume</h3>
          <div className="flex items-end gap-3 h-48">
            {data.weeklyTrend.map((day, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-2">
                <span className="text-[10px] font-bold text-gray-500">{day.value}</span>
                <div 
                  className="w-full bg-gradient-to-t from-indigo-500 to-indigo-400 rounded-lg transition-all duration-500 hover:from-indigo-600 hover:to-indigo-500"
                  style={{ height: `${(day.value / maxWeekly) * 100}%`, minHeight: '8px' }}
                />
                <span className="text-[10px] font-bold text-gray-400">{day.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Channel Distribution */}
        <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6 uppercase tracking-wider">Channel Distribution</h3>
          <div className="space-y-4">
            {data.topChannels.map((ch, i) => (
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
        </div>

        {/* Hourly Activity Heat Map */}
        <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6 uppercase tracking-wider">Hourly Activity</h3>
          <div className="grid grid-cols-12 gap-1.5">
            {data.hourlyVolume.map((v, i) => {
              const intensity = v / maxHourly;
              return (
                <div key={i} className="flex flex-col items-center gap-1">
                  <div
                    className="w-full aspect-square rounded-md transition-all"
                    style={{ 
                      backgroundColor: `rgba(99, 102, 241, ${0.1 + intensity * 0.8})`,
                    }}
                    title={`${i}:00 — ${v} messages`}
                  />
                  {i % 3 === 0 && (
                    <span className="text-[8px] text-gray-400 font-bold">{i}h</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Satisfaction Score */}
        <div className="bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06] rounded-2xl p-6">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6 uppercase tracking-wider">Customer Satisfaction</h3>
          <div className="flex items-center justify-center gap-8 py-4">
            {[
              { emoji: '😊', label: 'Good', value: data.satisfaction.good, color: 'text-green-500' },
              { emoji: '😐', label: 'Neutral', value: data.satisfaction.neutral, color: 'text-yellow-500' },
              { emoji: '😞', label: 'Bad', value: data.satisfaction.bad, color: 'text-red-500' },
            ].map((s, i) => (
              <div key={i} className="text-center">
                <div className="text-4xl mb-2">{s.emoji}</div>
                <div className={`text-2xl font-extrabold ${s.color}`}>{s.value}%</div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{s.label}</div>
              </div>
            ))}
          </div>
          <div className="w-full h-3 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden flex mt-4">
            <div className="bg-green-500 h-full" style={{ width: `${data.satisfaction.good}%` }} />
            <div className="bg-yellow-400 h-full" style={{ width: `${data.satisfaction.neutral}%` }} />
            <div className="bg-red-500 h-full" style={{ width: `${data.satisfaction.bad}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsTab;
