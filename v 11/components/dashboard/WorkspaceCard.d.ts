declare module './WorkspaceCard' {
  import * as React from 'react';
  interface WorkspaceCardProps {
    workspace: any;
    onOpen: () => void;
    onEdit: () => void;
    onDelete: () => void;
    openKebabMenuId: string | null;
    setOpenKebabMenuId: (id: string | null) => void;
  }
  const WorkspaceCard: React.FC<WorkspaceCardProps>;
  export default WorkspaceCard;
}
