'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { NotificationBell } from '@/components/NotificationBell';

const DASHBOARD_PATH_PREFIXES = ['/admin', '/teacher', '/my-courses', '/payments', '/profile', '/live-sessions'];

function isDashboardPath(pathname: string) {
  return DASHBOARD_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function SiteHeader() {
  const { user, isLoading } = useAuth();
  const pathname = usePathname();

  // /become-teacher is public and must keep this header even though it
  // starts differently from the dashboard prefixes above.
  if (isDashboardPath(pathname)) return null;

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-6 py-4">
      <Logo />

      <nav className="flex flex-wrap items-center gap-4 text-sm font-medium text-[var(--ink-muted)]">
        <Link href="/courses" className="hover:underline">
          الكورسات
        </Link>
        <ThemeToggle />

        {isLoading ? null : user ? (
          <div className="flex items-center gap-3">
            <NotificationBell />
            <Link
              href="/profile"
              className="rounded-full bg-[var(--chip-active)] px-4 py-1.5 text-sm font-bold text-white"
            >
              حسابي
            </Link>
          </div>
        ) : (
          <>
            <Link href="/become-teacher" className="hover:underline">
              انضم كمدرس
            </Link>
            <Link href="/login" className="text-[var(--heading)] hover:underline">
              دخول
            </Link>
            <Link
              href="/register"
              className="rounded-full bg-[var(--gold-500)] px-4 py-1.5 text-sm font-bold text-[var(--on-gold)]"
            >
              حساب جديد
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
