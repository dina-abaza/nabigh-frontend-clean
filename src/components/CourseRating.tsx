// سطر تقييم موحّد لكروت الكورس: «★ المتوسط (العدد)» عند وجود تقييمات، و«جديد» عندما لا توجد بعد
// يعتمد على التجميع المخزّن ratingSum/ratingsCount القادم من الباك — المتوسط = ratingSum / ratingsCount
type Props = {
  ratingSum?: number;
  ratingsCount?: number;
};

export default function CourseRating({ ratingSum, ratingsCount }: Props) {
  const count = ratingsCount ?? 0;
  if (count <= 0) {
    // بلا تقييمات بعد: نظهر «جديد» بدل إخفاء السطر حتى لا يبدو الكارت ناقصًا
    return <p className="mt-2 text-xs text-[var(--ink-muted)]">جديد</p>;
  }
  const average = Math.round(((ratingSum ?? 0) / count) * 10) / 10;
  return (
    <p className="mt-2 text-xs text-amber-500" dir="ltr">
      ★ {average}
      <span className="text-[var(--ink-muted)]"> ({count})</span>
    </p>
  );
}
