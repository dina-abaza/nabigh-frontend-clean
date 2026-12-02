# واجهة الحصص اللايف (Zoom) — المرحلة 7 (فرونت إند)

مبنية على توثيق الباك اند `docs/LIVE_SESSIONS_FRONTEND.md` (ريبو الباك اند).

## الصفحات
| المسار | الدور | الوظيفة |
|---|---|---|
| `/teacher/live-sessions` | مدرس | جدولة حصة، قائمة حصصه، بدء/إلغاء/إنهاء |
| `/teacher/live-sessions/[id]/room` | مدرس | تبدأ الحصة (`POST /live-sessions/:id/start`) وتدخله كمضيف |
| `/live-sessions` | طالب | اختيار كورس مشترك فيه، حجز/إلغاء حجز، زر دخول في الميعاد |
| `/live-sessions/[id]/room` | طالب | انضمام (`POST /live-sessions/:id/join`) كمشارك، يستنى في غرفة الانتظار |
| `/admin/streaming-settings` | أدمن | بيانات Zoom، التفعيل، عدد الرخص (أقصى حصص متزامنة) |

القوائم الجانبية (مدرس/طالب/أدمن) اتضاف فيها رابط، والإشعارات `live_session.booked|cancelled|started` بتودّي الطالب لـ `/live-sessions`.

## الملفات
- `src/lib/live-sessions.ts`: أسماء الحالات، تنسيق الوقت، تحويل datetime-local لـ ISO UTC، `canJoinNow`.
- `src/lib/zoom-meeting.ts`: تحميل Zoom Meeting SDK (Client View) من CDN بإصدار مثبّت (`6.10.5`) ثم `init` + `join`. مفيش `sdkKey` في `join()` لأن التوقيع فيه الـ appKey.
- `src/components/ZoomRoom.tsx`: بيطلب بيانات الدخول من الباك اند ويشغّل الغرفة ويعرض الأخطاء.
- `src/lib/types.ts`: أنواع الحصة والحجز وإعدادات البث.

## قرارات
- الـ SDK من CDN مش npm: حزمة `@zoom/meetingsdk` محتاجة React 18 والموقع على 19. لترقية الإصدار غيّري `ZOOM_SDK_VERSION`.
- الطالب مابيشوفش رقم الاجتماع/كلمة السر، ومفيش رابط zoom.us؛ الباك اند هو اللي بيفحص الاشتراك والحجز ونافذة الوقت.
- القيم السرية في شاشة الأدمن بترجع مقنّعة، والحقول بتتفرّغ بعد الحفظ.
- مش متعمل: تعديل حصة (PATCH موجود في الباك اند) وقت لاحق.

## التحقق
`next build` ناجح (كل الصفحات الجديدة ظاهرة). ماتجرّبش على Zoom حقيقي لحد ما يتحط حساب وتطبيقات Zoom.
