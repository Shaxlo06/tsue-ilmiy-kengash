import Image from "next/image";
import { getDictionary } from "@/lib/i18n/server";
import { LocaleSwitcher } from "@/components/auth/locale-switcher";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const { t, locale } = await getDictionary();
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="geo-pattern relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-[#174D30]/45" aria-hidden />
        <div className="relative flex items-center gap-3">
          <Image src="/brand/logo-placeholder.svg" alt="Logotip (vaqtinchalik)" width={48} height={48} priority />
          <div>
            <p className="text-lg font-extrabold leading-tight text-brand">{t.appName}</p>
            <p className="text-xs font-semibold text-brand/80">{t.org}</p>
          </div>
        </div>
        <div className="relative max-w-lg rounded-2xl bg-white/75 p-6 shadow-[var(--shadow-soft)] backdrop-blur-sm dark:bg-card/80">
          <p className="text-2xl font-extrabold leading-snug text-brand">{t.subtitle}</p>
          <p className="mt-3 text-sm text-muted">PhD · DSc · Ilmiy seminar · Ekspertiza · Himoya · OAK</p>
        </div>
      </section>
      <section className="flex flex-col">
        <div className="flex items-center justify-between px-6 pt-5">
          <div className="flex items-center gap-2 lg:invisible">
            <Image src="/brand/logo-placeholder.svg" alt="" width={32} height={32} />
            <span className="text-sm font-extrabold text-brand">{t.appName}</span>
          </div>
          <LocaleSwitcher locale={locale} />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-10">{children}</div>
      </section>
    </main>
  );
}
