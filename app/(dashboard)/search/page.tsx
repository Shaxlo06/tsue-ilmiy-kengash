import Link from "next/link";
import { Search } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Qidiruv" };

/** Global qidiruv: faqat faol rol ruxsat bergan ma'lumotlar ichida. */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const s = await requireSession();
  const raw = (await searchParams).q;
  const q = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  const ql = q.toLowerCase();
  const store = getStore();
  const sections: { title: string; items: { href: string; title: string; sub: string }[] }[] = [];
  if (q.length >= 2) {
    if (can(s.active, "councils.view")) {
      const cs = await store.listCouncils({ councilIds: s.councilIds });
      sections.push({ title: "Ilmiy kengashlar", items: cs.filter((c) => `${c.code} ${c.name}`.toLowerCase().includes(ql)).map((c) => ({ href: `/councils/${c.id}`, title: c.name, sub: c.code })) });
    }
    if (can(s.active, "specialties.view")) {
      const sp = await store.listSpecialties();
      sections.push({ title: "Ixtisosliklar", items: sp.filter((x) => `${x.code} ${x.name}`.toLowerCase().includes(ql)).map((x) => ({ href: "/specialties", title: x.name, sub: x.code })) });
    }
    if (can(s.active, "users.view")) {
      const us = await store.listUsers();
      sections.push({ title: "Foydalanuvchilar", items: us.filter((u) => `${u.username} ${u.full_name}`.toLowerCase().includes(ql)).slice(0, 20).map((u) => ({ href: `/users/${u.id}`, title: u.full_name, sub: u.username })) });
    }
    if (can(s.active, "applicants.view")) {
      const [as, cs] = await Promise.all([store.listApplicants({ councilIds: s.councilIds, q }), store.listCouncils({ councilIds: s.councilIds })]);
      const code = new Map(cs.map((c) => [c.id, shortCouncilCode(c.code)]));
      sections.push({ title: "Talabgorlar", items: as.slice(0, 20).map((a) => ({ href: `/applicants?q=${encodeURIComponent(a.full_name)}`, title: a.full_name, sub: `${a.degree_type === "PHD" ? "PhD" : "DSc"} · ${code.get(a.council_id)} · ${a.dissertation_title}` })) });
    }
  }
  const found = sections.filter((x) => x.items.length);
  return (
    <div>
      <PageHeader title="Qidiruv" />
      <form className="mb-4 flex max-w-xl gap-2"><Input name="q" defaultValue={q} placeholder="Kamida 2 belgi…" autoFocus aria-label="Qidiruv so‘zi" /><Button type="submit"><Search /> Qidirish</Button></form>
      {q.length >= 2 && !found.length && <Card><EmptyState icon={Search} title={`“${q}” bo‘yicha natija topilmadi`} description="Faqat sizning rolingizga ruxsat etilgan ma’lumotlar ichida qidiriladi." /></Card>}
      <div className="grid gap-4 lg:grid-cols-2">
        {found.map((sec) => (
          <Card key={sec.title}>
            <CardHeader><CardTitle>{sec.title}</CardTitle><span className="text-xs text-muted">{sec.items.length}</span></CardHeader>
            <ul>{sec.items.map((it) => <li key={it.href + it.title}><Link href={it.href} className="block border-b border-border/60 px-4 py-2 hover:bg-secondary/50"><span className="block text-sm font-semibold">{it.title}</span><span className="block truncate text-xs text-muted">{it.sub}</span></Link></li>)}</ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
