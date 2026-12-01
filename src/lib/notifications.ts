// طبقة الاتصال بمسارات الإشعارات في الباك اند.
// كل المسارات محمية بـJWT والسيرفر بيرجع إشعارات صاحب التوكن بس،
// فالفرونت عمره ما بيبعت userId ولا بيطلب إشعارات حد تاني.

import { api } from '@/lib/api';
import type { AppNotification, NotificationsResult } from '@/lib/types';

export interface NotificationsQuery {
  page?: number;
  limit?: number;
  unread?: boolean;
}

// GET /notifications — الأحدث الأول، والـlimit الأقصى 100 (السيرفر بيرفض أكتر)
export async function fetchNotifications(query: NotificationsQuery = {}): Promise<NotificationsResult> {
  const response = await api.get('/notifications', {
    params: {
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      // بنبعت unread=true بس لما نحتاجه، عشان السيرفر بيرجّع الكل افتراضيًا
      ...(query.unread ? { unread: true } : {}),
    },
  });
  return response.data.data as NotificationsResult;
}

// GET /notifications/unread-count — الرقم اللي بيظهر على جرس الإشعارات
export async function fetchUnreadCount(): Promise<number> {
  const response = await api.get('/notifications/unread-count');
  return (response.data.data as { count: number }).count;
}

// PATCH /notifications/:id/read — السيرفر بيرفض (404) إشعار مش بتاع المستخدم
export async function markNotificationRead(notificationId: string): Promise<AppNotification> {
  const response = await api.patch(`/notifications/${notificationId}/read`);
  return response.data.data as AppNotification;
}

// PATCH /notifications/read-all — بيرجع عدد الإشعارات اللي اتغيرت
export async function markAllNotificationsRead(): Promise<number> {
  const response = await api.patch('/notifications/read-all');
  return (response.data.data as { updated: number }).updated;
}
