'use client';

import { useParams } from 'next/navigation';
import { RequireRole } from '@/components/RequireRole';
import { ZoomRoom } from '@/components/ZoomRoom';

// غرفة الطالب: بتنضمه كمشارك (هيستنى في غرفة الانتظار لحد ما المدرس يقبله)
export default function StudentLiveRoomPage() {
  const params = useParams<{ id: string }>();
  return (
    <RequireRole role="student">
      <ZoomRoom sessionId={params.id} action="join" backHref="/live-sessions" />
    </RequireRole>
  );
}
