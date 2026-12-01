// صوت الإشعار: نغمة قصيرة مولّدة محليًا في public/sounds/notification.mp3.
//
// سياسة المتصفح: الصوت مايشتغلش غير بعد أول تفاعل من المستخدم مع الصفحة،
// فبنعمل "فتح" (unlock) صامت عند أول ضغطة أو لمسة أو كيبورد، وبعدها التشغيل مسموح.
// وكمان: بنحترم كتم المستخدم (محفوظ في localStorage) ومابنشغلش صوت لو التاب مش ظاهر.

const SOUND_SRC = '/sounds/notification.mp3';
const MUTE_KEY = 'nabigh_notifications_muted';
const VOLUME = 0.6;

// عنصر صوت واحد بنعيد استخدامه بدل ما نعمل عنصر جديد مع كل إشعار
let audio: HTMLAudioElement | null = null;
let isUnlocked = false;
// محاولة فتح شغالة حاليًا (عشان ما نبدأش محاولتين متداخلتين)
let isUnlocking = false;
// آخر وقت اتشغل فيه الصوت (للـdebounce)
let lastPlayedAt = 0;
const MIN_GAP_MS = 1500;

// القيمة الحالية لاختيار الكتم (بتتقرأ من التخزين مباشرة).
// الاسم متوافق مع useSyncExternalStore: getSnapshot
export function getNotificationSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(MUTE_KEY) === '1';
}

// نسخة السيرفر: مفيش تخزين على السيرفر، فالافتراضي إن الصوت مش مكتوم
export function getNotificationSoundMutedServerSnapshot(): boolean {
  return false;
}

// مستمعين اختيار الكتم: بنستخدمهم مع useSyncExternalStore عشان الحالة
// تتقرأ من التخزين من غير setState جوه effect
const mutedListeners = new Set<() => void>();

export function subscribeNotificationSoundMuted(listener: () => void): () => void {
  mutedListeners.add(listener);
  return () => {
    mutedListeners.delete(listener);
  };
}

export function setNotificationSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  if (muted) window.localStorage.setItem(MUTE_KEY, '1');
  else window.localStorage.removeItem(MUTE_KEY);
  // بنبلّغ كل الكومبوننتس اللي بتقرأ القيمة
  mutedListeners.forEach((listener) => listener());
}

function getAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!audio) {
    audio = new Audio(SOUND_SRC);
    audio.preload = 'auto';
    audio.volume = VOLUME;
  }
  return audio;
}

// فتح الصوت: بنشغل النغمة بصوت صفر مرة واحدة جوه تفاعل المستخدم
export function unlockNotificationSound(onUnlocked?: () => void): void {
  if (isUnlocked || isUnlocking) return;
  const element = getAudio();
  if (!element) return;

  isUnlocking = true;
  element.volume = 0;
  element
    .play()
    .then(() => {
      element.pause();
      element.currentTime = 0;
      element.volume = VOLUME;
      isUnlocked = true;
      isUnlocking = false;
      onUnlocked?.();
    })
    .catch(() => {
      // المتصفح رفض التشغيل — بنحاول تاني مع التفاعل اللي بعده
      element.volume = VOLUME;
      isUnlocking = false;
    });
}

// بيربط مستمعين مؤقتين لأول تفاعل، وبيرجع دالة بتنضّفهم
export function listenForFirstInteraction(): () => void {
  if (typeof window === 'undefined') return () => {};

  // مابنشيلش المستمعين غير لما الفتح ينجح فعلًا؛ لو فشل بيحاول في التفاعل اللي بعده
  const handleFirstInteraction = () => {
    unlockNotificationSound(cleanup);
  };

  const cleanup = () => {
    window.removeEventListener('pointerdown', handleFirstInteraction, true);
    window.removeEventListener('keydown', handleFirstInteraction, true);
    window.removeEventListener('touchstart', handleFirstInteraction, true);
  };

  window.addEventListener('pointerdown', handleFirstInteraction, true);
  window.addEventListener('keydown', handleFirstInteraction, true);
  window.addEventListener('touchstart', handleFirstInteraction, true);

  return cleanup;
}

// التشغيل الفعلي: بيتنده وقت وصول إشعار جديد بس
export function playNotificationSound(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (getNotificationSoundMuted()) return;
  // مش بنزعج المستخدم وهو في تاب تاني
  if (document.visibilityState !== 'visible') return;

  // debounce: مايرنش كذا مرة لو وصلت إشعارات متتالية أو refetch
  const now = Date.now();
  if (now - lastPlayedAt < MIN_GAP_MS) return;

  const element = getAudio();
  if (!element) return;

  try {
    lastPlayedAt = now;
    element.currentTime = 0;
    void element.play().catch(() => {
      // المتصفح رفض التشغيل قبل أول تفاعل — مش خطأ، بنسكت
    });
  } catch {
    // أي خطأ في عنصر الصوت مش المفروض يكسر الإشعار نفسه
  }
}
