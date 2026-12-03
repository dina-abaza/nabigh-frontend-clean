'use client';

// كارت كورس موحّد (الرئيسية وصفحة اكتشاف الكورسات):
// صورة الكورس خلفية كاملة للكارت مع تدرّج غامق من أسفل حتى يبقى النص مقروءًا،
// والمحتوى ثابت أسفل الكارت: العنوان، صورة المدرس واسمه، التقييم، والسعر.
// بلا صورة كورس يبقى الكارت بسطح الموقع المعتاد — والارتفاع موحّد في الحالتين.

import Link from 'next/link';
import { Avatar } from './Avatar';
import CourseRating from './CourseRating';
import { piastresToEgp } from '@/lib/money';
import type { Course } from '@/lib/types';

// بيانات المدرس المعبّأة من الباك (user: name + avatarUrl) أو null لو جاء المعرف نصًا
function teacherUser(course: Course) {
  return typeof course.teacherId === 'string' ? null : course.teacherId.user;
}

export default function CourseCard({ course }: { course: Course }) {
  const teacher = teacherUser(course);
  const hasImage = Boolean(course.imageUrl);
  return (
    <Link
      href={`/courses/${course._id}`}
      className="group relative block h-64 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]"
    >
      {hasImage && (
        <>
          {/* خلفية الكارت: صورة الكورس بتغطية كاملة مع تكبير خفيف عند الوقوف */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={course.imageUrl ?? ''}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {/* تدرّج غامق من أسفل لأعلى لقراءة النص فوق أي صورة */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/5" />
        </>
      )}
      <div className="relative flex h-full flex-col justify-end gap-0.5 p-4">
        <p className={`font-semibold ${hasImage ? 'text-white' : 'text-[var(--heading)]'}`}>
          {course.title}
        </p>
        {teacher && (
          <div className="mt-1 flex items-center gap-2">
            <Avatar name={teacher.name} src={teacher.avatarUrl} size={26} />
            <span className={`text-xs ${hasImage ? 'text-white/85' : 'text-[var(--ink-muted)]'}`}>
              {teacher.name}
            </span>
          </div>
        )}
        <CourseRating
          ratingSum={course.ratingSum}
          ratingsCount={course.ratingsCount}
          onImage={hasImage}
        />
        <p
          className={`mt-2 font-heading font-bold ${hasImage ? 'text-white' : 'text-[var(--heading)]'}`}
        >
          {piastresToEgp(course.price)} ج.م
        </p>
      </div>
    </Link>
  );
}
