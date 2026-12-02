// تشغيل غرفة Zoom داخل المنصة عن طريق Zoom Meeting SDK (Client View).
//
// ليه بنحمّل الـ SDK من CDN بتاع Zoom بدل npm؟
// - الـ SDK من npm محتاج React 18 (peer) والموقع شغال على React 19، فالدمج ممكن يكسر.
// - الـ CDN هو الطريقة الرسمية: Zoom بتحمّل نسختها الخاصة من React/Redux/Lodash في متغيرات
//   عامة (window) من غير ما تلمس React بتاع الموقع. الإصدار مثبّت (ZOOM_SDK_VERSION)
//   عشان أي تحديث من Zoom ما يغيّرش السلوك فجأة. لترقية الإصدار غيّري الرقم ده بس.
//
// ملاحظات أمان:
// - الطالب مابيشوفش رقم الاجتماع ولا كلمة السر، ومابنبنيش رابط zoom.us؛ الدخول بالـ SDK فقط.
// - التوقيع (signature) بيتولد في الباك اند بالـ Client Secret، والسر عمره ما بيوصل للمتصفح.
// - من الإصدار 5 الـ signature نفسه فيه appKey، فمش بنبعت sdkKey لـ join().

import type { ZoomJoinCredentials } from '@/lib/types';

const ZOOM_SDK_VERSION = '6.10.5';
const ZOOM_CDN = `https://source.zoom.us/${ZOOM_SDK_VERSION}`;

// ترتيب التحميل مهم: المكتبات المساعدة الأول وبعدها الـ SDK نفسه
const ZOOM_SCRIPTS = [
  `${ZOOM_CDN}/lib/vendor/react.min.js`,
  `${ZOOM_CDN}/lib/vendor/react-dom.min.js`,
  `${ZOOM_CDN}/lib/vendor/redux.min.js`,
  `${ZOOM_CDN}/lib/vendor/redux-thunk.min.js`,
  `${ZOOM_CDN}/lib/vendor/lodash.min.js`,
  `${ZOOM_CDN}/zoom-meeting-${ZOOM_SDK_VERSION}.min.js`,
];

// الشكل المبسط لـ ZoomMtg اللي بنستخدمه بس (الـ SDK نفسه مالوش types في وضع الـ CDN)
interface ZoomCallbacks {
  success?: () => void;
  error?: (error: { errorMessage?: string }) => void;
}
interface ZoomMtgApi {
  preLoadWasm: () => void;
  prepareWebSDK: () => void;
  init: (options: { leaveUrl: string; patchJsMedia?: boolean } & ZoomCallbacks) => void;
  join: (
    options: {
      signature: string;
      meetingNumber: string;
      userName: string;
      passWord: string;
      zak?: string;
    } & ZoomCallbacks
  ) => void;
}

// تحميل سكريبت واحد (ومنع تحميله مرتين لو الصفحة اتفتحت تاني)
function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('تعذر تحميل مكتبة Zoom. اتأكدي من الإنترنت وجرّبي تاني.'));
    document.head.appendChild(script);
  });
}

// اسم المشارك لازم يكون غير فارغ وبحد أقصى 128 حرف وإلا Zoom يرفض الدخول.
// نفضّل اسم المستخدم المعروض، ونرجع للاحتياطي لو غائب، مع قص الزائد.
export function resolveZoomUserName(displayName: string | null | undefined, fallback: string): string {
  const trimmed = (displayName ?? '').trim();
  const chosen = trimmed || fallback;
  return chosen.length > 128 ? chosen.slice(0, 128) : chosen;
}

async function loadZoomMtg(): Promise<ZoomMtgApi> {
  for (const src of ZOOM_SCRIPTS) {
    await loadScript(src);
  }
  const zoomMtg = (window as unknown as { ZoomMtg?: ZoomMtgApi }).ZoomMtg;
  if (!zoomMtg) throw new Error('تعذر تشغيل مكتبة Zoom');
  return zoomMtg;
}

export async function joinZoomMeeting(
  credentials: ZoomJoinCredentials,
  leaveUrl: string
): Promise<void> {
  const ZoomMtg = await loadZoomMtg();

  // تحميل ملفات الـ WebAssembly مقدّمًا عشان الدخول يبقى أسرع
  ZoomMtg.preLoadWasm();
  ZoomMtg.prepareWebSDK();

  // نلفّ دوال الـ callback في Promise عشان نكتب الكود بـ await
  await new Promise<void>((resolve, reject) => {
    ZoomMtg.init({
      leaveUrl,
      patchJsMedia: true,
      success: () => {
        ZoomMtg.join({
          signature: credentials.signature,
          meetingNumber: credentials.meetingNumber,
          userName: credentials.userName,
          passWord: credentials.password,
          // zak موجود عند المدرس بس: بيدخله كمضيف ويقبل الطلاب من غرفة الانتظار
          ...(credentials.zak ? { zak: credentials.zak } : {}),
          success: () => resolve(),
          error: (error) => reject(new Error(error?.errorMessage ?? 'تعذر الدخول للحصة')),
        });
      },
      error: (error) => reject(new Error(error?.errorMessage ?? 'تعذر تشغيل غرفة الحصة')),
    });
  });
}
