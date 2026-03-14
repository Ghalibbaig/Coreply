import { useMemo, useState } from 'react';
import { escapeCsv } from '../../../../utils/leadCsvParser';
import {
  getVoiceCall,
  listVoiceCalls,
  retryVoiceCall,
  type VoiceCallHistoryItem,
} from '../../../../lib/callsApi';

type HistoryStatusFilter = 'all' | 'completed' | 'failed' | 'in-progress';

interface UseCallsHistoryStateArgs {
  workspaceId: string;
  showToast: (msg: string) => void;
}

export function useCallsHistoryState({ workspaceId, showToast }: UseCallsHistoryStateArgs) {
  const [callHistory, setCallHistory] = useState<VoiceCallHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [selectedCall, setSelectedCall] = useState<VoiceCallHistoryItem | null>(null);
  const [isLoadingCallDetail, setIsLoadingCallDetail] = useState(false);
  const [retryingCallSid, setRetryingCallSid] = useState<string | null>(null);
  const [historyStatusFilter, setHistoryStatusFilter] = useState<HistoryStatusFilter>('all');
  const [historyPhoneFilter, setHistoryPhoneFilter] = useState('');
  const [isCompactView, setIsCompactView] = useState(false);

  const fetchCallHistory = async () => {
    try {
      setIsLoadingHistory(true);
      setCallHistory(await listVoiceCalls(12, workspaceId));
    } catch (error) {
      console.error('Error fetching call history:', error);
      setCallHistory([]);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const fetchCallDetail = async (callSid: string) => {
    try {
      setIsLoadingCallDetail(true);
      setSelectedCall(await getVoiceCall(callSid, workspaceId));
    } catch (error) {
      console.error('Error fetching call detail:', error);
      showToast('Failed to load call details');
    } finally {
      setIsLoadingCallDetail(false);
    }
  };

  const retryCall = async (call: VoiceCallHistoryItem) => {
    if (!call.call_sid) {
      showToast('Cannot retry this call because SID is missing');
      return;
    }

    try {
      setRetryingCallSid(call.call_sid);
      await retryVoiceCall(call.call_sid, workspaceId);

      showToast('Call retried successfully');
      await fetchCallHistory();
    } catch (error) {
      console.error('Error retrying call:', error);
      showToast('Failed to retry call');
    } finally {
      setRetryingCallSid(null);
    }
  };

  const normalizedHistoryPhoneFilter = historyPhoneFilter.trim().toLowerCase();
  const filteredCallHistory = useMemo(
    () =>
      callHistory.filter((call) => {
        const status = String(call.status || '').toLowerCase();
        const matchesStatus =
          historyStatusFilter === 'all' ||
          (historyStatusFilter === 'completed' && status === 'completed') ||
          (historyStatusFilter === 'failed' && ['failed', 'busy', 'no-answer', 'canceled'].includes(status)) ||
          (historyStatusFilter === 'in-progress' &&
            !['completed', 'failed', 'busy', 'no-answer', 'canceled'].includes(status));

        if (!matchesStatus) return false;
        if (!normalizedHistoryPhoneFilter) return true;

        return (
          String(call.to_number || '').toLowerCase().includes(normalizedHistoryPhoneFilter) ||
          String(call.from_number || '').toLowerCase().includes(normalizedHistoryPhoneFilter) ||
          String(call.call_sid || '').toLowerCase().includes(normalizedHistoryPhoneFilter)
        );
      }),
    [callHistory, historyStatusFilter, normalizedHistoryPhoneFilter]
  );

  const historyStats = useMemo(() => {
    const total = filteredCallHistory.length;
    const completed = filteredCallHistory.filter((c) => String(c.status || '').toLowerCase() === 'completed').length;
    const failed = filteredCallHistory.filter((c) =>
      ['failed', 'busy', 'no-answer', 'canceled'].includes(String(c.status || '').toLowerCase())
    ).length;
    const totalSeconds = filteredCallHistory.reduce((sum, c) => sum + Math.max(0, Number(c.duration_seconds || 0)), 0);
    const avgSeconds = total > 0 ? Math.round(totalSeconds / total) : 0;
    return { total, completed, failed, avgSeconds };
  }, [filteredCallHistory]);

  const exportCallHistoryCsv = () => {
    if (filteredCallHistory.length === 0) {
      showToast('No calls to export for current filter');
      return;
    }

    const header = [
      'call_sid',
      'status',
      'direction',
      'from_number',
      'to_number',
      'duration_seconds',
      'created_at',
      'ended_at',
      'sentiment_score',
      'call_summary',
    ];

    const rows = filteredCallHistory.map((call) => [
      call.call_sid || '',
      call.status || '',
      call.direction || '',
      call.from_number || '',
      call.to_number || '',
      Math.max(0, Number(call.duration_seconds || 0)),
      call.created_at || '',
      call.ended_at || '',
      call.sentiment_score ?? '',
      call.call_summary || '',
    ]);

    const csv = [header, ...rows]
      .map((row) => row.map((col) => escapeCsv(col)).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `voice-calls-${workspaceId}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return {
    callHistory,
    isLoadingHistory,
    selectedCall,
    isLoadingCallDetail,
    retryingCallSid,
    historyStatusFilter,
    historyPhoneFilter,
    isCompactView,
    setSelectedCall,
    setHistoryStatusFilter,
    setHistoryPhoneFilter,
    setIsCompactView,
    fetchCallHistory,
    fetchCallDetail,
    retryCall,
    filteredCallHistory,
    historyStats,
    exportCallHistoryCsv,
  };
}
