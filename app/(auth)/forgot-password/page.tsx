import Link from "next/link";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Parolni tiklash" };

// Ochiq ro'yxatdan o'tish va o'z-o'zini tiklash yo'q: parolni faqat administrator
// tiklaydi (vaqtinchalik parol bir marta ko'rsatiladi). Email orqali havola
// yuborish Email integratsiyasi sozlangandan keyin qo'shiladi.
export default function ForgotPasswordPage() {
  return (
    <div className="w-full max-w-sm">
      <div className="mb-3 grid size-11 place-items-center rounded-xl bg-secondary text-accent"><KeyRound className="size-5" /></div>
      <h1 className="text-2xl font-extrabold text-brand">Parolni tiklash</h1>
      <p className="mt-2 text-sm text-muted">
        Xavfsizlik siyosatiga ko‘ra parolni faqat tizim administratori yoki ilmiy kengash kotibi tiklaydi.
        Administrator sizga yangi vaqtinchalik parol beradi va birinchi kirishda uni o‘zgartirishingiz talab qilinadi.
      </p>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-text">
        <li>Loginingizni aniq ko‘rsating (masalan, <code>phd.2026.0001</code>).</li>
        <li>Parolni email yoki messenjer orqali so‘ramang va yubormang.</li>
      </ul>
      <div className="mt-6 flex gap-2">
        <Button asChild variant="outline"><Link href="/login">Kirish sahifasiga qaytish</Link></Button>
        <Button asChild variant="ghost"><Link href="/support">Texnik yordam</Link></Button>
      </div>
    </div>
  );
}
