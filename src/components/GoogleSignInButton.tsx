'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function GoogleSignInButton({
  onError,
  onSuccess,
}: {
  onError?: (message: string) => void;
  onSuccess?: () => void;
}) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const { loginWithGoogle } = useAuth();
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!scriptLoaded || !clientId || !buttonRef.current || !window.google) return;

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async (response) => {
        try {
          await loginWithGoogle(response.credential);
          onSuccess?.();
        } catch {
          onError?.('تعذر تسجيل الدخول بجوجل، حاول مرة أخرى');
        }
      },
    });
    window.google.accounts.id.renderButton(buttonRef.current, {
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      text: 'continue_with',
      width: 280,
    });
  }, [scriptLoaded, clientId, loginWithGoogle, onError, onSuccess]);

  if (!clientId) return null;

  return (
    <>
      {/* hl=ar يجعل زر جوجل يظهر بالعربية — الطريقة الموثقة الوحيدة للتعريب */}
      <Script
        src="https://accounts.google.com/gsi/client?hl=ar"
        strategy="afterInteractive"
        onReady={() => setScriptLoaded(true)}
      />
      <div ref={buttonRef} className="flex justify-center" />
    </>
  );
}
