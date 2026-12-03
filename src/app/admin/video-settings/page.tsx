'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { RequireRole } from '@/components/RequireRole';
import { cardClass, ghostButtonClass, inputClass, primaryButtonClass } from '@/lib/ui';
import type { VideoProvider, VideoSettings } from '@/lib/types';
import { SkeletonCardList } from '@/components/Skeleton';

function VideoSettingsContent() {
  const [providers, setProviders] = useState<VideoProvider[]>([]);
  const [current, setCurrent] = useState<VideoSettings | null>(null);
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  // الفورم يظهر فقط في أول إعداد أو بعد ضغط «تعديل» — الأسرار لا تصل المتصفح أبدًا
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const [providersResponse, currentResponse] = await Promise.all([
          api.get('/video-settings/providers'),
          api.get('/video-settings'),
        ]);
        if (isMounted) {
          setProviders(providersResponse.data.data);
          setCurrent(currentResponse.data.data);
          if (currentResponse.data.data?.provider?.id) {
            setSelectedProviderId(currentResponse.data.data.provider.id);
          }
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

  const selectedProvider = providers.find((provider) => provider.id === selectedProviderId);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    setSuccessMessage(null);
    try {
      const response = await api.put('/video-settings', {
        provider: selectedProviderId,
        credentials,
      });
      setCurrent(response.data.data);
      // نمسح الأسرار المكتوبة من الذاكرة فور الحفظ ونخفي الفورم
      setCredentials({});
      setIsEditing(false);
      setSuccessMessage('تم حفظ إعدادات مزود الفيديو');
    } catch (apiError) {
      setSaveError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm('حذف إعداد مزود الفيديو الحالي؟')) return;
    setIsSaving(true);
    setSaveError(null);
    setSuccessMessage(null);
    try {
      await api.delete('/video-settings');
      setCurrent(null);
      setSelectedProviderId('');
      setCredentials({});
      setIsEditing(false);
      setSuccessMessage('تم حذف إعداد المزود');
    } catch (apiError) {
      setSaveError(getApiErrorMessage(apiError).message);
    } finally {
      setIsSaving(false);
    }
  }

  // skeleton يحاكي المحتوى بدل نص التحميل العاري
  if (isLoading) return <SkeletonCardList count={3} />;
  if (error) return <p className="text-[var(--bad)]">{error}</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className={cardClass}>
        <h2 className="mb-2 font-heading font-bold text-[var(--heading)]">الحالة الحالية</h2>
        {current?.configured ? (
          <div className="flex flex-col gap-1 text-sm">
            <p>المزود: {current.provider?.name}</p>
            <p className="font-semibold text-[var(--ok)]">محفوظ ✓</p>
            {current.credentials.map((credential) => (
              <p key={credential.key} className="text-[var(--ink-muted)]">
                {credential.key}: {credential.configured ? 'محفوظ ✓' : 'غير محفوظ'}
              </p>
            ))}
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => {
                  setSelectedProviderId(current.provider?.id ?? '');
                  setCredentials({});
                  setSuccessMessage(null);
                  setIsEditing(true);
                }}
                disabled={isSaving}
                className={`${ghostButtonClass} !px-4 !py-1 w-fit text-sm`}
              >
                تعديل
              </button>
              <button
                onClick={handleDelete}
                disabled={isSaving}
                className={`${ghostButtonClass} !px-4 !py-1 w-fit text-sm`}
              >
                حذف
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[var(--ink-muted)]">لا يوجد مزود فيديو مُعدّ حاليًا.</p>
        )}
        {successMessage && !isEditing && (
          <p className="mt-2 text-sm font-semibold text-[var(--ok)]">{successMessage}</p>
        )}
        {saveError && !isEditing && <p className="mt-2 text-sm text-[var(--bad)]">{saveError}</p>}
      </div>

      {(!current?.configured || isEditing) && (
      <form onSubmit={handleSave} className={`${cardClass} flex flex-col gap-4`}>
        <h2 className="font-heading font-bold text-[var(--heading)]">اختيار / تحديث المزود</h2>
        <select
          value={selectedProviderId}
          onChange={(event) => {
            setSelectedProviderId(event.target.value);
            setCredentials({});
          }}
          className={inputClass}
        >
          <option value="">اختاري مزودًا...</option>
          {providers.map((provider) => (
            <option key={provider.id} value={provider.id}>
              {provider.name}
            </option>
          ))}
        </select>

        {selectedProvider?.credentials.map((field) => {
          // الحقل المحفوظ لا يكون إلزاميًا: تركه فاضيًا يعني «أبقِ القيمة الحالية»
          const alreadySaved =
            isEditing &&
            selectedProviderId === current?.provider?.id &&
            current.credentials.some((c) => c.key === field.key && c.configured);
          return (
            <div key={field.key} className="flex flex-col gap-1">
              <label className="text-sm text-[var(--ink-muted)]">
                {field.label}
                {alreadySaved && ' (محفوظ ✓)'}
              </label>
              <input
                type="password"
                value={credentials[field.key] ?? ''}
                onChange={(event) =>
                  setCredentials((previous) => ({ ...previous, [field.key]: event.target.value }))
                }
                placeholder={alreadySaved ? 'اتركه فاضيًا للإبقاء على القيمة الحالية' : ''}
                required={!alreadySaved}
                className={inputClass}
              />
            </div>
          );
        })}

        {saveError && <p className="text-sm text-[var(--bad)]">{saveError}</p>}
        {successMessage && <p className="text-sm font-semibold text-[var(--ok)]">{successMessage}</p>}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isSaving || !selectedProviderId}
            className={`${primaryButtonClass} w-fit`}
          >
            {isSaving ? '...جارٍ الحفظ' : 'حفظ'}
          </button>
          {isEditing && (
            <button
              type="button"
              onClick={() => {
                setCredentials({});
                setSaveError(null);
                setIsEditing(false);
              }}
              className={`${ghostButtonClass} w-fit`}
            >
              إلغاء
            </button>
          )}
        </div>
      </form>
      )}
    </div>
  );
}

export default function VideoSettingsPage() {
  return (
    <RequireRole role="admin">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-8">
        <h1 className="font-heading text-2xl font-extrabold text-[var(--heading)]">
          إعداد مزود الفيديو
        </h1>
        <VideoSettingsContent />
      </main>
    </RequireRole>
  );
}
