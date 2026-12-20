import React from 'react';
import { CloseIcon } from './icons/CloseIcon';
import { BellIcon } from './icons/BellIcon';
import { InboxIcon } from './icons/InboxIcon';

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
  action?: { label: string; onClick: () => void };
}

interface InboxAlert {
  id: string;
  workspaceId: string;
  title: string;
  message: string;
  channel: string;
}

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: Notification[];
  inboxAlerts?: InboxAlert[];
  onOpenInbox?: (workspaceId: string) => void;
  onMarkRead: (id: string) => void;
  onClearAll: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
}

const TYPE_STYLES: Record<string, { bg: string; icon: string; border: string }> = {
  info: { bg: 'bg-blue-50 dark:bg-blue-500/10', icon: 'ℹ️', border: 'border-blue-200 dark:border-blue-500/20' },
  success: { bg: 'bg-green-50 dark:bg-green-500/10', icon: '✅', border: 'border-green-200 dark:border-green-500/20' },
  warning: { bg: 'bg-yellow-50 dark:bg-yellow-500/10', icon: '⚠️', border: 'border-yellow-200 dark:border-yellow-500/20' },
  error: { bg: 'bg-red-50 dark:bg-red-500/10', icon: '❌', border: 'border-red-200 dark:border-red-500/20' },
};

const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications,
  inboxAlerts = [],
  onOpenInbox,
  onMarkRead,
  onClearAll,
  soundEnabled = true,
  onToggleSound,
}) => {
  if (!isOpen) return null;

  const unreadCount = notifications.filter(n => !n.read).length + inboxAlerts.length;

  return (
    <div className="fixed top-0 right-0 bottom-0 w-full max-w-md z-[999] animate-in slide-in-from-right duration-300">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative h-full bg-white dark:bg-[#0B0C10] border-l border-gray-200 dark:border-white/10 flex flex-col shadow-2xl ml-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-white/5">
          <div>
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Notifications</h2>
            {unreadCount > 0 && (
              <p className="text-xs text-gray-500 mt-0.5">{unreadCount} unread</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onToggleSound && (
              <button
                onClick={onToggleSound}
                title={soundEnabled ? 'Mute notification sounds' : 'Unmute notification sounds'}
                className={`p-2 rounded-xl transition-colors text-[16px] ${soundEnabled ? 'hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500' : 'bg-gray-100 dark:bg-white/10 text-gray-400 opacity-50'}`}
              >
                <BellIcon className={`h-4 w-4 ${soundEnabled ? '' : 'opacity-40'}`} />
              </button>
            )}
            {notifications.length > 0 && (
              <button
                onClick={onClearAll}
                className="text-[10px] font-bold text-gray-400 hover:text-red-500 uppercase tracking-widest transition-colors"
              >
                Clear All
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors"
            >
              <CloseIcon className="w-5 h-5 text-gray-400" />
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {notifications.length === 0 && inboxAlerts.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400 dark:bg-white/5">
                <BellIcon className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">All caught up</p>
              <p className="text-xs text-gray-400">New inbox messages will show here.</p>
            </div>
          ) : (
            <div>
              {inboxAlerts.map(alert => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => onOpenInbox?.(alert.workspaceId)}
                  className="flex w-full items-start gap-3 border-b border-gray-100 p-4 text-left hover:bg-gray-50 dark:border-white/5 dark:hover:bg-white/[0.02]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-500/10">
                    <InboxIcon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white">{alert.title}</span>
                    <span className="mt-0.5 block line-clamp-2 text-xs text-gray-500">{alert.message}</span>
                    <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-primary-600">Open inbox</span>
                  </span>
                </button>
              ))}
            <div className="divide-y divide-gray-100 dark:divide-white/5">
              {notifications.map(notification => {
                const style = TYPE_STYLES[notification.type];
                return (
                  <div
                    key={notification.id}
                    className={`p-4 hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors cursor-pointer ${
                      !notification.read ? 'bg-primary-50/50 dark:bg-primary-500/5' : ''
                    }`}
                    onClick={() => onMarkRead(notification.id)}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 ${style.bg} border ${style.border} rounded-xl flex items-center justify-center text-lg shrink-0`}>
                        {style.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-sm font-bold text-gray-900 dark:text-white truncate">{notification.title}</h4>
                          {!notification.read && <span className="w-2 h-2 bg-primary-500 rounded-full shrink-0"></span>}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 line-clamp-2">{notification.message}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-gray-400 font-semibold">
                            {formatRelativeTime(notification.timestamp)}
                          </span>
                          {notification.action && (
                            <button
                              onClick={(e) => { e.stopPropagation(); notification.action!.onClick(); }}
                              className="text-[10px] font-bold text-primary-500 hover:text-primary-600 uppercase tracking-wider transition-colors"
                            >
                              {notification.action.label}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default NotificationCenter;
