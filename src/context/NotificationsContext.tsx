'use client';

// مزوّد الإشعارات: مصدر واحد للحالة على مستوى التطبيق كله.
// مسؤول عن: تحميل أحدث الإشعارات + عداد غير المقروء، الاتصال اللحظي عبر Socket.IO،
// تشغيل صوت الإشعار، وتعليم الإشعارات كمقروءة.
// الجرس وصفحة /notifications بيقروا من هنا، فمفيش أكتر من اتصال واحد
// ولا أكتر من نسخة من العداد.
//
// قرارات تصميم:
// - الحالة مربوطة بصاحبها: أي تغيير في المستخدم معناه إن البيانات القديمة
//   مش بتاعت الحساب الحالي، فبنعتبرها فاضية من غير setState جوه effect.
// - قائمة الجرس متسقّفة عند MAX_LATEST عنصر عشان الذاكرة وإعادة الرسم.
// - أي حدث من غير _id (زي أحداث غرفة الأدمن) بيسبب مزامنة مؤجلة (debounce)
//   بدل ما نحقن عنصر ناقص في القائمة.
// - القيمة اللي بنوزعها على الكومبوننتس memoized، والأكشنز كلها useCallback.
//
// قرارات أمان:
// - التوكن بيتقرأ من AuthContext بس (مصدر واحد) وبيتبعت في handshake.auth
//   مش في رابط الاتصال.
// - عند الخروج أو تغيير المستخدم بنقفل السوكيت ونفضّي الحالة، عشان مايفضلش
//   حد شايف إشعارات المستخدم على جهاز مشترك.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { getApiErrorMessage } from '@/lib/api';
import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/notifications';
import {
  AUTH_ERROR_MESSAGE,
  NOTIFICATION_EVENT,
  attachLiveSessionEvents,
  createNotificationSocket,
  getApiOrigin,
} from '@/lib/notification-socket';
import {
  getNotificationSoundMuted,
  getNotificationSoundMutedServerSnapshot,
  listenForFirstInteraction,
  playNotificationSound,
  setNotificationSoundMuted,
  subscribeNotificationSoundMuted,
} from '@/lib/notification-sound';
import { useAuth } from '@/context/AuthContext';
import type { AppNotification } from '@/lib/types';

// أقصى عدد إشعارات بنحتفظ بيه للجرس
const MAX_LATEST = 20;
// تجميع طلبات المزامنة المتتالية في طلب واحد
const SYNC_DEBOUNCE_MS = 500;

export type NotificationsStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'auth-error'
  | 'offline';

type NotificationListener = (notification: AppNotification) => void;

interface NotificationsContextValue {
  // أحدث الإشعارات (الأحدث الأول) — بتستخدمها قائمة الجرس
  latest: AppNotification[];
  unreadCount: number;
  status: NotificationsStatus;
  isLoading: boolean;
  error: string | null;
  // اختيار كتم الصوت (محفوظ في localStorage)
  isMuted: boolean;
  refresh: () => Promise<void>;
  markRead: (notification: AppNotification) => Promise<void>;
  markAllRead: () => Promise<void>;
  toggleMuted: () => void;
  // الاشتراك في الإشعارات الجديدة — صفحة /notifications بتستخدمه عشان تضيف
  // الإشعار الجديد للقائمة من غير إعادة تحميل
  subscribe: (listener: NotificationListener) => () => void;
}

const NotificationsContext = createContext<NotificationsContextValue | undefined>(undefined);

// حالة القائمة مربوطة بصاحبها: userId اللي البيانات دي بتاعته
interface FeedState {
  userId: string | null;
  items: AppNotification[];
  unread: number;
  error: string | null;
}

const EMPTY_ITEMS: AppNotification[] = [];
const EMPTY_FEED: FeedState = { userId: null, items: EMPTY_ITEMS, unread: 0, error: null };

// حالة الاتصال مربوطة بصاحبها برضه
interface ConnectionState {
  userId: string | null;
  value: NotificationsStatus;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { token, user } = useAuth();
  const userId = user?.id ?? null;

  const [feed, setFeed] = useState<FeedState>(EMPTY_FEED);
  const [connection, setConnection] = useState<ConnectionState>({ userId: null, value: 'idle' });

  // اختيار الكتم بيتقرأ من localStorage عن طريق useSyncExternalStore
  const isMuted = useSyncExternalStore(
    subscribeNotificationSoundMuted,
    getNotificationSoundMuted,
    getNotificationSoundMutedServerSnapshot,
  );

  // مستمعين الإشعارات الجديدة
  const listenersRef = useRef(new Set<NotificationListener>());

  // نسخة مرجعية من القائمة: الأكشنز بتستخدمها عشان تعرف حالة القراءة
  // من غير ما تبقى معتمدة على القيمة الحالية في الـclosure
  const itemsRef = useRef<AppNotification[]>(EMPTY_ITEMS);

  // القيم المعروضة: لو الحالة بتاعة مستخدم تاني، بنعتبرها فاضية
  const currentFeed = feed.userId === userId ? feed : EMPTY_FEED;
  const latest = currentFeed.items;
  const unreadCount = currentFeed.unread;
  const error = currentFeed.error;

  useEffect(() => {
    itemsRef.current = latest;
  }, [latest]);

  // تعديل آمن للقائمة: بيضمن إن الحالة بتاعة المستخدم الحالي
  const updateFeed = useCallback(
    (updater: (current: FeedState) => FeedState) => {
      setFeed((current) => {
        const base = current.userId === userId ? current : EMPTY_FEED;
        return updater(base);
      });
    },
    [userId],
  );

  // تحميل أحدث الإشعارات + العداد (أول تحميل، أو مزامنة بعد إعادة اتصال)
  const refresh = useCallback(async () => {
    if (!token || !userId) return;
    try {
      const [result, count] = await Promise.all([
        fetchNotifications({ limit: MAX_LATEST }),
        fetchUnreadCount(),
      ]);
      setFeed({ userId, items: result.notifications, unread: count, error: null });
    } catch (apiError) {
      // بنحتفظ بالقائمة اللي عندنا ونعرض الخطأ بس
      setFeed((current) => {
        const base = current.userId === userId ? current : EMPTY_FEED;
        return { ...base, userId, error: getApiErrorMessage(apiError).message };
      });
    }
  }, [token, userId]);

  // فتح الصوت عند أول تفاعل من المستخدم مع الصفحة
  useEffect(() => listenForFirstInteraction(), []);

  // الاتصال اللحظي: اتصال واحد مربوط بالتوكن والمستخدم
  useEffect(() => {
    if (!token || !userId) return;

    const socket = createNotificationSocket(token);
    if (!socket) return; // مفيش أصل متاح، هنظهر حالة "offline" من القيم المعروضة

    // نركب أحداث الحصص اللايف على نفس الاتصال المشترك (من غير اتصال جديد)
    attachLiveSessionEvents(socket);

    let syncTimer: ReturnType<typeof setTimeout> | null = null;
    let hasConnectedOnce = false;

    const setConnectionValue = (value: NotificationsStatus) => setConnection({ userId, value });

    // مزامنة مؤجلة: بتتنده أكتر من مرة في نفس اللحظة فبتتحول لطلب واحد
    const scheduleSync = () => {
      if (syncTimer) return;
      syncTimer = setTimeout(() => {
        syncTimer = null;
        void refresh();
      }, SYNC_DEBOUNCE_MS);
    };

    const handleConnect = () => {
      setConnectionValue('connected');
      // أول اتصال: التحميل الأولي كفاية. أي إعادة اتصال: بنزامن اللي فاتنا وقت الانقطاع
      if (hasConnectedOnce) void refresh();
      hasConnectedOnce = true;
    };

    const handleDisconnect = () => setConnectionValue('reconnecting');

    const handleConnectError = (connectError: Error) => {
      if (connectError.message === AUTH_ERROR_MESSAGE) {
        // توكن غلط أو حساب موقوف: مفيش فايدة من إعادة المحاولة
        setConnectionValue('auth-error');
        socket.disconnect();
        return;
      }
      setConnectionValue('reconnecting');
    };

    const handleNewNotification = (payload: unknown) => {
      // أحداث غرفة الأدمن بتوصل من غير _id (شكلها ناقص من السيرفر)،
      // فبنعيد تحميل القائمة بدل ما نحقن عنصر ناقص
      if (!payload || typeof payload !== 'object' || !('_id' in payload)) {
        scheduleSync();
        // الصوت يشتغل برضه (إشعارات الأدمن بتيجي من غير _id)، والـdebounce جوه الدالة
        playNotificationSound();
        return;
      }

      const notification = payload as AppNotification;
      updateFeed((current) => {
        // منع التكرار: نفس الإشعار ممكن يوصل تاني بعد إعادة اتصال
        const withoutDuplicate = current.items.filter((item) => item._id !== notification._id);
        return {
          ...current,
          items: [notification, ...withoutDuplicate].slice(0, MAX_LATEST),
          unread: notification.readAt ? current.unread : current.unread + 1,
        };
      });

      // إبلاغ الصفحات المفتوحة (مثل صفحة /notifications)
      listenersRef.current.forEach((listener) => listener(notification));
      playNotificationSound();
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on(NOTIFICATION_EVENT, handleNewNotification);

    return () => {
      if (syncTimer) clearTimeout(syncTimer);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off(NOTIFICATION_EVENT, handleNewNotification);
      // قفل الاتصال عند الخروج أو تغيير المستخدم
      socket.disconnect();
    };
  }, [token, userId, refresh, updateFeed]);

  // تحميل أولي مرة واحدة لكل جلسة
  useEffect(() => {
    if (!token || !userId) return;
    void refresh();
    // refresh مبني على token/userId، فمش محتاجينه في الاعتماديات هنا
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, userId]);

  // تعليم إشعار واحد كمقروء: تحديث فوري (optimistic) وتراجع لو الطلب فشل
  const markRead = useCallback(
    async (notification: AppNotification) => {
      // متعلم كمقروء قبل كده؟ مفيش حاجة نعملها
      if (notification.readAt) return;

      const notificationId = notification._id;
      const readAt = new Date().toISOString();
      const inLatestList = itemsRef.current.some((item) => item._id === notificationId);

      // بنحدّث القائمة (لو الإشعار موجود فيها) والعداد فورًا
      updateFeed((current) => ({
        ...current,
        items: current.items.map((item) =>
          item._id === notificationId ? { ...item, readAt } : item,
        ),
        unread: Math.max(0, current.unread - 1),
      }));

      try {
        await markNotificationRead(notificationId);
      } catch {
        // فشل الطلب: نرجّع الحالة زي ما كانت
        updateFeed((current) => ({
          ...current,
          items: inLatestList
            ? current.items.map((item) =>
                item._id === notificationId ? { ...item, readAt: null } : item,
              )
            : current.items,
          unread: current.unread + 1,
        }));
      }
    },
    [updateFeed],
  );

  // تعليم الكل كمقروء
  const markAllRead = useCallback(async () => {
    const readAt = new Date().toISOString();
    updateFeed((current) => ({
      ...current,
      items: current.items.map((item) => (item.readAt ? item : { ...item, readAt })),
      unread: 0,
    }));

    try {
      await markAllNotificationsRead();
    } catch (apiError) {
      // فشل: نعرض الخطأ ونزامن من السيرفر بدل ما نسيب عدّاد غلط
      updateFeed((current) => ({ ...current, error: getApiErrorMessage(apiError).message }));
      void refresh();
    }
  }, [refresh, updateFeed]);

  // كتم/تشغيل الصوت
  const toggleMuted = useCallback(() => {
    setNotificationSoundMuted(!getNotificationSoundMuted());
  }, []);

  const subscribe = useCallback((listener: NotificationListener) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  // حالة الاتصال المعروضة: مرتبطة بالمستخدم الحالي
  const status: NotificationsStatus = !token || !userId
    ? 'idle'
    : !getApiOrigin()
      ? 'offline'
      : connection.userId === userId
        ? connection.value
        : 'connecting';

  // التحميل شغال طول ما مفيش بيانات للمستخدم الحالي ومفيش خطأ
  const isLoading = Boolean(token && userId) && feed.userId !== userId && !error;

  const value = useMemo<NotificationsContextValue>(
    () => ({
      latest,
      unreadCount,
      status,
      isLoading,
      error,
      isMuted,
      refresh,
      markRead,
      markAllRead,
      toggleMuted,
      subscribe,
    }),
    [
      latest,
      unreadCount,
      status,
      isLoading,
      error,
      isMuted,
      refresh,
      markRead,
      markAllRead,
      toggleMuted,
      subscribe,
    ],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationsProvider');
  }
  return context;
}
