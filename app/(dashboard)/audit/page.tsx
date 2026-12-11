import { History } from "lucide-react";
import { requirePagePermission } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata = { title: "Audit jurnali" };

const GROUPS: Record<string, string> = { "auth.": "Autentifikatsiya", "user.": "Foydalanuvchilar", "role.": "Rollar", "council.": "Kengashlar", "specialty.": "Ixtisosliklar", "session.": "Sessiyalar", "authz.": "Ruxsat rad etilgan" };

export default async function AuditPage({ searchParams }: PageProps<"/audit">) {
  const s = await requirePagePermission("audit.view");
  const sp = await searchParams;
  const action = typeof sp.action === "string" && sp.action in GROUPS ? sp.action : undefined;
  const logs = await getStore().listAuditLogs({ councilIds: s.councilIds, action, limit: 300 });
  return (
    <div>
      <PageHeader title="Audit jurnali" description="Muhim amallar tarixi. Parollar, kalitlar va maxfiy ovozlar jurnalga yozilmaydi." />
      <Card>
        <form className="flex items-center gap-2 border-b border-border p-3">
          <Select name="action" defaultValue={action ?? ""} className="max-w-60" aria-label="Amal turi"><option value="">Barcha amallar</option>{Object.entries(GROUPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Button size="sm" variant="secondary" type="submit">Filtrlash</Button>
          <span className="ml-auto text-xs text-muted">Oxirgi {logs.length} ta yozuv</span>
        </form>
        {logs.length === 0 ? <EmptyState icon={History} title="Yozuvlar yo‘q" /> : (
          <Table>
            <thead><tr><Th>Vaqt</Th><Th>Foydalanuvchi</Th><Th>Amal</Th><Th>Obyekt</Th><Th>Tafsilot</Th><Th>IP</Th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <Tr key={l.id}>
                  <Td className="whitespace-nowrap text-xs">{formatDate(l.created_at, true)}</Td>
                  <Td className="font-mono text-xs">{l.actor_username ?? "—"}</Td>
                  <Td><Badge tone={l.action.includes("failed") || l.action.includes("denied") ? "error" : l.action.startsWith("auth") ? "info" : "green"}>{l.action}</Badge></Td>
                  <Td className="text-xs text-muted">{l.entity_type}</Td>
                  <Td className="max-w-72 truncate font-mono text-[11px] text-muted" title={JSON.stringify(l.details)}>{Object.keys(l.details ?? {}).length ? JSON.stringify(l.details) : ""}</Td>
                  <Td className="font-mono text-xs text-muted">{l.ip ?? "—"}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
