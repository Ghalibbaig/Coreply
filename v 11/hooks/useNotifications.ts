import { useState, useCallback } from 'react';
import { Notification } from '../components/NotificationCenter';

let notifIdCounter = 0;

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const addNotification = useCallback(
    (opts: { type: Notification['type']; title: string; message: string; action?: Notification['action'] }) => {
      const newNotif: Notification = {
        id: `notif-${++notifIdCounter}`,
        type: opts.type,
        title: opts.title,
        message: opts.message,
        timestamp: Date.now(),
        read: false,
        action: opts.action,
      };
      setNotifications(prev => [newNotif, ...prev]);
    },
    [],
  );

  const markRead = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  const unreadCount = notifications.filter(n => !n.read).length;

  return {
    notifications,
    isOpen,
    setIsOpen,
    addNotification,
    markRead,
    clearAll,
    unreadCount,
  };
}
