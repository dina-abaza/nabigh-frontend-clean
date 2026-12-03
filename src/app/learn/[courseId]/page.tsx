'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import { Skeleton, SkeletonCardList } from '@/components/Skeleton';
import { cardClass } from '@/lib/ui';
import type { CourseLessonsResponse } from '@/lib/types';

function LearnCourseContent({ courseId }: { courseId: string }) {
  const [data, setData] = useState<CourseLessonsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    api
      .get(`/lessons/courses/${courseId}`)
      .then((response) => {
        if (isMounted) setData(response.data.data);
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
  }, [courseId]);

  // skeleton يحاكي محتوى صفحة التعلم بدل نص التحميل العاري
  if (isLoading) return <SkeletonCardList count={3} />;
  if (error || !data) return <p className="text-[var(--bad)]">{error ?? 'تعذر تحميل الكورس'}</p>;

  const { course, lessons, summary } = data;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">{course.title}</h1>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--line)]">
          <div
            className="h-full bg-[var(--gold-500)]"
            style={{ width: `${summary.completionPercent}%` }}
          />
        </div>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {summary.completedLessons} من {summary.totalLessons} دروس مكتملة ({summary.completionPercent}%)
        </p>
      </div>

      <div className="flex flex-col gap-2">
        {lessons.map((lesson) => (
          <div
            key={lesson._id}
            className={`${cardClass} flex flex-wrap items-center justify-between gap-3 ${!lesson.unlocked ? 'opacity-60' : ''}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              {lesson.imageUrl ? (
                // صورة الدرس الاختيارية بدل رقم الترتيب عند وجودها
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lesson.imageUrl}
                  alt=""
                  className="h-10 w-16 flex-none rounded-lg border border-[var(--line)] object-cover"
                />
              ) : (
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full border border-[var(--line)] text-sm font-bold">
                {lesson.order}
              </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-semibold">{lesson.title}</p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {/* المدة تظهر بعد جاهزية الفيديو وحسابها على الخادم */}
                  {lesson.durationMinutes != null && `${lesson.durationMinutes} دقيقة`}
                  {lesson.completed && ' · مكتمل ✓'}
                </p>
              </div>
            </div>
            {lesson.unlocked ? (
              <Link
                href={`/learn/${courseId}/lessons/${lesson._id}`}
                className="flex-none rounded-full bg-[var(--gold-500)] px-4 py-1.5 text-sm font-bold text-[var(--on-gold)]"
              >
                {lesson.completed ? 'مشاهدة تانية' : 'ابدئي الدرس'}
              </Link>
            ) : (
              <span className="flex-none text-xs text-[var(--ink-muted)]">🔒 مقفول</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LearnCoursePage() {
  const params = useParams<{ courseId: string }>();
  return (
    <RequireRole role="student">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <LearnCourseContent courseId={params.courseId} />
      </main>
    </RequireRole>
  );
}
