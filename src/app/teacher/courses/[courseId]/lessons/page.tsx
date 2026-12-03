'use client';

import axios from 'axios';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import { LessonPlayer } from '@/components/LessonPlayer';
import { EmptyState } from '@/components/EmptyState';
import { SkeletonCardList } from '@/components/Skeleton';
import { ImageField } from '@/components/ImageField';
import { cardClass, ghostButtonClass, inputClass, primaryButtonClass } from '@/lib/ui';
import type { Lesson, LessonPlayback } from '@/lib/types';

const VIDEO_STATUS_LABELS: Record<string, string> = {
  awaiting_upload: 'بانتظار الرفع',
  processing: 'جارٍ المعالجة',
  ready: 'جاهز',
  failed: 'فشل',
};

// ألوان شارات حالة الفيديو: رمادي بانتظار الرفع، كهرماني جارٍ المعالجة، أخضر جاهز، أحمر فشل
const VIDEO_STATUS_BADGE_STYLES: Record<string, string> = {
  awaiting_upload: 'border-[var(--line)] text-[var(--ink-muted)]',
  processing: 'border-[var(--gold-500)]/60 bg-[var(--gold-100)] text-[var(--gold-ink)]',
  ready: 'border-[var(--ok)]/60 text-[var(--ok)]',
  failed: 'border-[var(--bad)]/60 text-[var(--bad)]',
};

/**
 * نموذج إضافة درس بخطوة واحدة: العنوان والترتيب والفيديو (ملف أو رابط) معًا.
 * التسلسل: إنشاء الدرس ثم جلسة رفع الفيديو ثم رفع الملف مباشرة للمزود.
 * المدة لم تعد مطلوبة هنا؛ الخادم يحسبها تلقائيًا من الفيديو بعد المعالجة.
 */
function AddLessonForm({ courseId, onCreated }: { courseId: string; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [order, setOrder] = useState('');
  // صورة الدرس الجديد: رابط يدوي فقط هنا — الرفع الموقّع يحتاج معرّف الدرس بعد إنشائه
  const [imageUrl, setImageUrl] = useState('');
  const [videoMode, setVideoMode] = useState<'file' | 'url'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setTitle('');
    setOrder('');
    setFile(null);
    setSourceUrl('');
    setUploadPercent(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setMessage(null);
    setUploadPercent(null);
    try {
      // 1) إنشاء الدرس بدون مدة (تُشتق من الفيديو لاحقًا)
      const created = await api.post('/lessons', {
        courseId,
        title,
        order: Number(order),
        // صورة اختيارية — نرسلها فقط عند وجودها
        ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
      });
      const lessonId = created.data.data._id as string;

      // 2) ربط الفيديو إن وُجد: ملف يُرفع مباشرة، أو رابط يستورده المزود
      if (videoMode === 'file' && file) {
        const session = await api.post(`/lessons/${lessonId}/video-upload`, {
          mimeType: file.type,
        });
        const { upload } = session.data.data;
        if (upload.mode === 'direct') {
          // رابط الرفع الموقع خاص بالمزود: لا يُرسل إليه توكن الـ API
          await axios.put(upload.url, file, {
            headers: { 'Content-Type': file.type },
            onUploadProgress: (progressEvent) => {
              if (progressEvent.total) {
                setUploadPercent(Math.round((progressEvent.loaded * 100) / progressEvent.total));
              }
            },
          });
          setMessage('تم إنشاء الدرس ورفع الفيديو؛ جارٍ المعالجة من المزود.');
        } else {
          setMessage(
            `تم إنشاء الدرس، لكن مزود الفيديو الحالي يحتاج وضع رفع "${upload.mode}" غير مُفعّل في هذه النسخة من الواجهة بعد.`,
          );
        }
      } else if (videoMode === 'url' && sourceUrl.trim()) {
        await api.post(`/lessons/${lessonId}/video-upload`, { sourceUrl: sourceUrl.trim() });
        setMessage('تم إنشاء الدرس وإرسال الرابط؛ جارٍ استيراد الفيديو ومعالجته من المزود.');
      } else {
        setMessage('تم إنشاء الدرس. يمكنك إضافة الفيديو لاحقًا من بطاقة الدرس.');
      }

      resetForm();
      onCreated();
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSubmitting(false);
      setUploadPercent(null);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-[var(--ink-muted)]">عنوان الدرس</label>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-[var(--ink-muted)]">الترتيب</label>
          <input
            type="number"
            min={1}
            value={order}
            onChange={(event) => setOrder(event.target.value)}
            required
            className={`w-20 ${inputClass}`}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-[var(--ink-muted)]">الفيديو (اختياري)</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVideoMode('file')}
              className={`${ghostButtonClass} !px-3 !py-1 text-xs ${videoMode === 'file' ? 'border-[var(--heading)]' : ''}`}
            >
              ملف من الجهاز
            </button>
            <button
              type="button"
              onClick={() => setVideoMode('url')}
              className={`${ghostButtonClass} !px-3 !py-1 text-xs ${videoMode === 'url' ? 'border-[var(--heading)]' : ''}`}
            >
              رابط مباشر
            </button>
          </div>
        </div>
        {videoMode === 'file' ? (
          <input
            type="file"
            accept="video/*"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            disabled={isSubmitting}
            className="text-xs"
          />
        ) : (
          <input
            type="url"
            placeholder="https://..."
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            disabled={isSubmitting}
            className={`${inputClass} !py-1 text-xs`}
          />
        )}
        <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
          {isSubmitting ? '...جارٍ الإضافة' : '+ إضافة درس'}
        </button>
      </div>

      {/* صورة الدرس اختيارية: رابط يدوي فقط هنا — الرفع من الجهاز يتاح من زر «تعديل» بعد إنشاء الدرس */}
      <ImageField
        label="صورة الدرس (اختياري)"
        kind="lesson"
        value={imageUrl}
        onChange={setImageUrl}
        uploadDisabledHint="الرفع من الجهاز يتاح بعد إضافة الدرس"
      />

      {/* شريط تقدم رفع الملف يظهر أثناء الرفع فقط */}
      {uploadPercent !== null && (
        <div className="h-2 w-full overflow-hidden rounded bg-[var(--ink-muted)]/20">
          <div
            className="h-full bg-[var(--heading)] transition-all"
            style={{ width: `${uploadPercent}%` }}
          />
          <span className="text-xs">{uploadPercent}%</span>
        </div>
      )}

      {message && <p className="text-sm text-[var(--ink-muted)]">{message}</p>}
      {error && <p className="w-full text-sm text-[var(--bad)]">{error}</p>}
    </form>
  );
}

/**
 * لوحة رفع/استبدال فيديو درس موجود — تُفتح من زر «رفع/استبدال الفيديو» في صف إجراءات الكارت.
 * شارة الحالة وتحديثها وإشعار الطلاب انتقلوا لصف الرأس والإجراءات في LessonRow.
 */
function LessonVideoPanel({
  lesson,
  open,
  onUpdated,
}: {
  lesson: Lesson;
  open: boolean;
  onUpdated: () => void;
}) {
  const [mode, setMode] = useState<'file' | 'url' | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFilePicked(pickedFile: File) {
    setIsBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await api.post(`/lessons/${lesson._id}/video-upload`, { mimeType: pickedFile.type });
      const { upload } = response.data.data;

      if (upload.mode === 'direct') {
        await axios.put(upload.url, pickedFile, {
          headers: { 'Content-Type': pickedFile.type },
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              setUploadPercent(Math.round((progressEvent.loaded * 100) / progressEvent.total));
            }
          },
        });
        setMessage('تم رفع الفيديو، جارٍ المعالجة من المزود.');
        onUpdated();
      } else {
        setMessage(
          `مزود الفيديو الحالي يحتاج تكامل إضافي (وضع "${upload.mode}") غير مُفعّل في هذه النسخة من الواجهة بعد.`,
        );
      }
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsBusy(false);
      setUploadPercent(null);
    }
  }

  async function handleUrlImport(event: FormEvent) {
    event.preventDefault();
    setIsBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.post(`/lessons/${lesson._id}/video-upload`, { sourceUrl });
      setMessage('تم إرسال الرابط، جارٍ استيراد الفيديو ومعالجته من المزود.');
      setSourceUrl('');
      onUpdated();
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="flex flex-col gap-2 text-sm">
      {!mode ? (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setMode('file')} className={`${ghostButtonClass} !px-3 !py-1 text-xs`}>
            ملف من الجهاز
          </button>
          <button onClick={() => setMode('url')} className={`${ghostButtonClass} !px-3 !py-1 text-xs`}>
            استيراد من رابط
          </button>
        </div>
      ) : mode === 'file' ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={(event) => {
                const pickedFile = event.target.files?.[0];
                if (pickedFile) handleFilePicked(pickedFile);
              }}
              disabled={isBusy}
              className="text-xs"
            />
            <button onClick={() => setMode(null)} className="text-xs text-[var(--ink-muted)]">
              إلغاء
            </button>
          </div>
          {uploadPercent !== null && (
            <div className="h-2 w-full overflow-hidden rounded bg-[var(--ink-muted)]/20">
              <div
                className="h-full bg-[var(--heading)] transition-all"
                style={{ width: `${uploadPercent}%` }}
              />
              <span className="text-xs">{uploadPercent}%</span>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleUrlImport} className="flex items-center gap-2">
          <input
            type="url"
            placeholder="https://..."
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            required
            className={`${inputClass} !py-1 text-xs`}
          />
          <button type="submit" disabled={isBusy} className={`${primaryButtonClass} !px-3 !py-1 text-xs`}>
            إرسال
          </button>
          <button type="button" onClick={() => setMode(null)} className="text-xs text-[var(--ink-muted)]">
            إلغاء
          </button>
        </form>
      )}

      {message && <p className="text-[var(--ink-muted)]">{message}</p>}
      {error && <p className="text-[var(--bad)]">{error}</p>}
    </div>
  );
}

function LessonRow({ lesson, onChanged }: { lesson: Lesson; onChanged: () => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(lesson.title);
  const [order, setOrder] = useState(String(lesson.order));
  // صورة الدرس اختيارية: رابط يدوي أو رفع موقّع بعد حفظ التعديل
  const [imageUrl, setImageUrl] = useState(lesson.imageUrl ?? '');
  // حقل المدة في التعديل يدوي اختياري: الفراغ يعني الإبقاء على القيمة الحالية
  const [durationMinutes, setDurationMinutes] = useState(
    lesson.durationMinutes != null ? String(lesson.durationMinutes) : '',
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // لوحة «إضافة فيديو» في الكارت — تظهر فقط للدرس اللي لسه مفيهوش فيديو
  const [uploadOpen, setUploadOpen] = useState(false);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);

  // إشعار الطلاب بجاهزية الفيديو — الباك يرفض التكرار بـ 409 فنعلّمه كمُرسل
  const [isNotifying, setIsNotifying] = useState(false);
  const [notifiedAt, setNotifiedAt] = useState<string | null>(
    lesson.video?.studentsNotifiedAt ?? null,
  );

  // معاينة المدرس للفيديو الجاهز بنفس مشغل الطالب
  const [playback, setPlayback] = useState<LessonPlayback | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  async function saveEdits() {
    setIsSubmitting(true);
    setError(null);
    try {
      await api.patch(`/lessons/${lesson._id}`, {
        title,
        order: Number(order),
        imageUrl,
        // لا نرسل مدة فارغة حتى لا تفشل تحققات الحد الأدنى
        ...(durationMinutes.trim() ? { durationMinutes: Number(durationMinutes) } : {}),
      });
      setIsEditing(false);
      onChanged();
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteLesson() {
    setIsSubmitting(true);
    setError(null);
    try {
      await api.delete(`/lessons/${lesson._id}`);
      onChanged();
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
      setIsSubmitting(false);
    }
  }

  // تحديث حالة المعالجة من المزود عند الطلب من أيقونة ↻ بجانب الشارة
  async function refreshStatus() {
    setIsRefreshingStatus(true);
    setError(null);
    try {
      await api.post(`/lessons/${lesson._id}/video-status/refresh`);
      onChanged();
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsRefreshingStatus(false);
    }
  }

  async function notifyStudents() {
    setError(null);
    setIsNotifying(true);
    try {
      const response = await api.post(`/lessons/${lesson._id}/notify-video`);
      setNotifiedAt(response.data.data?.notifiedAt ?? new Date().toISOString());
    } catch (apiError) {
      const apiMessage = getApiErrorMessage(apiError).message;
      setError(apiMessage);
      // 409 "أُرسل من قبل" — نعلّم الزر كمُرسل حتى لا يتكرر الضغط
      if (apiMessage.includes('من قبل')) setNotifiedAt(new Date().toISOString());
    } finally {
      setIsNotifying(false);
    }
  }

  async function loadPreview() {
    setIsLoadingPreview(true);
    setError(null);
    try {
      const response = await api.get(`/lessons/${lesson._id}/playback-preview`);
      setPlayback(response.data.data.playback);
      setPreviewOpen(true);
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsLoadingPreview(false);
    }
  }

  const videoStatus = lesson.video?.status ?? null;
  // شارة الحالة: رمادي لم يُرفع، كهرماني جارٍ المعالجة، أخضر جاهز، أحمر فشل
  const statusLabel = videoStatus
    ? VIDEO_STATUS_LABELS[videoStatus] ?? videoStatus
    : 'لم يُرفع';
  const statusBadgeClass = videoStatus
    ? VIDEO_STATUS_BADGE_STYLES[videoStatus] ?? 'border-[var(--line)] text-[var(--ink-muted)]'
    : 'border-[var(--line)] text-[var(--ink-muted)]';

  return (
    <div className={cardClass}>
      {isEditing ? (
        <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <input value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass} />
          <input
            type="number"
            min={1}
            value={order}
            onChange={(event) => setOrder(event.target.value)}
            className={`w-20 ${inputClass}`}
          />
          <input
            type="number"
            min={1}
            max={1440}
            placeholder="المدة (دقيقة)"
            value={durationMinutes}
            onChange={(event) => setDurationMinutes(event.target.value)}
            className={`w-28 ${inputClass}`}
          />
          <button onClick={saveEdits} disabled={isSubmitting} className={`${primaryButtonClass} !px-3 !py-1 text-xs`}>
            حفظ
          </button>
          <button onClick={() => setIsEditing(false)} className="text-xs text-[var(--ink-muted)]">
            إلغاء
          </button>
        </div>
        {/* صورة الدرس: رابط يدوي أو رفع من الجهاز (موقّع بمعرّف الدرس الموجود) */}
        <ImageField
          label="صورة الدرس (اختياري)"
          kind="lesson"
          value={imageUrl}
          onChange={setImageUrl}
          lessonId={lesson._id}
        />
        {/* استبدال الفيديو من وضع التعديل: نفس لوحة الرفع الموقّع (ملف أو رابط) */}
        <div className="flex flex-col gap-1">
          <p className="text-xs text-[var(--ink-muted)]">استبدال الفيديو (اختياري)</p>
          <LessonVideoPanel lesson={lesson} open onUpdated={onChanged} />
        </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* صف الرأس: الصورة والعنوان والمدة في طرف، وشارة حالة الفيديو مع ↻ في الطرف الآخر */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              {lesson.imageUrl && (
                // صورة مصغّرة اختيارية للدرس — تظهر بجانب عنوانه
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lesson.imageUrl}
                  alt=""
                  className="h-12 w-20 rounded-lg border border-[var(--line)] object-cover"
                />
              )}
              <div>
                <p className="font-semibold">
                  {lesson.order}. {lesson.title}
                </p>
                {/* المدة تُعرض بعد حسابها من الفيديو فقط */}
                {lesson.durationMinutes != null && (
                  <p className="text-xs text-[var(--ink-muted)]">{lesson.durationMinutes} دقيقة</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className={`rounded-full border px-3 py-1 text-xs ${statusBadgeClass}`}>
                {statusLabel}
              </span>
              <button
                onClick={refreshStatus}
                disabled={isRefreshingStatus}
                title="تحديث الحالة"
                aria-label="تحديث حالة الفيديو"
                className="px-1 text-sm text-[var(--ink-muted)] hover:text-[var(--heading)] disabled:opacity-50"
              >
                ↻
              </button>
            </div>
          </div>

          {/* صف إجراءات واحد تحت خط فاصل: «إضافة فيديو» ذهبي يظهر فقط بلا فيديو + تعديل/معاينة/إشعار شبح بنفس المقاس + حذف أحمر بحدود — يلف على الموبايل.
              الرفع الأول متاح هنا وفي نموذج «إضافة درس» بالأعلى، والاستبدال من وضع «تعديل» */}
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3">
            {/* إضافة الفيديو الأولى من الكارت نفسه؛ بعد ما يتضاف يختفي الزر ويفضل الاستبدال من «تعديل» */}
            {!lesson.video && (
              <button
                onClick={() => setUploadOpen((current) => !current)}
                className={`${primaryButtonClass} !px-4 !py-1.5 text-sm`}
              >
                {uploadOpen ? 'إغلاق' : 'إضافة فيديو'}
              </button>
            )}
            <button
              onClick={() => setIsEditing(true)}
              className={`${ghostButtonClass} !px-4 !py-1.5 text-sm`}
            >
              تعديل
            </button>
            {videoStatus === 'ready' && (
              <button
                onClick={loadPreview}
                disabled={isLoadingPreview}
                className={`${ghostButtonClass} !px-4 !py-1.5 text-sm`}
              >
                {isLoadingPreview ? '...جارٍ تحميل المعاينة' : 'معاينة'}
              </button>
            )}
            {videoStatus === 'ready' &&
              (notifiedAt ? (
                <span className="text-xs text-[var(--ink-muted)]">تم إشعار الطلاب ✓</span>
              ) : (
                <button
                  onClick={notifyStudents}
                  disabled={isNotifying}
                  className={`${ghostButtonClass} !px-4 !py-1.5 text-sm`}
                >
                  {isNotifying ? '...جارٍ الإرسال' : 'إشعار الطلاب'}
                </button>
              ))}
            <button
              onClick={deleteLesson}
              disabled={isSubmitting}
              className="rounded-full border border-[var(--bad)]/60 px-4 py-1.5 text-sm font-semibold text-[var(--bad)] disabled:opacity-50"
            >
              حذف
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-sm text-[var(--bad)]">{error}</p>}

      <LessonVideoPanel lesson={lesson} open={uploadOpen} onUpdated={onChanged} />

      {/* مشغل المعاينة يظهر بعد فتحها فقط، والإغلاق يخفيه */}
      {previewOpen && playback && (
        <div className="mt-2 flex flex-col gap-1">
          <div className="aspect-video w-full overflow-hidden rounded bg-black">
            <LessonPlayer playback={playback} onPlaybackError={loadPreview} />
          </div>
          <button onClick={() => setPreviewOpen(false)} className="self-start text-xs text-[var(--ink-muted)]">
            إغلاق المعاينة
          </button>
        </div>
      )}
    </div>
  );
}

function LessonsContent({ courseId }: { courseId: string }) {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let isMounted = true;
    api
      .get('/lessons', { params: { courseId } })
      .then((response) => {
        if (isMounted) setLessons(response.data.data.lessons ?? response.data.data);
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

  return (
    <div className="flex flex-col gap-6">
      <div className={cardClass}>
        <h2 className="mb-3 font-heading font-bold text-[var(--heading)]">إضافة درس</h2>
        <AddLessonForm courseId={courseId} onCreated={refresh} />
      </div>

      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}

      {isLoading ? (
        // skeleton يحاكي كروت الدروس بدل نص التحميل العاري
        <SkeletonCardList count={2} />
      ) : lessons.length === 0 ? (
        <EmptyState
          icon="🎬"
          title="لا توجد دروس بعد"
          description="أضف أول درس من النموذج اللي فوق."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {lessons
            .slice()
            .sort((a, b) => a.order - b.order)
            .map((lesson) => (
              <LessonRow key={lesson._id} lesson={lesson} onChanged={refresh} />
            ))}
        </div>
      )}
    </div>
  );
}

export default function TeacherLessonsPage() {
  const params = useParams<{ courseId: string }>();

  return (
    <RequireRole role={['teacher', 'admin']}>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">دروس الكورس</h1>
          <Link href={`/teacher/courses/${params.courseId}`} className="text-sm text-[var(--heading)] underline">
            الرجوع لبيانات الكورس
          </Link>
        </div>
        <LessonsContent courseId={params.courseId} />
      </main>
    </RequireRole>
  );
}
