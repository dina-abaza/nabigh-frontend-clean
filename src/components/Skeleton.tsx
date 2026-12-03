/**
 * كتل تحميل وامضة (skeletons) تحاكي شكل المحتوى القادم
 * بدل نص «جارٍ التحميل» العاري في الصفحات الرئيسية.
 */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-[var(--line)]/50 ${className}`} />;
}

/** كارت skeleton بشكل القوائم الشائع في المنصة: سطر عنوان + أسطر نص. */
export function SkeletonCard({ lines = 2 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <Skeleton className="h-4 w-2/5" />
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} className="h-3 w-full" />
      ))}
    </div>
  );
}

/** عمود كروت skeleton بعدد قابل للضبط — حالة تحميل صفحات القوائم. */
export function SkeletonCardList({ count = 3, lines = 2 }: { count?: number; lines?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonCard key={index} lines={lines} />
      ))}
    </div>
  );
}
