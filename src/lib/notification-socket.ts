// اتصال Socket.IO بالإشعارات اللحظية.
// قواعد مهمة:
// - التوكن بيتبعت في handshake.auth مش في رابط الاتصال، عشان مايتسجلش في لوجات البروكسي.
// - الاتصال بيروح لنفس أصل الـAPI (نفس البورت ونفس مسار /socket.io الافتراضي)،
//   فمفيش حاجة تظبطها غير NEXT_PUBLIC_API_BASE_URL.

import { io, type Socket } from 'socket.io-client';
import type { LiveSession } from './types';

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

// اسم حدث تحديث الحصص اللايف اللي بيبعته السيرفر للمشتركين النشطين في الكورس
export const LIVE_SESSION_UPSERT_EVENT = 'live-session:upsert';

// شكل الحصة اللي بيوصل بيها الحدث (نفس كائن الحصة العام من الـAPI —
// هوا نوع LiveSession بالظبط، بس من غير isBooked لأنها بتتحسب لكل طالب في القايمة)
export type LiveSessionUpsertPayload = Omit<LiveSession, 'isBooked'>;

// سجل المستمعين المحليين: بنفصلهم عن الـsocket نفسه عشان الصفحات تشترك وتلغي
// اشتراكها بحرية من غير ما تلعب في listeners السوكيت المشترك
const upsertListeners = new Set<(session: LiveSessionUpsertPayload) => void>();
const reconnectListeners = new Set<() => void>();

// اشتراك في تحديثات الحصص — بيرجع دالة إلغاء الاشتراك
export function onLiveSessionUpsert(
  callback: (session: LiveSessionUpsertPayload) => void
): () => void {
  upsertListeners.add(callback);
  return () => upsertListeners.delete(callback);
}

// اشتراك في حدث عودة الاتصال بعد انقطاع — الصفحة تجيب البيانات مرة واحدة
// لتعويض الأحداث اللي فاتت أثناء الانقطاع
export function onSocketReconnect(callback: () => void): () => void {
  reconnectListeners.add(callback);
  return () => reconnectListeners.delete(callback);
}

// بيربط أحداث الحصص على سوكيت الإشعارات المشترك — يُستدعى مرة واحدة عند إنشاء الاتصال
export function attachLiveSessionEvents(socket: Socket): void {
  socket.on(LIVE_SESSION_UPSERT_EVENT, (session: LiveSessionUpsertPayload) => {
    upsertListeners.forEach((callback) => callback(session));
  });

  // أول اتصال مش إعادة اتصال — بنستنى disconnect حقيقي قبل ما نعتبر أي connect تاني "عودة"
  let disconnected = false;
  socket.on('disconnect', () => {
    disconnected = true;
  });
  socket.on('connect', () => {
    if (!disconnected) return;
    disconnected = false;
    reconnectListeners.forEach((callback) => callback());
  });
}
