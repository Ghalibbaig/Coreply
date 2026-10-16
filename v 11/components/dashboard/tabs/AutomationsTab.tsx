
import React, { useState } from 'react';
import { PlusIcon } from '../../icons/PlusIcon';
import { ZapIcon } from '../../icons/ZapIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { AutomationRule } from '../../../types';
import { useWorkspaceData } from '../../../context/WorkspaceDataContext';
import { CloseIcon } from '../../icons/CloseIcon';
import { EditIcon } from '../../icons/EditIcon';
import { ArrowLeftIcon } from '../../icons/ArrowLeftIcon';
import VisualFlowBuilder, { FlowNode } from '../../VisualFlowBuilder';
import { FlowEdge } from '../../../utils/flowTypes';
import ConfirmDialog from '../../atoms/ConfirmDialog';

type TriggerType = 'form_submitted' | 'new_contact' | 'inbox_message' | 'booking_created' | 'tag_added' | 'specific_time';
type ActionType = 'send_email' | 'send_sms' | 'create_task' | 'update_contact' | 'add_tag' | 'webhook' | 'create_booking' | 'send_notification';
type ConditionOperator = 'equals' | 'contains' | 'greater_than' | 'less_than';

interface AutomationCondition {
    id: string;
    field: string;
    operator: ConditionOperator;
    value: string;
}

interface AutomationAction {
    id: string;
    type: ActionType;
    config: Record<string, any>;
}

interface ExtendedAutomation extends AutomationRule {
    triggerType?: TriggerType;
    conditions?: AutomationCondition[];
    actions?: AutomationAction[];
}

const TRIGGERS: { value: TriggerType; label: string; icon: string; description: string }[] = [
    { value: 'form_submitted', label: 'Form Submitted', icon: '📝', description: 'When a customer submits a form' },
    { value: 'new_contact', label: 'New Contact', icon: '👤', description: 'When a new contact is created' },
    { value: 'inbox_message', label: 'Inbox Message', icon: '💬', description: 'When you receive a message' },
    { value: 'booking_created', label: 'Booking Created', icon: '📅', description: 'When a new booking is made' },
    { value: 'tag_added', label: 'Tag Added', icon: '🏷️', description: 'When a specific tag is added' },
    { value: 'specific_time', label: 'Scheduled Time', icon: '⏰', description: 'At a specific time/date' },
];

const ACTIONS: { value: ActionType; label: string; icon: string; description: string }[] = [
    { value: 'send_email', label: 'Send Email', icon: '📧', description: 'Send an automated email' },
    { value: 'send_sms', label: 'Send SMS', icon: '📱', description: 'Send a text message' },
    { value: 'create_task', label: 'Create Task', icon: '✅', description: 'Add a new task to pipeline' },
    { value: 'update_contact', label: 'Update Contact', icon: '👤', description: 'Modify contact details' },
    { value: 'add_tag', label: 'Add Tag', icon: '🏷️', description: 'Tag a contact or conversation' },
    { value: 'webhook', label: 'Webhook', icon: '⚡', description: 'Send data to external URL' },
    { value: 'create_booking', label: 'Create Booking', icon: '📅', description: 'Schedule an appointment' },
    { value: 'send_notification', label: 'Send Notification', icon: '🔔', description: 'Notify team members' },
];

const AutomationsTab: React.FC = () => {
    const { automations, addAutomation, updateAutomation, deleteAutomation } = useWorkspaceData();
    const [view, setView] = useState<'list' | 'builder' | 'visual'>('list');
    const [editingAutomation, setEditingAutomation] = useState<ExtendedAutomation | null>(null);
    const [visualEditingAutomation, setVisualEditingAutomation] = useState<ExtendedAutomation | null>(null);
    const [flowNodes, setFlowNodes] = useState<FlowNode[]>([]);
    const [flowEdges, setFlowEdges] = useState<FlowEdge[]>([]);
    
    const [ruleName, setRuleName] = useState('');
    const [selectedTrigger, setSelectedTrigger] = useState<TriggerType>('form_submitted');
    const [conditions, setConditions] = useState<AutomationCondition[]>([]);
    const [actions, setActions] = useState<AutomationAction[]>([]);
    const [pendingDeleteAutomationId, setPendingDeleteAutomationId] = useState<string | null>(null);

    const handleCreateAutomation = () => {
        setEditingAutomation(null);
        setVisualEditingAutomation(null);
        setRuleName('');
        setSelectedTrigger('form_submitted');
        setConditions([]);
        setActions([]);
        setView('builder');
    };

    const handleEditFlow = (auto: AutomationRule) => {
        const extended = auto as ExtendedAutomation;
        setVisualEditingAutomation(extended);
        setFlowNodes(Array.isArray(extended.flowNodes) ? extended.flowNodes : []);
        setFlowEdges(Array.isArray(extended.flowEdges) ? extended.flowEdges : []);
        setView('visual');
    };

    const handleEditAutomation = (auto: AutomationRule) => {
        const extended = auto as ExtendedAutomation;
        setEditingAutomation(extended);
        setRuleName(extended.name);
        setSelectedTrigger(extended.triggerType || 'form_submitted');
        setConditions(extended.conditions || []);
        setActions(extended.actions || []);
        setView('builder');
    };

    const handleToggle = (id: string) => {
        const rule = automations.find(r => r.id === id);
        if (rule) {
            updateAutomation({ ...rule, active: !rule.active });
        }
    };

    const handleDelete = (id: string) => {
        setPendingDeleteAutomationId(id);
    };

    const confirmDeleteAutomation = () => {
        if (!pendingDeleteAutomationId) return;
        deleteAutomation(pendingDeleteAutomationId);
        setPendingDeleteAutomationId(null);
    };

    const handleSave = () => {
        if (!ruleName.trim()) return;

        const trigger = TRIGGERS.find(t => t.value === selectedTrigger);
        const actionLabels = actions.map(a => ACTIONS.find(ac => ac.value === a.type)?.label || a.type).join(', ');

        const automationData: ExtendedAutomation = {
            id: editingAutomation?.id || `auto-${Date.now()}`,
            name: ruleName,
            trigger: trigger?.label || 'Unknown',
            action: actionLabels || 'No actions',
            active: editingAutomation?.active ?? true,
            triggerType: selectedTrigger,
            conditions,
            actions
        };

        if (editingAutomation) {
            updateAutomation(automationData);
        } else {
            addAutomation(automationData);
        }
        setView('list');
    };

    const addCondition = () => {
        setConditions([...conditions, {
            id: `cond-${Date.now()}`,
            field: 'name',
            operator: 'equals',
            value: ''
        }]);
    };

    const updateCondition = (id: string, updates: Partial<AutomationCondition>) => {
        setConditions(conditions.map(c => c.id === id ? { ...c, ...updates } : c));
    };

    const deleteCondition = (id: string) => {
        setConditions(conditions.filter(c => c.id !== id));
    };

    const addAction = (type: ActionType) => {
        setActions([...actions, {
            id: `action-${Date.now()}`,
            type,
            config: {}
        }]);
    };

    const updateAction = (id: string, updates: Partial<AutomationAction>) => {
        setActions(actions.map(a => a.id === id ? { ...a, ...updates } : a));
    };

    const deleteAction = (id: string) => {
        setActions(actions.filter(a => a.id !== id));
    };

    // LIST VIEW
    if (view === 'list') {
        return (
            <>
            <div className="p-4 sm:p-6 lg:p-8 h-full flex flex-col animate-in fade-in duration-300 bg-bg-subtle text-fg-primary">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-8">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary-600 dark:text-primary-300">Workflow operations</p>
                        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-fg-primary">Flows</h2>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Connect triggers and actions to keep customer operations moving.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={handleCreateAutomation} className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 min-h-[44px]">
                            <PlusIcon className="w-4 h-4" /> New Automation
                        </button>
                        <button onClick={() => { setVisualEditingAutomation(null); setFlowNodes([]); setFlowEdges([]); setView('visual'); }} className="bg-surface hover:bg-bg-muted text-fg-primary border border-border-default px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 min-h-[44px]">
                            <ZapIcon className="w-4 h-4" /> Visual Builder
                        </button>
                    </div>
                </div>

                {automations.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="text-center max-w-md">
                            <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                <ZapIcon className="w-8 h-8 text-white" />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No Flows Yet</h3>
                            <p className="text-gray-500 dark:text-gray-400 mb-6">Create your first flow to save time and scale your business.</p>
                            <button onClick={handleCreateAutomation} className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-lg text-sm font-semibold flex items-center gap-2 mx-auto">
                                <PlusIcon className="w-4 h-4" /> Create Automation
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {automations.map(rule => (
                            <div key={rule.id} className="bg-surface rounded-xl p-4 shadow-sm border border-border-default hover:border-primary-500 transition-all group">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4 flex-1">
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${rule.active ? 'bg-gradient-to-br from-purple-500 to-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-700 text-gray-400'}`}>
                                            <ZapIcon className="w-6 h-6" />
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="font-bold text-gray-900 dark:text-white">{rule.name}</h3>
                                                {Array.isArray(rule.flowNodes) && rule.flowNodes.length > 0 && (
                                                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                                                        Has Flow
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-gray-500 mt-1 flex-wrap">
                                                <span className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded border border-blue-100 dark:border-blue-800 font-medium">
                                                    WHEN: {rule.trigger}
                                                </span>
                                                <span className="text-gray-400">→</span>
                                                <span className="bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 px-2 py-0.5 rounded border border-green-100 dark:border-green-800 font-medium">
                                                    DO: {rule.action}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <button 
                                            onClick={() => handleEditFlow(rule)}
                                            className="p-2 text-gray-400 hover:text-purple-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                            title="Edit Flow"
                                        >
                                            <ZapIcon className="w-4 h-4" />
                                        </button>
                                        <button 
                                            onClick={() => handleEditAutomation(rule)}
                                            className="p-2 text-gray-400 hover:text-primary-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                            title="Edit"
                                        >
                                            <EditIcon className="w-4 h-4" />
                                        </button>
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
                            </div>
                        ))}
                    </div>
                )}
            </div>
            <ConfirmDialog
                isOpen={!!pendingDeleteAutomationId}
                title="Delete Automation"
                message="This automation flow will be permanently removed."
                confirmLabel="Delete"
                isDestructive
                onConfirm={confirmDeleteAutomation}
                onClose={() => setPendingDeleteAutomationId(null)}
            />
            </>
        );
    }

    // VISUAL FLOW BUILDER
    if (view === 'visual') {
        return (
            <VisualFlowBuilder
                nodes={flowNodes}
                edges={flowEdges}
                onNodesChange={setFlowNodes}
                onEdgesChange={setFlowEdges}
                onSave={(savedNodes, savedEdges) => {
                    // Convert flow graph to automation data
                    const triggers = savedNodes.filter(n => n.type === 'trigger');
                    const actionNodes = savedNodes.filter(n => n.type === 'action' || n.type === 'llm_call');
                    if (triggers.length > 0) {
                        const auto: ExtendedAutomation = {
                            id: visualEditingAutomation?.id || `auto-${Date.now()}`,
                            name: visualEditingAutomation?.name || `Flow: ${triggers[0].label}`,
                            trigger: triggers[0].label,
                            action: actionNodes.map(a => a.label).join(', ') || 'No actions',
                            active: visualEditingAutomation?.active ?? true,
                            flowNodes: savedNodes,
                            flowEdges: savedEdges,
                            flowVersion: '1.0',
                        };

                        if (visualEditingAutomation) {
                            updateAutomation(auto);
                        } else {
                            addAutomation(auto);
                        }
                    }
                    setVisualEditingAutomation(null);
                    setView('list');
                }}
                onClose={() => {
                    setVisualEditingAutomation(null);
                    setView('list');
                }}
            />
        );
    }

    // BUILDER VIEW
    return (
        <div className="p-4 sm:p-6 lg:p-8 animate-in fade-in duration-300 h-full flex flex-col bg-bg-subtle text-fg-primary">
            <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3">
                    <button onClick={() => setView('list')} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                        <ArrowLeftIcon className="w-5 h-5" />
                    </button>
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight text-fg-primary">{editingAutomation ? 'Edit Automation' : 'Create Automation'}</h2>
                        <p className="text-sm text-gray-500 dark:text-gray-400">Design your automation workflow.</p>
                    </div>
                </div>
                <button onClick={handleSave} disabled={!ruleName || actions.length === 0} className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-semibold hover:bg-primary-700 disabled:opacity-50">
                    Save Automation
                </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-6">
                {/* NAME */}
                <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Automation Name</label>
                    <input
                        type="text"
                        value={ruleName}
                        onChange={e => setRuleName(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-3 text-sm"
                        placeholder="e.g. Welcome New Contacts"
                    />
                </div>

                {/* TRIGGER */}
                <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
                    <h3 className="font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                        <span className="w-6 h-6 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center text-xs font-black">1</span>
                        Choose Trigger
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {TRIGGERS.map(trigger => (
                            <button
                                key={trigger.value}
                                onClick={() => setSelectedTrigger(trigger.value)}
                                className={`p-4 rounded-lg border-2 text-left transition-all ${selectedTrigger === trigger.value ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-primary-300 dark:hover:border-primary-700'}`}
                            >
                                <div className="text-2xl mb-2">{trigger.icon}</div>
                                <div className="font-bold text-sm text-gray-900 dark:text-white">{trigger.label}</div>
                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">{trigger.description}</div>
                            </button>
                        ))}
                    </div>
                </div>

                {/* CONDITIONS */}
                <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            <span className="w-6 h-6 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400 rounded-full flex items-center justify-center text-xs font-black">2</span>
                            Add Conditions (Optional)
                        </h3>
                        <button onClick={addCondition} className="px-3 py-1.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg text-xs font-semibold hover:bg-gray-200 dark:hover:bg-gray-600 flex items-center gap-1">
                            <PlusIcon className="w-3 h-3" /> Add Condition
                        </button>
                    </div>
                    {conditions.length === 0 ? (
                        <p className="text-gray-400 text-sm text-center py-4 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg">
                            No conditions - automation will run for all triggers
                        </p>
                    ) : (
                        <div className="space-y-3">
                            {conditions.map((cond, index) => (
                                <div key={cond.id} className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
                                    <div className="flex items-center gap-3">
                                        {index > 0 && <span className="text-xs font-bold text-gray-500">AND</span>}
                                        <select
                                            value={cond.field}
                                            onChange={e => updateCondition(cond.id, { field: e.target.value })}
                                            className="flex-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-2 py-1.5 text-xs"
                                        >
                                            <option value="name">Contact Name</option>
                                            <option value="email">Email</option>
                                            <option value="phone">Phone</option>
                                            <option value="tag">Tag</option>
                                            <option value="status">Status</option>
                                        </select>
                                        <select
                                            value={cond.operator}
                                            onChange={e => updateCondition(cond.id, { operator: e.target.value as ConditionOperator })}
                                            className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-2 py-1.5 text-xs"
                                        >
                                            <option value="equals">Equals</option>
                                            <option value="contains">Contains</option>
                                            <option value="greater_than">Greater Than</option>
                                            <option value="less_than">Less Than</option>
                                        </select>
                                        <input
                                            type="text"
                                            value={cond.value}
                                            onChange={e => updateCondition(cond.id, { value: e.target.value })}
                                            className="flex-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded px-2 py-1.5 text-xs"
                                            placeholder="Value"
                                        />
                                        <button onClick={() => deleteCondition(cond.id)} className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/20 text-red-500 rounded">
                                            <TrashIcon className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* ACTIONS */}
                <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700">
                    <h3 className="font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                        <span className="w-6 h-6 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-full flex items-center justify-center text-xs font-black">3</span>
                        Choose Actions
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                        {ACTIONS.map(action => (
                            <button
                                key={action.value}
                                onClick={() => addAction(action.value)}
                                className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/20 text-left transition-all"
                            >
                                <div className="text-xl mb-1">{action.icon}</div>
                                <div className="font-bold text-xs text-gray-900 dark:text-white">{action.label}</div>
                            </button>
                        ))}
                    </div>

                    {actions.length === 0 ? (
                        <p className="text-red-400 text-sm text-center py-4 border-2 border-dashed border-red-200 dark:border-red-900/30 rounded-lg bg-red-50 dark:bg-red-900/10">
                            ⚠️ Add at least one action
                        </p>
                    ) : (
                        <div className="space-y-3">
                            <h4 className="text-xs font-bold text-gray-500 uppercase">Selected Actions:</h4>
                            {actions.map((action, index) => {
                                const actionDef = ACTIONS.find(a => a.value === action.type);
                                return (
                                    <div key={action.id} className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-2">
                                                <span className="text-lg">{actionDef?.icon}</span>
                                                <span className="font-bold text-sm text-gray-900 dark:text-white">{actionDef?.label}</span>
                                            </div>
                                            <button onClick={() => deleteAction(action.id)} className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/20 text-red-500 rounded">
                                                <TrashIcon className="w-4 h-4" />
                                            </button>
                                        </div>
                                        <p className="text-xs text-gray-500">{actionDef?.description}</p>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AutomationsTab;
