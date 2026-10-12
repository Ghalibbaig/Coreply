import React, { useState } from 'react';
import { type VoiceCallHistoryItem } from '../../../../lib/callsApi';

type HistoryStatusFilter = 'all' | 'completed' | 'failed' | 'in-progress';

interface CallsAnalyticsSectionProps {
  isCompactView: boolean;
  isLoadingHistory: boolean;
  isLoadingCallDetail: boolean;
  retryingCallSid: string | null;
  historyStatusFilter: HistoryStatusFilter;
  historyPhoneFilter: string;
  filteredCallHistory: VoiceCallHistoryItem[];
  selectedCall: VoiceCallHistoryItem | null;
  historyStats: {
    total: number;
    completed: number;
    failed: number;
    avgSeconds: number;
  };
  setIsCompactView: React.Dispatch<React.SetStateAction<boolean>>;
  setHistoryStatusFilter: (value: HistoryStatusFilter) => void;
  setHistoryPhoneFilter: (value: string) => void;
  exportCallHistoryCsv: () => void;
  fetchCallHistory: () => Promise<void>;
  fetchCallDetail: (callSid: string) => Promise<void>;
  retryCall: (call: VoiceCallHistoryItem) => Promise<void>;
  formatDuration: (seconds?: number) => string;
  getStatusTone: (status?: string | null) => string;
  renderCallDetailContent: (call: VoiceCallHistoryItem) => React.ReactNode;
}

export function CallsAnalyticsSection({
  isCompactView,
  isLoadingHistory,
  isLoadingCallDetail,
  retryingCallSid,
  historyStatusFilter,
  historyPhoneFilter,
  filteredCallHistory,
  selectedCall,
  historyStats,
  setIsCompactView,
  setHistoryStatusFilter,
  setHistoryPhoneFilter,
  exportCallHistoryCsv,
  fetchCallHistory,
  fetchCallDetail,
  retryCall,
  formatDuration,
  getStatusTone,
  renderCallDetailContent,
}: CallsAnalyticsSectionProps) {
  // Pagination state
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(filteredCallHistory.length / PAGE_SIZE) || 1;
  const paginatedHistory = filteredCallHistory.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setPage(newPage);
  };

  // Reset to first page if filter changes
  React.useEffect(() => { setPage(1); }, [filteredCallHistory]);

  return (
    <section id="calls-section-analytics" className="rounded-[28px] border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-6 md:p-7 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">Call analytics</p>
          <h3 className="mt-1 text-xl font-extrabold tracking-tight text-gray-900 dark:text-white">Recent calls</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setIsCompactView((prev) => !prev)}
            className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200"
          >
            {isCompactView ? 'Comfort View' : 'Compact View'}
          </button>
          <button
            onClick={exportCallHistoryCsv}
            className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            Export CSV
          </button>
          <button
            onClick={() => void fetchCallHistory()}
            disabled={isLoadingHistory}
            className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200 disabled:opacity-50"
          >
            {isLoadingHistory ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] p-3">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">Total</p>
          <p className="mt-1 text-lg font-black text-gray-900 dark:text-white">{historyStats.total}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50 dark:bg-emerald-900/10 p-3">
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">Completed</p>
          <p className="mt-1 text-lg font-black text-emerald-700 dark:text-emerald-200">{historyStats.completed}</p>
        </div>
        <div className="rounded-2xl border border-red-200 dark:border-red-500/20 bg-red-50 dark:bg-red-900/10 p-3">
          <p className="text-xs font-semibold text-red-600 dark:text-red-300">Failed</p>
          <p className="mt-1 text-lg font-black text-red-700 dark:text-red-200">{historyStats.failed}</p>
        </div>
        <div className="rounded-2xl border border-primary-200 dark:border-primary-500/20 bg-primary-50 dark:bg-primary-900/10 p-3">
          <p className="text-xs font-semibold text-primary-600 dark:text-primary-300">Avg Duration</p>
          <p className="mt-1 text-lg font-black text-primary-700 dark:text-primary-200">{formatDuration(historyStats.avgSeconds)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <select
          value={historyStatusFilter}
          onChange={(e) => setHistoryStatusFilter(e.target.value as HistoryStatusFilter)}
          className="px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-sm font-semibold text-gray-800 dark:text-gray-100"
        >
          <option value="all">All statuses</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed/No Answer</option>
          <option value="in-progress">In progress</option>
        </select>
        <input
          type="text"
          value={historyPhoneFilter}
          onChange={(e) => setHistoryPhoneFilter(e.target.value)}
          placeholder="Filter by phone or SID"
          className="md:col-span-2 px-4 py-3.5 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] text-sm font-medium text-gray-800 dark:text-gray-100"
        />
      </div>

      {filteredCallHistory.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 dark:border-white/10 p-4 text-xs font-medium text-gray-500 dark:text-gray-400">
          {isLoadingHistory ? 'Loading calls...' : 'No calls matched current filter.'}
        </div>
      ) : (
        <>
          <div className={`space-y-3 ${selectedCall ? 'xl:grid xl:grid-cols-[1.1fr,0.9fr] xl:gap-4 xl:space-y-0' : ''}`}>
            <div className="space-y-3">
              {paginatedHistory.map((call) => (
                <div key={call.id} className={`rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] ${isCompactView ? 'p-3.5' : 'p-4 md:p-5'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{(call.direction || 'call').toUpperCase()}</p>
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStatusTone(call.status)}`}>
                        {call.status || 'unknown'}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {call.created_at ? new Date(call.created_at).toLocaleString() : 'Unknown time'}
                    </p>
                  </div>
                  <p className="mt-2 text-sm text-gray-700 dark:text-gray-300 font-semibold">
                    {call.from_number || 'N/A'} → {call.to_number || 'N/A'}
                  </p>
                  <p className="mt-1 text-xs font-medium text-gray-500 dark:text-gray-400">
                    Duration: {formatDuration(call.duration_seconds)}
                    {call.call_sid ? ` • SID: ${call.call_sid}` : ''}
                  </p>
                  {!isCompactView && call.call_summary && (
                    <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">{call.call_summary}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      onClick={() => call.call_sid && void fetchCallDetail(call.call_sid)}
                      disabled={!call.call_sid || isLoadingCallDetail}
                      className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200 disabled:opacity-50"
                    >
                      {isLoadingCallDetail ? 'Loading...' : 'View details'}
                    </button>
                    <button
                      onClick={() => void retryCall(call)}
                      disabled={!call.call_sid || retryingCallSid === call.call_sid}
                      className="px-3 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold disabled:bg-gray-300 disabled:text-gray-500 dark:disabled:bg-gray-700"
                    >
                      {retryingCallSid === call.call_sid ? 'Retrying...' : 'Retry call'}
                    </button>
                    {call.recording_url && (
                      <a
                        href={call.recording_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Recording
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {selectedCall && (
              <div className="hidden xl:block rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0b0f1a] p-5 h-fit sticky top-6">
                {renderCallDetailContent(selectedCall)}
              </div>
            )}
          </div>
          {/* Pagination controls */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-4">
              <button
                onClick={() => handlePageChange(page - 1)}
                disabled={page === 1}
                className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200 disabled:opacity-50"
              >
                Previous
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => handlePageChange(p)}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold mx-0.5 ${p === page ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200'}`}
                >
                  {p}
                </button>
              ))}
              <button
                onClick={() => handlePageChange(page + 1)}
                disabled={page === totalPages}
                className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}