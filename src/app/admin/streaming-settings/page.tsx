'use client';

// إعداد مزود البث اللايف (Zoom) للأدمن: بيانات الاعتماد + تفعيل + عدد الرخص.
// القيم السرية بترجع من الباك اند مقنّعة (********)، فمابنعرضش قيمة حقيقية أبدًا،
// ولازم الأدمن يدخل كل الحقول من جديد عند أي حفظ (الباك اند بيطلبها كلها).

import { useEffect, useState, type FormEvent } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import { cardClass, inputClass, primaryButtonClass } from '@/lib/ui';
import type { StreamingProvider, StreamingSettings } from '@/lib/types';

function StreamingSettingsContent() {
  const [providers, setProviders] = useState<StreamingProvider[]>([]);
  const [current, setCurrent] = useState<StreamingSettings | null>(null);
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [enabled, setEnabled] = useState(true);
  const [maxConcurrent, setMaxConcurrent] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // حاليًا Zoom هو المزود الوحيد؛ لو اتضاف مزود تاني نبدّل لاختيار من قائمة
  const provider = providers[0];

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const [providersResponse, currentResponse] = await Promise.all([
          api.get('/streaming-settings/providers'),
          api.get('/streaming-settings'),
        ]);
        if (!isMounted) return;
        setProviders(providersResponse.data.data);
        const first: StreamingSettings | undefined = currentResponse.data.data?.[0];
        if (first) {
          setCurrent(first);
          setEnabled(first.enabled);
          if (first.maxConcurrent) setMaxConcurrent(first.maxConcurrent);
        }
      } catch (apiError) {
        if (isMounted) setError(getApiErrorMessage(apiError).message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!provider) return;
    setIsSaving(true);
    setSaveError(null);
    setSuccess(null);
    try {
      const response = await api.put(`/streaming-settings/${provider.id}`, {
        credentials,
        enabled,
        maxConcurrent,
      });
      setCurrent(response.data.data);
      // نمسح القيم السرية من الذاكرة بعد الحفظ
      setCredentials({});
      setSuccess('تم حفظ إعدادات البث');
    } catch (apiError) {
      setSaveError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <p className="text-[var(--ink-muted)]">...جارٍ التحميل</p>;
  if (error) return <p className="text-[var(--bad)]">{error}</p>;
  if (!provider) return <p className="text-[var(--ink-muted)]">مفيش مزودين متاحين.</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className={cardClass}>
        <h2 className="mb-2 font-heading font-bold text-[var(--heading)]">الحالة الحالية</h2>
        {current?.configured ? (
          <p className="text-sm">
            {provider.name} · {current.enabled ? 'مفعّل' : 'متوقف'} · أقصى حصص متزامنة: {current.maxConcurrent}
          </p>
        ) : (
          <p className="text-sm text-[var(--ink-muted)]">لسه مفيش إعدادات محفوظة.</p>
        )}
      </div>

      <form onSubmit={handleSave} className={`${cardClass} flex flex-col gap-4`}>
        <h2 className="font-heading font-bold text-[var(--heading)]">{provider.name}</h2>
        {provider.credentials.map((field) => (
          <div key={field.key} className="flex flex-col gap-1">
            <label className="text-sm text-[var(--ink-muted)]">
              {field.label}
              {current?.credentials.some((c) => c.key === field.key && c.configured) && ' (مُدخَل)'}
            </label>
            <input
              type="password"
              autoComplete="off"
              value={credentials[field.key] ?? ''}
              onChange={(e) => setCredentials((previous) => ({ ...previous, [field.key]: e.target.value }))}
              required
              className={inputClass}
            />
          </div>
        ))}
        <div className="flex flex-col gap-1">
          <label className="text-sm text-[var(--ink-muted)]">عدد رخص Zoom المشتراة (أقصى حصص متزامنة)</label>
          <input
            type="number"
            min={1}
            max={1000}
            value={maxConcurrent}
            onChange={(e) => setMaxConcurrent(Number(e.target.value))}
            required
            className={`w-32 ${inputClass}`}
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          تفعيل البث اللايف
        </label>
        {saveError && <p className="text-sm text-[var(--bad)]">{saveError}</p>}
        {success && <p className="text-sm text-[var(--ok)]">{success}</p>}
        <div>
          <button type="submit" disabled={isSaving} className={primaryButtonClass}>
            {isSaving ? '...جارٍ الحفظ' : 'حفظ'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function StreamingSettingsPage() {
  return (
    <RequireRole role="admin">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">إعداد البث اللايف</h1>
        <StreamingSettingsContent />
      </main>
    </RequireRole>
  );
}
