import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  NotificationContext,
  type NotificationContextValue,
  type NotificationKind,
} from './notification-context';

type Notification = {
  id: number;
  kind: NotificationKind;
  message: string;
};

function NotificationItem({
  notification,
  dismiss,
}: {
  notification: Notification;
  dismiss: (id: number) => void;
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (isFocused || isHovered) return;
    const timer = window.setTimeout(() => dismiss(notification.id), 5000);
    return () => window.clearTimeout(timer);
  }, [dismiss, isFocused, isHovered, notification.id]);

  return (
    <div
      className={`notification ${notification.kind}`}
      onBlur={() => setIsFocused(false)}
      onFocus={() => setIsFocused(true)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span aria-hidden="true">
        {notification.kind === 'success' ? '✓' : '!'}
      </span>
      <p role={notification.kind === 'error' ? 'alert' : 'status'}>
        {notification.message}
      </p>
      <button
        aria-label="Dismiss notification"
        onClick={() => dismiss(notification.id)}
        type="button"
      >
        ×
      </button>
    </div>
  );
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const dismiss = useCallback((id: number) => {
    setNotifications((current) =>
      current.filter((notification) => notification.id !== id),
    );
  }, []);

  const value = useMemo<NotificationContextValue>(
    () => ({
      notify(message, kind = 'success') {
        const id = Date.now() + Math.random();
        setNotifications((current) => [
          { id, kind, message },
          ...current.slice(0, 2),
        ]);
      },
    }),
    [],
  );

  return (
    <NotificationContext.Provider value={value}>
      <div className="application-frame">
        <div className="application-view">{children}</div>
        <div
          aria-label="Notifications"
          className="notification-region"
          hidden={notifications.length === 0}
          role="region"
        >
          {notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              dismiss={dismiss}
            />
          ))}
        </div>
      </div>
    </NotificationContext.Provider>
  );
}
