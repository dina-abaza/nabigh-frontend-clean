'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { cardClass, primaryButtonClass } from '@/lib/ui';
import { RatingsSection } from '@/components/RatingsSection';
import { piastresToEgp } from '@/lib/money';
import type { Course } from '@/lib/types';
import { Avatar } from '@/components/Avatar';

function teacherName(course: Course): string {
  return typeof course.teacherId === 'string' ? '' : course.teacherId.user.name;
}

// صورة المدرس الاختيارية من مرجع الكورس المعبأ (user.avatarUrl) — فارغة بدونها
function teacherAvatar(course: Course): string | null {
  return typeof course.teacherId === 'string' ? null : (course.teacherId.user.avatarUrl ?? null);
}

export default function CourseDetailPage() {
  const params = useParams<{ courseId: string }>();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    api
      .get(`/courses/${params.courseId}`)
      .then((response) => {
        if (isMounted) setCourse(response.data.data);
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
  }, [params.courseId]);

  if (isLoading) {
    return (
      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <p className="text-[var(--ink-muted)]">...جارٍ التحميل</p>
      </main>
    );
  }

  if (error || !course) {
    return (
      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <p className="text-[var(--bad)]">{error ?? 'هذا الكورس غير متاح'}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <div>
        {course.imageUrl && (
          // صورة الكورس الاختيارية أعلى الصفحة
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={course.imageUrl}
            alt=""
            className="mb-4 max-h-64 w-full rounded-2xl border border-[var(--line)] object-cover"
          />
        )}
        <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">{course.title}</h1>
        {teacherName(course) && (
          <p className="mt-1 flex items-center gap-2 text-sm text-[var(--ink-muted)]">
            <Avatar name={teacherName(course)} src={teacherAvatar(course)} size={24} />
            {teacherName(course)}
          </p>
        )}
        {(course.ratingsCount ?? 0) > 0 && (
          <p className="mt-1 text-sm text-amber-500" dir="ltr">
            ★ {Math.round(((course.ratingSum ?? 0) / (course.ratingsCount ?? 1)) * 10) / 10}
            <span className="text-[var(--ink-muted)]"> ({course.ratingsCount} تقييم)</span>
          </p>
        )}
      </div>

      <p className="whitespace-pre-line text-[var(--ink)]">{course.description}</p>

      <div className={cardClass}>
        <p className="mb-3 font-heading text-xl font-extrabold">{piastresToEgp(course.price)} ج.م</p>
        {isAuthLoading ? null : !user ? (
          <Link href="/login" className={`${primaryButtonClass} block w-full text-center`}>
            سجلي الدخول للاشتراك
          </Link>
        ) : user.role === 'student' ? (
          <Link href={`/checkout/${course._id}`} className={`${primaryButtonClass} block w-full text-center`}>
            اشترك في الكورس
          </Link>
        ) : (
          <button className={`${primaryButtonClass} w-full`} disabled title="الاشتراك متاح لحساب الطالب فقط">
            اشترك في الكورس
          </button>
        )}
      </div>

      {/* تقييم الكورس — الكتابة للمشترك النشط فقط والباك يفرضها بـ403 */}
      <RatingsSection targetType="course" targetId={course._id} title="تقييمات الكورس" showForm={false} />
      {/* تقييم المدرس — يظهر لما يكون المدرس معبّأ populated في رد الكورس */}
      {typeof course.teacherId !== 'string' && (
        <RatingsSection
          targetType="teacher"
          targetId={course.teacherId._id}
          title={`تقييمات المدرس (${teacherName(course)})`}
          showForm={false}
        />
      )}
    </main>
  );
}
