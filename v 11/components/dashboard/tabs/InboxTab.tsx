import React from 'react';
import UnifiedInboxScreen from '../UnifiedInboxScreen';
import { Workspace } from '../../../types';

interface InboxTabProps {
    workspace?: Workspace; 
    onBookingClick?: (date: Date) => void;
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
                title="Inbox"
                showWorkspaceIdentity={false}
                initialConversationId={initialConversationId}
                onConversationIdReset={onConversationIdReset}
            />
        </div>
    );
};

export default InboxTab;