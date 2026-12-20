
import React from 'react';

export const TypingIndicator: React.FC = () => {
  return (
    <div className="flex h-5 items-center gap-1 px-1" aria-label="Assistant is typing" role="status">
      <div className="h-1.5 w-1.5 rounded-full bg-primary-500/70 animate-bounce [animation-delay:-0.3s]"></div>
      <div className="h-1.5 w-1.5 rounded-full bg-primary-500/70 animate-bounce [animation-delay:-0.15s]"></div>
      <div className="h-1.5 w-1.5 rounded-full bg-primary-500/70 animate-bounce"></div>
    </div>
  );
};
