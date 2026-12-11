import Link from "next/link";
import { Users } from "lucide-react";
import { requirePagePermission } from "@/lib/auth/session";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { formatDate } from "@/lib/utils";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { ROLES } from "@/types/domain";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { CreateUserDialog } from "@/components/users/create-user-dialog";

export const metadata = { title: "Foydalanuvchilar" };

const STATUS = { active: ["success", "Faol"], inactive: ["neutral", "Faol emas"], blocked: ["error", "Bloklangan"] } as const;

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  const s = await requirePagePermission("users.view");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const role = typeof sp.role === "string" && (ROLES as readonly string[]).includes(sp.role) ? sp.role : "";
  const council = typeof sp.council === "string" ? sp.council : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const store = getStore();
  const [users, assignments, councils] = await Promise.all([store.listUsers(), store.listAssignments(), store.listCouncils({ councilIds: null, includeArchived: true })]);
  const code = new Map(councils.map((c) => [c.id, shortCouncilCode(c.code)]));
  const rows = users.filter((u) => {
    const ua = assignments.filter((a) => a.user_id === u.id && a.is_active);
    if (q && !u.username.includes(q) && !u.full_name.toLowerCase().includes(q)) return false;
    if (role && !ua.some((a) => a.role === role)) return false;
    if (council && !ua.some((a) => a.council_id === council)) return false;
    if (status && u.status !== status) return false;
    return true;
  });
  return (
    <div>
      <PageHeader title="Foydalanuvchilar" description="Hisoblar, rollar va ilmiy kengashlarga biriktirish" actions={can(s.active, "users.manage") && <CreateUserDialog councils={councils.filter((c) => c.status === "active").map((c) => ({ id: c.id, label: `${shortCouncilCode(c.code)} — ${c.name}` }))} />} />
      <Card>
        <form className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Input name="q" defaultValue={q} placeholder="Login yoki F.I.Sh." className="max-w-56" aria-label="Qidirish" />
          <Select name="role" defaultValue={role} className="max-w-56" aria-label="Rol"><option value="">Barcha rollar</option>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</Select>
          <Select name="council" defaultValue={council} className="max-w-44" aria-label="Kengash"><option value="">Barcha kengashlar</option>{councils.map((c) => <option key={c.id} value={c.id}>{shortCouncilCode(c.code)}</option>)}</Select>
          <Select name="status" defaultValue={status} className="max-w-40" aria-label="Holat"><option value="">Barcha holatlar</option><option value="active">Faol</option><option value="inactive">Faol emas</option><option value="blocked">Bloklangan</option></Select>
          <Button size="sm" variant="secondary" type="submit">Filtrlash</Button>
          <span className="ml-auto text-xs text-muted">{rows.length} / {users.length}</span>
        </form>
        {rows.length === 0 ? <EmptyState icon={Users} title="Foydalanuvchi topilmadi" /> : (
          <Table>
            <thead><tr><Th>F.I.Sh.</Th><Th>Login</Th><Th>Rollar</Th><Th>Oxirgi kirish</Th><Th>Holat</Th></tr></thead>
            <tbody>
              {rows.map((u) => {
                const st = STATUS[u.status];
                return (
                  <Tr key={u.id}>
                    <Td><Link href={`/users/${u.id}`} className="font-semibold text-brand hover:text-accent">{u.full_name}</Link>{u.position && <span className="block text-[11px] text-muted">{u.position}</span>}</Td>
                    <Td className="font-mono text-xs">{u.username}</Td>
                    <Td><div className="flex max-w-md flex-wrap gap-1">{assignments.filter((a) => a.user_id === u.id && a.is_active).map((a) => <Badge key={a.id} tone="green">{ROLE_LABELS[a.role]}{a.council_id ? ` · ${code.get(a.council_id)}` : ""}</Badge>)}</div></Td>
                    <Td className="text-xs text-muted">{formatDate(u.last_login_at, true)}</Td>
                    <Td><div className="flex flex-col items-start gap-1"><Badge tone={st[0]}>{st[1]}</Badge>{u.must_change_password && <Badge tone="warning">Parol almashtirilishi kerak</Badge>}</div></Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
