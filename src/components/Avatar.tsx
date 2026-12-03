'use client';

// صورة المستخدم الموحّدة: تُظهر avatarUrl لو موجودًا وتنجح تحميله،
// وإلا دايرة بأول حرف من الاسم — كبير للإنجليزي، والعربي يبقى كما هو —
// بلون ثابت مشتق من الاسم نفسه (نفس الاسم = نفس اللون في كل مكان).

import { useState } from 'react';

// أول حرف من الاسم: نكبّره فقط لو حرف لاتيني، والعربي وغيره يظهر كما كُتب
function firstLetter(name?: string | null): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return '؟';
  const letter = Array.from(trimmed)[0];
  return /[a-z]/i.test(letter) ? letter.toUpperCase() : letter;
}

// لون ثابت من الاسم: هاش بسيط يوزّع الأسماء على درجات لونية متباعدة
function colorFromName(name?: string | null): string {
  let hash = 0;
  for (const char of (name ?? '').trim()) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 360;
  }
  // تشبّع وإضاءة ثابتان يقرآن جيدًا مع نص أبيض في الوضعين الفاتح والداكن
  return `hsl(${hash}, 55%, 42%)`;
}

export function Avatar({
  name,
  src,
  size = 36,
}: {
  name?: string | null;
  src?: string | null;
  size?: number;
}) {
  // فشل تحميل الصورة (رابط مكسور مثلًا) يرجعنا تلقائيًا لحرف الاسم
  const [broken, setBroken] = useState(false);

  if (src && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name ?? ''}
        onError={() => setBroken(true)}
        style={{ width: size, height: size }}
        className="flex-none rounded-full border border-[var(--line)] object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.45),
        backgroundColor: colorFromName(name),
      }}
      className="flex flex-none items-center justify-center rounded-full font-bold text-white"
    >
      {firstLetter(name)}
    </span>
  );
}
