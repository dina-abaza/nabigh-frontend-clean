'use client';

// جرس الإشعارات: الزرار اللي في الهيدر وفي توب بار الداشبورد + القائمة المنسدلة.
// بيعرض آخر الإشعارات من مزوّد الإشعارات (مفيش طلبات خاصة بيه)، وبيسمح
// بتعليم الكل كمقروء وبكتم الصوت (الاختيار محفوظ في localStorage).

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationsContext';
import { NotificationRow } from '@/components/NotificationRow';
import { Skeleton } from '@/components/Skeleton';

// آخر كام إشعار في القائمة المنسدلة (الباقي في صفحة /notifications)
const DROPDOWN_LIMIT = 8;

export function NotificationBell() {
  const { user } = useAuth();
  const { latest, unreadCount, isLoading, error, isMuted, markAllRead, toggleMuted } =
    useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  // على الموبايل القائمة بتتثبت على عرض الشاشة تحت الجرس مباشرة (بدل ما تتقص من الحافة)
  const [mobileTop, setMobileTop] = useState(64);

  const toggleOpen = () => {
    if (!isOpen && buttonRef.current) {
      setMobileTop(Math.round(buttonRef.current.getBoundingClientRect().bottom + 8));
    }
    setIsOpen((open) => !open);
  };

  // إغلاق عند الضغط بره أو زر Escape
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // الجرس مالوش معنى لغير المسجلين
  if (!user) return null;

  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);
  const visibleNotifications = latest.slice(0, DROPDOWN_LIMIT);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleOpen}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={unreadCount > 0 ? `الإشعارات، ${unreadCount} غير مقروء` : 'الإشعارات'}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--heading)]"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -end-1 -top-1 min-w-4 rounded-full bg-[var(--bad)] px-1 text-[10px] font-bold leading-4 text-white">
            {badgeLabel}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          style={{ '--bell-top': `${mobileTop}px` } as React.CSSProperties}
          className="fixed inset-x-3 top-(--bell-top) z-50 overflow-hidden sm:absolute sm:inset-x-auto sm:end-0 sm:top-auto sm:mt-2 sm:w-[22rem] rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-2">
            <p className="text-sm font-bold text-[var(--heading)]">الإشعارات</p>
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={unreadCount === 0}
              className="text-xs font-semibold text-[var(--link)] disabled:opacity-40"
            >
              تعليم الكل كمقروء
            </button>
          </div>

          {error && <p className="px-4 py-2 text-xs text-[var(--bad)]">{error}</p>}

          <div className="max-h-80 overflow-y-auto">
            {isLoading && latest.length === 0 ? (
              // skeleton لصفوف الإشعارات بدل نص التحميل العاري
              <div className="flex flex-col gap-3 px-4 py-4">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-4 w-full" />
                ))}
              </div>
            ) : visibleNotifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-[var(--ink-muted)]">
                مفيش إشعارات لسه
              </p>
            ) : (
              <ul>
                {visibleNotifications.map((notification) => (
                  <li key={notification._id}>
                    <NotificationRow
                      notification={notification}
                      onActivate={() => setIsOpen(false)}
                      compact
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] px-4 py-2">
            <button
              type="button"
              onClick={toggleMuted}
              aria-pressed={isMuted}
              className="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              {isMuted ? 'تشغيل صوت الإشعارات' : 'كتم صوت الإشعارات'}
            </button>
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-[var(--heading)] hover:underline"
            >
              عرض كل الإشعارات
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
