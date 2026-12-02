'use client';

// صفحة الغرفة المشتركة: بتطلب بيانات الدخول من الباك اند (بداية للمدرس / انضمام للطالب)
// وبعدين بتشغّل Zoom. أثناء التحميل أو لو حصل خطأ بتعرض رسالة واضحة وزر رجوع.

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { joinZoomMeeting, resolveZoomUserName } from '@/lib/zoom-meeting';
import { cardClass } from '@/lib/ui';
import type { ZoomJoinCredentials } from '@/lib/types';

export function ZoomRoom({
  sessionId,
  action,
  backHref,
}: {
  sessionId: string;
  // start = المدرس يبدأ الحصة (مضيف)، join = الطالب ينضم (مشارك)
  action: 'start' | 'join';
  backHref: string;
}) {
  const [error, setError] = useState<string | null>(null);
  // نمنع تشغيل الدخول مرتين (React Strict Mode بيشغّل الـ effect مرتين في التطوير)
  const hasStarted = useRef(false);
  // اسم المستخدم المسجل يظهر في الغرفة؛ بدونه يرفض Zoom الدخول (userName فارغ)
  const { user } = useAuth();

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;

    async function run() {
      try {
        const response = await api.post(`/live-sessions/${sessionId}/${action}`);
        const credentials: ZoomJoinCredentials = response.data.data;
        // اسم العرض من جلسة المستخدم الحالية، مع احتياطي لكل دور — يتجاوز أي اسم فارغ من الخادم
        const fallbackName = action === 'start' ? 'Teacher' : 'Student';
        const userName = resolveZoomUserName(user?.name, fallbackName);
        await joinZoomMeeting({ ...credentials, userName }, `${window.location.origin}${backHref}`);
      } catch (caught) {
        // خطأ من الباك اند (409 قبل الميعاد مثلًا) أو من Zoom نفسه
        const apiMessage = getApiErrorMessage(caught).message;
        setError(caught instanceof Error && !('response' in caught) ? caught.message : apiMessage);
      }
    }
    run();
  }, [sessionId, action, backHref]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 p-6">
      <div className={`${cardClass} w-full text-center`}>
        {error ? (
          <>
            <p className="mb-4 text-[var(--bad)]">{error}</p>
            <Link href={backHref} className="font-semibold text-[var(--heading)] underline">
              رجوع للحصص
            </Link>
          </>
        ) : (
          <p className="text-[var(--ink-muted)]">
            ...جارٍ تجهيز الحصة، اسمحي بالكاميرا والميكروفون لو المتصفح سأل
          </p>
        )}
      </div>
    </main>
  );
}
