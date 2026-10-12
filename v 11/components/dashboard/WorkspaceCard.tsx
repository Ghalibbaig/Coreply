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
    <div className="bg-white dark:bg-[#181A20] rounded-sm border border-gray-200 dark:border-white/10 p-4 flex flex-col gap-2 hover:border-primary-300 dark:hover:border-primary-700 transition-colors">
      <div className="font-semibold text-base text-gray-900 dark:text-white">{workspace.name}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400 mb-2">ID: {workspace.id}</div>
      <div className="flex gap-2 mt-auto">
        <button className="text-xs px-3 py-1.5 bg-primary-600 text-white rounded-sm" onClick={onOpen}>Open</button>
        <button className="text-xs px-3 py-1.5 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-sm" onClick={onEdit}>Edit</button>
        <button className="text-xs px-3 py-1.5 bg-red-600 text-white rounded-sm" onClick={onDelete}>Delete</button>
      </div>
    </div>
  );
};

export default WorkspaceCard;
