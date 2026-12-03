'use client';

// حقل صورة موحّد: رابط يدوي أو رفع من الجهاز.
// الرفع يتم بتوقيع من السيرفر (POST /uploads/image-sign) ثم يرفع المتصفح مباشرة إلى R2
// دون مرور بايتات بالسيرفر، مع تصغير تلقائي قبل الرفع لتوفير التخزين.
// بدون تفعيل R2 يظهر خطأ الرفع الواضح من السيرفر (503) ويبقى الرابط اليدوي شغالًا.

import { useRef, useState } from 'react';
import { api, getApiErrorMessage } from '@/lib/api';
import { inputClass, ghostButtonClass } from '@/lib/ui';

export type ImageKind = 'avatar' | 'course' | 'lesson';

// حدود الحجم لكل نوع — تطابق حدود السيرفر حتى نرفض مبكرًا قبل أي توقيع
const MAX_BYTES: Record<ImageKind, number> = {
  avatar: 2 * 1024 * 1024,
  course: 5 * 1024 * 1024,
  lesson: 5 * 1024 * 1024,
};
const MAX_MB: Record<ImageKind, number> = { avatar: 2, course: 5, lesson: 5 };
const ACCEPT = 'image/jpeg,image/png,image/webp';
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// أقصى بُعد (عرض/ارتفاع) قبل الرفع — جودة كافية للعرض وتوفير كبير للتخزين
const MAX_DIMENSION = 1600;

// تصغير الصورة بالمتصفح: الأبعاد الأكبر من الحد تُقاس، وتُحفظ WebP بجودة معقولة.
// لو التصغير لم يصغر فعلًا (أو تعذر) نرفع الأصل كما هو.
async function downscale(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    if (scale >= 1 && file.size <= MAX_BYTES.avatar) return file; // صغيرة أصلًا
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.85)
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
  } catch {
    return file; // أي فشل في التصغير لا يمنع الرفع
  }
}

export function ImageField({
  label,
  kind,
  value,
  onChange,
  courseId,
  lessonId,
  uploadDisabledHint,
}: {
  label: string;
  kind: ImageKind;
  value: string;
  onChange: (url: string) => void;
  // مطلوبان لتوقيع صور الكورس/الدرس (الصلاحية للمالك فقط)
  courseId?: string;
  lessonId?: string;
  // لو مُرّرت يتعطل زر الرفع مع هذه التلميحة (مثلًا قبل إنشاء الكورس)
  uploadDisabledHint?: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFilePicked(file: File) {
    setError(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('نوع الملف غير مسموح — المسموح: JPG أو PNG أو WebP');
      return;
    }
    setIsUploading(true);
    try {
      const processed = await downscale(file);
      if (processed.size > MAX_BYTES[kind]) {
        setError(`حجم الصورة يتجاوز الحد الأقصى (${MAX_MB[kind]}MB)`);
        return;
      }
      // ١) توقيع من السيرفر يحدد النوع والحجم بالظبط وينتهي خلال 5 دقائق
      const signResponse = await api.post('/uploads/image-sign', {
        kind,
        contentType: processed.type,
        size: processed.size,
        courseId,
        lessonId,
      });
      const { upload, publicUrl } = signResponse.data.data;
      // ٢) رفع مباشر إلى R2 بالسياسة الموقّعة — بلا ترويسات مصادقة، فالسياسة هي التصريح
      const formData = new FormData();
      for (const [fieldKey, fieldValue] of Object.entries<string>(upload.fields)) {
        formData.append(fieldKey, fieldValue);
      }
      formData.append('file', processed);
      const uploadResponse = await fetch(upload.url, { method: 'POST', body: formData });
      if (!uploadResponse.ok) throw new Error(`R2 upload failed: ${uploadResponse.status}`);
      onChange(publicUrl);
    } catch (uploadError) {
      setError(getApiErrorMessage(uploadError).message);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm text-[var(--ink-muted)]">{label}</label>
      {value && (
        // معاينة فورية للرابط الحالي (يدوي أو مرفوع)
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt="معاينة الصورة"
          className="h-28 w-44 rounded-xl border border-[var(--line)] object-cover"
        />
      )}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value.trim())}
        placeholder="رابط صورة (https://...)"
        dir="ltr"
        className={inputClass}
      />
      <div className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            if (picked) handleFilePicked(picked);
          }}
        />
        <button
          type="button"
          disabled={isUploading || Boolean(uploadDisabledHint)}
          onClick={() => fileInputRef.current?.click()}
          className={`${ghostButtonClass} !py-1.5 text-sm`}
        >
          {isUploading ? '...جارٍ الرفع' : 'أو ارفعي من جهازك'}
        </button>
        {uploadDisabledHint && (
          <span className="text-xs text-[var(--ink-muted)]">{uploadDisabledHint}</span>
        )}
      </div>
      {error && <p className="text-sm text-[var(--bad)]">{error}</p>}
    </div>
  );
}
