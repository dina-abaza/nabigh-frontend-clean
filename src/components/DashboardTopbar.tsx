'use client';

import { useAuth } from '@/context/AuthContext';
import { ThemeToggle } from '@/components/ThemeToggle';
import { NotificationBell } from '@/components/NotificationBell';
import { Avatar } from '@/components/Avatar';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'صباح الخير';
  if (hour < 18) return 'مساء الخير';
  return 'مساء الخير';
}

export function DashboardTopbar() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="mt-14 flex items-center justify-between border-b border-[var(--line)] bg-[var(--surface)] px-6 py-3 md:mt-0">
      <div className="flex items-center gap-2">
        <Avatar name={user.name} src={user.avatarUrl} size={32} />
        <p className="truncate text-sm text-[var(--ink-muted)]">
          {greeting()}، <span className="font-bold text-[var(--ink)]">{user.name}</span> 👋
        </p>
      </div>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <NotificationBell />
      </div>
    </div>
  );
}
