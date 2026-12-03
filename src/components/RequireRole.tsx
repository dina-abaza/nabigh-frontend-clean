'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth, type UserRole } from '@/context/AuthContext';
import { Skeleton, SkeletonCardList } from '@/components/Skeleton';

export function RequireRole({
  role,
  children,
}: {
  role: UserRole | UserRole[];
  children: ReactNode;
}) {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const allowedRoles = Array.isArray(role) ? role : [role];

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    // skeleton لكامل الصفحة أثناء فحص الجلسة بدل نص التحميل العاري
    return (
      <main className="flex-1 p-4 sm:p-8">
        <div className="mx-auto max-w-3xl space-y-4">
          <Skeleton className="h-8 w-1/3" />
          <SkeletonCardList count={3} />
        </div>
      </main>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <p className="text-[var(--bad)]">هذه الصفحة غير متاحة لدورك الحالي.</p>
      </main>
    );
  }

  return <>{children}</>;
}
