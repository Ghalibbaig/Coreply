export interface WidgetSchedule {
  timezone: string;
  start: string;
  end: string;
  minutes: number;
  days: number[];
}

export function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function minutes(value: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error('Set valid opening and closing times.');
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}

export function availableDays(schedule: WidgetSchedule, events: { event_date: string; event_time: string }[], now = new Date()) {
  const { timezone, start, end, days, minutes: duration } = schedule;
  const open = minutes(start);
  const close = minutes(end);
  if (!timezone || !Array.isArray(days) || !days.length || ![15, 30, 60, 90, 120].includes(duration) || open + duration > close) {
    throw new Error('Check booking hours, timezone, weekdays and duration.');
  }
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
  }).formatToParts(now);
  const local = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const today = `${local.year}-${local.month}-${local.day}`;
  const first = Date.parse(`${today}T00:00:00Z`);
  const dates: Record<string, string[]> = {};
  for (let i = 0; i < 60; i++) {
    const day = new Date(first + i * 86400000);
    const date = day.toISOString().slice(0, 10);
    dates[date] = [];
    if (!days.includes(day.getUTCDay())) continue;
    const busy = events.filter(e => e.event_date === date && e.event_time)
      .map(e => minutes(e.event_time.slice(0, 5)));
    for (let t = open; t + duration <= close; t += duration) {
      if (!i && clock(t) <= `${local.hour}:${local.minute}`) continue;
      if (!busy.some(other => Math.abs(t - other) < duration)) dates[date].push(clock(t));
    }
  }
  return dates;
}

export function endTime(time: string, duration: number) {
  return clock(minutes(time) + duration);
}
