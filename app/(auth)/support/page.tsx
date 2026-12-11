import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Texnik yordam" };

export default function SupportPage() {
  const email = process.env.SUPPORT_EMAIL;
  const phone = process.env.SUPPORT_PHONE;
  return (
    <div className="w-full max-w-sm">
      <div className="mb-3 grid size-11 place-items-center rounded-xl bg-secondary text-accent"><LifeBuoy className="size-5" /></div>
      <h1 className="text-2xl font-extrabold text-brand">Texnik yordam</h1>
      {email || phone ? (
        <dl className="mt-4 space-y-2 text-sm">
          {email && (<div><dt className="text-xs font-semibold text-muted">Email</dt><dd><a className="text-accent hover:underline" href={`mailto:${email}`}>{email}</a></dd></div>)}
          {phone && (<div><dt className="text-xs font-semibold text-muted">Telefon</dt><dd>{phone}</dd></div>)}
        </dl>
      ) : (
        <p className="mt-2 text-sm text-muted">Texnik yordam aloqa ma’lumotlari hali sozlanmagan (SUPPORT_EMAIL, SUPPORT_PHONE). Universitet axborot texnologiyalari bo‘limiga murojaat qiling.</p>
      )}
      <Button asChild variant="outline" className="mt-6"><Link href="/login">Kirish sahifasiga qaytish</Link></Button>
    </div>
  );
}
