'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth, type AuthUser } from '@/context/AuthContext';
import { Skeleton, SkeletonCardList } from '@/components/Skeleton';
import { getApiErrorMessage, type ApiErrorDetail } from '@/lib/api';
import { cardClass, inputClass, primaryButtonClass } from '@/lib/ui';
import { DashboardSidebar } from '@/components/DashboardSidebar';
import { StudentSidebar } from '@/components/StudentSidebar';
import { DashboardTopbar } from '@/components/DashboardTopbar';
import { ImageField } from '@/components/ImageField';
import { Avatar } from '@/components/Avatar';
import { ADMIN_NAV_ITEMS, TEACHER_NAV_ITEMS } from '@/lib/nav';

const ROLE_LABELS: Record<string, string> = {
  student: 'طالب',
  teacher: 'مدرس',
  admin: 'مدير',
};

function ProfileForm({ user }: { user: AuthUser }) {
  const { updateProfile } = useAuth();
  const [name, setName] = useState(user.name);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ApiErrorDetail[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fieldError = (field: string) =>
    fieldErrors.find((detail) => detail.field === field)?.message;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors([]);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      await updateProfile({ name, avatarUrl });
      setSuccessMessage('تم حفظ التعديلات');
    } catch (error) {
      const { message, details } = getApiErrorMessage(error);
      setFormError(message);
      setFieldErrors(details);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <dl className={`flex flex-col gap-3 ${cardClass}`}>
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
          <dt className="flex-none text-[var(--ink-muted)]">البريد الإلكتروني</dt>
          {/* الإيميل LTR داخل واجهة عربية: اتجاه يسار + كسر عند الحاجة فقط حتى لا يتشقق منتصف الكلمة */}
          <dd dir="ltr" className="min-w-0 text-left [overflow-wrap:anywhere]">{user.email}</dd>
        </div>
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
          <dt className="flex-none text-[var(--ink-muted)]">الدور</dt>
          <dd>{ROLE_LABELS[user.role] ?? user.role}</dd>
        </div>
      </dl>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* معاينة حية لشكل الصورة الشخصية كما ستظهر للآخرين (أو حرف الاسم بدونها) */}
        <div className="flex items-center gap-3">
          <Avatar name={name} src={avatarUrl || null} size={56} />
          <p className="text-sm text-[var(--ink-muted)]">هكذا تظهر صورتك للآخرين</p>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="name" className="text-sm text-[var(--ink-muted)]">الاسم</label>
          <input
            id="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={100}
            className={inputClass}
          />
          {fieldError('name') && <p className="text-sm text-[var(--bad)]">{fieldError('name')}</p>}
        </div>

        <ImageField
          label="الصورة الشخصية (اختياري)"
          kind="avatar"
          value={avatarUrl}
          onChange={setAvatarUrl}
        />
        {fieldError('avatarUrl') && (
          <p className="text-sm text-[var(--bad)]">{fieldError('avatarUrl')}</p>
        )}

        {formError && <p className="text-sm text-[var(--bad)]">{formError}</p>}
        {successMessage && <p className="text-sm font-semibold text-[var(--ok)]">{successMessage}</p>}

        <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
          {isSubmitting ? '...جارٍ الحفظ' : 'حفظ التعديلات'}
        </button>
      </form>
    </>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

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

  const content = (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-4 sm:p-8">
      <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">ملفي الشخصي</h1>
      <ProfileForm key={user.id} user={user} />
    </main>
  );

  if (user.role === 'admin') {
    return (
      <div className="flex flex-1">
        <DashboardSidebar items={ADMIN_NAV_ITEMS} />
        <div className="flex flex-1 flex-col overflow-x-auto">
          <DashboardTopbar />
          {content}
        </div>
      </div>
    );
  }

  if (user.role === 'teacher') {
    return (
      <div className="flex flex-1">
        <DashboardSidebar items={TEACHER_NAV_ITEMS} />
        <div className="flex flex-1 flex-col overflow-x-auto">
          <DashboardTopbar />
          {content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1">
      <StudentSidebar />
      <div className="flex flex-1 flex-col overflow-x-auto">
        <DashboardTopbar />
        {content}
      </div>
    </div>
  );
}
