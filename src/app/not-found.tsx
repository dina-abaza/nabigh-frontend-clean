import Link from 'next/link';
import { primaryButtonClass } from '@/lib/ui';

// صفحة 404 عربية موحّدة بدل صفحة Next.js الافتراضية الإنجليزية بلا تنسيق
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="font-heading text-6xl font-extrabold text-[var(--heading)]">404</p>
      <h1 className="font-heading text-xl font-bold text-[var(--heading)]">الصفحة دي مش موجودة</h1>
      <p className="text-sm text-[var(--ink-muted)]">الرابط اللي فتحته غلط أو الصفحة اتنقلت.</p>
      <Link href="/" className={primaryButtonClass}>
        الرجوع للرئيسية
      </Link>
    </main>
  );
}
