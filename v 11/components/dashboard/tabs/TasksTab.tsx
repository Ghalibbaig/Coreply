
import React, { useState } from 'react';
import { PlusIcon } from '../../icons/PlusIcon';
import { UserIcon } from '../../icons/UserIcon';
import { TrashIcon } from '../../icons/TrashIcon';
import { ClockIcon } from '../../icons/ClockIcon';
import { AlertTriangleIcon } from '../../icons/AlertTriangleIcon';
import { useWorkspaceData, Task } from '../../../context/WorkspaceDataContext';
import ConfirmDialog from '../../atoms/ConfirmDialog';
import { Badge, Button, Card, Input, Modal, Tabs } from '../../atoms';

const COLUMNS: { id: Task['status']; label: string; color: string }[] = [
    { id: 'new-lead', label: 'New Lead', color: 'bg-blue-500' },
    { id: 'contacted', label: 'Contacted', color: 'bg-yellow-500' },
    { id: 'meeting', label: 'Meeting Booked', color: 'bg-purple-500' },
    { id: 'closed', label: 'Closed Won', color: 'bg-green-500' },
];

const TaskCard: React.FC<{ task: Task; onDragStart: (e: React.DragEvent, id: string) => void; onDelete: (id: string) => void; onEdit: (task: Task) => void }> = ({ task, onDragStart, onDelete, onEdit }) => (
    <Card
        variant="default"
        padding="md"
        hoverable
        draggable 
        onDragStart={(e) => onDragStart(e, task.id)}
        onClick={() => onEdit(task)}
        className="mb-3 cursor-grab active:cursor-grabbing group relative"
    >
        <div className="flex justify-between items-start mb-2">
            <Badge variant="default" size="xs">{task.tag}</Badge>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                    variant="ghost"
                    size="xs"
                    aria-label={`Delete ${task.title}`}
                    onClick={(e) => { e.stopPropagation(); onDelete(task.id); }}
                    className="h-7 w-7 px-0 text-fg-muted hover:text-state-error"
                >
                    <TrashIcon className="w-3 h-3" />
                </Button>
            </div>
        </div>
        <h4 className="text-sm font-semibold text-fg-primary mb-1">{task.title}</h4>
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mb-3">
            <div className="w-5 h-5 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center text-gray-500 dark:text-gray-300"><UserIcon className="w-3 h-3" /></div>
            <span>{task.customer}</span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-border-default">
            <Badge variant={task.dueDate === 'Overdue' ? 'error' : 'outline'} size="xs">
                <ClockIcon className="w-3 h-3" /> {task.dueDate}
            </Badge>
            {task.priority === 'High' && <Badge variant="warning" size="xs"><AlertTriangleIcon className="w-3 h-3" />High</Badge>}
        </div>
    </Card>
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
        <div className="p-4 sm:p-6 lg:p-8 h-full flex flex-col animate-in fade-in duration-300 relative bg-bg-subtle text-fg-primary">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
                <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-fg-primary">Sales Pipeline</h2>
                    <p className="text-sm text-fg-secondary">Drag and drop to move deals through the pipeline.</p>
                </div>
                <Button onClick={handleOpenAddModal} size="md" leftIcon={<PlusIcon className="w-4 h-4" />}>
                    Add Deal
                </Button>
            </div>

            <div className="flex-1 overflow-x-auto">
                {isMobile ? (
                    <div className="h-full pb-4">
                        <Tabs
                            tabs={COLUMNS.map(col => ({ id: col.id, label: `${col.label} (${getTasksByStatus(col.id).length})` }))}
                            activeTab={activeStage}
                            onChange={(id) => setActiveStage(id as Task['status'])}
                            variant="pill"
                            size="sm"
                            className="mb-4 overflow-x-auto"
                        />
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
                        <Card
                            variant="ghost"
                            padding="md"
                            key={col.id}
                            onDragOver={handleDragOver} 
                            onDrop={(e) => handleDrop(e, col.id)}
                            className="flex-1 min-w-[280px] flex-col bg-bg-subtle hover:bg-bg-muted"
                        >
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-gray-700 dark:text-gray-300 text-sm uppercase flex items-center gap-2">
                                    <span className={`w-2 h-2 rounded-full ${col.color}`}></span> {col.label}
                                    <Badge size="xs" variant="default">{getTasksByStatus(col.id).length}</Badge>
                                </h3>
                            </div>
                            <div className="flex-1 overflow-y-auto min-h-[100px]">
                                {getTasksByStatus(col.id).map(task => (
                                    <TaskCard key={task.id} task={task} onDragStart={handleDragStart} onDelete={handleDeleteTask} onEdit={handleOpenEditModal} />
                                ))}
                                {getTasksByStatus(col.id).length === 0 && <div className="h-full border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg flex items-center justify-center text-gray-400 text-xs">Drop here</div>}
                            </div>
                        </Card>
                    ))}
                </div>
                )}
            </div>

            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={editingTask ? 'Edit Deal' : 'Add New Deal'}
                size="md"
                footer={
                    <>
                        <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                        <Button type="submit" form="task-deal-form" disabled={!taskTitle || !taskCustomer}>
                            {editingTask ? 'Save Changes' : 'Add Deal'}
                        </Button>
                    </>
                }
            >
                        <form id="task-deal-form" onSubmit={handleSaveTask} className="space-y-4">
                            <Input label="Deal Title" autoFocus value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="e.g. Enterprise License" />
                            <Input label="Customer Name" value={taskCustomer} onChange={e => setTaskCustomer(e.target.value)} placeholder="e.g. John Smith" />
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-fg-secondary">Priority</label>
                                    <select value={taskPriority} onChange={e => setTaskPriority(e.target.value as any)} className="h-10 w-full rounded-lg border border-border-default bg-surface px-3 text-sm text-fg-primary">
                                        <option value="High">High</option>
                                        <option value="Medium">Medium</option>
                                        <option value="Low">Low</option>
                                    </select>
                                </div>
                                <Input label="Close Date" value={taskDueDate} onChange={e => setTaskDueDate(e.target.value)} placeholder="e.g. Tomorrow" />
                            </div>
                        </form>
            </Modal>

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
