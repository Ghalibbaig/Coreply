
import React, { createContext, useState, useContext, ReactNode, useEffect, useCallback } from 'react';
import { Contact, AutomationRule } from '../types';
import { supabase } from '../lib/supabase';

export interface CalendarEvent {
    id: string;
    appointmentId: string;
    title: string;
    customerName: string;
    time: string;
    date: Date; 
    dateString: string; // YYYY-MM-DD
    description?: string;
    color: string;
    location?: string;
    conversation_id?: string;
}

export interface Task {
    id: string;
    title: string;
    customer: string;
    tag: string;
    tagColor: string;
    status: 'new-lead' | 'contacted' | 'meeting' | 'closed';
    priority: 'High' | 'Medium' | 'Low';
    dueDate: string;
}

export interface Form {
    id: string;
    name: string;
    submissions: number;
    status: 'Active' | 'Draft';
    created: string;
}

interface WorkspaceDataContextType {
    workspaceId: string | null;
    contacts: Contact[];
    addContact: (contact: Contact) => void;
    updateContact: (contact: Contact) => void;
    deleteContact: (id: string) => void;

    events: CalendarEvent[];
    addEvent: (event: CalendarEvent) => Promise<void>;
    updateEvent: (event: CalendarEvent) => void;
    deleteEvent: (id: string) => void;

    tasks: Task[];
    addTask: (task: Task) => void;
    updateTask: (task: Task) => void;
    deleteTask: (id: string) => void;

    forms: Form[];
    addForm: (form: Form) => void;
    updateForm: (form: Form) => void;
    deleteForm: (id: string) => void;

    automations: AutomationRule[];
    addAutomation: (rule: AutomationRule) => void;
    updateAutomation: (rule: AutomationRule) => void;
    deleteAutomation: (id: string) => void;
    
    isLoading: boolean;
    refreshData: () => Promise<void>;
}

const WorkspaceDataContext = createContext<WorkspaceDataContextType | undefined>(undefined);

// Helper to parse YYYY-MM-DD into a local Date object safe for calendar display
const parseLocalDate = (dateStr: string) => {
    if (!dateStr) return new Date();
    // Parse ISO YYYY-MM-DD
    const [year, month, day] = dateStr.split('-').map(Number);
    // Create local date at noon to avoid DST shifting issues
    return new Date(year, month - 1, day, 12, 0, 0);
};

// Helper to format Date object into YYYY-MM-DD string for DB
const formatLocalDate = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

export const WorkspaceDataProvider: React.FC<{ children: ReactNode; workspaceId: string | null }> = ({ children, workspaceId }) => {
    const [isLoading, setIsLoading] = useState(false);
    
    const [contacts, setContacts] = useState<Contact[]>([]);
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [forms, setForms] = useState<Form[]>([]);
    const [automations, setAutomations] = useState<AutomationRule[]>([]);

    const fetchData = useCallback(async () => {
        if (!workspaceId) return;

        try {
            const [
                contactsResult,
                eventsResult,
                tasksResult,
                formsResult,
                autoResult
            ] = await Promise.all([
                supabase.from('contacts').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
                supabase.from('calendar_events').select('*').eq('workspace_id', workspaceId),
                supabase.from('tasks').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
                supabase.from('forms').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
                supabase.from('automations').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false })
            ]);

            // Handling Contacts
            if (contactsResult.error) {
                console.warn("Contacts sync failed, using fallback data:", contactsResult.error.message);
                setContacts([
                    { id: 'mock-1', name: 'Alice Freeman', email: 'alice@coreply.io', phone: '+1 555 0101', company: 'TechStart', location: 'San Francisco', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alice', tags: ['VIP'], status: 'Qualified', lastContacted: '2 days ago' },
                    { id: 'mock-2', name: 'Bob Smith', email: 'bob@design.co', phone: '+1 555 0102', company: 'Design Co', location: 'Remote', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Bob', tags: ['New'], status: 'New', lastContacted: 'Yesterday' }
                ]);
            } else if (contactsResult.data) {
                setContacts(contactsResult.data.map((c: any) => ({
                    id: c.id, name: c.name, email: c.email, phone: c.phone, company: c.company,
                    location: c.location || '', avatar: c.avatar, tags: c.tags || [], status: c.status, lastContacted: c.last_contacted
                })));
            }

            // Handling Events
            if (eventsResult.error) {
                console.warn("Events sync failed:", eventsResult.error.message);
                setEvents([]); // Empty fallback
            } else if (eventsResult.data) {
                const mappedEvents = eventsResult.data.map((e: any) => {
                    const rawDate = String(e.event_date);
                    const cleanDateStr = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate;
                    
                    return {
                        id: e.id, 
                        appointmentId: e.appointment_id, 
                        title: e.title, 
                        customerName: e.customer_name,
                        time: e.event_time, 
                        date: parseLocalDate(cleanDateStr), 
                        dateString: cleanDateStr, 
                        description: e.description, 
                        color: e.color, 
                        location: e.location, 
                        conversation_id: e.conversation_id
                    };
                });
                setEvents(mappedEvents);
            }

            // Handling Tasks
            if (tasksResult.error) {
                setTasks([
                    { id: 'mock-t1', title: 'Enterprise Deal', customer: 'Acme Corp', tag: 'High Value', tagColor: 'bg-indigo-100 text-indigo-800', status: 'new-lead', priority: 'High', dueDate: 'Tomorrow' }
                ]);
            } else if (tasksResult.data) {
                setTasks(tasksResult.data.map((t: any) => ({
                    id: t.id, title: t.title, customer: t.customer, tag: t.tag, tagColor: t.tag_color,
                    status: t.status, priority: t.priority, dueDate: t.due_date
                })));
            }

            // Handling Forms
            if (formsResult.data) {
                setForms(formsResult.data.map((f: any) => ({
                    id: f.id, name: f.name, submissions: f.submissions, status: f.status, created: new Date(f.created_at).toLocaleDateString()
                })));
            }

            // Handling Automations
            if (autoResult.data) {
                setAutomations(autoResult.data.map((a: any) => ({
                    id: a.id, name: a.name, trigger: a.trigger_event, action: a.action_event, active: a.active
                })));
            }

        } catch (error) {
            console.warn("Workspace Data Sync fully failed (offline mode):", error);
            // Emergency fallback if everything crashes (e.g. network down)
            setContacts([{ id: 'offline-1', name: 'Offline Mode', email: 'check@connection.com', phone: '000', company: 'System', location: 'Local', avatar: '', tags: ['Error'], status: 'New', lastContacted: 'Now' }]);
        }
    }, [workspaceId]);

    // 1. Initial Load
    useEffect(() => {
        if (workspaceId) {
            setIsLoading(true);
            fetchData().finally(() => setIsLoading(false));
        }
    }, [workspaceId]);

    // 2. Realtime Subscriptions
    useEffect(() => {
        if (!workspaceId) return;
        
        const channel = supabase.channel(`ws-realtime-${workspaceId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'calendar_events', filter: `workspace_id=eq.${workspaceId}` }, () => fetchData())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations', filter: `workspace_id=eq.${workspaceId}` }, () => fetchData())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'contacts', filter: `workspace_id=eq.${workspaceId}` }, () => fetchData())
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [workspaceId, fetchData]);

    // 3. Polling & Custom Event Listener
    useEffect(() => {
        if (!workspaceId) return;

        const interval = setInterval(() => {
            fetchData();
        }, 15000); // Reduced polling frequency

        const handleForceRefresh = () => {
            fetchData();
        };
        window.addEventListener('force_refresh_data', handleForceRefresh);

        return () => {
            clearInterval(interval);
            window.removeEventListener('force_refresh_data', handleForceRefresh);
        };
    }, [workspaceId, fetchData]);

    // --- Action Handlers with Optimistic Updates ---

    const addEvent = async (e: CalendarEvent) => {
        if(!workspaceId) return;
        const dateStr = formatLocalDate(e.date);
        
        setEvents(prev => [...prev, e]);

        await supabase.from('calendar_events').insert([{
            workspace_id: workspaceId, 
            appointment_id: e.appointmentId, 
            title: e.title, 
            customer_name: e.customerName, 
            event_time: e.time, 
            event_date: dateStr, 
            description: e.description, 
            color: e.color, 
            location: e.location
        }]);
        fetchData();
    };

    const updateEvent = async (e: CalendarEvent) => {
        const dateStr = formatLocalDate(e.date);
        setEvents(prev => prev.map(ev => ev.id === e.id ? e : ev)); 
        await supabase.from('calendar_events').update({
            title: e.title, event_date: dateStr, event_time: e.time, customer_name: e.customerName, location: e.location, description: e.description
        }).eq('id', e.id);
        fetchData();
    };

    const deleteEvent = async (id: string) => {
        setEvents(prev => prev.filter(e => e.id !== id)); 
        await supabase.from('calendar_events').delete().eq('id', id);
        fetchData();
    };

    const addContact = async (c: Contact) => { 
        if(!workspaceId) return; 
        
        setContacts(prev => [c, ...prev]);

        await supabase.from('contacts').insert([{ 
            workspace_id: workspaceId, 
            name: c.name, 
            email: c.email, 
            phone: c.phone, 
            company: c.company, 
            location: c.location, 
            avatar: c.avatar, 
            tags: c.tags, 
            status: c.status 
        }]); 
        
        fetchData();
    };
    
    const updateContact = async (c: Contact) => { 
        setContacts(prev => prev.map(con => con.id === c.id ? c : con));
        await supabase.from('contacts').update({ 
            name: c.name, 
            email: c.email, 
            phone: c.phone, 
            company: c.company, 
            location: c.location 
        }).eq('id', c.id); 
    };
    
    const deleteContact = async (id: string) => { 
        setContacts(prev => prev.filter(c => c.id !== id));
        await supabase.from('contacts').delete().eq('id', id); 
    };
    
    const addTask = async (t: Task) => { 
        if(!workspaceId) return; 
        setTasks(prev => [t, ...prev]);
        await supabase.from('tasks').insert([{ workspace_id: workspaceId, title: t.title, customer: t.customer, tag: t.tag, tag_color: t.tagColor, status: t.status, priority: t.priority, due_date: t.dueDate }]); 
        fetchData();
    };
    const updateTask = async (t: Task) => { 
        setTasks(prev => prev.map(task => task.id === t.id ? t : task));
        await supabase.from('tasks').update({ status: t.status, title: t.title, customer: t.customer }).eq('id', t.id); 
    };
    const deleteTask = async (id: string) => { 
        setTasks(prev => prev.filter(t => t.id !== id));
        await supabase.from('tasks').delete().eq('id', id); 
    };
    const addForm = async (f: Form) => { if(!workspaceId) return; await supabase.from('forms').insert([{ workspace_id: workspaceId, name: f.name, status: f.status }]); fetchData(); };
    const updateForm = async (f: Form) => { await supabase.from('forms').update({ name: f.name, status: f.status }).eq('id', f.id); fetchData(); };
    const deleteForm = async (id: string) => { await supabase.from('forms').delete().eq('id', id); fetchData(); };
    const addAutomation = async (r: AutomationRule) => { if(!workspaceId) return; await supabase.from('automations').insert([{ workspace_id: workspaceId, name: r.name, trigger_event: r.trigger, action_event: r.action, active: r.active }]); fetchData(); };
    const updateAutomation = async (r: AutomationRule) => { await supabase.from('automations').update({ active: r.active }).eq('id', r.id); fetchData(); };
    const deleteAutomation = async (id: string) => { await supabase.from('automations').delete().eq('id', id); fetchData(); };

    return (
        <WorkspaceDataContext.Provider value={{
            workspaceId,
            contacts, addContact, updateContact, deleteContact,
            events, addEvent, updateEvent, deleteEvent,
            tasks, addTask, updateTask, deleteTask,
            forms, addForm, updateForm, deleteForm,
            automations, addAutomation, updateAutomation, deleteAutomation,
            isLoading,
            refreshData: fetchData
        }}>
            {children}
        </WorkspaceDataContext.Provider>
    );
};

export const useWorkspaceData = () => {
    const context = useContext(WorkspaceDataContext);
    if (!context) throw new Error('useWorkspaceData must be used within a WorkspaceDataProvider');
    return context;
};
