'use client';

// قسم التقييمات المشترك لكورس أو مدرس: متوسط + قائمة + نموذج تقييم الطالب.
// القراءة متاحة لأي مستخدم مسجل؛ الكتابة للطالب فقط والباك هو اللي بيفرض الأهلية
// (اشتراك نشط في الكورس، أو في أي كورس للمدرس) ويرجع 403 لو مش مستحق.

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { cardClass, inputClass, primaryButtonClass } from '@/lib/ui';
import { Avatar } from '@/components/Avatar';
import type { MyRating, RatingsList } from '@/lib/types';

// نجوم العرض — ★ ممتلئة و☆ فاضية
function Stars({ value }: { value: number }) {
  return (
    <span dir="ltr" className="text-amber-500" aria-label={`${value} من 5`}>
      {'★'.repeat(Math.round(value))}{'☆'.repeat(5 - Math.round(value))}
    </span>
  );
}

export function RatingsSection({
  targetType,
  targetId,
  title,
  showForm = true,
  bare = false,
}: {
  targetType: 'course' | 'teacher';
  targetId: string;
  title: string;
  // false في صفحة الكورس العامة: عرض المتوسط والقائمة فقط — الكتابة للمشترك من «كورساتي»
  showForm?: boolean;
  // true يعرض المحتوى بلا كارت خارجي — للدمج داخل حاوية موحدة (تبويبات صفحة الكورس)
  bare?: boolean;
}) {
  const { user } = useAuth();
  // نموذج الكتابة يظهر فقط للطالب وحيث يُسمح به (صفحة «كورساتي»)
  const canWrite = showForm && user?.role === 'student';
  const [list, setList] = useState<RatingsList | null>(null);
  // تقييم الطالب الحالي لو موجود (من GET /ratings/mine)
  const [mine, setMine] = useState<MyRating | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  // قائمة التقييمات + المتوسط
  useEffect(() => {
    let isMounted = true;
    api
      .get(`/ratings/${targetType}/${targetId}`, { params: { limit: 10 } })
      .then((response) => {
        if (isMounted) setList(response.data.data);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [targetType, targetId, reloadKey]);

  // تقييمي السابق لنفس الهدف — نملأ النموذج بيه للتعديل (لا طلب حيث لا نموذج)
  useEffect(() => {
    if (!canWrite) return;
    let isMounted = true;
    api
      .get('/ratings/mine')
      .then((response) => {
        if (!isMounted) return;
        const existing = (response.data.data.ratings as MyRating[]).find((rating) =>
          targetType === 'course' ? rating.courseId === targetId : rating.teacherId === targetId
        );
        if (existing) {
          setMine(existing);
          setStars(existing.stars);
          setComment(existing.comment ?? '');
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [canWrite, targetType, targetId, reloadKey]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!stars) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await api.put(`/ratings/${targetType}/${targetId}`, { stars, comment });
      refresh();
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete() {
    setIsSubmitting(true);
    setError(null);
    try {
      await api.delete(`/ratings/${targetType}/${targetId}`);
      setMine(null);
      setStars(0);
      setComment('');
      refresh();
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className={bare ? 'flex flex-col gap-3' : `${cardClass} flex flex-col gap-3`}>
      {/* في الوضع bare يكفي تبويب الحاوية عن العنوان، ويظهر المتوسط فقط عند وجود تقييمات */}
      {(!bare || (list && list.count > 0)) && (
        <div className="flex items-center justify-between">
          {!bare && <h2 className="font-heading font-bold text-[var(--heading)]">{title}</h2>}
          {list && list.count > 0 && (
            <span className="flex items-center gap-1 text-sm text-[var(--ink-muted)]">
              <Stars value={list.average} />
              {list.average} ({list.count})
            </span>
          )}
        </div>
      )}

      {canWrite && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 border-b border-[var(--line)] pb-3">
          <div className="flex items-center gap-1" dir="ltr">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setStars(value)}
                className={`text-2xl ${value <= stars ? 'text-amber-500' : 'text-[var(--line)]'}`}
                aria-label={`${value} نجوم`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={500}
            rows={2}
            placeholder="تعليقك (اختياري)"
            className={inputClass}
          />
          <div className="flex items-center gap-2">
            <button type="submit" disabled={isSubmitting || !stars} className={`${primaryButtonClass} !py-1.5 text-sm`}>
              {isSubmitting ? '...جارٍ الإرسال' : mine ? 'عدّل تقييمك' : 'أرسل تقييمك'}
            </button>
            {mine && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={isSubmitting}
                className="text-xs text-[var(--bad)] underline"
              >
                احذف تقييمك
              </button>
            )}
          </div>
          {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
        </form>
      )}

      {list && list.ratings.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {list.ratings.map((rating) => (
            <li key={rating.id} className="text-sm">
              <span className="flex items-center gap-2">
                <Avatar name={rating.studentName} size={22} />
                <span className="font-semibold text-[var(--heading)]">{rating.studentName}</span>
                <Stars value={rating.stars} />
              </span>
              {rating.comment && <p className="mt-0.5 text-[var(--ink)]">{rating.comment}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--ink-muted)]">مفيش تقييمات لسه</p>
      )}
    </section>
  );
}
