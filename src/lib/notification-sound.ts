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
export function unlockNotificationSound(): void {
  if (isUnlocked) return;
  const element = getAudio();
  if (!element) return;

  isUnlocked = true;
  element.volume = 0;
  element
    .play()
    .then(() => {
      element.pause();
      element.currentTime = 0;
      element.volume = VOLUME;
    })
    .catch(() => {
      // المتصفح رفض التشغيل (مش تفاعل حقيقي؟) — بنحاول تاني مع التفاعل اللي بعده
      isUnlocked = false;
      element.volume = VOLUME;
    });
}

// بيربط مستمعين مؤقتين لأول تفاعل، وبيرجع دالة بتنضّفهم
export function listenForFirstInteraction(): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleFirstInteraction = () => {
    unlockNotificationSound();
    cleanup();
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

  const element = getAudio();
  if (!element) return;

  try {
    element.currentTime = 0;
    void element.play().catch(() => {
      // المتصفح رفض التشغيل قبل أول تفاعل — مش خطأ، بنسكت
    });
  } catch {
    // أي خطأ في عنصر الصوت مش المفروض يكسر الإشعار نفسه
  }
}
