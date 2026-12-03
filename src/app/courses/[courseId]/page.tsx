'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { cardClass, primaryButtonClass } from '@/lib/ui';
import { RatingsSection } from '@/components/RatingsSection';
import { Skeleton } from '@/components/Skeleton';
import { piastresToEgp } from '@/lib/money';
import type { Course, TeacherRef } from '@/lib/types';
import { Avatar } from '@/components/Avatar';

function teacherName(course: Course): string {
  return typeof course.teacherId === 'string' ? '' : course.teacherId.user.name;
}

// صورة المدرس الاختيارية من مرجع الكورس المعبأ (user.avatarUrl) — فارغة بدونها
function teacherAvatar(course: Course): string | null {
  return typeof course.teacherId === 'string' ? null : (course.teacherId.user.avatarUrl ?? null);
}

/**
 * تقييمات صفحة الكورس في سكشن واحد بتبويبين (الكورس / المدرس)
 * بدل كارتين مكدسين متشابهين — التبويب الفاضي لا يحتل مساحة الصفحة.
 */
function CourseRatings({ course }: { course: Course }) {
  const [tab, setTab] = useState<'course' | 'teacher'>('course');
  const teacher = typeof course.teacherId === 'string' ? null : (course.teacherId as TeacherRef);

  const tabClass = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-semibold ${
      active ? 'bg-[var(--chip-active)] text-white' : 'text-[var(--ink-muted)]'
    }`;

  return (
    <div className={`${cardClass} flex flex-col gap-3`}>
      <div className="flex gap-2 border-b border-[var(--line)] pb-3">
        <button onClick={() => setTab('course')} className={tabClass(tab === 'course')}>
          تقييمات الكورس
        </button>
        {teacher && (
          <button onClick={() => setTab('teacher')} className={tabClass(tab === 'teacher')}>
            تقييمات المدرس
          </button>
        )}
      </div>
      {tab === 'course' || !teacher ? (
        <RatingsSection bare targetType="course" targetId={course._id} title="تقييمات الكورس" showForm={false} />
      ) : (
        <RatingsSection
          bare
          targetType="teacher"
          targetId={teacher._id}
          title={`تقييمات المدرس (${teacherName(course)})`}
          showForm={false}
        />
      )}
    </div>
  );
}

export default function CourseDetailPage() {
  const params = useParams<{ courseId: string }>();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  // أسماء شارات المنهج (الدولة/المنهج/الصف/المادة) من الكتالوج العام بالمعرفات
  const [chips, setChips] = useState<string[]>([]);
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

  // جلب أسماء الكتالوج بعد تحميل الكورس — أي عنصر يفشل يُحذف من الشارات بصمت
  useEffect(() => {
    if (!course) return;
    let isMounted = true;
    const resources: Array<[string, string]> = [
      ['countries', course.countryId],
      ['curriculums', course.curriculumId],
      ['grades', course.gradeId],
      ['subjects', course.subjectId],
    ];
    Promise.all(
      resources.map(([resource, id]) =>
        api
          .get(`/catalog/${resource}/${id}`)
          .then((response) => response.data.data?.name?.ar as string | undefined)
          .catch(() => undefined)
      )
    ).then((names) => {
      if (isMounted) setChips(names.filter((name): name is string => Boolean(name)));
    });
    return () => {
      isMounted = false;
    };
  }, [course]);

  if (isLoading) {
    // skeleton يحاكي شكل الصفحة بدل نص «جارٍ التحميل» العاري
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-7 w-3/5" />
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-24 w-full rounded-xl" />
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
        {/* شارات المنهج: الدولة/المنهج/الصف/المادة — تظهر فقط بما نجح جلبه */}
        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-[var(--line)] px-3 py-1 text-xs text-[var(--ink-muted)]"
              >
                {chip}
              </span>
            ))}
          </div>
        )}
      </div>

      <p className="whitespace-pre-line text-[var(--ink)]">{course.description}</p>

      {/* كارت الاشتراك: عنوان واضح + السعر بخط أكبر + زر واحد بامتداد الكارت */}
      <div className={`${cardClass} flex flex-col gap-3`}>
        <h2 className="font-heading font-bold text-[var(--heading)]">اشترك في الكورس</h2>
        <p className="flex items-baseline gap-2">
          <span className="text-sm text-[var(--ink-muted)]">سعر الكورس الكامل</span>
          <span className="font-heading text-xl font-extrabold">{piastresToEgp(course.price)} ج.م</span>
        </p>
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

      {/* تقييم الكورس والمدرس في سكشن واحد بتبويبين — الكتابة للمشترك من «كورساتي» والباك يفرضها بـ403 */}
      <CourseRatings course={course} />
    </main>
  );
}
