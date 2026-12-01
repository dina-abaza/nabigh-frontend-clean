// اتصال Socket.IO بالإشعارات اللحظية.
// قواعد مهمة:
// - التوكن بيتبعت في handshake.auth مش في رابط الاتصال، عشان مايتسجلش في لوجات البروكسي.
// - الاتصال بيروح لنفس أصل الـAPI (نفس البورت ونفس مسار /socket.io الافتراضي)،
//   فمفيش حاجة تظبطها غير NEXT_PUBLIC_API_BASE_URL.

import { io, type Socket } from 'socket.io-client';

// اسم الحدث اللي بيبعته السيرفر مع كل إشعار جديد
export const NOTIFICATION_EVENT = 'notification:new';

// رسالة السيرفر لما التوكن يبقى غلط أو الحساب موقوف
export const AUTH_ERROR_MESSAGE = 'Authentication required';

// بنستخرج الأصل من متغير الـAPI
// مثال: https://api.example.com/api/v1 → https://api.example.com
export function getApiOrigin(): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) return null;
  try {
    return new URL(baseUrl).origin;
  } catch {
    return null;
  }
}

// بيعمل سوكيت متصل (autoConnect) أو بيرجع null لو مفيش أصل متاح
export function createNotificationSocket(token: string): Socket | null {
  const origin = getApiOrigin();
  if (!origin || !token) return null;

  return io(origin, {
    auth: { token },
    // websocket الأول وpolling كاحتياطي لو الشبكة أو بروكسي بيمنع الـupgrade
    transports: ['websocket', 'polling'],
    // إعادة اتصال تلقائية: محاولات بلا حد، تأخير من ثانية لـ15 ثانية مع عشوائية
    // (العشوائية بتمنع كل التابات تحاول في نفس اللحظة)
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15000,
    randomizationFactor: 0.5,
    timeout: 10000,
  });
}
