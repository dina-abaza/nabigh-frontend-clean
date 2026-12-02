// أدوات مشتركة لشاشات الحصص اللايف (مدرس + طالب).
// كل الأوقات بتيجي من الباك اند ISO بتوقيت UTC، وبنحوّلها هنا لتوقيت جهاز المستخدم وقت العرض بس.

import type { LiveSessionStatus } from '@/lib/types';

// أسماء الحالات بالعربي
export const SESSION_STATUS_LABELS: Record<LiveSessionStatus, string> = {
  scheduled: 'قادمة',
  live: 'مباشرة الآن',
  ended: 'انتهت',
  cancelled: 'ملغاة',
};

// تنسيق موعد الحصة: "الجمعة 5 ديسمبر، 8:00 م"
export function formatSessionTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

// قيمة حقل datetime-local (توقيت الجهاز، من غير منطقة زمنية) → ISO UTC يقبله الباك اند
export function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}

// ISO UTC من الباك اند → قيمة حقل datetime-local بتوقيت الجهاز (لتعبئة الموعد من التقويم)
export function isoToLocalInput(isoDate: string): string {
  const date = new Date(isoDate);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// أقرب وقت مقترح للحصة: بعد ساعة من دلوقتي مقرّب لأقرب ربع ساعة، بصيغة datetime-local
export function defaultStartInput(): string {
  const slot = 15 * 60 * 1000;
  const date = new Date(Math.ceil((Date.now() + 60 * 60 * 1000) / slot) * slot);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// هل زر "دخول" يشتغل؟ من joinWindowMinutes قبل البدء لحد نهاية الحصة (نفس فحص الباك اند).
// الفحص هنا للراحة بس؛ الباك اند هو اللي بيقرر فعليًا ويرفض لو الوقت غلط.
export function canJoinNow(
  session: { startsAt: string; endsAt: string; status: LiveSessionStatus; joinWindowMinutes: number },
  now: number = Date.now()
): boolean {
  if (session.status === 'cancelled' || session.status === 'ended') return false;
  const opensAt = new Date(session.startsAt).getTime() - session.joinWindowMinutes * 60 * 1000;
  return now >= opensAt && now <= new Date(session.endsAt).getTime();
}
