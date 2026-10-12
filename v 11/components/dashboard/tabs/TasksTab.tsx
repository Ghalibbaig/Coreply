
import React, { useState } from 'react';
import { PlusIcon } from '../../icons/PlusIcon';
import { UserIcon } from '../../icons/UserIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { ClockIcon } from '../../icons/ClockIcon';
import { AlertTriangleIcon } from '../../icons/AlertTriangleIcon';
import { useWorkspaceData, Task } from '../../../context/WorkspaceDataContext';
import ConfirmDialog from '../../atoms/ConfirmDialog';

const COLUMNS: { id: Task['status']; label: string; color: string }[] = [
    { id: 'new-lead', label: 'New Lead', color: 'bg-blue-500' },
    { id: 'contacted', label: 'Contacted', color: 'bg-yellow-500' },
    { id: 'meeting', label: 'Meeting Booked', color: 'bg-purple-500' },
    { id: 'closed', label: 'Closed Won', color: 'bg-green-500' },
];

const TaskCard: React.FC<{ task: Task; onDragStart: (e: React.DragEvent, id: string) => void; onDelete: (id: string) => void; onEdit: (task: Task) => void }> = ({ task, onDragStart, onDelete, onEdit }) => (
    <div 
        draggable 
        onDragStart={(e) => onDragStart(e, task.id)}
        onClick={() => onEdit(task)}
        className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 mb-3 hover:shadow-md hover:border-primary-300 dark:hover:border-primary-700 transition-all cursor-grab active:cursor-grabbing group relative"
    >
        <div className="flex justify-between items-start mb-2">
            <div className={`w-fit px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${task.tagColor}`}>{task.tag}</div>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                    onClick={(e) => { e.stopPropagation(); onDelete(task.id); }}
                    className="text-gray-400 hover:text-red-500 p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                    <TrashIcon className="w-3 h-3" />
                </button>
            </div>
        </div>
        <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-1">{task.title}</h4>
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mb-3">
            <div className="w-5 h-5 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center text-gray-500 dark:text-gray-300"><UserIcon className="w-3 h-3" /></div>
            <span>{task.customer}</span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-700/50">
            <div className={`flex items-center gap-1 text-[10px] font-medium ${task.dueDate === 'Overdue' ? 'text-red-500' : 'text-gray-400'}`}>
                <ClockIcon className="w-3 h-3" /> {task.dueDate}
            </div>
            {task.priority === 'High' && <div title="High Priority"><AlertTriangleIcon className="w-3 h-3 text-orange-500" /></div>}
        </div>
    </div>
);

const TasksTab: React.FC = () => {
    const { tasks, addTask, updateTask, deleteTask } = useWorkspaceData();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    
    // Form State
    const [taskTitle, setTaskTitle] = useState('');
    const [taskCustomer, setTaskCustomer] = useState('');
    const [taskPriority, setTaskPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');
    const [taskDueDate, setTaskDueDate] = useState('Tomorrow');
    const [activeStage, setActiveStage] = useState<Task['status']>('new-lead');
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
    const [pendingDeleteTaskId, setPendingDeleteTaskId] = useState<string | null>(null);

    React.useEffect(() => {
        const onResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const handleDragStart = (e: React.DragEvent, id: string) => {
        e.dataTransfer.setData('taskId', id);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    const handleDrop = (e: React.DragEvent, status: Task['status']) => {
        e.preventDefault();
        const taskId = e.dataTransfer.getData('taskId');
        const task = tasks.find(t => t.id === taskId);
        if (task) {
            updateTask({ ...task, status });
        }
    };

    const handleOpenAddModal = () => {
        setEditingTask(null);
        setTaskTitle('');
        setTaskCustomer('');
        setTaskPriority('Medium');
        setTaskDueDate('Tomorrow');
        setIsModalOpen(true);
    };

    const handleOpenEditModal = (task: Task) => {
        setEditingTask(task);
        setTaskTitle(task.title);
        setTaskCustomer(task.customer);
        setTaskPriority(task.priority);
        setTaskDueDate(task.dueDate);
        setIsModalOpen(true);
    };

    const handleSaveTask = (e: React.FormEvent) => {
        e.preventDefault();
        if (!taskTitle || !taskCustomer) return;
        
        if (editingTask) {
            updateTask({ ...editingTask, title: taskTitle, customer: taskCustomer, priority: taskPriority, dueDate: taskDueDate });
        } else {
            const newTask: Task = {
                id: `t-${Date.now()}`,
                title: taskTitle,
                customer: taskCustomer,
                tag: 'Lead',
                tagColor: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
                status: 'new-lead',
                priority: taskPriority,
                dueDate: taskDueDate
            };
            addTask(newTask);
        }
        setIsModalOpen(false);
    };

    const handleDeleteTask = (id: string) => {
        setPendingDeleteTaskId(id);
    };

    const confirmDeleteTask = () => {
        if (!pendingDeleteTaskId) return;
        deleteTask(pendingDeleteTaskId);
        setPendingDeleteTaskId(null);
    };

    const getTasksByStatus = (status: Task['status']) => tasks.filter(t => t.status === status);

    const moveTask = (task: Task, direction: 'prev' | 'next') => {
        const currentIndex = COLUMNS.findIndex(c => c.id === task.status);
        if (currentIndex === -1) return;
        const nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
        if (nextIndex < 0 || nextIndex >= COLUMNS.length) return;
        updateTask({ ...task, status: COLUMNS[nextIndex].id });
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 h-full flex flex-col animate-in fade-in duration-300 relative">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Sales Pipeline</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Drag and drop to move deals through the pipeline.</p>
                </div>
                <button onClick={handleOpenAddModal} className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors">
                    <PlusIcon className="w-4 h-4" /> Add Deal
                </button>
            </div>

            <div className="flex-1 overflow-x-auto">
                {isMobile ? (
                    <div className="h-full pb-4">
                        <div className="flex gap-2 overflow-x-auto mb-4 pb-1">
                            {COLUMNS.map(col => (
                                <button
                                    key={col.id}
                                    onClick={() => setActiveStage(col.id)}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap min-h-[44px] ${activeStage === col.id ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}
                                >
                                    {col.label} ({getTasksByStatus(col.id).length})
                                </button>
                            ))}
                        </div>
                        <div className="space-y-3">
                            {getTasksByStatus(activeStage).map(task => {
                                const currentIndex = COLUMNS.findIndex(c => c.id === task.status);
                                return (
                                    <div key={task.id}>
                                        <TaskCard task={task} onDragStart={handleDragStart} onDelete={handleDeleteTask} onEdit={handleOpenEditModal} />
                                        <div className="flex gap-2 -mt-1 mb-2">
                                            <button
                                                onClick={() => moveTask(task, 'prev')}
                                                disabled={currentIndex <= 0}
                                                className="flex-1 px-3 py-2 rounded-lg text-xs font-semibold bg-gray-100 dark:bg-gray-800 disabled:opacity-40 min-h-[40px]"
                                            >
                                                Move Back
                                            </button>
                                            <button
                                                onClick={() => moveTask(task, 'next')}
                                                disabled={currentIndex >= COLUMNS.length - 1}
                                                className="flex-1 px-3 py-2 rounded-lg text-xs font-semibold bg-primary-600 text-white disabled:opacity-40 min-h-[40px]"
                                            >
                                                Move Forward
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                            {getTasksByStatus(activeStage).length === 0 && (
                                <div className="h-40 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg flex items-center justify-center text-gray-400 text-xs">
                                    No deals in this stage
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                <div className="flex gap-6 min-w-[1000px] h-full pb-4">
                    {COLUMNS.map(col => (
                        <div 
                            key={col.id}
                            onDragOver={handleDragOver} 
                            onDrop={(e) => handleDrop(e, col.id)}
                            className="flex-1 min-w-[280px] flex flex-col bg-gray-50 dark:bg-gray-900/30 rounded-xl p-4 transition-colors hover:bg-gray-100 dark:hover:bg-gray-900/50"
                        >
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-gray-700 dark:text-gray-300 text-sm uppercase flex items-center gap-2">
                                    <span className={`w-2 h-2 rounded-full ${col.color}`}></span> {col.label}
                                    <span className="bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded-full text-xs ml-1">{getTasksByStatus(col.id).length}</span>
                                </h3>
                            </div>
                            <div className="flex-1 overflow-y-auto min-h-[100px]">
                                {getTasksByStatus(col.id).map(task => (
                                    <TaskCard key={task.id} task={task} onDragStart={handleDragStart} onDelete={handleDeleteTask} onEdit={handleOpenEditModal} />
                                ))}
                                {getTasksByStatus(col.id).length === 0 && <div className="h-full border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg flex items-center justify-center text-gray-400 text-xs">Drop here</div>}
                            </div>
                        </div>
                    ))}
                </div>
                )}
            </div>

            {isModalOpen && (
                <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-xl w-full max-w-md border border-gray-200 dark:border-gray-700">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">{editingTask ? 'Edit Deal' : 'Add New Deal'}</h3>
                        <form onSubmit={handleSaveTask} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Deal Title</label>
                                <input autoFocus type="text" value={taskTitle} onChange={e => setTaskTitle(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm" placeholder="e.g. Enterprise License" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Customer Name</label>
                                <input type="text" value={taskCustomer} onChange={e => setTaskCustomer(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm" placeholder="e.g. John Smith" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Priority</label>
                                    <select value={taskPriority} onChange={e => setTaskPriority(e.target.value as any)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm">
                                        <option value="High">High</option>
                                        <option value="Medium">Medium</option>
                                        <option value="Low">Low</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Close Date</label>
                                    <input type="text" value={taskDueDate} onChange={e => setTaskDueDate(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm" placeholder="e.g. Tomorrow" />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 mt-6">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                                <button type="submit" disabled={!taskTitle || !taskCustomer} className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50">{editingTask ? 'Save Changes' : 'Add Deal'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmDialog
                isOpen={!!pendingDeleteTaskId}
                title="Delete Deal"
                message="This deal will be permanently removed from the pipeline."
                confirmLabel="Delete"
                isDestructive
                onConfirm={confirmDeleteTask}
                onClose={() => setPendingDeleteTaskId(null)}
            />
        </div>
    );
};

export default TasksTab;
