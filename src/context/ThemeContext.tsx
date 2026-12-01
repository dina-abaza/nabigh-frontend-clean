'use client';

// مزوّد الثيم: الاختيار (light | dark | system) محفوظ في localStorage بمفتاح "theme".
// الكلاس dark على <html> بيتحط قبل أول رسم من سكريبت في layout (عشان مفيش وميض)،
// وهنا بنزامنه بس لما المستخدم يغيّر الاختيار أو يتغيّر إعداد الجهاز.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme';

type ThemeContextValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  // بيبدّل بين فاتح وداكن حسب الشكل الحالي الفعلي
  toggle: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

function applyTheme(isDark: boolean) {
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // الاختيار مش بيتعرض في الواجهة (الأيقونة بالـCSS)، فقراءته من التخزين وقت الإنشاء آمنة
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    typeof window === 'undefined' ? 'system' : readStoredPreference(),
  );

  // لما الاختيار "system" نتابع تغيّر إعداد الجهاز لحظيًا
  useEffect(() => {
    if (preference !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => applyTheme(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      if (next === 'system') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // التخزين ممكن يكون مقفول (وضع خاص): الاختيار يشتغل للجلسة بس
    }
    if (next !== 'system') applyTheme(next === 'dark');
  }, []);

  const toggle = useCallback(() => {
    const isDark = document.documentElement.classList.contains('dark');
    setPreference(isDark ? 'light' : 'dark');
  }, [setPreference]);

  const value = useMemo(
    () => ({ preference, setPreference, toggle }),
    [preference, setPreference, toggle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme لازم يتستخدم جوه ThemeProvider');
  return context;
}
