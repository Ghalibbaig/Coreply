
import React, { useState } from 'react';
import { PlusIcon } from '../../icons/PlusIcon';
import { ZapIcon } from '../../icons/ZapIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { AutomationRule } from '../../../types';
import { useWorkspaceData } from '../../../context/WorkspaceDataContext';

const AutomationsTab: React.FC = () => {
    const { automations, addAutomation, updateAutomation, deleteAutomation } = useWorkspaceData();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [newRuleName, setNewRuleName] = useState('');

    const handleToggle = (id: string) => {
        const rule = automations.find(r => r.id === id);
        if (rule) {
            updateAutomation({ ...rule, active: !rule.active });
        }
    };

    const handleDelete = (id: string) => {
        deleteAutomation(id);
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        if(!newRuleName) return;
        const newRule: AutomationRule = {
            id: `auto-${Date.now()}`,
            name: newRuleName,
            trigger: 'Form Submitted',
            action: 'Send Email',
            active: true
        };
        addAutomation(newRule);
        setNewRuleName('');
        setIsModalOpen(false);
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 h-full flex flex-col animate-in fade-in duration-300">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Automations</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Create workflows to save time.</p>
                </div>
                <button onClick={() => setIsModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2">
                    <PlusIcon className="w-4 h-4" /> New Automation
                </button>
            </div>

            <div className="space-y-4">
                {automations.map(rule => (
                    <div key={rule.id} className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-200 dark:border-gray-700 flex items-center justify-between group">
                        <div className="flex items-center gap-4">
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${rule.active ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400' : 'bg-gray-100 dark:bg-gray-700 text-gray-400'}`}>
                                <ZapIcon className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="font-bold text-gray-900 dark:text-white">{rule.name}</h3>
                                <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                                    <span className="bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded border border-gray-200 dark:border-gray-600">IF: {rule.trigger}</span>
                                    <span>&rarr;</span>
                                    <span className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded border border-indigo-100 dark:border-indigo-800">THEN: {rule.action}</span>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <button 
                                onClick={() => handleToggle(rule.id)}
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${rule.active ? 'bg-green-500' : 'bg-gray-200 dark:bg-gray-700'}`}
                            >
                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${rule.active ? 'translate-x-6' : 'translate-x-1'}`} />
                            </button>
                            <button onClick={() => handleDelete(rule.id)} className="p-2 text-gray-400 hover:text-red-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                                <TrashIcon className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {isModalOpen && (
                <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-xl w-full max-w-md border border-gray-200 dark:border-gray-700">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Create Automation</h3>
                        <form onSubmit={handleSave}>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Rule Name</label>
                                    <input autoFocus type="text" value={newRuleName} onChange={e => setNewRuleName(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm" placeholder="e.g. New Lead Alert" />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 mt-6">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                                <button type="submit" disabled={!newRuleName} className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">Create Rule</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AutomationsTab;
