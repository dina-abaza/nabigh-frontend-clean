'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import { Skeleton, SkeletonCardList } from '@/components/Skeleton';
import { useAuth } from '@/context/AuthContext';
import { cardClass, inputClass, primaryButtonClass } from '@/lib/ui';
import { piastresToEgp } from '@/lib/money';
import type { Course, PublicPaymentGateway } from '@/lib/types';

function needsBillingDetails(providerId: string) {
  return providerId === 'paymob' || providerId === 'paytabs';
}

// Fixed values for the fields Paymob requires but the student does not need to type.
function buildBillingDetails(providerId: string, user: { name: string; email: string } | null, phone: string) {
  const parts = (user?.name ?? '').trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? 'NA';
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : firstName;
  return {
    firstName,
    lastName,
    email: user?.email ?? '',
    phone: phone.trim(),
    street: 'NA',
    city: 'Cairo',
    state: 'Cairo',
    country: providerId === 'paytabs' ? 'EG' : 'EGY',
    zipCode: '00000',
  };
}

// Only non-sensitive form choices are kept (gateway, method, currency, phone). Never card data.
const draftKey = (courseId: string) => `nabigh_checkout_draft_${courseId}`;

function restoreDraft(
  courseId: string,
  gateways: PublicPaymentGateway[],
  set: {
    setProviderId: (value: string) => void;
    setMethodId: (value: string) => void;
    setCurrency: (value: string) => void;
    setPhone: (value: string) => void;
  }
) {
  try {
    const raw = window.localStorage.getItem(draftKey(courseId));
    if (!raw) return;
    const draft = JSON.parse(raw) as { providerId?: string; methodId?: string; currency?: string; phone?: string };
    const gateway = gateways.find((item) => item.id === draft.providerId);
    if (gateway) {
      set.setProviderId(gateway.id);
      if (gateway.methods.some((method) => method.id === draft.methodId)) set.setMethodId(draft.methodId ?? '');
      if (gateway.currencies.includes(draft.currency ?? '')) set.setCurrency(draft.currency ?? '');
    }
    if (typeof draft.phone === 'string') set.setPhone(draft.phone);
  } catch {
    // Ignore a corrupted draft.
  }
}

function CheckoutContent({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<Course | null>(null);
  const [gateways, setGateways] = useState<PublicPaymentGateway[]>([]);
  const [providerId, setProviderId] = useState('');
  const [methodId, setMethodId] = useState('');
  const [currency, setCurrency] = useState('');
  const { user } = useAuth();
  const [phone, setPhone] = useState('');
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    Promise.all([api.get(`/courses/${courseId}`), api.get('/payments/gateways')])
      .then(([courseResponse, gatewaysResponse]) => {
        if (isMounted) {
          setCourse(courseResponse.data.data);
          const loadedGateways: PublicPaymentGateway[] = gatewaysResponse.data.data;
          setGateways(loadedGateways);
          restoreDraft(courseId, loadedGateways, { setProviderId, setMethodId, setCurrency, setPhone });
          setDraftLoaded(true);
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
  }, [courseId]);

  const selectedGateway = gateways.find((gateway) => gateway.id === providerId);

  useEffect(() => {
    if (!draftLoaded) return;
    try {
      window.localStorage.setItem(draftKey(courseId), JSON.stringify({ providerId, methodId, currency, phone }));
    } catch {
      // Storage can be blocked (private mode); the form still works.
    }
  }, [draftLoaded, courseId, providerId, methodId, currency, phone]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await api.post('/payments/checkout', {
        courseId,
        provider: providerId,
        method: methodId,
        currency,
        ...(needsBillingDetails(providerId) ? { billingDetails: buildBillingDetails(providerId, user, phone) } : {}),
      });
      try {
        window.localStorage.removeItem(draftKey(courseId));
      } catch {
        // ignore
      }
      window.location.assign(response.data.data.checkoutUrl);
    } catch (apiError) {
      setError(getApiErrorMessage(apiError).message);
      setIsSubmitting(false);
    }
  }

  // skeleton يحاكي صفحة الدفع بدل نص التحميل العاري
  if (isLoading) return <SkeletonCardList count={2} />;
  if (!course) return <p className="text-[var(--bad)]">{error ?? 'تعذر تحميل الكورس'}</p>;

  if (gateways.length === 0) {
    return (
      <div className={cardClass}>
        <p className="text-[var(--ink-muted)]">
          لا توجد وسيلة دفع متاحة حاليًا. حاولي مرة أخرى لاحقًا أو تواصلي مع الدعم.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className={cardClass}>
        <p className="font-semibold">{course.title}</p>
        <p className="font-heading text-xl font-extrabold">{piastresToEgp(course.price)} ج.م</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm text-[var(--ink-muted)]">بوابة الدفع</label>
          <select
            value={providerId}
            onChange={(event) => {
              setProviderId(event.target.value);
              setMethodId('');
              setCurrency('');
            }}
            required
            className={inputClass}
          >
            <option value="">اختاري...</option>
            {gateways.map((gateway) => (
              <option key={gateway.id} value={gateway.id}>
                {gateway.name}
              </option>
            ))}
          </select>
        </div>

        {selectedGateway && (
          <>
            <div className="flex flex-col gap-1">
              <label className="text-sm text-[var(--ink-muted)]">وسيلة الدفع</label>
              <select value={methodId} onChange={(event) => setMethodId(event.target.value)} required className={inputClass}>
                <option value="">اختاري...</option>
                {selectedGateway.methods.map((method) => (
                  <option key={method.id} value={method.id}>
                    {method.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-sm text-[var(--ink-muted)]">العملة</label>
              <select value={currency} onChange={(event) => setCurrency(event.target.value)} required className={inputClass}>
                <option value="">اختاري...</option>
                {selectedGateway.currencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        {needsBillingDetails(providerId) && (
          <div className="flex flex-col gap-1">
            <label className="text-sm text-[var(--ink-muted)]">رقم الهاتف (مع كود الدولة)</label>
            <input
              type="tel"
              inputMode="tel"
              placeholder="+201234567890"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              required
              minLength={5}
              maxLength={32}
              className={inputClass}
            />
          </div>
        )}

        {error && <p className="text-sm text-[var(--bad)]">{error}</p>}

        <button type="submit" disabled={isSubmitting || !methodId || !currency} className={primaryButtonClass}>
          {isSubmitting ? '...جارٍ التحويل لصفحة الدفع' : 'ادفعي الآن'}
        </button>
      </form>
    </div>
  );
}

export default function CheckoutPage() {
  const params = useParams<{ courseId: string }>();
  return (
    <RequireRole role="student">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">إتمام الاشتراك</h1>
        <CheckoutContent courseId={params.courseId} />
      </main>
    </RequireRole>
  );
}
