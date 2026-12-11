import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <p className="text-5xl font-extrabold text-brand">404</p>
        <p className="mt-2 text-sm text-muted">Sahifa topilmadi yoki o‘chirilgan.</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm font-semibold text-accent hover:underline">Bosh sahifaga qaytish</Link>
      </div>
    </main>
  );
}
