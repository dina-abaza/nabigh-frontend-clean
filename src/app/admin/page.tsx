import { redirect } from 'next/navigation';

// جذر لوحة الأدمن بلا صفحة خاصة به — يحوّل لإدارة الكورسات بدل ما يرجع 404
export default function AdminIndexPage() {
  redirect('/admin/courses');
}
