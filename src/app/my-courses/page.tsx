'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import { StudentSidebar } from '@/components/StudentSidebar';
import { DashboardTopbar } from '@/components/DashboardTopbar';
import { RatingsSection } from '@/components/RatingsSection';
import CourseRating from '@/components/CourseRating';
import { cardClass, ghostButtonClass } from '@/lib/ui';
import { EmptyState } from '@/components/EmptyState';
import { SkeletonCardList } from '@/components/Skeleton';
import type { Subscription, SubscriptionStatus } from '@/lib/types';

const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'نشط',
  cancelled: 'ملغى',
  pending_payment: 'بانتظار الدفع',
};

function courseTitle(subscription: Subscription): string {
  return typeof subscription.courseId === 'string' ? subscription.courseId : subscription.courseId.title;
}

// صورة الكورس الاختيارية من مرجع الاشتراك — فارغة لو الكورس بلا صورة أو لم يُعبَّأ
function courseImageUrl(subscription: Subscription): string | null {
  return typeof subscription.courseId === 'string' ? null : (subscription.courseId.imageUrl ?? null);
}

// معرّف المدرس واسمه من مرجع الكورس المعبأ — الاسم يظهر في عنوان قسم تقييم المدرس
function teacherRef(subscription: Subscription): { id: string; name: string | null } | null {
  if (typeof subscription.courseId === 'string') return null;
  const teacher = subscription.courseId.teacherId;
  if (typeof teacher === 'string') return { id: teacher, name: null };
  return { id: teacher._id, name: teacher.user?.name ?? null };
}

// كارت اشتراك واحد: بيانات الكورس + زر الكورس + قسم التقييم القابل للطي للاشتراك النشط فقط.
// التقييم من هنا (وليس من صفحة الكورس العامة) حتى لا يقابل غير المشترك خطأ صلاحية.
function MyCourseCard({ subscription }: { subscription: Subscription }) {
  const [showRatings, setShowRatings] = useState(false);
  const isActive = subscription.status === 'active';
  const teacher = teacherRef(subscription);

  return (
    <div className={`${cardClass} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {courseImageUrl(subscription) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={courseImageUrl(subscription) ?? ''}
            alt=""
            className="h-14 w-24 flex-none rounded-lg border border-[var(--line)] object-cover"
          />
        )}
        <div className="min-w-0">
          <p className="truncate font-semibold text-[var(--ink)]">{courseTitle(subscription)}</p>
          <p className="text-sm text-[var(--ink-muted)]">{STATUS_LABELS[subscription.status]}</p>
          {/* متوسط تقييم الكورس من التجميع المخزّن، أو «جديد» عندما لا توجد تقييمات */}
          {typeof subscription.courseId !== 'string' && (
            <CourseRating
              ratingSum={subscription.courseId.ratingSum}
              ratingsCount={subscription.courseId.ratingsCount}
            />
          )}
        </div>
        {isActive && (
          <div className="flex flex-none items-center gap-2">
            <button
              onClick={() => setShowRatings((current) => !current)}
              className={`${ghostButtonClass} !py-1.5 text-sm`}
            >
              {showRatings ? 'إخفاء التقييم' : 'قيّمي الكورس والمدرس'}
            </button>
            <Link
              href={`/learn/${courseId(subscription)}`}
              className="rounded-full bg-[var(--gold-500)] px-4 py-1.5 text-sm font-bold text-[var(--on-gold)]"
            >
              ادخلي الكورس
            </Link>
          </div>
        )}
      </div>

      {/* نموذج التقييم للمشترك النشط فقط — الاشتراك غير النشط بلا تقييم */}
      {isActive && showRatings && (
        <>
          <RatingsSection
            targetType="course"
            targetId={courseId(subscription)}
            title="تقييم الكورس"
          />
          {teacher && (
            <RatingsSection
              targetType="teacher"
              targetId={teacher.id}
              title={teacher.name ? `تقييم المدرس (${teacher.name})` : 'تقييم المدرس'}
            />
          )}
        </>
      )}
    </div>
  );
}

function courseId(subscription: Subscription): string {
  return typeof subscription.courseId === 'string' ? subscription.courseId : subscription.courseId._id;
}

function MyCoursesContent() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    api
      .get('/subscriptions/mine', { params: { limit: 100 } })
      .then((response) => {
        if (isMounted) setSubscriptions(response.data.data.subscriptions);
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

  // skeleton يحاكي كروت الاشتراكات بدل نص التحميل العاري
  if (isLoading) return <SkeletonCardList count={3} />;
  if (error) return <p className="text-[var(--bad)]">{error}</p>;

  if (subscriptions.length === 0) {
    return (
      <EmptyState
        icon="🎓"
        title="مفيش كورسات مشترك فيها لسه"
        description="أول ما تشترك في كورس هيظهر هنا مع حالة اشتراكك."
        actionHref="/courses"
        actionLabel="تصفح الكورسات المتاحة"
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {subscriptions.map((subscription) => (
        <MyCourseCard key={subscription._id} subscription={subscription} />
      ))}
    </div>
  );
}

export default function MyCoursesPage() {
  return (
    <div className="flex flex-1">
      <StudentSidebar />
      <div className="flex flex-1 flex-col overflow-x-auto">
        <DashboardTopbar />
        <RequireRole role="student">
          <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
            <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">كورساتي</h1>
            <MyCoursesContent />
          </main>
        </RequireRole>
      </div>
    </div>
  );
}
