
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

// Helper for formatting date
const formatLocalDate = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

type ViewMode = 'Month' | 'Week' | 'Day';

const CalendarTab: React.FC<{ initialDate?: Date, onDateReset?: () => void }> = ({ initialDate, onDateReset }) => {
    const { events, addEvent, updateEvent, deleteEvent, contacts, refreshData, isLoading } = useWorkspaceData();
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

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Sync on mount
    useEffect(() => {
        refreshData();
    }, [refreshData]);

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

    useEffect(() => {
        if (isMobile && viewMode === 'Month') {
            setViewMode('Day');
        }
    }, [isMobile, viewMode]);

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
        setIsModalOpen(true);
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
        setIsModalOpen(true);
    };

    const handleSaveEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!eventTitle || !eventDateInput) return;
        const [year, month, day] = eventDateInput.split('-').map(Number);
        const newDate = new Date(year, month - 1, day);

        if (editingEvent) {
            await updateEvent({ ...editingEvent, title: eventTitle, customerName: eventCustomer || 'Unknown', time: eventTime, date: newDate, dateString: eventDateInput, description: eventDesc });
        } else {
            const newEvent: CalendarEvent = {
                id: '', 
                appointmentId: `APT-${Math.floor(1000 + Math.random() * 9000)}`,
                title: eventTitle,
                customerName: eventCustomer || 'Unknown',
                time: eventTime,
                date: newDate,
                dateString: eventDateInput,
                description: eventDesc,
                color: 'bg-primary-100 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300'
            };
            await addEvent(newEvent);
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

    const renderMonthView = () => (
        <div className="flex-1 flex flex-col bg-white dark:bg-[#0F1115] rounded-[28px] border border-gray-100 dark:border-white/5 overflow-hidden min-h-0 animate-in fade-in duration-500">
            <div className="grid grid-cols-7 border-b border-gray-100 dark:border-white/5 bg-gray-50 dark:bg-white/[0.02]">
                {days.map(day => <div key={day} className="py-4 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">{day}</div>)}
            </div>
            <div className="grid grid-cols-7 grid-rows-6 flex-1 overflow-y-auto custom-scrollbar relative">
                {isLoading && <div className="absolute inset-0 bg-white/20 dark:bg-black/20 flex items-center justify-center z-10 backdrop-blur-[1px]"><div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin"></div></div>}
                {calendarGrid.map((date, index) => {
                    const dayEvents = events.filter(e => isSameDayString(date, e.dateString)).sort((a, b) => a.time.localeCompare(b.time));
                    const isToday = isSameDayString(date, formatLocalDate(new Date()));
                    const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                    
                    return (
                        <div 
                            key={index} 
                            className={`border-b border-r border-gray-100 dark:border-white/5 p-3 min-h-[100px] flex flex-col transition-all cursor-pointer ${!isCurrentMonth ? 'bg-gray-50/50 dark:bg-black/20 opacity-30' : 'hover:bg-gray-50 dark:hover:bg-white/[0.02]'}`} 
                            onClick={() => { setCurrentDate(date); setViewMode('Day'); }}
                        >
                            <span className={`text-[11px] font-black w-6 h-6 flex items-center justify-center rounded-lg mb-2 ${isToday ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/30' : 'text-gray-500'}`}>{date.getDate()}</span>
                            <div className="flex flex-col gap-1.5 overflow-y-auto scrollbar-none">
                                {dayEvents.map(event => (
                                    <div 
                                        key={event.id} 
                                        onClick={(e) => { e.stopPropagation(); handleEditEvent(event); }} 
                                        className={`text-[9px] p-2 rounded-xl font-black uppercase tracking-tight truncate border-l-2 ${event.color} hover:opacity-80 transition-opacity group relative flex justify-between items-center`}
                                    >
                                        <div className="truncate">
                                            <span className="opacity-50 mr-1">{event.time}</span>{event.title}
                                        </div>
                                        <div className="hidden group-hover:flex items-center gap-1">
                                            <button onClick={(e) => { e.stopPropagation(); handleEditEvent(event); }} className="w-4 h-4 bg-white dark:bg-black rounded-full flex items-center justify-center text-primary-500 shadow-sm hover:scale-110 transition-transform">
                                                <EditIcon className="w-2.5 h-2.5" />
                                            </button>
                                            <button onClick={(e) => { e.stopPropagation(); setEventToDelete(event); }} className="w-4 h-4 bg-white dark:bg-black rounded-full flex items-center justify-center text-red-500 shadow-sm hover:scale-110 transition-transform">
                                                <TrashIcon className="w-2.5 h-2.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    const renderWeekView = () => {
        const startOfWeek = getStartOfWeek(currentDate);
        const weekDays = Array.from({ length: 7 }).map((_, i) => {
            const d = new Date(startOfWeek);
            d.setDate(d.getDate() + i);
            return d;
        });

        return (
            <div className="flex-1 flex flex-col bg-white dark:bg-[#0F1115] rounded-[28px] border border-gray-100 dark:border-white/5 overflow-hidden min-h-0 animate-in fade-in duration-500">
                <div className="grid grid-cols-7 border-b border-gray-100 dark:border-white/5 bg-gray-50 dark:bg-white/[0.02]">
                    {weekDays.map((date, i) => {
                        const isToday = isSameDayString(date, formatLocalDate(new Date()));
                        return (
                            <div key={i} className={`py-4 text-center border-r border-gray-100 dark:border-white/5 last:border-none ${isToday ? 'bg-primary-50/50 dark:bg-primary-500/10' : ''}`}>
                                <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{days[date.getDay()]}</div>
                                <div className={`text-sm font-black mt-1 ${isToday ? 'text-primary-600' : 'text-gray-900 dark:text-white'}`}>{date.getDate()}</div>
                            </div>
                        );
                    })}
                </div>
                <div className="grid grid-cols-7 flex-1 overflow-y-auto divide-x divide-gray-100 dark:divide-white/5">
                    {weekDays.map((date, i) => {
                        const dayEvents = events.filter(e => isSameDayString(date, e.dateString)).sort((a, b) => a.time.localeCompare(b.time));
                        return (
                            <div key={i} className="p-3 space-y-3 min-h-full group relative hover:bg-gray-50 dark:hover:bg-white/[0.01] transition-colors" onClick={() => handleNewEvent(date)}>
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
            </div>
        );
    };

    const renderDayView = () => {
        const dayEvents = events.filter(e => isSameDayString(currentDate, e.dateString)).sort((a, b) => a.time.localeCompare(b.time));
        return (
            <div className="flex-1 flex flex-col animate-in slide-up duration-500">
                <div className="bg-white dark:bg-[#0F1115] rounded-[32px] border border-gray-100 dark:border-white/5 p-8 flex flex-col h-full shadow-sm">
                    <div className="text-center mb-8 border-b border-gray-100 dark:border-white/5 pb-8 shrink-0">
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
                </div>
            </div>
        );
    };

    return (
        <div className="p-4 sm:p-6 md:p-10 h-full flex flex-col animate-in fade-in duration-500">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 sm:mb-10 gap-4 sm:gap-6 shrink-0">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white mb-1">Calendar</h2>
                    <p className="text-[10px] sm:text-[11px] font-semibold text-gray-400 opacity-80">Schedule overview and appointments</p>
                </div>
                <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
                    <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-2xl border border-gray-100 dark:border-white/5 overflow-x-auto">
                        {(['Month', 'Week', 'Day'] as ViewMode[]).map(mode => (
                            <button key={mode} onClick={() => setViewMode(mode)} className={`px-4 sm:px-5 py-2 text-[10px] font-bold rounded-xl transition-all min-h-[44px] whitespace-nowrap ${viewMode === mode ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-white shadow-xl' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>{mode === 'Day' && isMobile ? 'Agenda' : mode}</button>
                        ))}
                    </div>
                    <div className="flex items-center bg-white dark:bg-[#0F1115] rounded-2xl border border-gray-100 dark:border-white/5 p-1.5 shadow-sm">
                        <button onClick={handlePrev} className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors"><ChevronLeftIcon className="w-5 h-5" /></button>
                        <span className="px-4 sm:px-6 font-bold text-[10px] sm:text-[11px] min-w-[140px] sm:min-w-[160px] text-center text-gray-700 dark:text-gray-300">{getHeaderText()}</span>
                        <button onClick={handleNext} className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors"><ChevronRightIcon className="w-5 h-5" /></button>
                    </div>
                    <button onClick={() => handleNewEvent()} className="bg-primary-600 hover:bg-primary-700 text-white px-6 sm:px-8 py-3 rounded-2xl text-[10px] font-bold flex items-center gap-3 shadow-xl shadow-primary-500/30 active:scale-95 transition-all shrink-0 min-h-[44px]">
                        <PlusIcon className="w-4 h-4" /> New Entry
                    </button>
                </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col">
                {viewMode === 'Month' ? renderMonthView() : viewMode === 'Week' ? renderWeekView() : renderDayView()}
            </div>

            {/* CREATE / EDIT MODAL */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0F1115] w-full max-w-md rounded-[40px] shadow-2xl border border-gray-100 dark:border-white/10 p-10 relative overflow-hidden">
                         <button onClick={() => setIsModalOpen(false)} className="absolute top-8 right-8 p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"><CloseIcon className="w-5 h-5 text-gray-400" /></button>
                         <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-10 uppercase tracking-tight">{editingEvent ? 'Edit Booking' : 'New Booking'}</h3>
                        <form onSubmit={handleSaveEvent} className="space-y-6">
                            <div>
                                <label className="text-[10px] font-black text-gray-500 uppercase mb-2 block px-1 tracking-widest">Description</label>
                                <input autoFocus type="text" value={eventTitle} onChange={e => setEventTitle(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-5 text-sm font-bold text-gray-900 dark:text-white focus:ring-4 focus:ring-primary-500/10 outline-none ring-0" placeholder="e.g. Stakeholder Sync" required />
                            </div>
                            <div>
                                <label className="text-[10px] font-black text-gray-500 uppercase mb-2 block px-1 tracking-widest">Lead Name</label>
                                <input list="contacts-list" type="text" value={eventCustomer} onChange={e => setEventCustomer(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-5 text-sm font-bold text-gray-900 dark:text-white focus:ring-4 focus:ring-primary-500/10 outline-none ring-0" placeholder="Select or type lead..." />
                                <datalist id="contacts-list">{contacts.map(c => <option key={c.id} value={c.name} />)}</datalist>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black text-gray-500 uppercase mb-2 block px-1 tracking-widest">Date</label>
                                    <input type="date" value={eventDateInput} onChange={e => setEventDateInput(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-4 text-xs font-bold text-gray-900 dark:text-white uppercase outline-none ring-0" required />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-gray-500 uppercase mb-2 block px-1 tracking-widest">Time</label>
                                    <input type="time" value={eventTime} onChange={e => setEventTime(e.target.value)} className="w-full bg-gray-50 dark:bg-white/5 border border-transparent dark:border-white/5 rounded-2xl p-4 text-xs font-bold text-gray-900 dark:text-white uppercase outline-none ring-0" required />
                                </div>
                            </div>
                            <div className="flex flex-col gap-3 pt-6 border-t border-gray-100 dark:border-white/5">
                                <button type="submit" className="w-full bg-primary-600 text-white font-black py-5 rounded-2xl hover:bg-primary-700 transition-all shadow-xl shadow-primary-500/30 uppercase tracking-[0.2em] text-xs active:scale-95">Save Booking</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* DANGER ZONE: PURGE BOOKING MODAL */}
            {eventToDelete && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-xl p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-[#0B0C10] w-full max-w-md rounded-[48px] shadow-[0_40px_100px_rgba(239,68,68,0.3)] border-2 border-red-500/40 p-10 relative overflow-hidden text-center animate-in zoom-in-95 duration-300">
                        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-red-600/10 to-transparent pointer-events-none"></div>
                        
                        <div className="relative z-10">
                            <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-8 text-red-500 border-2 border-red-500/20 animate-pulse">
                                <AlertTriangleIcon className="w-12 h-12" />
                            </div>
                            
                            <h3 className="text-3xl font-black text-gray-900 dark:text-white mb-4 uppercase tracking-tighter">Purge Booking?</h3>
                            
                            <div className="space-y-4 mb-10 text-gray-500 dark:text-gray-400 font-black uppercase tracking-widest text-[10px]">
                                <div className="p-5 bg-red-600/5 dark:bg-red-500/5 rounded-3xl border border-red-500/10 text-red-600 dark:text-red-400 font-bold leading-relaxed">
                                    Remove appointment <span className="text-white">#{eventToDelete.appointmentId}</span>?
                                    This will free up the time slot. This action is irreversible.
                                </div>
                            </div>

                            <div className="flex flex-col gap-3">
                                <button 
                                    onClick={executePurge}
                                    disabled={isPurging}
                                    className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-5 rounded-[24px] transition-all shadow-2xl shadow-red-500/40 uppercase tracking-[0.2em] text-xs active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3"
                                >
                                    {isPurging ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <TrashIcon className="w-4 h-4" />}
                                    {isPurging ? 'PURGING SLOT...' : 'CONFIRM PURGE'}
                                </button>
                                
                                <button 
                                    onClick={() => setEventToDelete(null)}
                                    disabled={isPurging}
                                    className="w-full text-gray-500 hover:text-gray-900 dark:hover:text-white font-black py-4 rounded-[24px] transition-all text-[10px] uppercase tracking-widest disabled:opacity-50"
                                >
                                    Cancel & Retain
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CalendarTab;
