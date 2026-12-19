import React, { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { availableDays, endTime, type WidgetSchedule } from '../server/services/widgetSchedule';

export const bookingFields = z.object({
    title: z.string(), date: z.string(), time: z.string(), customer_name: z.string(),
    email: z.string(), phone: z.string(), location: z.string(),
});
export type BookingFields = z.infer<typeof bookingFields>;

const availability = z.object({
    dates: z.record(z.string(), z.array(z.string())),
    timezone: z.string(), minutes: z.number(),
});
const receipt = z.object({ success: z.literal(true), calendar_event_id: z.string().min(1), appointment_id: z.string().min(1) });
const labels = {
    title: 'Service', customer_name: 'Name', email: 'Email', phone: 'Phone', location: 'Location',
};
const button = 'rounded-lg border px-3 py-2 text-sm disabled:opacity-50 transition-colors hover:bg-primary-50 dark:hover:bg-slate-700';

interface Props {
    initial: BookingFields;
    schedule?: WidgetSchedule;
    workspace: string;
    agent: string;
    conversation: string | null;
    preview: boolean;
    cancel: () => void;
    complete: (summary: string) => void;
}

export function BookingReview({ initial, schedule, workspace, agent, conversation, preview, cancel, complete }: Props) {
    const [fields, setFields] = useState(initial);
    const [review, setReview] = useState(false);
    const [busy, setBusy] = useState(false);
    const sending = useRef(false);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    const [dates, setDates] = useState<Record<string, string[]>>();
    const [month, setMonth] = useState('');
    const { date, time } = fields;
    const months = [...new Set(Object.keys(dates || {}).map(day => day.slice(0, 7)))];
    const slots = dates?.[date] || [];
    const update = (patch: Partial<BookingFields>) => setFields(prev => ({ ...prev, ...patch }));

    useEffect(() => {
        if (!schedule) return;
        const controller = new AbortController();
        async function load() {
            if (preview) return availableDays(schedule!, []);
            const response = await fetch('/api/public/availability', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                signal: controller.signal, body: JSON.stringify({ workspace_id: workspace, agent_id: agent }),
            });
            if (!response.ok) throw new Error('Could not check availability. Please retry.');
            const data = availability.parse(await response.json());
            if (data.timezone !== schedule!.timezone || data.minutes !== schedule!.minutes) {
                throw new Error('Booking hours changed. Please reload this chat.');
            }
            return data.dates;
        }
        setDates(undefined);
        load().then(days => {
            if (controller.signal.aborted) return;
            setDates(days);
            const first = Object.keys(days).find(d => days[d].length) || Object.keys(days)[0];
            setMonth((days[initial.date]?.length ? initial.date : first).slice(0, 7));
        }).catch(err => {
            if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Calendar unavailable.');
        });
        return () => controller.abort();
    }, [agent, workspace, preview, schedule, retry, initial.date]);

    const valid = !schedule || slots.includes(time);
    const when = review && valid ? `${new Date(date).toLocaleDateString('en', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    })} at ${time}${schedule ? `–${endTime(time, schedule.minutes)} (${schedule.timezone})` : ''}` : '';
    async function confirm() {
        if (!review || !valid || sending.current) return;
        if (preview) {
            complete(`**Preview only — no booking created**\n${fields.title} · ${when}`);
            return;
        }
        sending.current = true;
        setBusy(true);
        setError('');
        try {
            const response = await fetch('/api/public/book', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...fields, workspace_id: workspace, agent_id: agent, conversation_id: conversation,
                    email: fields.email.trim() || null, phone: fields.phone.trim() || null, location: fields.location.trim() || null }),
            });
            if (response.status === 409) {
                update({ time: '' });
                setReview(false);
                setRetry(n => n + 1);
                setError('That time is no longer available. Choose another time.');
                return;
            }
            if (response.status === 422) {
                setError('Check your details before confirming.');
                setReview(false);
                return;
            }
            if (!response.ok) throw new Error('Confirmation failed');
            const result = receipt.parse(await response.json());
            complete(`**Booking confirmed**\n${fields.title} · ${when}\nReference: ${result.appointment_id}`);
        } catch {
            setError('We could not verify this booking. Check your bookings before retrying.');
        } finally {
            sending.current = false;
            setBusy(false);
        }
    }

    const visible = Object.keys(dates || {}).filter(day => day.startsWith(month));
    const next = Object.keys(dates || {}).find(day => day > date && dates![day].length);
    return <section aria-label="Book appointment" className="grid min-w-0 gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
        {review ? <>
            <strong>Review your booking</strong>
            <p>{when}</p>
            <dl className="break-words">
                {Object.entries(labels).map(([key, label]) => {
                    const value = fields[key as keyof BookingFields];
                    return value && <div key={key}><dt className="inline font-medium">{label}: </dt><dd className="inline">{value}</dd></div>;
                })}
            </dl>
            <button type="button" className="rounded-lg bg-primary-600 p-3 text-white" disabled={busy || !valid} onClick={confirm}>
                {busy ? 'Confirming…' : 'Confirm booking'}
            </button>
            <button type="button" className={button} disabled={busy} onClick={() => setReview(false)}>Edit details</button>
        </> : <form className="grid min-w-0 gap-3" onSubmit={e => {
            e.preventDefault();
            if (valid && fields.title.trim() && fields.customer_name.trim()) {
                setError('');
                setReview(true);
            } else setError('Check the service, name and available time.');
        }}>
            <label>Service<input className="block w-full rounded-lg border bg-transparent p-2" required maxLength={200}
                value={fields.title} onChange={e => update({ title: e.target.value })} /></label>
            {schedule && <div className="grid gap-2">
                <strong>Choose a date · {schedule.timezone}</strong>
                {!dates && (error ? <button type="button" className={button} onClick={() => { setError(''); setRetry(n => n + 1); }}>Retry calendar</button> : <span role="status">Checking availability…</span>)}
                {visible.length > 0 && <>
                    <div className="flex items-center justify-between">
                        <button type="button" className={button} aria-label="Previous month" disabled={month === months[0]} onClick={() => setMonth(months[months.indexOf(month)-1])}>‹</button>
                        <strong aria-live="polite">{new Date(`${month}-01T12:00:00Z`).toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</strong>
                        <button type="button" className={button} aria-label="Next month" disabled={month === months.at(-1)} onClick={() => setMonth(months[months.indexOf(month)+1])}>›</button>
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center">
                        {['Su','Mo','Tu','We','Th','Fr','Sa'].map(day => <span key={day}>{day}</span>)}
                        {visible.map((day, i) => <button type="button" key={day} aria-label={day} aria-pressed={date === day}
                            aria-current={day === Object.keys(dates!)[0] ? 'date' : undefined}
                            style={i ? undefined : { gridColumnStart: new Date(day).getUTCDay()+1 }}
                            className={`min-h-9 rounded-lg border disabled:opacity-30 ${date === day ? 'bg-primary-600 text-white' : 'enabled:hover:border-primary-500'}`}
                            disabled={!dates![day].length} onClick={() => update({ date: day, time: '' })}>{Number(day.slice(-2))}</button>)}
                    </div>
                    <button type="button" className={button} onClick={() => {
                        const today = Object.keys(dates!)[0];
                        setMonth(today.slice(0,7));
                        update({ date: today, time: '' });
                    }}>Today</button>
                    {!slots.length && (next ? <button type="button" className={button} onClick={() => {
                        setMonth(next.slice(0,7)); update({ date: next, time: '' });
                    }}>Next opening: {next}</button> : <span>No later openings in the next 60 days.</span>)}
                    {['Morning','Afternoon','Evening'].map((group, i) => {
                        const times = slots.filter(t => (t < '12:00' ? 0 : t < '17:00' ? 1 : 2) === i);
                        return times.length > 0 && <div key={group}><p>{group}</p><div className="flex flex-wrap gap-1">
                            {times.map(t => <button type="button" key={t} aria-pressed={time === t} className={`${button} ${time === t ? 'border-primary-600 font-bold' : ''}`} onClick={() => update({ time: t })}>{t}</button>)}
                        </div></div>;
                    })}
                </>}
            </div>}
            <div className="flex flex-wrap gap-2">
                <label>Date<input type="date" required className="block rounded border bg-transparent p-2" value={date}
                    onChange={e => { const d = e.target.value; update({ date: d, time: '' }); if (dates?.[d]) setMonth(d.slice(0,7)); }} /></label>
                <label>Time<input type="time" required className="block rounded border bg-transparent p-2" value={time} onChange={e => update({ time: e.target.value })} /></label>
            </div>
            {schedule && time && dates && !valid && <span role="status">Select an available time.</span>}
            {(['customer_name','email','phone','location'] as const).map(key => <label key={key}>{labels[key]}{key !== 'customer_name' && ' (optional)'}
                <input className="block w-full rounded-lg border bg-transparent p-2" required={key === 'customer_name'} type={key === 'email' ? 'email' : 'text'}
                    maxLength={key === 'phone' ? 50 : 200} value={fields[key]} onChange={e => update({ [key]: e.target.value })} />
            </label>)}
            <button className={button} disabled={!valid}>Review booking</button>
        </form>}
        {error && <p role="alert">{error}</p>}
        <button type="button" className={button} disabled={busy} onClick={cancel}>Cancel</button>
    </section>;
}
