import { requirePagePermission } from "@/lib/auth/session";
import { INTEGRATIONS, integrationStatus } from "@/lib/integrations/registry";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Td, Th, Tr } from "@/components/ui/table";

export const metadata = { title: "Integratsiyalar" };

const LABEL = { not_configured: ["neutral", "Not Configured"], adapter_pending: ["warning", "Kalit bor · adapter ishlab chiqilmoqda"], active: ["success", "Faol"] } as const;

export default async function IntegrationsPage() {
  const s = await requirePagePermission("integrations.view");
  return (
    <div>
      <PageHeader title="Integratsiyalar" description="Tashqi tizimlar bilan bog‘lanish holati. Rasmiy API yoki ruxsat bo‘lmasa, integratsiya ishlayotgandek ko‘rsatilmaydi." />
      <Card>
        <Table>
          <thead><tr><Th>Tizim</Th><Th>Vazifasi</Th><Th>Sozlama kalitlari</Th><Th>Reja bosqichi</Th><Th>Holat</Th></tr></thead>
          <tbody>
            <Tr><Td className="font-semibold">Supabase (DB, Auth, Storage, Realtime)</Td><Td className="text-xs text-muted">Asosiy ma’lumotlar bazasi va autentifikatsiya</Td><Td className="font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_URL …</Td><Td>3–4</Td><Td>{s.mode === "supabase" ? <Badge tone="success">Faol</Badge> : <Badge tone="demo">Lokal demo rejim</Badge>}</Td></Tr>
            {INTEGRATIONS.map((i) => {
              const [tone, text] = LABEL[integrationStatus(i)];
              return (
                <Tr key={i.key}>
                  <Td className="font-semibold">{i.name}</Td>
                  <Td className="text-xs text-muted">{i.purpose}</Td>
                  <Td className="font-mono text-[11px]">{i.env.join(", ")}</Td>
                  <Td className="tabular-nums">{i.phase}</Td>
                  <Td><Badge tone={tone}>{text}</Badge></Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
