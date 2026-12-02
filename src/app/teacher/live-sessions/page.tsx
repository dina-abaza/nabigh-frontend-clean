'use client';

// شاشة المدرس للحصص اللايف: جدولة حصة جديدة + متابعة حصصه + بدء/إلغاء/إنهاء.
// كل القرارات المهمة (تعارض المواعيد، عدد الرخص) بيحسمها الباك اند؛ الشاشة بس بتعرض رسايله.

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import {
  SESSION_STATUS_LABELS,
  canJoinNow,
  defaultStartInput,
  formatSessionTime,
  localInputToIso,
} from '@/lib/live-sessions';
import { cardClass, ghostButtonClass, inputClass, primaryButtonClass } from '@/lib/ui';
import type { Course, LiveSession } from '@/lib/types';

// ===== نموذج جدولة حصة =====
function CreateSessionForm({ onCreated }: { onCreated: () => void }) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState('');
  const [topic, setTopic] = useState('');
  const [startsAt, setStartsAt] = useState(defaultStartInput);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [capacity, setCapacity] = useState(50);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // الحصص بتتعمل على الكورسات المنشورة بس
  useEffect(() => {
    let isMounted = true;
    api
      .get('/courses/mine', { params: { limit: 100, status: 'published' } })
      .then((response) => {
        if (isMounted) setCourses(response.data.data.courses);
      })
      .catch((apiError) => {
        if (isMounted) setError(getApiErrorMessage(apiError).message);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      await api.post('/live-sessions', {
        courseId,
        topic,
        startsAt: localInputToIso(startsAt),
        durationMinutes,
        capacity,
      });
      setTopic('');
      setNotice(
        'تم إنشاء الحصة. لو دي أول حصة ليكِ، هيوصلك إيميل من Zoom لتأكيد حسابك مرة واحدة، لازم تأكدي منه قبل بدء الحصة.'
      );
      onCreated();
    } catch (apiError) {
      // 409 = الوقت ممتلئ (وصلنا لعدد الرخص) أو عندك حصة متداخلة → المدرس يغيّر الموعد
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`${cardClass} flex flex-col gap-3`}>
      <h2 className="font-heading font-bold text-[var(--heading)]">جدولة حصة جديدة</h2>
      <select value={courseId} onChange={(e) => setCourseId(e.target.value)} required className={inputClass}>
        <option value="">اختاري الكورس</option>
        {courses.map((course) => (
          <option key={course._id} value={course._id}>
            {course.title}
          </option>
        ))}
      </select>
      <input
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        required
        minLength={3}
        maxLength={200}
        placeholder="موضوع الحصة"
        className={inputClass}
      />
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-[var(--ink-muted)]">الموعد</label>
          <input
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-[var(--ink-muted)]">المدة (دقيقة)</label>
          <input
            type="number"
            min={15}
            max={480}
            step={15}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            required
            className={`w-28 ${inputClass}`}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-[var(--ink-muted)]">عدد الطلاب</label>
          <input
            type="number"
            min={1}
            max={500}
            value={capacity}
            onChange={(e) => setCapacity(Number(e.target.value))}
            required
            className={`w-28 ${inputClass}`}
          />
        </div>
      </div>
      <div>
        <button type="submit" disabled={isSubmitting || !courseId} className={primaryButtonClass}>
          {isSubmitting ? '...جارٍ الإنشاء' : 'إنشاء الحصة'}
        </button>
      </div>
      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
      {notice && <p className="text-sm text-[var(--ok)]">{notice}</p>}
    </form>
  );
}

// ===== صف حصة =====
function SessionRow({ session, onChanged }: { session: LiveSession; onChanged: () => void }) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // إلغاء أو إنهاء: طلب بسيط ثم تحديث القائمة
  async function run(action: 'cancel' | 'end') {
    setIsBusy(true);
    setError(null);
    try {
      await api.post(`/live-sessions/${session.id}/${action}`);
      onChanged();
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsBusy(false);
    }
  }

  const canStart = session.status === 'scheduled' && canJoinNow(session);

  return (
    <div className={`${cardClass} flex flex-col gap-2`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{session.topic}</p>
          <p className="text-sm text-[var(--ink-muted)]">
            {formatSessionTime(session.startsAt)} · {session.durationMinutes} دقيقة · الحاجزين{' '}
            {session.bookedCount}/{session.capacity}
          </p>
        </div>
        <span className="flex-none rounded-full border border-[var(--line)] px-3 py-1 text-xs">
          {SESSION_STATUS_LABELS[session.status]}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {(canStart || session.status === 'live') && (
          <Link href={`/teacher/live-sessions/${session.id}/room`} className={`${primaryButtonClass} !py-1.5 text-sm`}>
            {session.status === 'live' ? 'ادخلي الغرفة' : 'ابدئي الحصة'}
          </Link>
        )}
        {session.status === 'live' && (
          <button onClick={() => run('end')} disabled={isBusy} className={`${ghostButtonClass} !py-1.5 text-sm`}>
            إنهاء الحصة
          </button>
        )}
        {session.status === 'scheduled' && (
          <button onClick={() => run('cancel')} disabled={isBusy} className={`${ghostButtonClass} !py-1.5 text-sm`}>
            إلغاء الحصة
          </button>
        )}
      </div>
      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
    </div>
  );
}

function TeacherLiveSessionsContent() {
  const [sessions, setSessions] = useState<LiveSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let isMounted = true;
    api
      .get('/live-sessions/mine', { params: { limit: 50 } })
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
  }, [reloadKey]);

  return (
    <div className="flex flex-col gap-6">
      <CreateSessionForm onCreated={refresh} />
      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
      {isLoading ? (
        <p className="text-[var(--ink-muted)]">...جارٍ التحميل</p>
      ) : sessions.length === 0 ? (
        <p className="text-[var(--ink-muted)]">لسه مفيش حصص.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {sessions.map((session) => (
            <SessionRow key={session.id} session={session} onChanged={refresh} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function TeacherLiveSessionsPage() {
  return (
    <RequireRole role="teacher">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">الحصص اللايف</h1>
        <TeacherLiveSessionsContent />
      </main>
    </RequireRole>
  );
}
