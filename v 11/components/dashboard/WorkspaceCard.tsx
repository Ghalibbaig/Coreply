import React from 'react';

interface WorkspaceCardProps {
  workspace: any;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  openKebabMenuId: string | null;
  setOpenKebabMenuId: (id: string | null) => void;
}

const WorkspaceCard: React.FC<WorkspaceCardProps> = ({ workspace, onOpen, onEdit, onDelete }) => {
  return (
    <div className="bg-white dark:bg-[#181A20] rounded-xl shadow p-4 flex flex-col gap-2 border border-gray-100 dark:border-white/10">
      <div className="font-bold text-lg text-gray-900 dark:text-white">{workspace.name}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400 mb-2">ID: {workspace.id}</div>
      <div className="flex gap-2 mt-auto">
        <button className="text-xs px-2 py-1 bg-primary-500 text-white rounded" onClick={onOpen}>Open</button>
        <button className="text-xs px-2 py-1 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white rounded" onClick={onEdit}>Edit</button>
        <button className="text-xs px-2 py-1 bg-red-500 text-white rounded" onClick={onDelete}>Delete</button>
      </div>
    </div>
  );
};

export default WorkspaceCard;
