'use client';

// كارت كورس موحّد (الرئيسية وصفحة اكتشاف الكورسات):
// العنوان وصف المدرس أعلى الكارت، والتقييم والسعر أسفله.
// بصورة الكورس: خلفية كاملة مع تدرّج غامق يحفظ قراءة النص أعلى وأسفل.
// بلا صورة: تدرّج أنيق بألوان الموقع مع أول حرف من عنوان الكورس زخرفة كبيرة.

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
  // أول حرف من العنوان زخرفة للكارت بلا صورة
  const titleInitial = Array.from(course.title.trim())[0] ?? '؟';
  return (
    <Link
      href={`/courses/${course._id}`}
      className="group relative block h-64 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]"
    >
      {hasImage ? (
        <>
          {/* خلفية الكارت: صورة الكورس بتغطية كاملة مع تكبير خفيف عند الوقوف */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={course.imageUrl ?? ''}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {/* تدرّج غامق من الجهتين حتى يقرأ النص أعلى الكارت وأسفله فوق أي صورة */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/45" />
        </>
      ) : (
        <>
          {/* بلا صورة: تدرّج هادئ بذهبي الموقع مع حرف العنوان الأول زخرفة كبيرة باهتة */}
          <div className="absolute inset-0 bg-gradient-to-br from-[var(--gold-500)]/25 via-[var(--surface)] to-[var(--gold-500)]/5 transition-opacity duration-300 group-hover:from-[var(--gold-500)]/35" />
          <span
            aria-hidden="true"
            className="absolute -bottom-6 left-2 select-none font-heading text-[7rem] font-extrabold leading-none text-[var(--gold-500)]/15"
          >
            {titleInitial}
          </span>
        </>
      )}
      <div className="relative flex h-full flex-col justify-between p-4">
        {/* أعلى الكارت: العنوان ثم صف المدرس */}
        <div>
          <p className={`font-semibold ${hasImage ? 'text-white' : 'text-[var(--heading)]'}`}>
            {course.title}
          </p>
          {teacher && (
            <div className="mt-2 flex items-center gap-2">
              <Avatar name={teacher.name} src={teacher.avatarUrl} size={26} />
              <span className={`text-xs ${hasImage ? 'text-white/85' : 'text-[var(--ink-muted)]'}`}>
                {teacher.name}
              </span>
            </div>
          )}
        </div>
        {/* أسفل الكارت: التقييم ثم السعر */}
        <div>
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
      </div>
    </Link>
  );
}
