'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { LessonPlayer } from '@/components/LessonPlayer';
import { RequireRole } from '@/components/RequireRole';
import { Skeleton, SkeletonCardList } from '@/components/Skeleton';
import { primaryButtonClass } from '@/lib/ui';
import type { LessonPlayback } from '@/lib/types';

function LessonPlayerContent({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const router = useRouter();
  const [lessonTitle, setLessonTitle] = useState('');
  const [playback, setPlayback] = useState<LessonPlayback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    api
      .get(`/lessons/${lessonId}/playback`)
      .then((response) => {
        if (isMounted) {
          setLessonTitle(response.data.data.lesson.title);
          setPlayback(response.data.data.playback);
        }
      })
      .catch((apiError) => {
        if (isMounted) setError(getApiErrorMessage(apiError).message);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [lessonId]);

  // Playback URLs are signed and short-lived (Mux: 10 minutes). Ask for a fresh one
  // before it expires so a lesson never dies mid-video.
  const refreshPlayback = useCallback(async () => {
    try {
      const response = await api.get(`/lessons/${lessonId}/playback`);
      setPlayback(response.data.data.playback);
    } catch {
      // Keep the current URL; the player shows its own error and the timer retries.
    }
  }, [lessonId]);

  useEffect(() => {
    if (!playback?.expiresAt) return;
    const expiresAt = new Date(playback.expiresAt).getTime();
    if (Number.isNaN(expiresAt)) return;
    const refreshIn = Math.max(expiresAt - Date.now() - 60_000, 5_000);
    const timer = setTimeout(() => {
      void refreshPlayback();
    }, refreshIn);
    return () => clearTimeout(timer);
  }, [playback?.expiresAt, refreshPlayback]);

  async function completeLesson() {
    setIsCompleting(true);
    setCompleteError(null);
    try {
      await api.post(`/progress/courses/${courseId}/lessons/${lessonId}/complete`, {});
      router.push(`/learn/${courseId}`);
    } catch (apiError) {
      setCompleteError(getApiErrorMessage(apiError).message);
    } finally {
      setIsCompleting(false);
    }
  }

  // skeleton يحاكي محتوى صفحة الدرس بدل نص التحميل العاري
  if (isLoading) return <SkeletonCardList count={2} />;
  if (error || !playback) return <p className="text-[var(--bad)]">{error ?? 'تعذر تحميل الدرس'}</p>;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="min-w-0 truncate font-heading text-xl font-extrabold text-[var(--navy-950)]">
          {lessonTitle}
        </h1>
        <Link
          href={`/learn/${courseId}`}
          className="flex-none text-sm text-[var(--navy-950)] underline"
        >
          الرجوع لقائمة الدروس
        </Link>
      </div>

      <div className="aspect-video overflow-hidden rounded-xl bg-[var(--navy-950)]">
        <LessonPlayer playback={playback} onPlaybackError={refreshPlayback} />
      </div>

      {completeError && <p className="text-sm text-[var(--bad)]">{completeError}</p>}

      <button onClick={completeLesson} disabled={isCompleting} className={`${primaryButtonClass} w-fit`}>
        {isCompleting ? '...جارٍ الحفظ' : 'أكملت الدرس'}
      </button>
    </div>
  );
}

export default function LessonPlayerPage() {
  const params = useParams<{ courseId: string; lessonId: string }>();
  return (
    <RequireRole role="student">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <LessonPlayerContent courseId={params.courseId} lessonId={params.lessonId} />
      </main>
    </RequireRole>
  );
}
