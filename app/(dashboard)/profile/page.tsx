import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { formatDate } from "@/lib/utils";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Profil" };

export default async function ProfilePage() {
  const s = await requireSession();
  const store = getStore();
  const councils = await store.listCouncils({ councilIds: null, includeArchived: true });
  const code = new Map(councils.map((c) => [c.id, `${shortCouncilCode(c.code)} — ${c.name}`]));
  return (
    <div className="space-y-4">
      <PageHeader title="Profil" description={s.user.username} actions={<Button asChild variant="outline"><Link href="/change-password">Parolni o‘zgartirish</Link></Button>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Shaxsiy ma’lumotlar</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
              <dt className="text-muted">F.I.Sh.</dt><dd className="font-medium">{s.user.full_name}</dd>
              <dt className="text-muted">Email</dt><dd>{s.user.email ?? "—"}</dd>
              <dt className="text-muted">Ilmiy daraja</dt><dd>{s.user.academic_degree ?? "—"}</dd>
              <dt className="text-muted">Lavozim</dt><dd>{s.user.position ?? "—"}</dd>
              <dt className="text-muted">Oxirgi kirish</dt><dd>{formatDate(s.user.last_login_at, true)}</dd>
            </dl>
            <p className="mt-3 text-xs text-muted">Ma’lumotlarni o‘zgartirish uchun administratorga murojaat qiling. Ikki bosqichli autentifikatsiya (2FA) 24-bosqichda qo‘shiladi.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Biriktirilgan rollar</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {s.assignments.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <span><b>{ROLE_LABELS[a.role]}</b><span className="block text-xs text-muted">{a.council_id ? code.get(a.council_id) : "Barcha kengashlar"}</span></span>
                {a.id === s.active.id && <Badge tone="success">Faol</Badge>}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
