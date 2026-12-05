'use client';

// شاشة المدرس للحصص اللايف: جدولة حصة جديدة + متابعة حصصه + بدء/إلغاء/إنهاء.
// كل القرارات المهمة (تعارض المواعيد، عدد الرخص) بيحسمها الباك اند؛ الشاشة بس بتعرض رسايله.

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import { Skeleton, SkeletonCardList } from '@/components/Skeleton';
import {
  SESSION_STATUS_LABELS,
  canJoinNow,
  defaultStartInput,
  formatSessionTime,
  isoToLocalInput,
  localInputToIso,
} from '@/lib/live-sessions';
import { cardClass, ghostButtonClass, inputClass, primaryButtonClass } from '@/lib/ui';
import type { AvailabilityDay, Course, LiveSession } from '@/lib/types';

// ===== تقويم المواعيد الفاضية =====
// شبكة أسبوع كامل من الباك اند: الفاضي قابل للاختيار والمحجوز يظهر مقفولًا.
// اختيار خلية يعبّي حقل الموعد؛ الحسم النهائي للتعارض دائمًا في الباك اند.
function AvailabilityCalendar({
  durationMinutes,
  startsAt,
  onPick,
  reloadKey,
  onMaxDuration,
}: {
  durationMinutes: number;
  startsAt: string;
  onPick: (isoDate: string) => void;
  reloadKey: number;
  onMaxDuration?: (maxMinutes: number) => void;
}) {
  const [days, setDays] = useState<AvailabilityDay[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // يُعاد الجلب عند تغيير المدة (النوافذ تختلف بها) أو بعد كل محاولة إنشاء
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    const from = new Date();
    const to = new Date(from.getTime() + 7 * 24 * 60 * 60 * 1000);
    api
      .get('/live-sessions/availability', {
        params: { from: from.toISOString(), to: to.toISOString(), durationMinutes },
      })
      .then((response) => {
        if (isMounted) {
          setDays(response.data.data.days);
          setError(null);
          // نبلغ الفورم بأقصى مدة مسموحة في الوضع الحالي ليقيّد حقل المدة
          onMaxDuration?.(response.data.data.maxDurationMinutes);
        }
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
  }, [durationMinutes, reloadKey]);

  const selectedIso = startsAt ? localInputToIso(startsAt) : null;
  const timeFormatter = new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' });
  const dayFormatter = new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-[var(--ink-muted)]">
        اختاري من المواعيد الفاضية — المشطوب محجوز:
      </p>
      {isLoading ? (
        <p className="text-sm text-[var(--ink-muted)]">...جارٍ تحميل التقويم</p>
      ) : error ? (
        <p className="text-sm text-[var(--bad)]">{error}</p>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {days.map((day) => (
            <div key={day.date} className="flex w-28 flex-none flex-col gap-1">
              <p className="text-center text-xs font-semibold text-[var(--ink-muted)]">
                {dayFormatter.format(new Date(`${day.date}T12:00:00`))}
              </p>
              <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
                {/* كل ساعات اليوم (24 ساعة) — القائمة تتمرر داخليًا فلا تطول الصفحة */}
                {day.slots.map((slot) => {
                    const isSelected = slot.start === selectedIso;
                    return slot.free ? (
                      <button
                        key={slot.start}
                        type="button"
                        onClick={() => onPick(slot.start)}
                        className={`rounded-md border px-2 py-1 text-xs ${
                          isSelected
                            ? 'border-[var(--gold-500)] bg-[var(--gold-500)] font-bold text-[var(--on-gold)]'
                            : 'border-[var(--line)] text-[var(--ink)]'
                        }`}
                      >
                        {timeFormatter.format(new Date(slot.start))}
                      </button>
                    ) : (
                      <span
                        key={slot.start}
                        className="rounded-md border border-[var(--line)] px-2 py-1 text-center text-xs text-[var(--ink-muted)] line-through opacity-50"
                      >
                        {timeFormatter.format(new Date(slot.start))}
                      </span>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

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
  // مفتاح يعيد تحميل التقويم بعد كل إنشاء ناجح أو فاشل (المواعيد تتغير)
  const [calendarKey, setCalendarKey] = useState(0);
  // أقصى مدة مسموحة (من رد التقويم) — 40 دقيقة في وضع المضيف المشترك
  const [maxDuration, setMaxDuration] = useState(480);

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
      const response = await api.post('/live-sessions', {
        courseId,
        topic,
        startsAt: localInputToIso(startsAt),
        durationMinutes,
        capacity,
      });
      setTopic('');
      // تنبيه إيميل تأكيد Zoom يخص وضع الحساب لكل مدرس فقط —
      // في الوضع المشترك لا يُنشأ حساب Zoom للمدرس ولا يصله أي إيميل
      setNotice(
        response.data.data?.hostMode === 'shared'
          ? 'تم إنشاء الحصة.'
          : 'تم إنشاء الحصة. لو دي أول حصة ليكِ، هيوصلك إيميل من Zoom لتأكيد حسابك مرة واحدة، لازم تأكدي منه قبل بدء الحصة.'
      );
      setCalendarKey((key) => key + 1);
      onCreated();
    } catch (apiError) {
      // 409 = الميعاد محجوز (أو عندك حصة متداخلة) → نحدّث التقويم ويغيّر الموعد
      setError(getApiErrorMessage(apiError).message);
      setCalendarKey((key) => key + 1);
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
            max={maxDuration}
            step={5}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            required
            className={`w-28 ${inputClass}`}
          />
          {maxDuration < 480 && (
            <p className="text-xs text-[var(--ink-muted)]">
              الخطة الحالية {maxDuration} دقيقة فقط
            </p>
          )}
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
      <AvailabilityCalendar
        durationMinutes={durationMinutes}
        startsAt={startsAt}
        onPick={(isoDate) => setStartsAt(isoToLocalInput(isoDate))}
        reloadKey={calendarKey}
        onMaxDuration={(maxMinutes) => {
          setMaxDuration(maxMinutes);
          setDurationMinutes((current) => Math.min(current, maxMinutes));
        }}
      />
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

// ===== تعديل حصة قبل بدئها =====
function EditSessionForm({
  session,
  onSaved,
  onCancel,
}: {
  session: LiveSession;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [topic, setTopic] = useState(session.topic);
  const [startsAt, setStartsAt] = useState(isoToLocalInput(session.startsAt));
  const [durationMinutes, setDurationMinutes] = useState(session.durationMinutes);
  const [capacity, setCapacity] = useState(session.capacity);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await api.patch(`/live-sessions/${session.id}`, {
        topic,
        startsAt: localInputToIso(startsAt),
        durationMinutes,
        capacity,
      });
      onSaved();
    } catch (apiError) {
      // 409 لو الميعاد الجديد اتحجز أو بيتعارض مع حصة تانية
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 border-t border-[var(--line)] pt-3">
      <input
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        required
        minLength={3}
        maxLength={200}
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
            step={5}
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
      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={isSubmitting} className={`${primaryButtonClass} !py-1.5 text-sm`}>
          {isSubmitting ? '...جارٍ الحفظ' : 'حفظ التعديلات'}
        </button>
        <button type="button" onClick={onCancel} className={`${ghostButtonClass} !py-1.5 text-sm`}>
          إلغاء
        </button>
      </div>
    </form>
  );
}

// ===== صف حصة =====
function SessionRow({ session, onChanged }: { session: LiveSession; onChanged: () => void }) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  // زر إشعار الطلاب بالحصة — مرة واحدة بس، والباك يرفض التكرار بـ409
  const [notifiedAt, setNotifiedAt] = useState<string | null>(session.studentsNotifiedAt ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  async function notifyStudents() {
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await api.post(`/live-sessions/${session.id}/notify-students`);
      setNotifiedAt(response.data.data?.notifiedAt ?? new Date().toISOString());
      setNotice(`اتبعت الإشعار لـ ${response.data.data?.studentsCount ?? 0} طالب`);
    } catch (apiError) {
      const apiMessage = getApiErrorMessage(apiError).message;
      setError(apiMessage);
      // 409 "أُرسل من قبل" — نعلّم الزر كمُرسل حتى لا يتكرر الضغط
      if (apiMessage.includes('من قبل')) setNotifiedAt(new Date().toISOString());
    } finally {
      setIsBusy(false);
    }
  }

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
          <button
            onClick={() => setIsEditing((open) => !open)}
            disabled={isBusy}
            className={`${ghostButtonClass} !py-1.5 text-sm`}
          >
            تعديل
          </button>
        )}
        {session.status === 'scheduled' && (
          <button onClick={() => run('cancel')} disabled={isBusy} className={`${ghostButtonClass} !py-1.5 text-sm`}>
            إلغاء الحصة
          </button>
        )}
        {(session.status === 'scheduled' || session.status === 'live') &&
          (notifiedAt ? (
            <span className="self-center text-xs text-[var(--ink-muted)]">تم إشعار الطلاب ✓</span>
          ) : (
            <button onClick={notifyStudents} disabled={isBusy} className={`${ghostButtonClass} !py-1.5 text-sm`}>
              إشعار الطلاب
            </button>
          ))}
      </div>
      {isEditing && (
        <EditSessionForm
          session={session}
          onSaved={() => {
            setIsEditing(false);
            onChanged();
          }}
          onCancel={() => setIsEditing(false)}
        />
      )}
      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
      {notice && <p className="text-sm text-[var(--ok)]">{notice}</p>}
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

  // قائمة الحصص انتقلت لنافذة منبثقة تفتح بزرار — الجدول يفضل لوحده في الصفحة
  const [isSessionsOpen, setIsSessionsOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <CreateSessionForm onCreated={refresh} />
      {/* زر يفتح نافذة الحصص بدل عرضها تحت الجدول مباشرة */}
      <button type="button" onClick={() => setIsSessionsOpen(true)} className={primaryButtonClass}>
        عرض الحصص المجدولة ({sessions.length})
      </button>
      {isSessionsOpen && (
        // نفس قائمة الحصص كما هي، داخل نافذة منبثقة تتمرر داخليًا مهما زاد العدد
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="إغلاق"
            onClick={() => setIsSessionsOpen(false)}
            className="fixed inset-0 bg-black/40"
          />
          <div className="relative z-10 flex max-h-[85vh] w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--background)] p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-[var(--heading)]">الحصص المجدولة</h2>
              <button type="button" onClick={() => setIsSessionsOpen(false)} className={ghostButtonClass}>
                إغلاق
              </button>
            </div>
            {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
            {isLoading ? (
              // skeleton يحاكي كروت الحصص بدل نص التحميل العاري
              <SkeletonCardList count={2} />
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
