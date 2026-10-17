
import React, { useEffect, useState } from 'react';
import { PlusIcon } from '../../icons/PlusIcon';
import { EditIcon } from '../../icons/EditIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { ClipboardCheckIcon } from '../../icons/ClipboardCheckIcon';
import { useWorkspaceData, Form } from '../../../context/WorkspaceDataContext';
import { CloseIcon } from '../../icons/CloseIcon';
import { EyeIcon } from '../../icons/EyeIcon';
import { CodeIcon } from '../../icons/CodeIcon';
import { ChevronUpIcon } from '../../icons/ChevronUpIcon';
import { ChevronDownIcon } from '../../icons/ChevronDownIcon';
import { CopyIcon } from '../../icons/CopyIcon';
import { supabase } from '../../../lib/supabase';
import ConfirmDialog from '../../atoms/ConfirmDialog';

type FieldType = 'text' | 'email' | 'phone' | 'textarea' | 'dropdown' | 'checkbox';

interface FormField {
    id: string;
    label: string;
    type: FieldType;
    required: boolean;
    placeholder?: string;
    options?: string[]; // for dropdown
    [key: string]: unknown;
}

interface ExtendedForm extends Form {
    fields?: FormField[];
}

interface FormSubmission {
    id: string;
    submittedAt: string;
    data: Record<string, any>;
}

const FIELD_TYPES: { value: FieldType; label: string; icon: string }[] = [
    { value: 'text', label: 'Text Input', icon: '📝' },
    { value: 'email', label: 'Email', icon: '📧' },
    { value: 'phone', label: 'Phone', icon: '📞' },
    { value: 'textarea', label: 'Text Area', icon: '📄' },
    { value: 'dropdown', label: 'Dropdown', icon: '📋' },
    { value: 'checkbox', label: 'Checkbox', icon: '☑️' },
];

const FormsTab: React.FC = () => {
    const { forms, addForm, updateForm, deleteForm, workspaceId } = useWorkspaceData();
    const [view, setView] = useState<'list' | 'builder' | 'submissions'>('list');
    const [editingForm, setEditingForm] = useState<ExtendedForm | null>(null);
    const [viewingSubmissions, setViewingSubmissions] = useState<Form | null>(null);
    const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
    const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(false);
    const [submissionsError, setSubmissionsError] = useState<string | null>(null);
    const [formName, setFormName] = useState('');
    const [formStatus, setFormStatus] = useState<'Active' | 'Draft'>('Draft');
    const [formFields, setFormFields] = useState<FormField[]>([]);
    const [showPreview, setShowPreview] = useState(false);
    const [showEmbedCode, setShowEmbedCode] = useState(false);
    const [pendingDeleteFormId, setPendingDeleteFormId] = useState<string | null>(null);

    const handleCreateForm = () => {
        setEditingForm(null);
        setFormName('');
        setFormStatus('Draft');
        setFormFields([]);
        setView('builder');
    };

    const handleEditForm = (form: Form) => {
        setEditingForm(form as ExtendedForm);
        setFormName(form.name);
        setFormStatus(form.status);
        setFormFields((form as ExtendedForm).fields || []);
        setView('builder');
    };

    const handleSaveForm = () => {
        if (!formName.trim()) return;

        const formData: ExtendedForm = {
            id: editingForm?.id || `form-${Date.now()}`,
            name: formName,
            submissions: editingForm?.submissions || 0,
            status: formStatus,
            created: editingForm?.created || 'Just now',
            fields: formFields
        };

        if (editingForm) {
            updateForm(formData);
        } else {
            addForm(formData);
        }
        setView('list');
    };

    const handleDeleteForm = (id: string) => {
        setPendingDeleteFormId(id);
    };

    const confirmDeleteForm = () => {
        if (!pendingDeleteFormId) return;
        deleteForm(pendingDeleteFormId);
        setPendingDeleteFormId(null);
    };

    const handleViewSubmissions = (form: Form) => {
        setViewingSubmissions(form);
        setView('submissions');
    };

    useEffect(() => {
        const loadSubmissions = async () => {
            if (view !== 'submissions' || !viewingSubmissions || !workspaceId) return;

            setIsLoadingSubmissions(true);
            setSubmissionsError(null);

            const { data, error } = await supabase
                .from('form_submissions')
                .select('id, created_at, payload')
                .eq('workspace_id', workspaceId)
                .eq('form_id', viewingSubmissions.id)
                .order('created_at', { ascending: false })
                .limit(100);

            if (error) {
                setSubmissions([]);
                setSubmissionsError(error.message);
                setIsLoadingSubmissions(false);
                return;
            }

            setSubmissions((data || []).map((row: any) => ({
                id: row.id,
                submittedAt: new Date(row.created_at).toLocaleString(),
                data: typeof row.payload === 'object' && row.payload ? row.payload : {}
            })));
            setIsLoadingSubmissions(false);
        };

        void loadSubmissions();
    }, [view, viewingSubmissions, workspaceId]);

    const addField = (type: FieldType) => {
        const newField: FormField = {
            id: `field-${Date.now()}`,
            label: `New ${type} field`,
            type,
            required: false,
            placeholder: `Enter ${type}`,
            options: type === 'dropdown' ? ['Option 1', 'Option 2'] : undefined
        };
        setFormFields([...formFields, newField]);
    };

    const updateField = (id: string, updates: Partial<FormField>) => {
        setFormFields(formFields.map(f => f.id === id ? { ...f, ...updates } : f));
    };

    const deleteField = (id: string) => {
        setFormFields(formFields.filter(f => f.id !== id));
    };

    const moveField = (id: string, direction: 'up' | 'down') => {
        const index = formFields.findIndex(f => f.id === id);
        if (index === -1) return;
        if (direction === 'up' && index === 0) return;
        if (direction === 'down' && index === formFields.length - 1) return;
        
        const newFields = [...formFields];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        [newFields[index], newFields[targetIndex]] = [newFields[targetIndex], newFields[index]];
        setFormFields(newFields);
    };

    const generateEmbedCode = () => {
        const formId = editingForm?.id || 'form-preview';
        return `<!-- CoReply Form Embed -->
<div id="coreply-form-${formId}"></div>
<script src="https://cdn.coreply.my/forms.js"></script>
<script>
  CoreplyForms.render('${formId}', {
    target: '#coreply-form-${formId}'
  });
</script>`;
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        console.info('Embed code copied to clipboard');
    };

    // SUBMISSIONS VIEW
    if (view === 'submissions' && viewingSubmissions) {
        const submissionCount = viewingSubmissions.submissions || submissions.length;
        const visibleColumns = Array.from(
            new Set(submissions.flatMap((submission) => Object.keys(submission.data || {})))
        );
        
        return (
            <div className="p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300 h-full flex flex-col">
                <div className="flex justify-between items-center mb-6">
                    <div className="flex items-center gap-3">
                        <button onClick={() => { setView('list'); setViewingSubmissions(null); }} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                            <CloseIcon className="w-5 h-5" />
                        </button>
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{viewingSubmissions.name} - Submissions</h2>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{submissionCount} total submissions</p>
                        </div>
                    </div>
                </div>

                {isLoadingSubmissions ? (
                    <div className="flex-1 flex items-center justify-center">
                        <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">Loading submissions...</p>
                    </div>
                ) : submissionsError ? (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="text-center max-w-md">
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Could not load submissions</h3>
                            <p className="text-gray-500 dark:text-gray-400">{submissionsError}</p>
                        </div>
                    </div>
                ) : submissions.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="text-center max-w-md">
                            <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                                <ClipboardCheckIcon className="w-8 h-8 text-gray-400" />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No Submissions Yet</h3>
                            <p className="text-gray-500 dark:text-gray-400">Submissions will appear here once users fill out your form.</p>
                        </div>
                    </div>
                ) : (
                    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex-1">
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
                                    <tr>
                                        <th className="text-left p-4 text-xs font-bold text-gray-500 uppercase">Submitted At</th>
                                        {visibleColumns.map((key) => (
                                            <th key={key} className="text-left p-4 text-xs font-bold text-gray-500 uppercase">{key}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {submissions.map((submission) => (
                                        <tr key={submission.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900/50">
                                            <td className="p-4 text-sm text-gray-600 dark:text-gray-400">{submission.submittedAt}</td>
                                            {visibleColumns.map((fieldKey) => (
                                                <td key={fieldKey} className="p-4 text-sm text-gray-900 dark:text-white max-w-xs truncate">{String(submission.data[fieldKey] ?? '')}</td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // LIST VIEW
    if (view === 'list') {
        return (
            <div className="p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300 h-full bg-bg-subtle text-fg-primary">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-8">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary-600 dark:text-primary-300">Lead capture</p>
                        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-fg-primary">Forms</h2>
                        <p className="mt-1 text-sm text-fg-secondary">Build, preview, embed, and review submissions.</p>
                    </div>
                    <button onClick={handleCreateForm} className="flex min-h-[44px] items-center gap-2 rounded-lg bg-create px-4 py-2.5 text-sm font-semibold text-fg-primary transition-colors hover:bg-create/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                        <PlusIcon className="w-4 h-4" /> Create Form
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {forms.length === 0 && (
                        <div className="md:col-span-2 lg:col-span-3 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 p-8 text-center dark:border-white/10 dark:bg-white/[0.03]">
                            <ClipboardCheckIcon className="mx-auto h-10 w-10 text-primary-400" />
                            <p className="mt-3 text-sm font-black text-gray-800 dark:text-gray-200">Create your first lead form</p>
                            <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-gray-500 dark:text-gray-400">Collect customer details, embed the form, and review submissions in one place.</p>
                        </div>
                    )}
                    {forms.map(form => (
                        <div key={form.id} className="bg-surface rounded-xl p-6 shadow-sm border border-border-default hover:border-primary-500 transition-all group relative">
                            <div className="flex justify-between items-start mb-4">
                                <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center text-purple-600 dark:text-purple-400">
                                    <ClipboardCheckIcon className="w-5 h-5" />
                                </div>
                                <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${form.status === 'Active' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'}`}>
                                    {form.status}
                                </span>
                            </div>
                            <h3 className="font-semibold text-base text-fg-primary mb-1 truncate pr-2">{form.name}</h3>
                            <p className="text-sm text-gray-500 mb-4">Created {form.created}</p>
                            
                            <div className="flex items-center justify-between border-t border-gray-100 dark:border-gray-700 pt-4">
                                <div className="text-sm font-medium">
                                    <span className="text-primary-600 dark:text-primary-400 font-bold">{form.submissions}</span> <span className="text-gray-500">Submissions</span>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => handleViewSubmissions(form)} className="p-2 text-gray-400 hover:text-purple-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors opacity-0 group-hover:opacity-100" title="View Submissions">
                                        <EyeIcon className="w-4 h-4" />
                                    </button>
                                    <button onClick={() => handleEditForm(form)} className="p-2 text-gray-400 hover:text-primary-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors opacity-0 group-hover:opacity-100" title="Edit">
                                        <EditIcon className="w-4 h-4" />
                                    </button>
                                    <button onClick={() => handleDeleteForm(form.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors opacity-0 group-hover:opacity-100" title="Delete">
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                    
                    <button onClick={handleCreateForm} className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-6 flex flex-col items-center justify-center text-gray-400 hover:text-primary-600 hover:border-primary-500 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-all min-h-[180px]">
                        <PlusIcon className="w-8 h-8 mb-2" />
                        <span className="font-semibold">Create New Form</span>
                    </button>
                </div>
            </div>
        );
    }

    // BUILDER VIEW
    return (
        <div className="p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300 h-full flex flex-col bg-bg-subtle text-fg-primary">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
                <div className="flex items-center gap-3">
                    <button onClick={() => setView('list')} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                        <CloseIcon className="w-5 h-5" />
                    </button>
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight text-fg-primary">{editingForm ? 'Edit Form' : 'Create Form'}</h2>

                <ConfirmDialog
                    isOpen={!!pendingDeleteFormId}
                    title="Delete Form"
                    message="This form and its configuration will be removed. Existing submissions remain in your database."
                    confirmLabel="Delete"
                    isDestructive
                    onConfirm={confirmDeleteForm}
                    onClose={() => setPendingDeleteFormId(null)}
                />
                        <p className="text-sm text-gray-500 dark:text-gray-400">Design your form fields and preview.</p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setShowPreview(!showPreview)} className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-semibold flex items-center gap-2 hover:bg-gray-200 dark:hover:bg-gray-600">
                        <EyeIcon className="w-4 h-4" /> Preview
                    </button>
                    <button onClick={() => setShowEmbedCode(!showEmbedCode)} className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-semibold flex items-center gap-2 hover:bg-gray-200 dark:hover:bg-gray-600">
                        <CodeIcon className="w-4 h-4" /> Embed
                    </button>
                    <button onClick={handleSaveForm} disabled={!formName} className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-semibold hover:bg-primary-700 disabled:opacity-50">
                        Save Form
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 overflow-hidden">
                {/* BUILDER PANEL */}
                <div className="flex flex-col gap-4 overflow-y-auto">
                    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Form Name</label>
                        <input
                            type="text"
                            value={formName}
                            onChange={e => setFormName(e.target.value)}
                            className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-3 text-sm mb-4"
                            placeholder="e.g. Contact Form"
                        />
                        
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Status</label>
                        <select
                            value={formStatus}
                            onChange={e => setFormStatus(e.target.value as any)}
                            className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-3 text-sm"
                        >
                            <option value="Draft">Draft</option>
                            <option value="Active">Active</option>
                        </select>
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
                        <h3 className="font-bold text-gray-900 dark:text-white mb-4">Add Fields</h3>
                        <div className="grid grid-cols-2 gap-2">
                            {FIELD_TYPES.map(ft => (
                                <button
                                    key={ft.value}
                                    onClick={() => addField(ft.value)}
                                    className="px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-semibold hover:bg-primary-50 dark:hover:bg-primary-900/20 hover:border-primary-300 dark:hover:border-primary-700 transition-colors flex items-center gap-2"
                                >
                                    <span>{ft.icon}</span> {ft.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 flex-1">
                        <h3 className="font-bold text-gray-900 dark:text-white mb-4">Form Fields ({formFields.length})</h3>
                        {formFields.length === 0 ? (
                            <div className="text-center text-gray-400 py-8 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg">
                                No fields yet. Add fields above.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {formFields.map((field, index) => (
                                    <div key={field.id} className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
                                        <div className="flex items-start justify-between mb-3">
                                            <div className="flex-1">
                                                <input
                                                    type="text"
                                                    value={field.label}
                                                    onChange={e => updateField(field.id, { label: e.target.value })}
                                                    className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-sm font-medium mb-2"
                                                    placeholder="Field label"
                                                />
                                                <div className="flex items-center gap-4 text-xs">
                                                    <label className="flex items-center gap-1 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={field.required}
                                                            onChange={e => updateField(field.id, { required: e.target.checked })}
                                                            className="rounded"
                                                        />
                                                        <span className="text-gray-600 dark:text-gray-400">Required</span>
                                                    </label>
                                                    <span className="px-2 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-[10px] font-bold">{field.type}</span>
                                                </div>
                                            </div>
                                            <div className="flex gap-1 ml-2">
                                                <button onClick={() => moveField(field.id, 'up')} disabled={index === 0} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded disabled:opacity-30">
                                                    <ChevronUpIcon className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => moveField(field.id, 'down')} disabled={index === formFields.length - 1} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded disabled:opacity-30">
                                                    <ChevronDownIcon className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => deleteField(field.id)} className="p-1 hover:bg-red-100 dark:hover:bg-red-900/20 text-red-500 rounded">
                                                    <TrashIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                        <input
                                            type="text"
                                            value={field.placeholder || ''}
                                            onChange={e => updateField(field.id, { placeholder: e.target.value })}
                                            className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-xs"
                                            placeholder="Placeholder text"
                                        />
                                        {field.type === 'dropdown' && (
                                            <textarea
                                                value={field.options?.join('\n') || ''}
                                                onChange={e => updateField(field.id, { options: e.target.value.split('\n').filter(o => o.trim()) })}
                                                className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-xs mt-2"
                                                placeholder="One option per line"
                                                rows={3}
                                            />
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* PREVIEW PANEL */}
                <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 overflow-y-auto">
                    <h3 className="font-bold text-gray-900 dark:text-white mb-4">Live Preview</h3>
                    {showEmbedCode ? (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300">Embed Code</h4>
                                <button onClick={() => copyToClipboard(generateEmbedCode())} className="px-3 py-1 bg-primary-600 text-white rounded text-xs font-semibold flex items-center gap-2 hover:bg-primary-700">
                                    <CopyIcon className="w-3 h-3" /> Copy Code
                                </button>
                            </div>
                            <pre className="bg-gray-900 text-green-400 p-4 rounded-lg text-xs overflow-x-auto font-mono">
                                {generateEmbedCode()}
                            </pre>
                        </div>
                    ) : (
                        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6 border-2 border-dashed border-gray-300 dark:border-gray-700">
                            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">{formName || 'Untitled Form'}</h2>
                            {formFields.length === 0 ? (
                                <p className="text-gray-400 text-sm">Add fields to see preview</p>
                            ) : (
                                <form className="space-y-4">
                                    {formFields.map(field => (
                                        <div key={field.id}>
                                            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                                {field.label} {field.required && <span className="text-red-500">*</span>}
                                            </label>
                                            {field.type === 'textarea' ? (
                                                <textarea
                                                    placeholder={field.placeholder}
                                                    className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm"
                                                    rows={4}
                                                />
                                            ) : field.type === 'dropdown' ? (
                                                <select className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm">
                                                    <option value="">Select...</option>
                                                    {field.options?.map(opt => (
                                                        <option key={opt} value={opt}>{opt}</option>
                                                    ))}
                                                </select>
                                            ) : field.type === 'checkbox' ? (
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input type="checkbox" className="rounded" />
                                                    <span className="text-sm text-gray-600 dark:text-gray-400">{field.placeholder || 'I agree'}</span>
                                                </label>
                                            ) : (
                                                <input
                                                    type={field.type}
                                                    placeholder={field.placeholder}
                                                    className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm"
                                                />
                                            )}
                                        </div>
                                    ))}
                                    <button type="button" className="w-full bg-primary-600 text-white py-2 px-4 rounded-lg font-semibold hover:bg-primary-700">
                                        Submit
                                    </button>
                                </form>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default FormsTab;
