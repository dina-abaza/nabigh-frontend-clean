import Link from 'next/link';
import { cardClass, primaryButtonClass } from '@/lib/ui';

/**
 * مكوّن الحالة الفارغة الموحّد: أيقونة + عنوان + سطر توضيحي + زر إجراء اختياري.
 * يحل محل أسطر «لا يوجد ... بعد» العارية في الصفحات (مستحقاتي، مدفوعاتي، كورساتي، الدروس).
 * bare=true يعرضه بلا كارت عندما يكون داخل كارت أو جدول موجود بالفعل.
 */
export function EmptyState({
  icon,
  title,
  description,
  actionHref,
  actionLabel,
  bare = false,
}: {
  icon: string;
  title: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
  bare?: boolean;
}) {
  const body = (
    <>
      <span aria-hidden="true" className="text-3xl">
        {icon}
      </span>
      <p className="font-heading font-bold text-[var(--heading)]">{title}</p>
      {description && <p className="text-sm text-[var(--ink-muted)]">{description}</p>}
      {actionHref && actionLabel && (
        <Link href={actionHref} className={`${primaryButtonClass} !px-5 !py-1.5 text-sm`}>
          {actionLabel}
        </Link>
      )}
    </>
  );

  if (bare) {
    return <div className="flex flex-col items-center gap-3 py-8 text-center">{body}</div>;
  }

  return <div className={`${cardClass} flex flex-col items-center gap-3 py-10 text-center`}>{body}</div>;
}
