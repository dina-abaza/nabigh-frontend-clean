'use client';

import { useEffect, useRef, useState } from 'react';
import type Hls from 'hls.js';
import type { LessonPlayback } from '@/lib/types';

const HLS_MIME = 'application/vnd.apple.mpegurl';

type LessonPlayerProps = {
  playback: LessonPlayback;
  onPlaybackError?: () => void;
};

/**
 * One player for every video provider.
 * The backend decides the shape (playback.type) and the frontend never names a provider:
 * - "iframe": hosted players (Bunny Stream, VdoCipher, Vimeo OTT) render in an iframe.
 * - "hls": HLS streams (Mux and any future HLS provider) play natively on Safari/iOS and
 *   through hls.js everywhere else (Chrome, Android Chrome, Firefox, Edge).
 * - anything else: plain progressive file (mp4/...), rendered with the native video element.
 */
export function LessonPlayer({ playback, onPlaybackError }: LessonPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastTimeRef = useRef(0);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const { type, url } = playback;

  useEffect(() => {
    setPlayerError(null);
    const video = videoRef.current;
    if (!video || type === 'iframe') return;

    let cancelled = false;
    let hls: Hls | null = null;

    // Keep the position when the signed URL is refreshed mid-lesson.
    const restorePosition = () => {
      const position = lastTimeRef.current;
      if (position > 0 && Number.isFinite(position)) {
        try {
          video.currentTime = position;
        } catch {
          // Some browsers refuse seeking before the buffer exists; playback just starts over.
        }
      }
    };
    video.addEventListener('loadedmetadata', restorePosition);

    const startHls = () => {
      void import('hls.js')
        .then(({ default: HlsPlayer }) => {
          if (cancelled) return;
          if (!HlsPlayer.isSupported()) {
            setPlayerError('المتصفح ده مش بيدعم تشغيل الفيديو. جرّب متصفح تاني أو حدّث الصفحة.');
            return;
          }
          hls = new HlsPlayer({ enableWorker: true });
          hls.on(HlsPlayer.Events.MANIFEST_PARSED, restorePosition);
          hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
            if (!data.fatal) return;
            if (data.type === HlsPlayer.ErrorTypes.MEDIA_ERROR) {
              hls?.recoverMediaError();
              return;
            }
            if (data.type === HlsPlayer.ErrorTypes.NETWORK_ERROR) {
              // Usually an expired signed URL: ask for a fresh one, then retry.
              onPlaybackError?.();
              hls?.startLoad();
              return;
            }
            setPlayerError('تعذر تشغيل الفيديو. جرّب تحديث الصفحة.');
          });
          hls.loadSource(url);
          hls.attachMedia(video);
        })
        .catch(() => {
          if (!cancelled) setPlayerError('تعذر تحميل مشغل الفيديو. جرّب تحديث الصفحة.');
        });
    };

    // Some browsers claim native HLS support (canPlayType) but cannot decode the stream.
    // When the native attempt errors out, drop it and switch to hls.js.
    const onNativeError = () => {
      if (cancelled || hls) return;
      video.removeEventListener('error', onNativeError);
      video.removeAttribute('src');
      video.load();
      startHls();
    };

    if (type !== 'hls') {
      video.src = url;
    } else if (video.canPlayType(HLS_MIME)) {
      // Safari and iOS play HLS natively.
      video.addEventListener('error', onNativeError);
      video.src = url;
    } else {
      startHls();
    }

    return () => {
      cancelled = true;
      video.removeEventListener('loadedmetadata', restorePosition);
      video.removeEventListener('error', onNativeError);
      hls?.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [type, url, onPlaybackError]);

  function handleTimeUpdate() {
    const video = videoRef.current;
    if (video) lastTimeRef.current = video.currentTime;
  }

  if (type === 'iframe') {
    return (
      <iframe
        src={url}
        className="h-full w-full"
        allow="autoplay; fullscreen; encrypted-media"
        allowFullScreen
      />
    );
  }

  return (
    <div className="relative h-full w-full">
      <video ref={videoRef} controls playsInline onTimeUpdate={handleTimeUpdate} className="h-full w-full" />
      {playerError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--navy-950)]/90 p-4 text-center text-sm text-white">
          {playerError}
        </div>
      )}
    </div>
  );
}
