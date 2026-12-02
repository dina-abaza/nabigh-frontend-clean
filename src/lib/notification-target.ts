// خريطة النقر على الإشعار: من نوع الإشعار + دور المستخدم → مسار داخلي في الموقع.
//
// قاعدة أمان: كل المسارات مكتوبة هنا ثابتة، وعمرنا ما بنستخدم رابط جاي من الباك.
// اللي جاي من الباك هو معرّفات بس، وبنتحقق إنها ObjectId قبل ما تدخل في المسار،
// عشان مايبقاش فيه أي احتمال open redirect أو مسار غريب.

import type { UserRole } from '@/context/AuthContext';
import type { AppNotification } from '@/lib/types';

// المسار الافتراضي الآمن لأي حالة مش متوقعة (نوع جديد أو دور مالوش صفحة)
const FALLBACK = '/notifications';

// معرّفات MongoDB: 24 حرف hex
const OBJECT_ID = /^[a-f0-9]{24}$/i;

function isValidId(value?: string): value is string {
  return typeof value === 'string' && OBJECT_ID.test(value);
}

// صفحة الكورس عند المدرس لو عندنا معرّف سليم، وإلا قائمة الكورسات
function teacherCourseHref(courseId?: string): string {
  return isValidId(courseId) ? `/teacher/courses/${courseId}` : '/teacher/courses';
}

export function notificationHref(notification: AppNotification, role: UserRole): string {
  switch (notification.type) {
    case 'teacher_application.submitted':
      return role === 'admin' ? '/admin/applications' : FALLBACK;

    case 'teacher_application.approved':
      return role === 'teacher' ? '/teacher' : FALLBACK;

    case 'course.submitted':
      return role === 'admin' ? '/admin/courses' : FALLBACK;

    case 'course.published':
    case 'course.rejected':
      return role === 'teacher' ? teacherCourseHref(notification.data.courseId) : FALLBACK;

    case 'payment.paid':
      if (role === 'student') return '/payments';
      if (role === 'teacher') return '/teacher/settlements';
      return '/admin/payments';

    case 'payment.failed':
      return role === 'student' ? '/payments' : FALLBACK;

    case 'payment.refunded':
      if (role === 'student') return '/payments';
      return role === 'admin' ? '/admin/payments' : FALLBACK;

    case 'user.registered':
      return role === 'admin' ? '/admin/users' : FALLBACK;

    // إشعارات الحصص اللايف: كلها للطالب الحاجز، وبتودّيه لصفحة حصصه
    case 'live_session.booked':
    case 'live_session.cancelled':
    case 'live_session.started':
      return role === 'student' ? '/live-sessions' : FALLBACK;

    default:
      return FALLBACK;
  }
}
