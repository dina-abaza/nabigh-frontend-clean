// سطر تقييم موحّد لكروت الكورس: «★ المتوسط (العدد)» عند وجود تقييمات، و«جديد» عندما لا توجد بعد
// يعتمد على التجميع المخزّن ratingSum/ratingsCount القادم من الباك — المتوسط = ratingSum / ratingsCount
// onImage: ألوان فاتحة تناسب الظهور فوق صورة خلفية الكارت
type Props = {
  ratingSum?: number;
  ratingsCount?: number;
  onImage?: boolean;
};

export default function CourseRating({ ratingSum, ratingsCount, onImage = false }: Props) {
  const muted = onImage ? 'text-white/75' : 'text-[var(--ink-muted)]';
  const star = onImage ? 'text-amber-400' : 'text-amber-500';
  const count = ratingsCount ?? 0;
  if (count <= 0) {
    // بلا تقييمات بعد: نظهر «جديد» بدل إخفاء السطر حتى لا يبدو الكارت ناقصًا
    return <p className={`mt-2 text-xs ${muted}`}>جديد</p>;
  }
  const average = Math.round(((ratingSum ?? 0) / count) * 10) / 10;
  return (
    <p className={`mt-2 text-xs ${star}`} dir="ltr">
      ★ {average}
      <span className={muted}> ({count})</span>
    </p>
  );
}
