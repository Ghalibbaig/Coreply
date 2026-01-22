
import React from 'react';
import UnifiedInboxScreen from '../UnifiedInboxScreen';
import { Workspace } from '../../../types';

interface InboxTabProps {
    workspace?: Workspace; 
    onBookingClick?: (date: Date) => void;
}

const InboxTab: React.FC<InboxTabProps> = ({ workspace, onBookingClick }) => {
    const workspacesProp = workspace ? [workspace] : [];
    
    return (
        <div className="h-full w-full">
            <UnifiedInboxScreen 
                workspaces={workspacesProp} 
                onBookingClick={onBookingClick} 
                title={workspace ? `${workspace.name} Inbox` : "Workspace Inbox"}
                showWorkspaceIdentity={!!workspace}
            />
        </div>
    );
};

export default InboxTab;
