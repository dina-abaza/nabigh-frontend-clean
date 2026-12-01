'use client';

// صف إشعار واحد: بيتستخدم في القائمة المنسدلة وفي صفحة /notifications.
// الضغط عليه: يعلمه كمقروء (لو مش مقروء) وينقل لصفحة الحدث المناسبة.
// الوقت النسبي بيتحسب وقت العرض في المتصفح. مفيش خطر اختلاف هيدرشن
// لأن قائمة الإشعارات بتتحمل من الـAPI بعد التحميل، مش في HTML الأولي.

import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationsContext';
import { notificationHref } from '@/lib/notification-target';
import { formatRelativeTime } from '@/lib/time';
import type { AppNotification } from '@/lib/types';

export function NotificationRow({
  notification,
  onActivate,
  compact = false,
}: {
  notification: AppNotification;
  // بتتنده بعد الضغط (مثلًا عشان نقفل القائمة المنسدلة)
  onActivate?: () => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { markRead } = useNotifications();

  const isUnread = notification.readAt === null;

  function handleActivate() {
    if (isUnread) void markRead(notification);
    onActivate?.();
    if (user) router.push(notificationHref(notification, user.role));
  }

  return (
    <button
      type="button"
      onClick={handleActivate}
      className={`flex w-full items-start gap-2 border-b border-[var(--line)] px-4 py-3 text-start transition-colors last:border-b-0 ${
        isUnread ? 'bg-[var(--paper)]' : 'bg-[var(--surface)]'
      }`}
    >
      {/* نقطة صغيرة بتوضح إن الإشعار لسه متقرأش */}
      <span
        aria-hidden="true"
        className={`mt-1.5 h-2 w-2 flex-none rounded-full ${
          isUnread ? 'bg-[var(--gold-500)]' : 'bg-transparent'
        }`}
      />
      <span className="min-w-0 flex-1">
        <span
          className={`block text-sm text-[var(--ink)] ${isUnread ? 'font-bold' : 'font-semibold'}`}
        >
          {notification.title}
        </span>
        <span
          className={`mt-0.5 block text-xs text-[var(--ink-muted)] ${compact ? 'line-clamp-2' : ''}`}
        >
          {notification.body}
        </span>
        <span className="mt-1 block text-[11px] text-[var(--ink-muted)]">
          {formatRelativeTime(notification.createdAt)}
        </span>
      </span>
    </button>
  );
}
