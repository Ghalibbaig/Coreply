
import React, { useState } from 'react';
import { PlusIcon } from '../../icons/PlusIcon';
import { EditIcon } from '../../icons/EditIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { ClipboardCheckIcon } from '../../icons/ClipboardCheckIcon';
import { useWorkspaceData, Form } from '../../../context/WorkspaceDataContext';

const FormsTab: React.FC = () => {
    const { forms, addForm, updateForm, deleteForm } = useWorkspaceData();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingForm, setEditingForm] = useState<Form | null>(null);
    const [formName, setFormName] = useState('');
    const [formStatus, setFormStatus] = useState<'Active' | 'Draft'>('Draft');

    const handleCreateForm = () => {
        setEditingForm(null);
        setFormName('');
        setFormStatus('Draft');
        setIsModalOpen(true);
    };

    const handleEditForm = (form: Form) => {
        setEditingForm(form);
        setFormName(form.name);
        setFormStatus(form.status);
        setIsModalOpen(true);
    };

    const handleSaveForm = (e: React.FormEvent) => {
        e.preventDefault();
        if(!formName.trim()) return;

        if (editingForm) {
            updateForm({ ...editingForm, name: formName, status: formStatus });
        } else {
            const newForm: Form = {
                id: `form-${Date.now()}`,
                name: formName,
                submissions: 0,
                status: formStatus,
                created: 'Just now'
            };
            addForm(newForm);
        }
        setIsModalOpen(false);
    };

    const handleDeleteForm = (id: string) => {
        if (window.confirm('Are you sure you want to delete this form?')) {
            deleteForm(id);
        }
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300 relative h-full">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Forms</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Collect data from your customers.</p>
                </div>
                <button onClick={handleCreateForm} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2">
                    <PlusIcon className="w-4 h-4" /> Create Form
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {forms.map(form => (
                    <div key={form.id} className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700 hover:border-indigo-500 transition-all group relative">
                        <div className="flex justify-between items-start mb-4">
                            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center text-purple-600 dark:text-purple-400">
                                <ClipboardCheckIcon className="w-5 h-5" />
                            </div>
                            <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${form.status === 'Active' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'}`}>
                                {form.status}
                            </span>
                        </div>
                        <h3 className="font-bold text-lg text-gray-900 dark:text-white mb-1 truncate pr-2">{form.name}</h3>
                        <p className="text-sm text-gray-500 mb-4">Created {form.created}</p>
                        
                        <div className="flex items-center justify-between border-t border-gray-100 dark:border-gray-700 pt-4">
                            <div className="text-sm font-medium">
                                <span className="text-indigo-600 dark:text-indigo-400 font-bold">{form.submissions}</span> <span className="text-gray-500">Submissions</span>
                            </div>
                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => handleEditForm(form)} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors" title="Edit">
                                    <EditIcon className="w-4 h-4" />
                                </button>
                                <button onClick={() => handleDeleteForm(form.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors" title="Delete">
                                    <TrashIcon className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
                
                <button onClick={handleCreateForm} className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-6 flex flex-col items-center justify-center text-gray-400 hover:text-indigo-600 hover:border-indigo-500 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-all">
                    <PlusIcon className="w-8 h-8 mb-2" />
                    <span className="font-semibold">Create New Form</span>
                </button>
            </div>

            {isModalOpen && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 p-6">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-6">{editingForm ? 'Edit Form' : 'Create New Form'}</h3>
                        <form onSubmit={handleSaveForm} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Form Name</label>
                                <input autoFocus type="text" value={formName} onChange={e => setFormName(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-indigo-500 focus:border-indigo-500" placeholder="e.g. Customer Survey" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Status</label>
                                <select value={formStatus} onChange={e => setFormStatus(e.target.value as any)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm">
                                    <option value="Draft">Draft</option>
                                    <option value="Active">Active</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-2 pt-4">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                                <button type="submit" disabled={!formName} className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">{editingForm ? 'Save Changes' : 'Create Form'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FormsTab;
