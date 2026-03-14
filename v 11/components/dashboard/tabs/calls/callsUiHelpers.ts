export function formatCallDuration(totalSeconds?: number): string {
  const seconds = Math.max(0, Number(totalSeconds || 0));
  const minutes = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return `${minutes}:${String(rem).padStart(2, '0')}`;
}

export function getCallStatusTone(status?: string | null): string {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'completed') {
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
  }
  if (normalized === 'failed' || normalized === 'busy' || normalized === 'no-answer' || normalized === 'canceled') {
    return 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300';
  }
  return 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300';
}