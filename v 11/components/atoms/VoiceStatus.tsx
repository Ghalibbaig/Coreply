import React from 'react';

type VoiceStatusState = 'ready' | 'connecting' | 'listening' | 'talking' | 'ended' | 'error';

export interface VoiceStatusProps {
  state: VoiceStatusState;
  label?: string;
  duration?: string;
  accentColor?: string;
  className?: string;
}

const stateLabels: Record<VoiceStatusState, string> = {
  ready: 'Ready',
  connecting: 'Connecting',
  listening: 'Listening',
  talking: 'Talking',
  ended: 'Call ended',
  error: 'Connection error',
};

export const VoiceStatus: React.FC<VoiceStatusProps> = ({
  state,
  label,
  duration,
  accentColor,
  className = '',
}) => {
  const isActive = state === 'talking' || state === 'listening';
  const isError = state === 'error';

  return (
    <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] ${className}`}
      style={{
        color: isError ? 'rgb(var(--color-error-rgb))' : accentColor || 'rgb(var(--color-primary-600-rgb))',
        borderColor: isError ? 'rgb(var(--color-error-rgb) / 0.20)' : 'rgb(var(--color-primary-500-rgb) / 0.18)',
        backgroundColor: isError ? 'rgb(var(--color-error-rgb) / 0.08)' : 'rgb(var(--color-primary-500-rgb) / 0.08)',
      }}
      role="status"
      aria-live="polite"
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${isActive ? 'motion-safe:animate-pulse' : ''}`}
        style={{ backgroundColor: 'currentColor' }}
      />
      <span>{label || stateLabels[state]}</span>
      {duration && <span className="font-mono tracking-widest">{duration}</span>}
    </div>
  );
};
