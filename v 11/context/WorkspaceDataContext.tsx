
import React, { createContext, useState, useContext, ReactNode, useEffect, useCallback } from 'react';
import { Contact, AutomationRule } from '../types';
import { supabase, isBrowserOnline } from '../lib/supabase';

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
    customerPhone?: string;
    customerEmail?: string;
    address?: string;
    jobStatus?: string;
    quotedAmount?: number;
    depositAmount?: number;
    assignedStaffIds?: string[];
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
    fields?: Array<Record<string, unknown>>;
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
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day, 12, 0, 0);
};

// Helper to format Date object into YYYY-MM-DD string for DB
const formatLocalDate = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const parseJsonArray = <T,>(value: unknown): T[] => {
    if (Array.isArray(value)) return value as T[];
    if (typeof value === 'string') {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed as T[] : [];
        } catch {
            return [];
        }
    }
    return [];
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

            if (contactsResult.data) {
                setContacts(contactsResult.data.map((c: any) => ({
                    id: c.id, name: c.name, email: c.email, phone: c.phone, company: c.company,
                    location: c.location || '', avatar: c.avatar, tags: c.tags || [], status: c.status, lastContacted: c.last_contacted
                })));
            }

            if (eventsResult.data) {
                setEvents(eventsResult.data.map((e: any) => {
                    const rawDate = String(e.date || e.event_date || '');
                    const cleanDateStr = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate;
                    return {
                        id: e.id,
                        appointmentId: e.appointment_id,
                        title: e.title,
                        customerName: e.contact_name || e.customer_name,
                        time: e.time || e.event_time,
                        date: parseLocalDate(cleanDateStr),
                        dateString: cleanDateStr,
                        description: e.notes || e.description,
                        color: e.color,
                        location: e.location,
                        customerPhone: e.customer_phone,
                        customerEmail: e.customer_email,
                        address: e.address,
                        jobStatus: e.job_status,
                        quotedAmount: e.quoted_amount,
                        depositAmount: e.deposit_amount,
                        assignedStaffIds: e.assigned_staff_ids || [],
                        conversation_id: e.conversation_id
                    };
                }));
            }

            if (tasksResult.data) {
                setTasks(tasksResult.data.map((t: any) => ({
                    id: t.id, title: t.title, customer: t.customer, tag: t.tag, tagColor: t.tag_color,
                    status: t.status, priority: t.priority, dueDate: t.due_date
                })));
            }

            if (formsResult.data) {
                setForms(formsResult.data.map((f: any) => ({
                    id: f.id,
                    name: f.name,
                    submissions: f.submissions ?? 0,
                    status: (f.status ?? (f.is_active ? 'Active' : 'Draft') ?? 'Draft') as 'Active' | 'Draft',
                    created: new Date(f.created_at).toLocaleDateString(),
                    fields: Array.isArray(f.fields) ? f.fields : []
                })));
            }

            if (autoResult.data) {
                setAutomations(autoResult.data.map((a: any) => ({
                    id: a.id,
                    name: a.name,
                    trigger: a.trigger || a.trigger_event,
                    action: a.action || a.action_event,
                    active: a.active,
                    triggerType: a.trigger_type || undefined,
                    conditions: parseJsonArray(a.conditions),
                    actions: parseJsonArray(a.actions),
                    flowNodes: parseJsonArray(a.flow_nodes),
                    flowEdges: parseJsonArray(a.flow_edges),
                    flowVersion: a.flow_version || undefined,
                })));
            }
        } catch (error) {
            console.warn("Workspace Data Sync Error:", error);
        }
    }, [workspaceId]);

    useEffect(() => {
        if (workspaceId) {
            setIsLoading(true);
            fetchData().finally(() => setIsLoading(false));
        }
    }, [workspaceId, fetchData]);

    useEffect(() => {
        if (!workspaceId) return;

        let channel: ReturnType<typeof supabase.channel> | null = null;

        const subscribeRealtime = () => {
            if (!isBrowserOnline() || channel) return;
            channel = supabase.channel(`ws-realtime-${workspaceId}`)
                .on('postgres_changes', { event: '*', schema: 'public', table: 'calendar_events', filter: `workspace_id=eq.${workspaceId}` }, () => fetchData())
                .on('postgres_changes', { event: '*', schema: 'public', table: 'inbox_conversations', filter: `workspace_id=eq.${workspaceId}` }, () => fetchData())
                .on('postgres_changes', { event: '*', schema: 'public', table: 'contacts', filter: `workspace_id=eq.${workspaceId}` }, () => fetchData())
                .subscribe();
        };

        const unsubscribeRealtime = () => {
            if (channel) {
                supabase.removeChannel(channel);
                channel = null;
            }
        };

        const handleOnline = () => subscribeRealtime();
        const handleOffline = () => unsubscribeRealtime();

        subscribeRealtime();
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            unsubscribeRealtime();
        };
    }, [workspaceId, fetchData]);

    useEffect(() => {
        if (!workspaceId) return;
        const interval = setInterval(() => { fetchData(); }, 60000); 
        const handleForceRefresh = () => { fetchData(); };
        window.addEventListener('force_refresh_data', handleForceRefresh);
        return () => {
            clearInterval(interval);
            window.removeEventListener('force_refresh_data', handleForceRefresh);
        };
    }, [workspaceId, fetchData]);

    const addEvent = async (e: CalendarEvent) => {
        if(!workspaceId) return;
        const dateStr = formatLocalDate(e.date);
        await supabase.from('calendar_events').insert([{
            workspace_id: workspaceId,
            appointment_id: e.appointmentId,
            title: e.title,
            contact_name: e.customerName,
            customer_name: e.customerName,
            time: e.time,
            event_time: e.time,
            date: dateStr,
            event_date: dateStr,
            notes: e.description,
            description: e.description,
            color: e.color,
            location: e.location,
            address: e.address,
            customer_phone: e.customerPhone,
            customer_email: e.customerEmail,
            job_status: e.jobStatus,
            quoted_amount: e.quotedAmount,
            deposit_amount: e.depositAmount,
            assigned_staff_ids: e.assignedStaffIds
        }]);
        await fetchData();
    };

    const updateEvent = async (e: CalendarEvent) => {
        const dateStr = formatLocalDate(e.date);
        await supabase.from('calendar_events').update({
            title: e.title,
            date: dateStr,
            event_date: dateStr,
            time: e.time,
            event_time: e.time,
            contact_name: e.customerName,
            customer_name: e.customerName,
            location: e.location,
            address: e.address,
            customer_phone: e.customerPhone,
            customer_email: e.customerEmail,
            job_status: e.jobStatus,
            quoted_amount: e.quotedAmount,
            deposit_amount: e.depositAmount,
            assigned_staff_ids: e.assignedStaffIds,
            notes: e.description,
            description: e.description
        }).eq('id', e.id);
        await fetchData();
    };

    const deleteEvent = async (id: string) => {
        await supabase.from('calendar_events').delete().eq('id', id);
        await fetchData();
    };

    const addContact = async (c: Contact) => { 
        if(!workspaceId) return; 
        await supabase.from('contacts').insert([{ 
            workspace_id: workspaceId, name: c.name, email: c.email, phone: c.phone, company: c.company, 
            location: c.location, avatar: c.avatar, tags: c.tags, status: c.status 
        }]); 
        await fetchData();
    };
    
    const updateContact = async (c: Contact) => { 
        await supabase.from('contacts').update({ 
            name: c.name, email: c.email, phone: c.phone, company: c.company, location: c.location 
        }).eq('id', c.id); 
        await fetchData();
    };
    
    const deleteContact = async (id: string) => { 
        const { error } = await supabase.from('contacts').delete().eq('id', id);
        if (error) console.error("Contact delete failed:", error);
        await fetchData(); 
    };
    
    const addTask = async (t: Task) => { 
        if(!workspaceId) return; 
        await supabase.from('tasks').insert([{ workspace_id: workspaceId, title: t.title, customer: t.customer, tag: t.tag, tag_color: t.tagColor, status: t.status, priority: t.priority, due_date: t.dueDate }]); 
        await fetchData();
    };
    const updateTask = async (t: Task) => { 
        await supabase.from('tasks').update({ status: t.status, title: t.title, customer: t.customer }).eq('id', t.id); 
        await fetchData();
    };
    const deleteTask = async (id: string) => { 
        await supabase.from('tasks').delete().eq('id', id); 
        await fetchData();
    };
    const addForm = async (f: Form) => {
        if(!workspaceId) return;
        await supabase.from('forms').insert([{
            workspace_id: workspaceId,
            name: f.name,
            status: f.status,
            is_active: f.status === 'Active',
            submissions: f.submissions ?? 0,
            fields: f.fields ?? []
        }]);
        await fetchData();
    };
    const updateForm = async (f: Form) => {
        await supabase.from('forms').update({
            name: f.name,
            status: f.status,
            is_active: f.status === 'Active',
            submissions: f.submissions ?? 0,
            fields: f.fields ?? []
        }).eq('id', f.id);
        await fetchData();
    };
    const deleteForm = async (id: string) => { await supabase.from('forms').delete().eq('id', id); await fetchData(); };
    const addAutomation = async (r: AutomationRule) => {
        if(!workspaceId) return;

        const basePayload = {
            workspace_id: workspaceId,
            name: r.name,
            trigger: r.trigger,
            trigger_event: r.trigger,
            action: r.action,
            action_event: r.action,
            active: r.active
        };

        const richPayload = {
            ...basePayload,
            trigger_type: r.triggerType ?? null,
            conditions: r.conditions ?? [],
            actions: r.actions ?? [],
            flow_nodes: r.flowNodes ?? [],
            flow_edges: r.flowEdges ?? [],
            flow_version: r.flowVersion ?? null,
        };

        const { error: richError } = await supabase.from('automations').insert([richPayload]);
        if (richError) {
            const { error: baseError } = await supabase.from('automations').insert([basePayload]);
            if (baseError) console.error('Automation insert failed:', baseError.message);
        }

        await fetchData();
    };

    const updateAutomation = async (r: AutomationRule) => {
        const baseUpdate = {
            name: r.name,
            trigger: r.trigger,
            trigger_event: r.trigger,
            action: r.action,
            action_event: r.action,
            active: r.active
        };

        const richUpdate = {
            ...baseUpdate,
            trigger_type: r.triggerType ?? null,
            conditions: r.conditions ?? [],
            actions: r.actions ?? [],
            flow_nodes: r.flowNodes ?? [],
            flow_edges: r.flowEdges ?? [],
            flow_version: r.flowVersion ?? null,
        };

        const { error: richError } = await supabase.from('automations').update(richUpdate).eq('id', r.id);
        if (richError) {
            const { error: baseError } = await supabase.from('automations').update(baseUpdate).eq('id', r.id);
            if (baseError) console.error('Automation update failed:', baseError.message);
        }

        await fetchData();
    };
    const deleteAutomation = async (id: string) => { await supabase.from('automations').delete().eq('id', id); await fetchData(); };

    return (
        <WorkspaceDataContext.Provider value={{
            workspaceId, contacts, addContact, updateContact, deleteContact,
            events, addEvent, updateEvent, deleteEvent,
            tasks, addTask, updateTask, deleteTask,
            forms, addForm, updateForm, deleteForm,
            automations, addAutomation, updateAutomation, deleteAutomation,
            isLoading, refreshData: fetchData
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
