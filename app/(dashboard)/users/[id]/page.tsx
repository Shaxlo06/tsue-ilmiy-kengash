import { notFound } from "next/navigation";
import { requirePagePermission } from "@/lib/auth/session";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { formatDate } from "@/lib/utils";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { AccountActions, AddRoleForm, RemoveRoleButton } from "@/components/users/user-actions";

export const metadata = { title: "Foydalanuvchi" };

export default async function UserDetailPage({ params }: PageProps<"/users/[id]">) {
  const { id } = await params;
  const s = await requirePagePermission("users.view");
  const store = getStore();
  const user = await store.getUser(id);
  if (!user) notFound();
  const manage = can(s.active, "users.manage");
  const [assignments, councils, sessions, logs] = await Promise.all([
    store.listAssignments(id),
    store.listCouncils({ councilIds: null, includeArchived: true }),
    manage ? store.listSessions(id) : Promise.resolve([]),
    store.listAuditLogs({ councilIds: null, limit: 500 }),
  ]);
  const code = new Map(councils.map((c) => [c.id, `${shortCouncilCode(c.code)} — ${c.name}`]));
  const logins = logs.filter((l) => l.entity_id === id && l.action.startsWith("auth.login")).slice(0, 10);
  const locked = Boolean(user.locked_until && new Date(user.locked_until) > new Date());
  const info: [string, string][] = [
    ["Login", user.username], ["Email", user.email ?? "—"], ["Telefon", user.phone ?? "—"],
    ["Ilmiy daraja", user.academic_degree ?? "—"], ["Ilmiy unvon", user.academic_title ?? "—"], ["Lavozim", user.position ?? "—"],
    ["Yaratilgan", formatDate(user.created_at, true)], ["Oxirgi kirish", formatDate(user.last_login_at, true)],
  ];
  return (
    <div className="space-y-4">
      <PageHeader
        title={user.full_name}
        description={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{user.username}</span>
          <Badge tone={user.status === "active" ? "success" : user.status === "blocked" ? "error" : "neutral"}>{user.status === "active" ? "Faol" : user.status === "blocked" ? "Bloklangan" : "Faol emas"}</Badge>
          {locked && <Badge tone="error">Vaqtincha bloklangan ({formatDate(user.locked_until, true)} gacha)</Badge>}
          {user.must_change_password && <Badge tone="warning">Parol almashtirilishi kerak</Badge>}</span>}
      />
      {manage && <Card><CardContent className="py-3"><AccountActions id={user.id} username={user.username} status={user.status} locked={locked} self={user.id === s.user.id} /></CardContent></Card>}
      <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader><CardTitle>Profil</CardTitle></CardHeader>
          <CardContent><dl className="grid grid-cols-[130px_1fr] gap-y-2 text-sm">{info.map(([k, v]) => [<dt key={k} className="text-muted">{k}</dt>, <dd key={`${k}v`} className="font-medium break-all">{v}</dd>])}</dl></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Rollar va kengashlar</CardTitle></CardHeader>
          <Table>
            <thead><tr><Th>Rol</Th><Th>Kengash</Th><Th>Holat</Th><Th>Sana</Th>{manage && <Th />}</tr></thead>
            <tbody>
              {assignments.map((a) => (
                <Tr key={a.id} className={a.is_active ? "" : "opacity-50"}>
                  <Td className="font-semibold">{ROLE_LABELS[a.role]}</Td>
                  <Td className="text-xs">{a.council_id ? code.get(a.council_id) : "Global"}</Td>
                  <Td>{a.is_active ? <Badge tone="success">Faol</Badge> : <Badge>Bekor qilingan</Badge>}</Td>
                  <Td className="text-xs text-muted">{formatDate(a.created_at)}</Td>
                  {manage && <Td className="text-right">{a.is_active && <RemoveRoleButton userId={user.id} assignmentId={a.id} label={ROLE_LABELS[a.role]} />}</Td>}
                </Tr>
              ))}
            </tbody>
          </Table>
          {manage && <div className="border-t border-border p-3"><AddRoleForm userId={user.id} councils={councils.filter((c) => c.status === "active").map((c) => ({ id: c.id, label: code.get(c.id)! }))} /></div>}
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Kirishlar tarixi</CardTitle></CardHeader>
          <Table>
            <thead><tr><Th>Sana</Th><Th>Natija</Th><Th>IP</Th></tr></thead>
            <tbody>{logins.map((l) => <Tr key={l.id}><Td className="text-xs">{formatDate(l.created_at, true)}</Td><Td>{l.action.endsWith("success") ? <Badge tone="success">Muvaffaqiyatli</Badge> : <Badge tone="error">Xato</Badge>}</Td><Td className="font-mono text-xs">{l.ip ?? "—"}</Td></Tr>)}
              {!logins.length && <tr><Td colSpan={3} className="py-6 text-center text-xs text-muted">Yozuvlar yo‘q</Td></tr>}</tbody>
          </Table>
        </Card>
        {manage && (
          <Card>
            <CardHeader><CardTitle>Sessiyalar</CardTitle></CardHeader>
            <Table>
              <thead><tr><Th>Boshlangan</Th><Th>Qurilma</Th><Th>Holat</Th></tr></thead>
              <tbody>{sessions.map((x) => <Tr key={x.id}><Td className="text-xs">{formatDate(x.created_at, true)}</Td><Td className="max-w-64 truncate text-xs text-muted" title={x.user_agent ?? ""}>{x.user_agent ?? "—"}</Td><Td>{x.revoked_at ? <Badge>Yopilgan</Badge> : <Badge tone="success">Faol</Badge>}</Td></Tr>)}
                {!sessions.length && <tr><Td colSpan={3} className="py-6 text-center text-xs text-muted">Sessiyalar yo‘q</Td></tr>}</tbody>
            </Table>
          </Card>
        )}
      </div>
    </div>
  );
}
