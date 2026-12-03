'use client';

// صفحة كل الإشعارات: نفس بيانات الجرس بس بالكامل، مع ترقيم صفحات
// وفلتر "غير المقروء فقط".
// بتستخدم مزوّد الإشعارات في: تعليم مقروء، عداد غير المقروء، الصوت،
// وضم أي إشعار بيوصل لحظيًا وهي مفتوحة.

import { useCallback, useEffect, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api';
import { fetchNotifications } from '@/lib/notifications';
import { useNotifications } from '@/context/NotificationsContext';
import { RequireRole } from '@/components/RequireRole';
import { Skeleton, SkeletonCardList } from '@/components/Skeleton';
import { NotificationRow } from '@/components/NotificationRow';
import { ghostButtonClass, inputClass } from '@/lib/ui';
import type { AppNotification, Pagination } from '@/lib/types';

const PAGE_SIZE = 20;

function NotificationsContent() {
  const { unreadCount, isMuted, markAllRead, toggleMuted, subscribe } = useNotifications();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  // تحميل الصفحة الحالية (أو إعادة التحميل لما يتغير الفلتر)
  useEffect(() => {
    let isMounted = true;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const result = await fetchNotifications({ page, limit: PAGE_SIZE, unread: unreadOnly });
        if (!isMounted) return;
        setItems(result.notifications);
        setPagination(result.pagination);
      } catch (apiError) {
        if (isMounted) setError(getApiErrorMessage(apiError).message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    load();
    return () => {
      isMounted = false;
    };
  }, [page, unreadOnly, reloadKey]);

  // إشعار جديد وصل لحظيًا: نضمه للصفحة الأولى لو مطابق للفلتر.
  // بنشترك في المزوّد بدل ما نراقب حالة، عشان التحديث ييجي من الحدث نفسه.
  useEffect(
    () =>
      subscribe((incoming) => {
        if (page !== 1) return;
        if (unreadOnly && incoming.readAt) return;
        setItems((current) =>
          current.some((item) => item._id === incoming._id) ? current : [incoming, ...current],
        );
      }),
    [subscribe, page, unreadOnly],
  );

  // بعد الضغط على إشعار: الصف نفسه علمه كمقروء في المزوّد، وهنا بنحدّث النسخة المحلية
  function handleActivated(notification: AppNotification) {
    setItems((current) =>
      current.map((item) =>
        item._id === notification._id && !item.readAt
          ? { ...item, readAt: new Date().toISOString() }
          : item,
      ),
    );
    // في وضع "غير المقروء" الصف المفروض يختفي من القائمة
    if (unreadOnly) refresh();
  }

  async function handleMarkAllRead() {
    await markAllRead();
    setItems((current) =>
      current.map((item) => (item.readAt ? item : { ...item, readAt: new Date().toISOString() })),
    );
    if (unreadOnly) refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={unreadOnly ? 'unread' : 'all'}
          onChange={(event) => {
            setPage(1);
            setUnreadOnly(event.target.value === 'unread');
          }}
          aria-label="فلتر الإشعارات"
          className={`w-fit ${inputClass}`}
        >
          <option value="all">كل الإشعارات</option>
          <option value="unread">غير المقروء فقط</option>
        </select>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleMuted}
            aria-pressed={isMuted}
            className="text-sm font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
          >
            {isMuted ? 'تشغيل صوت الإشعارات' : 'كتم صوت الإشعارات'}
          </button>
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            disabled={unreadCount === 0}
            className={`${ghostButtonClass} !px-4 !py-1 text-sm`}
          >
            تعليم الكل كمقروء
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}

      {isLoading ? (
        // skeleton يحاكي قائمة الإشعارات بدل نص التحميل العاري
        <SkeletonCardList count={3} lines={1} />
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 text-center text-[var(--ink-muted)]">
          {unreadOnly ? 'مفيش إشعارات غير مقروءة' : 'مفيش إشعارات لسه'}
        </p>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]">
          {items.map((notification) => (
            <li key={notification._id}>
              <NotificationRow
                notification={notification}
                onActivate={() => handleActivated(notification)}
              />
            </li>
          ))}
        </ul>
      )}

      {pagination && pagination.pages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1}
            className={`${ghostButtonClass} !px-4 !py-1`}
          >
            السابق
          </button>
          <span className="text-[var(--ink-muted)]">
            صفحة {pagination.page} من {pagination.pages}
          </span>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(pagination.pages, current + 1))}
            disabled={page >= pagination.pages}
            className={`${ghostButtonClass} !px-4 !py-1`}
          >
            التالي
          </button>
        </div>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <RequireRole role={['student', 'teacher', 'admin']}>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">الإشعارات</h1>
        <NotificationsContent />
      </main>
    </RequireRole>
  );
}
