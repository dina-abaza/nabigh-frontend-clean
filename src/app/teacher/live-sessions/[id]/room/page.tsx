'use client';

import { useParams } from 'next/navigation';
import { RequireRole } from '@/components/RequireRole';
import { ZoomRoom } from '@/components/ZoomRoom';

// غرفة المدرس: بتبدأ الحصة وتدخله كمضيف
export default function TeacherLiveRoomPage() {
  const params = useParams<{ id: string }>();
  return (
    <RequireRole role="teacher">
      <ZoomRoom sessionId={params.id} action="start" backHref="/teacher/live-sessions" />
    </RequireRole>
  );
}
