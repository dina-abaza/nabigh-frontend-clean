'use client';

import { useTheme } from '@/context/ThemeContext';

// زرار التبديل بين الفاتح والداكن. الأيقونة بتتحدد بالـCSS (كلاس dark على <html>)
// مش بالـstate، فمفيش اختلاف بين السيرفر والكلاينت ومفيش وميض.
export function ThemeToggle() {
  const { toggle } = useTheme();

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="تبديل الوضع الداكن"
      title="تبديل الوضع الداكن"
      className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--heading)]"
    >
      {/* قمر: بيظهر في الوضع الفاتح */}
      <svg className="dark:hidden" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      {/* شمس: بتظهر في الوضع الداكن */}
      <svg className="hidden dark:block" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
}
