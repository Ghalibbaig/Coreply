
import React, { useState, useMemo, useEffect } from 'react';
import { ChevronLeftIcon } from '../../icons/ChevronLeftIcon';
import { ChevronRightIcon } from '../../icons/ChevronRightIcon';
import { PlusIcon } from '../../icons/PlusIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { ClockIcon } from '../../icons/ClockIcon';
import { UserIcon } from '../../icons/UserIcon';
import { CloseIcon } from '../../icons/CloseIcon';
import { EditIcon } from '../../icons/EditIcon';
import { AlertTriangleIcon } from '../../icons/AlertTriangleIcon';
import { useWorkspaceData, CalendarEvent } from '../../../context/WorkspaceDataContext';
import { Badge, Button, Card, Input, Modal, Tabs } from '../../atoms';
import ConfirmDialog from '../../atoms/ConfirmDialog';
import { supabase } from '../../../lib/supabase';

// Helper for formatting date
const formatLocalDate = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

type ViewMode = 'Month' | 'Week' | 'Day';

const CalendarTab: React.FC<{ initialDate?: Date, onDateReset?: () => void }> = ({ initialDate, onDateReset }) => {
    const { events, addEvent, updateEvent, deleteEvent, contacts, refreshData, isLoading, workspaceId } = useWorkspaceData();
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
    const [viewMode, setViewMode] = useState<ViewMode>(() => window.innerWidth < 768 ? 'Day' : 'Month');
    const [currentDate, setCurrentDate] = useState(new Date());
    
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
    
    // Custom Deletion State
    const [eventToDelete, setEventToDelete] = useState<CalendarEvent | null>(null);
    const [isPurging, setIsPurging] = useState(false);
    
    const [eventTitle, setEventTitle] = useState('');
    const [eventCustomer, setEventCustomer] = useState('');
    const [eventTime, setEventTime] = useState('');
    const [eventDateInput, setEventDateInput] = useState('');
    const [eventDesc, setEventDesc] = useState('');
    const [eventPhone, setEventPhone] = useState('');
    const [eventEmail, setEventEmail] = useState('');
    const [eventAddress, setEventAddress] = useState('');
    const [eventStatus, setEventStatus] = useState('confirmed');
    const [eventAmount, setEventAmount] = useState('0');
    const [eventDeposit, setEventDeposit] = useState('0');
    const [staffMembers, setStaffMembers] = useState<Array<{ id: string; name: string; labour_rate: number }>>([]);
    const [assignedStaffIds, setAssignedStaffIds] = useState<string[]>([]);
    const [serviceCatalog, setServiceCatalog] = useState<Array<{ id: string; name: string; base_price: number; duration_minutes: number }>>([]);
    const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Sync on mount
    useEffect(() => {
        refreshData();
    }, [refreshData]);

    useEffect(() => {
        if (!workspaceId) return;
        supabase.from('staff').select('id,name,labour_rate').eq('workspace_id', workspaceId).eq('active', true).order('name')
            .then(({ data }) => setStaffMembers(data || []));
        supabase.from('services').select('id,name,base_price,duration_minutes').eq('workspace_id', workspaceId).eq('active', true).order('name')
            .then(({ data }) => setServiceCatalog(data || []));
    }, [workspaceId]);

    useEffect(() => {
        if (initialDate) {
            const jumpDate = new Date(initialDate);
            jumpDate.setHours(0, 0, 0, 0);
            setCurrentDate(jumpDate);
            setViewMode('Day');
        }
    }, [initialDate]);

    useEffect(() => {
        const onResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const handleNext = () => {
        const newDate = new Date(currentDate);
        if (viewMode === 'Month') newDate.setMonth(newDate.getMonth() + 1);
        else if (viewMode === 'Week') newDate.setDate(newDate.getDate() + 7);
        else newDate.setDate(newDate.getDate() + 1);
        setCurrentDate(newDate);
    };

    const handlePrev = () => {
        const newDate = new Date(currentDate);
        if (viewMode === 'Month') newDate.setMonth(newDate.getMonth() - 1);
        else if (viewMode === 'Week') newDate.setDate(newDate.getDate() - 7);
        else newDate.setDate(newDate.getDate() - 1);
        setCurrentDate(newDate);
    };

    const handleToday = () => {
        setCurrentDate(new Date());
    };

    const getStartOfWeek = (date: Date) => {
        const d = new Date(date);
        const day = d.getDay();
        const diff = d.getDate() - day;
        return new Date(d.setDate(diff));
    }

    const calendarGrid = useMemo(() => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const startOfMonth = new Date(year, month, 1);
        const startDate = new Date(startOfMonth);
        startDate.setDate(startDate.getDate() - startDate.getDay());

        const grid = [];
        for (let i = 0; i < 42; i++) {
            grid.push(new Date(startDate));
            startDate.setDate(startDate.getDate() + 1);
        }
        return grid;
    }, [currentDate]);

    const handleEditEvent = (event: CalendarEvent) => {
        setEditingEvent(event);
        setEventTitle(event.title);
        setEventCustomer(event.customerName);
        setEventTime(event.time);
        setEventDateInput(event.dateString);
        setEventDesc(event.description || '');
        setEventPhone(event.customerPhone || '');
        setEventEmail(event.customerEmail || '');
        setEventAddress(event.address || event.location || '');
        setEventStatus(event.jobStatus || 'confirmed');
        setEventAmount(String(event.quotedAmount || 0));
        setEventDeposit(String(event.depositAmount || 0));
        setAssignedStaffIds(event.assignedStaffIds || []);
        setIsModalOpen(true);
        if (workspaceId) {
            supabase.from('booking_services').select('service_id').eq('booking_id', event.id)
                .then(({ data }) => setSelectedServiceIds((data || []).map(row => row.service_id).filter(Boolean) as string[]));
        }
    };

    const handleNewEvent = (preSelectedDate?: Date) => {
        setEditingEvent(null);
        setEventTitle('');
        setEventCustomer('');
        setEventTime('09:00');
        const d = preSelectedDate || new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        setEventDateInput(`${y}-${m}-${day}`);
        setEventDesc('');
        setEventPhone('');
        setEventEmail('');
        setEventAddress('');
        setEventStatus('confirmed');
        setEventAmount('0');
        setEventDeposit('0');
        setAssignedStaffIds([]);
        setSelectedServiceIds([]);
        setIsModalOpen(true);
    };

    const handleSaveEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!eventTitle || !eventDateInput) return;
        const [year, month, day] = eventDateInput.split('-').map(Number);
        const newDate = new Date(year, month - 1, day);
        const appointmentId = editingEvent?.appointmentId || `APT-${Math.floor(1000 + Math.random() * 9000)}`;

        if (editingEvent) {
            await updateEvent({
                ...editingEvent,
                title: eventTitle,
                customerName: eventCustomer || 'Unknown',
                time: eventTime,
                date: newDate,
                dateString: eventDateInput,
                description: eventDesc,
                customerPhone: eventPhone,
                customerEmail: eventEmail,
                address: eventAddress,
                location: eventAddress,
                jobStatus: eventStatus,
                quotedAmount: Number(eventAmount) || 0,
                depositAmount: Number(eventDeposit) || 0,
                assignedStaffIds,
            });
        } else {
            const newEvent: CalendarEvent = {
                id: '', 
                appointmentId,
                title: eventTitle,
                customerName: eventCustomer || 'Unknown',
                time: eventTime,
                date: newDate,
                dateString: eventDateInput,
                description: eventDesc,
                customerPhone: eventPhone,
                customerEmail: eventEmail,
                address: eventAddress,
                location: eventAddress,
                jobStatus: eventStatus,
                quotedAmount: Number(eventAmount) || 0,
                depositAmount: Number(eventDeposit) || 0,
                assignedStaffIds,
                color: 'bg-primary-100 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300'
            };
            await addEvent(newEvent);
        }
        if (workspaceId) {
            let bookingId = editingEvent?.id || '';
            if (!bookingId) {
                const { data } = await supabase.from('calendar_events').select('id').eq('appointment_id', appointmentId).maybeSingle();
                bookingId = data?.id || '';
            }
            if (bookingId) {
                await supabase.from('booking_services').delete().eq('booking_id', bookingId);
                if (selectedServiceIds.length > 0) {
                    const selected = serviceCatalog.filter(service => selectedServiceIds.includes(service.id));
                    await supabase.from('booking_services').insert(selected.map(service => ({
                        workspace_id: workspaceId,
                        booking_id: bookingId,
                        service_id: service.id,
                        name: service.name,
                        quantity: 1,
                        unit_price: service.base_price,
                        duration_minutes: service.duration_minutes,
                        line_total: service.base_price,
                    })));
                }
                await supabase.from('booking_assignments').delete().eq('booking_id', bookingId);
                if (assignedStaffIds.length > 0) {
                    await supabase.from('booking_assignments').insert(assignedStaffIds.map(staffId => {
                        const member = staffMembers.find(staff => staff.id === staffId);
                        return {
                            workspace_id: workspaceId,
                            booking_id: bookingId,
                            staff_id: staffId,
                            labour_rate: member?.labour_rate || 0,
                            status: eventStatus,
                        };
                    }));
                }
            }
        }
        setIsModalOpen(false);
    };

    // Deep Purge Execution
    const executePurge = async () => {
        if (!eventToDelete) return;
        setIsPurging(true);
        try {
            await deleteEvent(eventToDelete.id);
            setEventToDelete(null);
        } catch (e) {
            console.error(e);
        } finally {
            setIsPurging(false);
        }
    };

    const isSameDayString = (dateObj: Date, dbDateString: string) => {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}` === dbDateString;
    };

    const getHeaderText = () => {
        if (viewMode === 'Day') return currentDate.toLocaleDateString('default', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
        if (viewMode === 'Week') {
            const start = getStartOfWeek(currentDate);
            const end = new Date(start);
            end.setDate(end.getDate() + 6);
            return `${start.toLocaleDateString('default', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('default', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        }
        return currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
    }

    const renderMonthView = () => {
        const selectedDayEvents = events
            .filter(e => isSameDayString(currentDate, e.dateString))
            .sort((a, b) => a.time.localeCompare(b.time));

        return (
            <div className="flex min-h-0 flex-1 flex-col gap-3">
                <div className="flex min-h-0 flex-1 gap-3">
                <Card variant="default" padding="none" className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl animate-in fade-in duration-300">
                    <div className="grid grid-cols-7 border-b border-border-default bg-lavender/25 dark:border-white/5 dark:bg-white/[0.02]">
                        {days.map(day => (
                            <div key={day} className="py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-fg-muted sm:py-3">
                                {isMobile ? day.slice(0, 1) : day}
                            </div>
                        ))}
                    </div>
                    <div className="relative grid min-h-0 flex-1 grid-cols-7 overflow-y-auto custom-scrollbar">
                        {isLoading && (
                            <div className="absolute inset-0 z-10 flex items-center justify-center bg-surface/40 backdrop-blur-[1px]">
                                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
                            </div>
                        )}
                        {calendarGrid.map((date, index) => {
                            const dayEvents = events.filter(e => isSameDayString(date, e.dateString)).sort((a, b) => a.time.localeCompare(b.time));
                            const isToday = isSameDayString(date, formatLocalDate(new Date()));
                            const isSelected = isSameDayString(date, formatLocalDate(currentDate));
                            const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                            return (
                                <div
                                    key={index}
                                    className={`flex min-h-[52px] cursor-pointer flex-col border-b border-r border-border-default p-1 transition-colors sm:min-h-[92px] sm:p-2 ${!isCurrentMonth ? 'bg-bg-subtle/70 opacity-40' : 'hover:bg-lavender/15'} ${isSelected ? 'bg-lavender/40' : ''}`}
                                    onClick={() => setCurrentDate(date)}
                                >
                            <span className={`mb-1 flex h-7 w-7 items-center justify-center self-center rounded-full text-[11px] font-semibold sm:mb-2 sm:self-start ${isToday ? 'bg-ink text-ink-foreground' : isSelected ? 'bg-lavender-strong text-ink' : 'text-fg-muted'}`}>{date.getDate()}</span>
                            <div className="flex flex-col gap-1 overflow-hidden">
                                {isMobile ? (
                                    dayEvents.length > 0 && <span className="mx-auto h-1.5 w-1.5 rounded-full bg-primary-500" />
                                ) : dayEvents.map(event => (
                                    <div 
                                        key={event.id} 
                                        onClick={(e) => { e.stopPropagation(); handleEditEvent(event); }} 
                                        className={`group relative flex items-center justify-between truncate rounded-lg px-2 py-1 text-[9px] font-semibold uppercase tracking-tight ${event.color || 'bg-lavender text-violet'} transition-all hover:-translate-y-0.5 hover:shadow-sm`}
                                    >
                                        <div className="truncate">
                                            <span className="mr-1 opacity-50">{event.time}</span>{event.title}
                                        </div>
                                        <div className="hidden items-center gap-1 group-hover:flex">
                                            <button type="button" onClick={(e) => { e.stopPropagation(); handleEditEvent(event); }} className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-primary-500 shadow-sm dark:bg-black">
                                                <EditIcon className="h-2.5 w-2.5" />
                                            </button>
                                            <button type="button" onClick={(e) => { e.stopPropagation(); setEventToDelete(event); }} className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-red-500 shadow-sm dark:bg-black">
                                                <TrashIcon className="h-2.5 w-2.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
                    </div>
                </Card>
                {!isMobile && (
                    <Card variant="default" padding="md" className="hidden w-[280px] shrink-0 flex-col overflow-hidden rounded-2xl xl:flex">
                        <h3 className="text-sm font-semibold text-fg-primary">Schedule</h3>
                        <p className="mt-1 text-xs text-fg-muted">{currentDate.toLocaleDateString('default', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                        <div className="mt-4 flex-1 space-y-2 overflow-y-auto custom-scrollbar">
                            {selectedDayEvents.length === 0 ? (
                                <div className="rounded-2xl bg-bg-subtle px-4 py-10 text-center">
                                    <p className="text-xs font-medium text-fg-muted">No events scheduled</p>
                                    <p className="mt-1 text-[11px] text-fg-muted">{currentDate.toLocaleDateString('default', { weekday: 'long', month: 'short', day: 'numeric' })}</p>
                                </div>
                            ) : selectedDayEvents.map(event => (
                                <button key={event.id} type="button" onClick={() => handleEditEvent(event)} className="w-full rounded-2xl border border-border-default bg-surface p-3 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-lavender-strong">
                                    <p className="text-xs font-semibold text-fg-primary">{event.title}</p>
                                    <p className="mt-1 text-[11px] text-fg-muted">{event.time}</p>
                                </button>
                            ))}
                        </div>
                        <Button variant="outline" size="sm" onClick={() => handleNewEvent(currentDate)} leftIcon={<PlusIcon className="h-4 w-4" />} className="mt-4 w-full">Add booking</Button>
                    </Card>
                )}
                </div>
        {isMobile && (
            <div className="shrink-0 rounded-2xl border border-border-default bg-surface p-3">
                <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold">{currentDate.toLocaleDateString('default', { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                    <button type="button" onClick={() => setViewMode('Day')} className="text-xs font-semibold text-primary-600">Open agenda</button>
                </div>
                {selectedDayEvents.length === 0 ? (
                    <p className="text-xs text-gray-400">No appointments this day.</p>
                ) : (
                    <div className="space-y-2">
                        {selectedDayEvents.map(event => (
                            <button type="button" key={event.id} onClick={() => handleEditEvent(event)} className="flex w-full items-center justify-between rounded-xl bg-gray-50 px-3 py-2 text-left text-xs dark:bg-white/5">
                                <span className="font-semibold">{event.title}</span>
                                <span className="text-gray-400">{event.time}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        )}
        </div>
        );
    };

    const renderWeekView = () => {
        const startOfWeek = getStartOfWeek(currentDate);
        const weekDays = Array.from({ length: 7 }).map((_, i) => {
            const d = new Date(startOfWeek);
            d.setDate(d.getDate() + i);
            return d;
        });

        return (
            <Card variant="default" padding="none" className="flex-1 flex flex-col overflow-hidden min-h-0 animate-in fade-in duration-500 rounded-2xl">
                <div className="grid grid-cols-7 border-b border-border-default bg-lavender/35 dark:border-white/5 dark:bg-white/[0.02]">
                    {weekDays.map((date, i) => {
                        const isToday = isSameDayString(date, formatLocalDate(new Date()));
                        return (
                            <div key={i} className={`py-4 text-center border-r border-border-default last:border-none ${isToday ? 'bg-lavender/50' : 'bg-lavender/20'}`}>
                                <div className="text-[10px] font-black text-fg-muted uppercase tracking-widest">{days[date.getDay()]}</div>
                                <div className={`mt-1 text-sm font-black ${isToday ? 'text-violet' : 'text-fg-primary'}`}>{date.getDate()}</div>
                            </div>
                        );
                    })}
                </div>
                <div className="grid grid-cols-7 flex-1 overflow-y-auto divide-x divide-gray-100 dark:divide-white/5">
                    {weekDays.map((date, i) => {
                        const dayEvents = events.filter(e => isSameDayString(date, e.dateString)).sort((a, b) => a.time.localeCompare(b.time));
                        return (
                            <div key={i} className="p-3 space-y-3 min-h-full group relative hover:bg-lavender/10 transition-colors" onClick={() => handleNewEvent(date)}>
                                {dayEvents.map(event => (
                                    <div key={event.id} onClick={(e) => { e.stopPropagation(); handleEditEvent(event); }} className={`p-3 rounded-2xl text-[10px] border-l-4 font-black uppercase tracking-tight shadow-sm cursor-pointer hover:-translate-y-0.5 transition-all ${event.color} group`}>
                                        <div className="flex justify-between items-start">
                                            <div className="mb-1">{event.time}</div>
                                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                                <button onClick={(e) => { e.stopPropagation(); handleEditEvent(event); }} className="w-5 h-5 bg-white dark:bg-black rounded-full flex items-center justify-center text-primary-500 shadow-sm hover:scale-110 transition-all">
                                                    <EditIcon className="w-3 h-3" />
                                                </button>
                                                <button onClick={(e) => { e.stopPropagation(); setEventToDelete(event); }} className="w-5 h-5 bg-white dark:bg-black rounded-full flex items-center justify-center text-red-500 shadow-sm hover:scale-110 transition-all">
                                                    <TrashIcon className="w-3 h-3" />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="truncate mb-1">{event.title}</div>
                                        <div className="text-[8px] opacity-60 truncate">{event.customerName}</div>
                                    </div>
                                ))}
                            </div>
                        );
                    })}
                </div>
            </Card>
        );
    };

    const renderDayView = () => {
        const dayEvents = events.filter(e => isSameDayString(currentDate, e.dateString)).sort((a, b) => a.time.localeCompare(b.time));
        return (
            <div className="flex-1 flex flex-col animate-in slide-up duration-500">
                <Card variant="default" padding="lg" className="flex h-full flex-col rounded-2xl">
                    <div className="text-center mb-8 border-b border-border-default pb-8 shrink-0">
                         <h3 className="text-4xl font-black text-gray-900 dark:text-white uppercase tracking-tighter mb-2">{days[currentDate.getDay()]}</h3>
                         <p className="text-xs font-black text-gray-400 uppercase tracking-[0.3em]">{currentDate.toLocaleDateString('default', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto px-4 custom-scrollbar">
                        <div className="max-w-2xl mx-auto space-y-4 py-4">
                            {dayEvents.length === 0 ? (
                                <div className="text-center py-20 bg-gray-50/50 dark:bg-white/[0.01] rounded-[40px] border-2 border-dashed border-gray-100 dark:border-white/5">
                                    <ClockIcon className="w-12 h-12 mx-auto text-gray-200 dark:text-white/5 mb-4" />
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">No appointments today</p>
                                    <button onClick={() => handleNewEvent(currentDate)} className="mt-6 bg-primary-600 text-white px-6 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-primary-500/20 active:scale-95 transition-all">Add Entry</button>
                                </div>
                            ) : (
                                dayEvents.map(event => (
                                    <div key={event.id} onClick={() => handleEditEvent(event)} className={`flex items-center gap-6 p-6 rounded-[28px] border-l-8 shadow-sm cursor-pointer hover:shadow-xl hover:-translate-x-1 transition-all bg-white dark:bg-white/[0.03] ${event.color} group relative`}>
                                        <div className="w-20 shrink-0 text-center border-r border-gray-100 dark:border-white/5 pr-6">
                                            <span className="text-xl font-black text-gray-900 dark:text-white block">{event.time}</span>
                                            <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">START</span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="font-black text-base text-gray-900 dark:text-white uppercase tracking-tight truncate">{event.title}</h4>
                                            <div className="flex items-center gap-3 mt-1.5 overflow-hidden">
                                                <div className="flex items-center gap-1.5 shrink-0"><UserIcon className="w-3.5 h-3.5 opacity-40" /><span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide truncate">{event.customerName}</span></div>
                                                <span className="text-gray-300 shrink-0">&bull;</span>
                                                <span className="text-[9px] font-black font-mono text-primary-500 bg-primary-50 dark:bg-primary-500/10 px-2 py-0.5 rounded-lg shrink-0">{event.appointmentId}</span>
                                            </div>
                                        </div>
                                        <div className="absolute right-6 opacity-0 group-hover:opacity-100 flex items-center gap-2 transition-all">
                                            <button onClick={(e) => { e.stopPropagation(); handleEditEvent(event); }} className="p-2 bg-white dark:bg-black rounded-full text-primary-500 hover:scale-110 shadow-md transition-all border border-gray-100 dark:border-white/5">
                                                <EditIcon className="w-4 h-4" />
                                            </button>
                                            <button onClick={(e) => { e.stopPropagation(); setEventToDelete(event); }} className="p-2 bg-white dark:bg-black rounded-full text-red-500 hover:scale-110 shadow-md transition-all border border-gray-100 dark:border-white/5">
                                                <TrashIcon className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </Card>
            </div>
        );
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 h-full flex flex-col animate-in fade-in duration-300 bg-bg-subtle text-fg-primary">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 sm:mb-10 gap-4 sm:gap-6 shrink-0">
                <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-fg-primary mb-1">Calendar</h2>
                    <p className="text-sm text-fg-secondary">Schedule overview and appointments</p>
                </div>
                <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
                    <Button type="button" variant="outline" size="sm" onClick={handleToday}>
                        Today
                    </Button>
                    <Tabs
                        tabs={(['Month', 'Week', 'Day'] as ViewMode[]).map(mode => ({ id: mode, label: mode === 'Day' && isMobile ? 'Agenda' : mode }))}
                        activeTab={viewMode}
                        onChange={(id) => setViewMode(id as ViewMode)}
                        variant="segment"
                        size="sm"
                        className="overflow-x-auto"
                    />
                    <div className="flex items-center bg-surface rounded-lg border border-border-default p-1 shadow-sm">
                        <Button variant="ghost" size="sm" onClick={handlePrev} aria-label="Previous period" className="h-8 w-8 px-0"><ChevronLeftIcon className="w-5 h-5" /></Button>
                        <span className="px-4 sm:px-6 font-medium text-sm min-w-[140px] sm:min-w-[160px] text-center text-fg-primary">{getHeaderText()}</span>
                        <Button variant="ghost" size="sm" onClick={handleNext} aria-label="Next period" className="h-8 w-8 px-0"><ChevronRightIcon className="w-5 h-5" /></Button>
                    </div>
                    <Button onClick={() => handleNewEvent()} leftIcon={<PlusIcon className="w-4 h-4" />} className="shrink-0">New Entry</Button>
                </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col">
                {viewMode === 'Month' ? renderMonthView() : viewMode === 'Week' ? renderWeekView() : renderDayView()}
            </div>

            {/* CREATE / EDIT MODAL */}
            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={editingEvent ? 'Edit Booking' : 'New Booking'}
                size="md"
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                        <Button type="submit" form="calendar-event-form">Save Booking</Button>
                    </>
                }
            >
                        <form id="calendar-event-form" onSubmit={handleSaveEvent} className="space-y-4">
                            <Input label="Description" autoFocus type="text" value={eventTitle} onChange={e => setEventTitle(e.target.value)} placeholder="e.g. Stakeholder Sync" required />
                            <div>
                                <Input label="Lead Name" list="contacts-list" type="text" value={eventCustomer} onChange={e => setEventCustomer(e.target.value)} placeholder="Select or type lead..." />
                                <datalist id="contacts-list">{contacts.map(c => <option key={c.id} value={c.name} />)}</datalist>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="Phone" type="tel" value={eventPhone} onChange={e => setEventPhone(e.target.value)} placeholder="+92..." />
                                <Input label="Email" type="email" value={eventEmail} onChange={e => setEventEmail(e.target.value)} placeholder="customer@example.com" />
                            </div>
                            <Input label="Service Address" type="text" value={eventAddress} onChange={e => setEventAddress(e.target.value)} placeholder="Street, area, city" />
                            <label className="space-y-1 text-xs font-medium text-fg-secondary">
                                <span>Services</span>
                                <select
                                    multiple
                                    value={selectedServiceIds}
                                    onChange={e => setSelectedServiceIds(Array.from(e.target.selectedOptions, option => option.value))}
                                    className="mt-1 min-h-24 w-full rounded-lg border border-border-default bg-surface px-3 py-2 text-sm"
                                >
                                    {serviceCatalog.map(service => (
                                        <option key={service.id} value={service.id}>{service.name} · {Number(service.base_price).toFixed(2)} · {service.duration_minutes} min</option>
                                    ))}
                                </select>
                                {serviceCatalog.length === 0 && <span className="block pt-1 text-[11px] text-fg-muted">Add services in Operations → Services.</span>}
                            </label>
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="Date" type="date" value={eventDateInput} onChange={e => setEventDateInput(e.target.value)} required />
                                <Input label="Time" type="time" value={eventTime} onChange={e => setEventTime(e.target.value)} required />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="Quoted Amount" type="number" min="0" step="0.01" value={eventAmount} onChange={e => setEventAmount(e.target.value)} />
                                <Input label="Deposit Received" type="number" min="0" step="0.01" value={eventDeposit} onChange={e => setEventDeposit(e.target.value)} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <label className="space-y-1 text-xs font-medium text-fg-secondary"><span>Job Status</span><select value={eventStatus} onChange={e => setEventStatus(e.target.value)} className="mt-1 w-full rounded-lg border border-border-default bg-surface px-3 py-2 text-sm"><option value="confirmed">Confirmed</option><option value="assigned">Assigned</option><option value="in_progress">In Progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option><option value="no_show">No Show</option></select></label>
                                <label className="space-y-1 text-xs font-medium text-fg-secondary"><span>Assigned Staff</span><select multiple value={assignedStaffIds} onChange={e => setAssignedStaffIds(Array.from(e.target.selectedOptions, option => option.value))} className="mt-1 min-h-20 w-full rounded-lg border border-border-default bg-surface px-3 py-2 text-sm">{staffMembers.map(member => <option key={member.id} value={member.id}>{member.name} · {Number(member.labour_rate).toFixed(2)}/hr</option>)}</select></label>
                            </div>
                            <Input label="Booking Notes" type="text" value={eventDesc} onChange={e => setEventDesc(e.target.value)} placeholder="Access notes, requirements, etc." />
                        </form>
            </Modal>

            <ConfirmDialog
                isOpen={!!eventToDelete}
                title="Purge Booking?"
                message={eventToDelete ? `Remove appointment #${eventToDelete.appointmentId}? This will free up the time slot and cannot be undone.` : ''}
                confirmLabel={isPurging ? 'Purging...' : 'Confirm Purge'}
                isDestructive
                isLoading={isPurging}
                onConfirm={executePurge}
                onClose={() => setEventToDelete(null)}
            />
        </div>
    );
};

export default CalendarTab;
