// تنسيق الوقت النسبي بالعربي (من غير مكتبات خارجية).
// القيم مقصودة بسيطة وواضحة، وبعد أسبوع بنعرض التاريخ نفسه.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  const diff = Date.now() - date.getTime();
  if (diff < 0) return 'دلوقتي';
  if (diff < MINUTE) return 'دلوقتي';
  if (diff < HOUR) {
    const minutes = Math.floor(diff / MINUTE);
    return minutes === 1 ? 'من دقيقة' : `من ${minutes} دقيقة`;
  }
  if (diff < DAY) {
    const hours = Math.floor(diff / HOUR);
    return hours === 1 ? 'من ساعة' : `من ${hours} ساعات`;
  }
  if (diff < 2 * DAY) return 'امبارح';
  if (diff < 7 * DAY) {
    const days = Math.floor(diff / DAY);
    return `من ${days} أيام`;
  }
  return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' }).format(date);
}
