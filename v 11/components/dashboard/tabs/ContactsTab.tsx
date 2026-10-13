
import React, { useState, useRef, useEffect } from 'react';
import { Contact } from '../../../types';
import { SearchIcon } from '../../icons/SearchIcon';
import { PlusIcon } from '../../icons/PlusIcon';
import { FilterIcon } from '../../icons/FilterIcon';
import { InboxIcon } from '../../icons/InboxIcon';
import { PhoneOutgoingIcon } from '../../icons/PhoneOutgoingIcon';
import { WhatsAppIcon } from '../../icons/WhatsAppIcon';
import { SyncIcon } from '../../icons/SyncIcon';
import { DownloadIcon } from '../../icons/DownloadIcon';
import { UploadIcon } from '../../icons/UploadIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { EditIcon } from '../../icons/EditIcon';
import { useWorkspaceData } from '../../../context/WorkspaceDataContext';
import { supabase } from '../../../lib/supabase';
import { CloseIcon } from '../../icons/CloseIcon';
import { GlobeIcon } from '../../icons/GlobeIcon';
import { ClockIcon } from '../../icons/ClockIcon';
import { UserIcon } from '../../icons/UserIcon';
// Fix: Added missing import for MessageSquareIcon
import { MessageSquareIcon } from '../../icons/MessageSquareIcon';
import ConfirmDialog from '../../atoms/ConfirmDialog';

interface ContactsTabProps { 
    showToast?: (msg: string) => void;
    onOpenConversationInInbox?: (conversationId: string) => void; // New prop
}

const ContactsTab: React.FC<ContactsTabProps> = ({ showToast, onOpenConversationInInbox }) => {
    const { contacts, addContact, updateContact, deleteContact, workspaceId, refreshData } = useWorkspaceData();
    const [selectedContactIds, setSelectedContactIds] = useState<Set<string>>(new Set());
    const [search, setSearch] = useState('');
    const [isSyncing, setIsSyncing] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    
    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false); // For Add/Edit Contact
    const [editingId, setEditingId] = useState<string | null>(null);
    
    // Contact Detail Sidebar State
    const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
    const [contactConversations, setContactConversations] = useState<any[]>([]);
    const [isLoadingContactHistory, setIsLoadingContactHistory] = useState(false);

    const [newContactName, setNewContactName] = useState('');
    const [newContactEmail, setNewContactEmail] = useState('');
    const [newContactPhone, setNewContactPhone] = useState('');
    const [newContactCompany, setNewContactCompany] = useState('');
    const [newContactLocation, setNewContactLocation] = useState('');
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
    const [confirmState, setConfirmState] = useState<{
        title: string;
        message: string;
        onConfirm: () => void | Promise<void>;
    } | null>(null);

    useEffect(() => {
        const onResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const filteredContacts = contacts.filter(c => 
        c.name.toLowerCase().includes(search.toLowerCase()) || 
        c.email.includes(search) || 
        c.company.toLowerCase().includes(search.toLowerCase()) ||
        c.phone.includes(search)
    );

    const notify = (msg: string) => {
        if (showToast) showToast(msg);
        else console.info(msg);
    };

    const toggleSelect = (id: string) => {
        setSelectedContactIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(id)) newSet.delete(id);
            else newSet.add(id);
            return newSet;
        });
    };

    const toggleSelectAll = () => {
        if (selectedContactIds.size === filteredContacts.length) {
            setSelectedContactIds(new Set());
        } else {
            setSelectedContactIds(new Set(filteredContacts.map(c => c.id)));
        }
    };

    const handleBulkAction = (action: string) => {
        notify(`${action} triggered for ${selectedContactIds.size} contacts.`);
        setSelectedContactIds(new Set());
    };

    const handleBulkDelete = async () => {
        if (selectedContactIds.size === 0) return;

        setConfirmState({
            title: 'Delete Contacts',
            message: `Delete ${selectedContactIds.size} selected contacts? This cannot be undone.`,
            onConfirm: async () => {
                setIsSyncing(true);
                try {
                    const idsToDelete = Array.from(selectedContactIds);
                    const { error } = await supabase
                        .from('contacts')
                        .delete()
                        .in('id', idsToDelete);

                    if (error) throw error;

                    await refreshData();
                    notify(`Successfully deleted ${idsToDelete.length} contacts.`);
                    setSelectedContactIds(new Set());
                } catch (err: any) {
                    console.error('Bulk delete error:', err);
                    notify('Failed to delete contacts. Please try again.');
                } finally {
                    setIsSyncing(false);
                    setConfirmState(null);
                }
            },
        });
    };

    const handleDownloadCSV = () => {
        if (contacts.length === 0) return;
        const headers = ['Name', 'Email', 'Phone', 'Company', 'Location', 'Tags', 'Status', 'Last Contacted'];
        const csvContent = [
            headers.join(','),
            ...contacts.map(c => [
                `"${c.name}"`,
                `"${c.email}"`,
                `"${c.phone}"`,
                `"${c.company}"`,
                `"${c.location}"`,
                `"${c.tags.join('; ')}"`,
                `"${c.status}"`,
                `"${c.lastContacted}"`
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `leads_export_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleUploadCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !workspaceId) return;

        setIsImporting(true);
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const text = event.target?.result as string;
                const rows = text.split('\n').filter(r => r.trim());
                if (rows.length <= 1) throw new Error("CSV is empty or missing data.");

                const headerRow = rows[0].toLowerCase();
                const dataRows = rows.slice(1);
                
                const existingEmails = new Set(contacts.map(c => c.email.toLowerCase()));
                let importCount = 0;
                let skipCount = 0;

                const batchPayload: any[] = [];

                dataRows.forEach(row => {
                    const columns = row.split(',').map(c => c.replace(/^"(.*)"$/, '$1').trim());
                    // Basic heuristic mapping: Name, Email are mandatory
                    // Expected Order: Name[0], Email[1], Phone[2], Co[3], Loc[4]
                    const name = columns[0];
                    const email = columns[1];
                    const phone = columns[2] || '';
                    const company = columns[3] || 'Independent';
                    const location = columns[4] || '';

                    if (!name || !email) return;

                    if (existingEmails.has(email.toLowerCase())) {
                        skipCount++;
                        return;
                    }

                    batchPayload.push({
                        workspace_id: workspaceId,
                        name: name,
                        email: email,
                        phone: phone,
                        company: company,
                        location: location,
                        // No auto-avatar unless uploaded or provided
                        tags: ['CSV Import'],
                        status: 'New',
                        last_contacted: new Date().toISOString()
                    });
                    importCount++;
                });

                if (batchPayload.length > 0) {
                    const { error } = await supabase.from('contacts').insert(batchPayload);
                    if (error) throw error;
                    
                    await refreshData();
                    notify(`Import Complete: ${importCount} added, ${skipCount} skipped (duplicates).`);
                } else {
                    notify("No new contacts to import.");
                }

            } catch (err: any) {
                console.error("Upload error:", err);
                const msg = err.message || (typeof err === 'object' ? JSON.stringify(err) : String(err));
                notify("Failed to parse CSV: " + msg);
            } finally {
                setIsImporting(false);
                if (fileInputRef.current) fileInputRef.current.value = '';
            }
        };
        reader.readAsText(file);
    };

    const handleSyncFromInbox = async () => {
        if (!workspaceId) return;
        setIsSyncing(true);
        try {
            const { data: conversations, error: convError } = await supabase
                .from('inbox_conversations')
                .select('*')
                .eq('workspace_id', workspaceId);
            
            if (convError) throw convError;

            const newContactsPayload: any[] = [];
            const seenInBatch = new Set();

            conversations?.forEach(conv => {
                const name = conv.contact_name;
                const email = conv.email;
                const phone = conv.phone;

                const isGenericVisitor = !name || name.toLowerCase().includes('visitor') || name.toLowerCase().includes('guest');
                const hasContactInfo = email || phone;
                
                if (isGenericVisitor && !hasContactInfo) return;

                let uniqueEmail = email;
                if (!uniqueEmail) {
                    if (phone) {
                        uniqueEmail = `${phone.replace(/\D/g, '')}@phone.lead`;
                    } else {
                        uniqueEmail = `missing_${conv.id}@no-contact.lead`; 
                    }
                }

                if (seenInBatch.has(uniqueEmail)) return;
                seenInBatch.add(uniqueEmail);

                newContactsPayload.push({
                    workspace_id: workspaceId,
                    name: name || 'Unknown Lead',
                    email: uniqueEmail, 
                    phone: phone || '',
                    location: conv.location || '',
                    last_contacted: new Date().toISOString()
                });
            });

            if (newContactsPayload.length > 0) {
                // MANUAL DEDUPLICATION FIX (CLIENT-SIDE)
                // Using client-side check against 'contacts' context to avoid "Failed to fetch" (URL length limit on huge .in() queries)
                // and to avoid 42P10 (missing unique constraint on upsert)
                const existingEmailSet = new Set(contacts.map(c => c.email));
                const finalPayload = newContactsPayload.filter(c => !existingEmailSet.has(c.email));

                if (finalPayload.length > 0) {
                    const { error: insertError } = await supabase.from('contacts').insert(finalPayload);
                    if (insertError) throw insertError;
                    
                    await refreshData();
                    notify(`Sync Complete: Added ${finalPayload.length} new leads.`);
                } else {
                    notify("No new leads found (all duplicates skipped).");
                }

            } else {
                notify("No qualified leads found in Inbox.");
            }

        } catch (err: any) {
            console.error("Sync error:", err);
            const msg = err.message || err.error_description || (typeof err === 'object' ? JSON.stringify(err) : String(err));
            notify("Failed to sync contacts: " + msg);
        } finally {
            setIsSyncing(false);
        }
    };

    const openAddModal = () => {
        setEditingId(null);
        setNewContactName('');
        setNewContactEmail('');
        setNewContactPhone('');
        setNewContactCompany('');
        setNewContactLocation('');
        setIsModalOpen(true);
    };

    const openEditModal = (contact: Contact) => {
        setEditingId(contact.id);
        setNewContactName(contact.name);
        setNewContactEmail(contact.email);
        setNewContactPhone(contact.phone);
        setNewContactCompany(contact.company);
        setNewContactLocation(contact.location);
        setIsModalOpen(true);
    };

    const handleDeleteContact = (id: string) => {
        setConfirmState({
            title: 'Delete Contact',
            message: 'Delete this contact permanently? This action cannot be undone.',
            onConfirm: () => {
                deleteContact(id);
                notify('Contact deleted.');
                setConfirmState(null);
            },
        });
    };

    const handleSaveContact = (e: React.FormEvent) => {
        e.preventDefault();
        if(!newContactName || !newContactEmail) return;

        if (editingId) {
            // Update Existing
            const updatedContact: Contact = {
                id: editingId,
                name: newContactName,
                email: newContactEmail,
                phone: newContactPhone || '',
                company: newContactCompany || 'Independent',
                location: newContactLocation || 'Unknown',
                avatar: '', // Keeps existing usually handled by DB/context logic if not passed
                tags: [], 
                status: 'Contacted',
                lastContacted: new Date().toISOString()
            };
            // Find existing to preserve other fields
            const existing = contacts.find(c => c.id === editingId);
            if (existing) {
                updateContact({ ...existing, ...updatedContact, avatar: existing.avatar, tags: existing.tags, status: existing.status });
            }
            notify("Contact updated.");
        } else {
            // Create New
            const newContact: Contact = {
                id: `ct-${Date.now()}`,
                name: newContactName,
                email: newContactEmail,
                phone: newContactPhone || 'N/A',
                company: newContactCompany || 'Independent',
                location: newContactLocation || 'Unknown',
                avatar: '', 
                tags: ['New'],
                status: 'New',
                lastContacted: 'Never'
            };
            addContact(newContact);
            notify("Contact created.");
        }
        
        setIsModalOpen(false);
        setSelectedContact(null); // Close detail view after save
    };

    // Handle opening contact detail sidebar
    const handleSelectContact = async (contact: Contact) => {
        setSelectedContact(contact);
        setIsLoadingContactHistory(true);
        if (contact.email && workspaceId) {
            try {
                const { data, error } = await supabase
                    .from('inbox_conversations')
                    .select('id, title, last_message_preview, created_at, updated_at, status')
                    .eq('workspace_id', workspaceId)
                    .ilike('email', contact.email)
                    .order('updated_at', { ascending: false });
                
                if (error) throw error;
                setContactConversations(data || []);
            } catch (err) {
                console.error("Error fetching contact conversations:", err);
                setContactConversations([]);
            } finally {
                setIsLoadingContactHistory(false);
            }
        } else {
            setContactConversations([]);
            setIsLoadingContactHistory(false);
        }
    };


    return (
        <div className="p-4 sm:p-6 lg:p-8 h-full flex animate-in fade-in duration-300 relative">
            <div className={`flex flex-col flex-1 ${selectedContact ? 'pr-8' : ''}`}> {/* Adjusted padding for sidebar */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary-600 dark:text-primary-300">Customer data</p>
                        <h2 className="mt-1 text-2xl font-black tracking-tight text-gray-900 dark:text-white">Contacts</h2>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Manage leads, review history, and keep customer records current.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button 
                            onClick={handleDownloadCSV}
                            className="bg-gray-50 dark:bg-white/5 text-gray-600 dark:text-gray-300 px-4 py-2 rounded-lg text-sm font-semibold border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors flex items-center gap-2"
                            title="Download Leads as CSV"
                        >
                            <DownloadIcon className="w-4 h-4" />
                            <span className="hidden sm:inline">Export</span>
                        </button>
                        <button 
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isImporting}
                            className="bg-gray-50 dark:bg-white/5 text-gray-600 dark:text-gray-300 px-4 py-2 rounded-lg text-sm font-semibold border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors flex items-center gap-2"
                            title="Upload Leads from CSV"
                        >
                            <UploadIcon className={`w-4 h-4 ${isImporting ? 'animate-bounce' : ''}`} />
                            <span className="hidden sm:inline">{isImporting ? 'Importing...' : 'Import'}</span>
                        </button>
                        <input type="file" ref={fileInputRef} hidden accept=".csv" onChange={handleUploadCSV} />
                        
                        <button 
                            onClick={handleSyncFromInbox} 
                            disabled={isSyncing}
                            className="bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-300 px-4 py-2 rounded-lg text-sm font-semibold border border-primary-200 dark:border-primary-800 hover:bg-primary-100 dark:hover:bg-primary-900/50 transition-colors flex items-center gap-2 disabled:opacity-50"
                        >
                            <SyncIcon className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                            {isSyncing ? 'Syncing...' : 'Sync from Inbox'}
                        </button>
                        <button onClick={openAddModal} className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2">
                            <PlusIcon className="w-4 h-4" /> Add Contact
                        </button>
                    </div>
                </div>

                <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                        { label: 'Total contacts', value: contacts.length },
                        { label: 'Visible', value: filteredContacts.length },
                        { label: 'Qualified', value: contacts.filter(contact => contact.status === 'Qualified').length },
                        { label: 'With history', value: contacts.filter(contact => contact.lastContacted && contact.lastContacted !== 'Never').length },
                    ].map(stat => (
                        <div key={stat.label} className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5 dark:border-white/5 dark:bg-white/[0.03]">
                            <p className="text-[9px] font-black uppercase tracking-widest text-gray-400">{stat.label}</p>
                            <p className="mt-1 text-lg font-black text-gray-900 dark:text-white">{stat.value}</p>
                        </div>
                    ))}
                </div>
                <div className="flex items-center gap-3 mb-6">
                    <div className="relative flex-grow max-w-md">
                        <SearchIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search contacts..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg pl-9 pr-4 py-2 text-sm focus:ring-primary-500 focus:border-primary-500"
                        />
                    </div>
                    <button className="flex items-center gap-2 px-3 py-2 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded-lg text-sm hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <FilterIcon className="w-4 h-4" /> Filter
                    </button>
                </div>

                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 flex-1 overflow-hidden flex flex-col relative">
                    {selectedContactIds.size > 0 && (
                        <div className="absolute top-0 left-0 right-0 bg-primary-600 text-white p-3 z-20 flex items-center justify-between slide-in-from-top-2 duration-200">
                            <div className="flex items-center gap-4 px-4">
                                <span className="font-bold">{selectedContactIds.size} Selected</span>
                                <div className="h-4 w-px bg-primary-400"></div>
                                <button onClick={() => handleBulkAction('Campaign')} className="flex items-center gap-1.5 text-xs font-semibold hover:bg-primary-500 px-2 py-1 rounded transition-colors"><PhoneOutgoingIcon className="w-4 h-4" /> AI Auto-Dial</button>
                                <button onClick={() => handleBulkAction('Broadcast')} className="flex items-center gap-1.5 text-xs font-semibold hover:bg-primary-500 px-2 py-1 rounded transition-colors"><WhatsAppIcon className="w-4 h-4" /> Broadcast</button>
                                <button onClick={() => handleBulkAction('Email')} className="flex items-center gap-1.5 text-xs font-semibold hover:bg-primary-500 px-2 py-1 rounded transition-colors"><InboxIcon className="w-4 h-4" /> Email Blast</button>
                            </div>
                            <div className="flex items-center gap-2 px-4">
                                <button onClick={handleBulkDelete} className="flex items-center gap-1.5 text-xs font-bold bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded transition-colors shadow-sm">
                                    <TrashIcon className="w-3.5 h-3.5" /> Delete
                                </button>
                                <button onClick={() => setSelectedContactIds(new Set())} className="text-white/80 hover:text-white text-sm font-medium px-2">Cancel</button>
                            </div>
                        </div>
                    )}

                    <div className="overflow-x-auto flex-1">
                        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-900/50 dark:text-gray-400">
                                <tr>
                                    <th scope="col" className="p-4">
                                        <div className="flex items-center">
                                            <input type="checkbox" className="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500 dark:focus:ring-primary-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600" checked={selectedContactIds.size === filteredContacts.length && filteredContacts.length > 0} onChange={toggleSelectAll} />
                                        </div>
                                    </th>
                                    <th scope="col" className="px-6 py-3">Name</th>
                                    <th scope="col" className="px-6 py-3">Contact Info</th>
                                    <th scope="col" className="px-6 py-3">Tags</th>
                                    <th scope="col" className="px-6 py-3">Status</th>
                                    <th scope="col" className="px-6 py-3">Last Contacted</th>
                                    <th scope="col" className="px-6 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                {filteredContacts.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="p-10 text-center">
                                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-500/10 dark:text-primary-300">
                                                <UserIcon className="h-6 w-6" />
                                            </div>
                                            <p className="mt-3 text-sm font-black text-gray-700 dark:text-gray-200">{contacts.length === 0 ? 'No contacts yet' : 'No matching contacts'}</p>
                                            <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-gray-400">{contacts.length === 0 ? 'Add a contact or sync qualified leads from your inbox to build your customer list.' : 'Try a different search term.'}</p>
                                            {contacts.length === 0 && <button onClick={openAddModal} className="mt-4 rounded-xl bg-primary-600 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white hover:bg-primary-700">Add contact</button>}
                                        </td>
                                    </tr>
                                ) : filteredContacts.map(contact => (
                                    <tr key={contact.id} onClick={() => handleSelectContact(contact)} className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors group cursor-pointer">
                                        <td className="w-4 p-4">
                                            <div className="flex items-center">
                                                <input type="checkbox" className="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary-500 dark:focus:ring-primary-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600" checked={selectedContactIds.has(contact.id)} onChange={(e) => {e.stopPropagation(); toggleSelect(contact.id);}} />
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center gap-3">
                                                {contact.avatar ? (
                                                    <img className="w-10 h-10 rounded-full object-cover" src={contact.avatar} alt={contact.name} />
                                                ) : (
                                                    <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-gray-500 font-bold uppercase">{contact.name[0]}</div>
                                                )}
                                                <div>
                                                    <div className="font-bold text-gray-900 dark:text-white">{contact.name}</div>
                                                    <div className="text-xs text-gray-500">{contact.company}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-xs space-y-1">
                                                <div className="flex items-center gap-1.5"><InboxIcon className="w-3 h-3" /> {contact.email}</div>
                                                <div className="flex items-center gap-1.5"><PhoneOutgoingIcon className="w-3 h-3" /> {contact.phone}</div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-wrap gap-1">
                                                {contact.tags.map(tag => (
                                                    <span key={tag} className="px-2 py-0.5 text-[10px] rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-medium">{tag}</span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 text-xs font-bold rounded-full ${contact.status === 'Qualified' ? 'bg-green-100 text-green-800' : contact.status === 'New' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}`}>{contact.status}</span>
                                        </td>
                                        <td className="px-6 py-4 text-xs text-gray-500">{contact.lastContacted}</td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={(e) => {e.stopPropagation(); openEditModal(contact);}} className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-lg transition-colors" title="Edit Contact">
                                                    <EditIcon className="w-4 h-4" />
                                                </button>
                                                <button onClick={(e) => {e.stopPropagation(); handleDeleteContact(contact.id);}} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors" title="Delete Contact">
                                                    <TrashIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Add/Edit Contact Modal */}
            {isModalOpen && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 p-6">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">{editingId ? 'Edit Contact' : 'Add New Contact'}</h3>
                        <form onSubmit={handleSaveContact} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Full Name</label>
                                <input autoFocus type="text" value={newContactName} onChange={e => setNewContactName(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm" placeholder="John Doe" required />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email</label>
                                <input type="email" value={newContactEmail} onChange={e => setNewContactEmail(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm" placeholder="john@example.com" required />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Phone</label>
                                    <input type="tel" value={newContactPhone} onChange={e => setNewContactPhone(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm" placeholder="+1 555..." />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Company</label>
                                    <input type="text" value={newContactCompany} onChange={e => setNewContactCompany(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm" placeholder="Company Inc" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Location</label>
                                <input type="text" value={newContactLocation} onChange={e => setNewContactLocation(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm" placeholder="City, Country" />
                            </div>
                            <div className="flex justify-end gap-2 mt-6">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                                <button type="submit" className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700">
                                    {editingId ? 'Save Changes' : 'Create Contact'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Contact Detail Sidebar */}
            {selectedContact && (
                <div className={`fixed inset-0 ${isMobile ? '' : 'md:top-[60px] md:right-0 md:bottom-0 md:left-auto md:w-[360px]'} bg-white dark:bg-[#0F1115] border-l border-gray-200 dark:border-white/10 shadow-2xl flex flex-col z-50 animate-in slide-in-from-right duration-300`}>
                    <div className="p-5 border-b border-gray-100 dark:border-white/5 flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-600 font-black text-sm uppercase">
                                {selectedContact.name[0]}
                            </div>
                            <div>
                                <h3 className="text-base font-black text-gray-900 dark:text-white truncate">{selectedContact.name}</h3>
                                <p className="text-xs text-gray-500">{selectedContact.company}</p>
                            </div>
                        </div>
                        <button onClick={() => setSelectedContact(null)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full text-gray-500 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center">
                            <CloseIcon className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-5 space-y-6">
                        {/* Contact Info */}
                        <div className="space-y-2 bg-gray-50 dark:bg-white/5 p-4 rounded-xl border border-gray-100 dark:border-white/5">
                            <div className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
                                <InboxIcon className="w-4 h-4 text-gray-400 shrink-0"/>
                                <span className="truncate">{selectedContact.email || 'No email'}</span>
                            </div>
                            <div className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
                                <PhoneOutgoingIcon className="w-4 h-4 text-gray-400 shrink-0"/>
                                <span className="truncate">{selectedContact.phone || 'No phone'}</span>
                            </div>
                            <div className="flex items-center gap-2 text-sm font-semibold text-gray-600 dark:text-gray-300">
                                <GlobeIcon className="w-4 h-4 text-gray-400 shrink-0"/>
                                <span className="truncate">{selectedContact.location || 'Unknown location'}</span>
                            </div>
                        </div>

                        {/* Conversation History Section */}
                        <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-white/5">
                            <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Conversation History</h4>
                            {isLoadingContactHistory ? (
                                <div className="text-center py-6">
                                    <div className="w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                                    <p className="text-xs text-gray-400">Loading conversations...</p>
                                </div>
                            ) : contactConversations.length > 0 ? (
                                <div className="space-y-2">
                                    {contactConversations.map(conv => (
                                        <button 
                                            key={conv.id} 
                                            onClick={() => onOpenConversationInInbox && onOpenConversationInInbox(conv.id)}
                                            className="w-full text-left p-3 bg-gray-50 dark:bg-white/5 rounded-xl hover:bg-primary-50 dark:hover:bg-primary-900/20 cursor-pointer border border-transparent hover:border-primary-100 dark:hover:border-primary-500/20 transition-all group"
                                        >
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="text-[10px] font-bold text-gray-500 uppercase">{new Date(conv.created_at).toLocaleDateString()}</span>
                                                <span className="text-[8px] px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-gray-600 dark:text-gray-300 font-bold uppercase">{conv.status}</span>
                                            </div>
                                            <p className="text-xs text-gray-700 dark:text-gray-300 truncate font-medium group-hover:text-primary-600 dark:group-hover:text-primary-400">
                                                {conv.title || conv.last_message_preview || "Conversation"}
                                            </p>
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-6 text-gray-400 text-xs bg-gray-50 dark:bg-white/5 rounded-xl border border-gray-100 dark:border-white/5">
                                    {/* Fix: MessageSquareIcon was missing the import */}
                                    <MessageSquareIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                    <p>No conversations found.</p>
                                </div>
                            )}
                        </div>

                        {/* Actions */}
                        <div className="pt-4 border-t border-gray-100 dark:border-white/5 flex flex-col gap-2">
                            <button onClick={() => openEditModal(selectedContact)} className="w-full text-sm font-semibold bg-primary-600 text-white px-4 py-2.5 rounded-xl hover:bg-primary-700 transition-colors flex items-center justify-center gap-2">
                                <EditIcon className="w-4 h-4" /> Edit Contact
                            </button>
                            <button onClick={() => handleDeleteContact(selectedContact.id)} className="w-full text-sm font-semibold bg-red-500 text-white px-4 py-2.5 rounded-xl hover:bg-red-600 transition-colors flex items-center justify-center gap-2">
                                <TrashIcon className="w-4 h-4" /> Delete Contact
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmDialog
                isOpen={!!confirmState}
                title={confirmState?.title || 'Confirm Action'}
                message={confirmState?.message || ''}
                confirmLabel="Delete"
                isDestructive
                isLoading={isSyncing}
                onConfirm={async () => {
                    if (!confirmState) return;
                    await confirmState.onConfirm();
                }}
                onClose={() => setConfirmState(null)}
            />
        </div>
    );
};

export default ContactsTab;