import React from 'react';
import UnifiedInboxScreen from '../UnifiedInboxScreen';
import { Workspace } from '../../../types';

interface InboxTabProps {
    workspace?: Workspace; 
    onBookingClick?: (date: Date) => void;
    // Fix: Added missing props for session restoration from CRM
    initialConversationId?: string | null;
    onConversationIdReset?: () => void;
}

const InboxTab: React.FC<InboxTabProps> = ({ workspace, onBookingClick, initialConversationId, onConversationIdReset }) => {
    const workspacesProp = workspace ? [workspace] : [];
    
    return (
        <div className="h-full w-full">
            <UnifiedInboxScreen 
                workspaces={workspacesProp} 
                onBookingClick={onBookingClick} 
                title={workspace ? `${workspace.name} Inbox` : "Workspace Inbox"}
                showWorkspaceIdentity={!!workspace}
                // Fix: Passing missing props to UnifiedInboxScreen
                initialConversationId={initialConversationId}
                onConversationIdReset={onConversationIdReset}
            />
        </div>
    );
};

export default InboxTab;