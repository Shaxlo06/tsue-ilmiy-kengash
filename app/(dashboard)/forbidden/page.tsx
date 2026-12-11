import Link from "next/link";
import { ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Ruxsat yo‘q" };

export default function ForbiddenPage() {
  return (
    <Card className="mx-auto mt-10 max-w-lg">
      <EmptyState icon={ShieldX} title="Bu sahifaga kirish uchun ruxsat yo‘q" description="Joriy rolingiz ushbu bo‘lim yoki ilmiy kengash ma’lumotlariga kirish huquqiga ega emas. Agar boshqa rolingiz bo‘lsa, yuqoridagi rol almashtirgichdan foydalaning." action={<Button asChild variant="outline" className="mt-3"><Link href="/dashboard">Bosh sahifaga qaytish</Link></Button>} />
    </Card>
  );
}
