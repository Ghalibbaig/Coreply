import React from 'react';

export interface ChatMessageProps {
  role: 'user' | 'assistant';
  children: React.ReactNode;
  avatarUrl?: string;
  accentColor?: string;
  className?: string;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  role,
  children,
  avatarUrl,
  accentColor,
  className = '',
}) => {
  const isUser = role === 'user';

  return (
    <div className={`mb-3 flex items-end gap-2 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 ${isUser ? 'justify-end' : 'justify-start'} ${className}`}>
      {!isUser && avatarUrl && (
        <div className="h-6 w-6 shrink-0 overflow-hidden rounded-full border border-border-default">
          <img src={avatarUrl} className="h-full w-full object-cover" alt="" />
        </div>
      )}
      <div
        className={[
          'max-w-[82%] min-w-0 break-words rounded-2xl px-4 py-2 text-sm leading-relaxed',
          isUser
            ? 'rounded-br-md text-white'
            : 'rounded-bl-md border border-border-default bg-surface text-fg-primary shadow-sm',
        ].join(' ')}
        style={isUser ? { backgroundColor: accentColor || 'rgb(var(--color-primary-600-rgb))' } : undefined}
      >
        {children}
      </div>
    </div>
  );
};

