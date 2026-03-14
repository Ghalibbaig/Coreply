import React from 'react';
import { type VoiceCallHistoryItem } from '../../../../lib/callsApi';

interface CallDetailContentProps {
  call: VoiceCallHistoryItem;
  onClose: () => void;
  formatDuration: (seconds?: number) => string;
}

export function CallDetailContent({ call, onClose, formatDuration }: CallDetailContentProps) {
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">Call detail</p>
          <h3 className="mt-1 text-xl font-extrabold tracking-tight text-gray-900 dark:text-white">{call.call_sid || call.id}</h3>
        </div>
        <button
          onClick={onClose}
          className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200"
        >
          Close
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-semibold text-gray-700 dark:text-gray-300">
        <p><span className="font-black">Status:</span> {call.status || 'unknown'}</p>
        <p><span className="font-black">Direction:</span> {call.direction || 'call'}</p>
        <p><span className="font-black">From:</span> {call.from_number || 'N/A'}</p>
        <p><span className="font-black">To:</span> {call.to_number || 'N/A'}</p>
        <p><span className="font-black">Duration:</span> {formatDuration(call.duration_seconds)}</p>
        <p><span className="font-black">Created:</span> {call.created_at ? new Date(call.created_at).toLocaleString() : 'N/A'}</p>
      </div>

      {call.recording_url && (
        <div className="mt-5">
          <a
            href={call.recording_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            Open recording
          </a>
        </div>
      )}

      {call.call_summary && (
        <div className="mt-6 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] p-4">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">AI summary</p>
          <p className="mt-2 text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{call.call_summary}</p>
        </div>
      )}

      <div className="mt-6 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111827] p-4">
        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">Transcript</p>
        <pre className="mt-2 whitespace-pre-wrap text-xs text-gray-700 dark:text-gray-300 font-medium leading-relaxed">
          {call.transcript || 'Transcript not available yet.'}
        </pre>
      </div>
    </>
  );
}