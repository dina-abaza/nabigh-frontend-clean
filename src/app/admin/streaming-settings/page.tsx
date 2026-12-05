'use client';

// إعداد مزود البث اللايف (Zoom) للأدمن: بيانات الاعتماد + تفعيل + عدد الرخص.
// الأسرار لا تصل المتصفح أبدًا — الباك اند يرجع أعلام «محفوظ» فقط،
// والحقل الفاضي عند الحفظ يعني «أبقِ القيمة المحفوظة» (الدمج في الباك اند).

import { useEffect, useState, type FormEvent } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import { SESSION_STATUS_LABELS, formatSessionTime } from '@/lib/live-sessions';
import { cardClass, ghostButtonClass, inputClass, primaryButtonClass } from '@/lib/ui';
import type {
  AdminLiveSession,
  HostMode,
  StreamingProvider,
  StreamingSettings,
  TeacherProfile,
} from '@/lib/types';
import { Skeleton, SkeletonCardList } from '@/components/Skeleton';

// تسجيل حساب Zoom جاهز لمدرس (بديل عن الإنشاء التلقائي في وضع per_teacher)
function HostAccountForm() {
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [teacherId, setTeacherId] = useState('');
  const [zoomEmail, setZoomEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    api
      .get('/teachers', { params: { limit: 100 } })
      .then((response) => {
        if (isMounted) setTeachers(response.data.data.teachers);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);
    try {
      // شكل الطلب مش موثّق بالظبط في دليل الـAPI، فافترضنا الحقل الأقرب (إيميل حساب
      // Zoom الخاص بالمدرس) — لو الباك اند محتاج اسم حقل مختلف هيظهر كخطأ 400 هنا.
      await api.put(`/streaming-settings/host-accounts/${teacherId}`, { zoomEmail });
      setSuccess('تم تسجيل حساب Zoom للمدرس');
      setZoomEmail('');
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`${cardClass} flex flex-col gap-3`}>
      <h2 className="font-heading font-bold text-[var(--heading)]">تسجيل حساب Zoom جاهز لمدرس</h2>
      <p className="text-xs text-[var(--ink-muted)]">
        بديل عن إنشاء حساب Zoom تلقائي — لمدرس عنده حساب Zoom بالفعل.
      </p>
      <select
        value={teacherId}
        onChange={(e) => setTeacherId(e.target.value)}
        required
        className={inputClass}
      >
        <option value="">اختاري المدرس</option>
        {teachers.map((teacher) => (
          <option key={teacher._id} value={teacher._id}>
            {teacher.user.name}
          </option>
        ))}
      </select>
      <input
        type="email"
        value={zoomEmail}
        onChange={(e) => setZoomEmail(e.target.value)}
        required
        placeholder="إيميل حساب Zoom الخاص بالمدرس"
        className={inputClass}
      />
      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
      {success && <p className="text-sm text-[var(--ok)]">{success}</p>}
      <button type="submit" disabled={isSubmitting || !teacherId} className={`${primaryButtonClass} w-fit`}>
        {isSubmitting ? '...جارٍ الحفظ' : 'تسجيل'}
      </button>
    </form>
  );
}

// قائمة الحصص على المنصة كلها (من يحجز/يبث الآن) — قراءة فقط من الباك اند
function AdminSessionsList() {
  const [sessions, setSessions] = useState<AdminLiveSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    api
      .get('/live-sessions/admin', { params: { limit: 20 } })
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
  }, []);

  return (
    <div className={cardClass}>
      <h2 className="mb-2 font-heading font-bold text-[var(--heading)]">الحصص على المنصة</h2>
      {isLoading ? (
        <Skeleton className="h-4 w-40" />
      ) : error ? (
        <p className="text-sm text-[var(--bad)]">{error}</p>
      ) : sessions.length === 0 ? (
        <p className="text-sm text-[var(--ink-muted)]">مفيش حصص محجوزة.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map((session) => (
            <div key={session.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-semibold">{session.topic}</p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {session.teacherName ?? 'مدرس'} · {formatSessionTime(session.startsAt)} · الحاجزين{' '}
                  {session.bookedCount}/{session.capacity}
                </p>
              </div>
              <span className="flex-none rounded-full border border-[var(--line)] px-3 py-1 text-xs">
                {SESSION_STATUS_LABELS[session.status]}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StreamingSettingsContent() {
  const [providers, setProviders] = useState<StreamingProvider[]>([]);
  const [current, setCurrent] = useState<StreamingSettings | null>(null);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [enabled, setEnabled] = useState(true);
  const [maxConcurrent, setMaxConcurrent] = useState(1);
  // وضع الاستضافة: حساب لكل مدرس (الافتراضي) أو مضيف مشترك للمالك
  const [hostMode, setHostMode] = useState<HostMode>('per_teacher');
  const [sharedHostEmail, setSharedHostEmail] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  // الفورم يظهر فقط في أول إعداد أو بعد ضغط «تعديل» — الأسرار لا تصل المتصفح أبدًا
  const [isEditing, setIsEditing] = useState(false);

  // حاليًا Zoom هو المزود الوحيد؛ لو اتضاف مزود تاني نبدّل لاختيار من قائمة
  const provider = providers[0];

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const [providersResponse, currentResponse] = await Promise.all([
          api.get('/streaming-settings/providers'),
          api.get('/streaming-settings'),
        ]);
        if (!isMounted) return;
        setProviders(providersResponse.data.data);
        const first: StreamingSettings | undefined = currentResponse.data.data?.[0];
        if (first) {
          setCurrent(first);
          setEnabled(first.enabled);
          if (first.maxConcurrent) setMaxConcurrent(first.maxConcurrent);
          setHostMode(first.hostMode ?? 'per_teacher');
          if (first.sharedHostEmail) setSharedHostEmail(first.sharedHostEmail);
        }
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
  }, []);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!provider) return;
    setIsSaving(true);
    setSaveError(null);
    setSuccess(null);
    try {
      // الوضع المشترك = مضيف واحد: الباك اند يفرض رخصة واحدة ويتأكد من إيميل Zoom
      const response = await api.put(`/streaming-settings/${provider.id}`, {
        credentials,
        enabled,
        maxConcurrent: hostMode === 'shared' ? 1 : maxConcurrent,
        hostMode,
        ...(hostMode === 'shared' ? { sharedHostEmail } : {}),
      });
      setCurrent(response.data.data);
      // نمسح القيم السرية من الذاكرة بعد الحفظ ونخفي الفورم
      setCredentials({});
      setIsEditing(false);
      setSuccess('تم حفظ إعدادات البث');
    } catch (apiError) {
      setSaveError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSaving(false);
    }
  }

  // حذف الإعداد بالكامل (يمسح الأسرار المحفوظة من الخادم) — بتأكيد لأنه لا رجوع فيه
  async function handleDelete() {
    if (!provider) return;
    if (!window.confirm('حذف إعدادات البث الحالية نهائيًا؟ سيتم مسح بيانات الاعتماد المحفوظة.')) return;
    setIsSaving(true);
    setSaveError(null);
    setSuccess(null);
    try {
      const response = await api.delete(`/streaming-settings/${provider.id}`);
      setCurrent(response.data.data);
      setCredentials({});
      setIsEditing(false);
      setSuccess('تم حذف إعدادات البث');
    } catch (apiError) {
      setSaveError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSaving(false);
    }
  }

  // skeleton يحاكي المحتوى بدل نص التحميل العاري
  if (isLoading) return <SkeletonCardList count={3} />;
  if (error) return <p className="text-[var(--bad)]">{error}</p>;
  if (!provider) return <p className="text-[var(--ink-muted)]">مفيش مزودين متاحين.</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className={cardClass}>
        <h2 className="mb-2 font-heading font-bold text-[var(--heading)]">الحالة الحالية</h2>
        {current?.configured ? (
          <div className="flex flex-col gap-1 text-sm">
            <p>
              {provider.name} · {current.enabled ? 'مفعّل' : 'متوقف'} ·{' '}
              {current.hostMode === 'shared'
                ? `مضيف مشترك (${current.sharedHostEmail ?? 'غير محدد'})`
                : `أقصى حصص متزامنة: ${current.maxConcurrent}`}
            </p>
            <p className="font-semibold text-[var(--ok)]">محفوظ ✓</p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => {
                  setCredentials({});
                  setSuccess(null);
                  setIsEditing(true);
                }}
                disabled={isSaving}
                className={`${ghostButtonClass} !px-4 !py-1 w-fit text-sm`}
              >
                تعديل
              </button>
              <button
                onClick={handleDelete}
                disabled={isSaving}
                className={`${ghostButtonClass} !px-4 !py-1 w-fit text-sm`}
              >
                حذف
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[var(--ink-muted)]">لسه مفيش إعدادات محفوظة.</p>
        )}
        {success && !isEditing && (
          <p className="mt-2 text-sm font-semibold text-[var(--ok)]">{success}</p>
        )}
        {saveError && !isEditing && <p className="mt-2 text-sm text-[var(--bad)]">{saveError}</p>}
      </div>

      {(!current?.configured || isEditing) && (
      <form onSubmit={handleSave} className={`${cardClass} flex flex-col gap-4`}>
        <h2 className="font-heading font-bold text-[var(--heading)]">{provider.name}</h2>
        {provider.credentials.map((field) => (
          <div key={field.key} className="flex flex-col gap-1">
            <label className="text-sm text-[var(--ink-muted)]">
              {field.label}
              {current?.credentials.some((c) => c.key === field.key && c.configured) && ' (مُدخَل)'}
            </label>
            <input
              type="password"
              autoComplete="off"
              value={credentials[field.key] ?? ''}
              onChange={(e) => setCredentials((previous) => ({ ...previous, [field.key]: e.target.value }))}
              placeholder={
                current?.credentials.some((c) => c.key === field.key && c.configured)
                  ? 'اتركه فاضيًا للإبقاء على القيمة الحالية'
                  : ''
              }
              required={!current?.credentials.some((c) => c.key === field.key && c.configured)}
              className={inputClass}
            />
          </div>
        ))}
        <div className="flex flex-col gap-2">
          <label className="text-sm text-[var(--ink-muted)]">وضع الاستضافة</label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="hostMode"
              checked={hostMode === 'per_teacher'}
              onChange={() => setHostMode('per_teacher')}
            />
            حساب Zoom لكل مدرس (يحتاج خطة Zoom مدفوعة)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="hostMode"
              checked={hostMode === 'shared'}
              onChange={() => setHostMode('shared')}
            />
            مضيف مشترك: كل الحصص تحت مستخدم Zoom للمالك (بدون ترقية الخطة الحالية، حصة واحدة في نفس الوقت)
          </label>
        </div>
        {hostMode === 'shared' && (
          <div className="flex flex-col gap-1">
            <label className="text-sm text-[var(--ink-muted)]">إيميل مستخدم Zoom الخاص بالمالك</label>
            <input
              type="email"
              autoComplete="off"
              value={sharedHostEmail}
              onChange={(e) => setSharedHostEmail(e.target.value)}
              required
              className={inputClass}
            />
            <p className="text-xs text-[var(--ink-muted)]">
              تنبيه: الخطة الحالية 40 دقيقة فقط لكل اجتماع، والنظام يمنع حصصًا أطول من ذلك.
            </p>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <label className="text-sm text-[var(--ink-muted)]">عدد رخص Zoom المشتراة (أقصى حصص متزامنة)</label>
          <input
            type="number"
            min={1}
            max={1000}
            value={hostMode === 'shared' ? 1 : maxConcurrent}
            onChange={(e) => setMaxConcurrent(Number(e.target.value))}
            disabled={hostMode === 'shared'}
            required
            className={`w-32 ${inputClass}`}
          />
          {hostMode === 'shared' && (
            <p className="text-xs text-[var(--ink-muted)]">حصة واحدة فقط في نفس الوقت في الوضع المشترك.</p>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          تفعيل البث اللايف
        </label>
        {saveError && <p className="text-sm text-[var(--bad)]">{saveError}</p>}
        {success && <p className="text-sm text-[var(--ok)]">{success}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={isSaving} className={primaryButtonClass}>
            {isSaving ? '...جارٍ الحفظ' : 'حفظ'}
          </button>
          {isEditing && (
            <button
              type="button"
              onClick={() => {
                setCredentials({});
                setSaveError(null);
                setIsEditing(false);
              }}
              className={ghostButtonClass}
            >
              إلغاء
            </button>
          )}
        </div>
      </form>
      )}

      {current?.hostMode !== 'shared' && <HostAccountForm />}

      <AdminSessionsList />
    </div>
  );
}

export default function StreamingSettingsPage() {
  return (
    <RequireRole role="admin">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">إعداد البث اللايف</h1>
        <StreamingSettingsContent />
      </main>
    </RequireRole>
  );
}
