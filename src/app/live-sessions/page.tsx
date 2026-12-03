'use client';

// شاشة الطالب للحصص اللايف: يختار كورس مشترك فيه، يشوف حصصه، يحجز/يلغي، ويدخل في الميعاد.
// الدخول نفسه بيتم في صفحة الغرفة (/live-sessions/[id]/room) والباك اند هو اللي بيفحص الاشتراك والحجز والوقت.

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import { Skeleton, SkeletonCardList } from '@/components/Skeleton';
import { StudentSidebar } from '@/components/StudentSidebar';
import { DashboardTopbar } from '@/components/DashboardTopbar';
import { SESSION_STATUS_LABELS, canJoinNow, formatSessionTime } from '@/lib/live-sessions';
import { onLiveSessionUpsert, onSocketReconnect } from '@/lib/notification-socket';
import { cardClass, ghostButtonClass, inputClass, primaryButtonClass } from '@/lib/ui';
import type { LiveSession, Subscription } from '@/lib/types';

function SessionCard({ session, onChanged }: { session: LiveSession; onChanged: () => void }) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // نحدّث "الوقت الحالي" كل 30 ثانية عشان زر الدخول يتفعل لوحده في ميعاده
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  async function toggleBooking() {
    setIsBusy(true);
    setError(null);
    try {
      if (session.isBooked) {
        await api.delete(`/live-sessions/${session.id}/bookings/mine`);
      } else {
        await api.post(`/live-sessions/${session.id}/bookings`);
      }
      onChanged();
    } catch (apiError) {
      // مثلًا: الحصة مكتملة العدد / الحجز بعد البدء
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsBusy(false);
    }
  }

  const isOpen = session.status === 'scheduled' || session.status === 'live';
  const joinNow = canJoinNow(session, now);
  // اكتمل العدد وأنا غير محجوز: لا حجز ولا دخول — رسالة فقط (والسيرفر يرد بـ409 واضح عند الدخول أيضاً).
  const full = !session.isBooked && (session.bookedCount ?? 0) >= session.capacity;
  // الدخول داخل النافذة: للمحجوز مباشرة، ولغير المحجوز ما دامت الحصة غير ممتلئة (السيرفر يحجزه تلقائياً بحارس ذري على السعة).
  const canJoin = joinNow && (session.isBooked || !full);
  // زر الحجز اليدوي قبل بدء نافذة الدخول فقط؛ بعد بدئها الدخول نفسه يحجز تلقائياً.
  const showBookButton = !session.isBooked && !joinNow && !full;

  return (
    <div className={`${cardClass} flex flex-col gap-2`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{session.topic}</p>
          <p className="text-sm text-[var(--ink-muted)]">
            {formatSessionTime(session.startsAt)} · {session.durationMinutes} دقيقة · المحجوز{' '}
            {session.bookedCount}/{session.capacity}
          </p>
        </div>
        <span className="flex-none rounded-full border border-[var(--line)] px-3 py-1 text-xs">
          {SESSION_STATUS_LABELS[session.status]}
        </span>
      </div>
      {isOpen && (
        <div className="flex flex-wrap items-center gap-2">
          {canJoin && (
            <Link href={`/live-sessions/${session.id}/room`} className={`${primaryButtonClass} !py-1.5 text-sm`}>
              ادخلي الحصة
            </Link>
          )}
          {/* إلغاء الحجز متاح للمحجوز في أي وقت قبل انتهاء الحصة */}
          {session.isBooked && (
            <button
              onClick={toggleBooking}
              disabled={isBusy}
              className={`${ghostButtonClass} !py-1.5 text-sm`}
            >
              إلغاء الحجز
            </button>
          )}
          {showBookButton && (
            <button
              onClick={toggleBooking}
              disabled={isBusy}
              className={`${primaryButtonClass} !py-1.5 text-sm`}
            >
              احجزي مقعدك
            </button>
          )}
          {full && (
            <span className="text-sm text-[var(--ink-muted)]">لا يوجد مكان — اكتمل العدد</span>
          )}
        </div>
      )}
      {session.isBooked && !canJoin && isOpen && (
        <p className="text-xs text-[var(--ink-muted)]">
          زر الدخول بيظهر قبل الحصة بـ {session.joinWindowMinutes} دقايق. بعد الدخول هتستني في غرفة الانتظار لحد ما المدرس يقبلك.
        </p>
      )}
      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
    </div>
  );
}

function StudentLiveSessionsContent() {
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);
  const [courseId, setCourseId] = useState('');
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  // الكورسات اللي الطالب مشترك فيها اشتراك نشط (الحصص متاحة لهم بس)
  useEffect(() => {
    let isMounted = true;
    api
      .get('/subscriptions/mine', { params: { limit: 100 } })
      .then((response) => {
        const active = (response.data.data.subscriptions as Subscription[])
          .filter((subscription) => subscription.status === 'active')
          .map((subscription) =>
            typeof subscription.courseId === 'string'
              ? { id: subscription.courseId, title: subscription.courseId }
              : { id: subscription.courseId._id, title: subscription.courseId.title }
          );
        if (!isMounted) return;
        setCourses(active);
        if (active.length > 0) setCourseId((current) => current || active[0].id);
        else setIsLoading(false);
      })
      .catch((apiError) => {
        if (isMounted) {
          setError(getApiErrorMessage(apiError).message);
          setIsLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // حصص الكورس المختار
  useEffect(() => {
    if (!courseId) return;
    let isMounted = true;
    api
      .get('/live-sessions', { params: { courseId, limit: 50 } })
      .then((response) => {
        if (isMounted) setSessions(response.data.data.sessions);
      })
      .catch((apiError) => {
        if (isMounted) setError(getApiErrorMessage(apiError).message);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [courseId, reloadKey]);

  // التحديث اللحظي: السيرفر بيبعت الحصة لكل مشترك عند إضافتها أو تعديلها أو إلغائها
  // أو بدئها، فبنحدّث القايمة في مكانها من غير refresh ولا polling
  useEffect(() => {
    if (!courseId) return;
    const unsubscribeUpsert = onLiveSessionUpsert((incoming) => {
      if (incoming.courseId !== courseId) return; // الحدث لكل كورسات الطالب المشترك فيها
      setSessions((current) => {
        const index = current.findIndex((session) => session.id === incoming.id);
        // isBooked مش بيجي في حمولة الحدث — بنحافظ عليه لو الحصة موجودة
        const merged = index >= 0 ? { ...current[index], ...incoming } : incoming;
        const next = index >= 0 ? [...current] : [...current, merged];
        if (index >= 0) next[index] = merged;
        // نفس ترتيب الـAPI: الأقرب ميعادًا الأول
        next.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
        return next;
      });
    });
    // لو الاتصال قطع ورجع، نجيب القايمة مرة واحدة لتعويض اللي فات
    const unsubscribeReconnect = onSocketReconnect(refresh);
    return () => {
      unsubscribeUpsert();
      unsubscribeReconnect();
    };
  }, [courseId, refresh]);

  // skeleton يحاكي كروت الحصص بدل نص التحميل العاري
  if (isLoading) return <SkeletonCardList count={2} />;
  if (error) return <p className="text-[var(--bad)]">{error}</p>;

  if (courses.length === 0) {
    return (
      <div className={cardClass}>
        <p className="text-[var(--ink-muted)]">
          الحصص اللايف متاحة للمشتركين في الكورسات. اشتركي في{' '}
          <Link href="/courses" className="font-semibold text-[var(--heading)] underline">
            كورس
          </Link>{' '}
          الأول.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className={`${inputClass} w-full`}>
        {courses.map((course) => (
          <option key={course.id} value={course.id}>
            {course.title}
          </option>
        ))}
      </select>
      {sessions.length === 0 ? (
        <p className="text-[var(--ink-muted)]">مفيش حصص في الكورس ده دلوقتي.</p>
      ) : (
        sessions.map((session) => <SessionCard key={session.id} session={session} onChanged={refresh} />)
      )}
    </div>
  );
}

export default function StudentLiveSessionsPage() {
  return (
    <div className="flex flex-1">
      <StudentSidebar />
      <div className="flex flex-1 flex-col overflow-x-auto">
        <DashboardTopbar />
        <RequireRole role="student">
          <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
            <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">الحصص اللايف</h1>
            <StudentLiveSessionsContent />
          </main>
        </RequireRole>
      </div>
    </div>
  );
}
