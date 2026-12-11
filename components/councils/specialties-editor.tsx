"use client";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox, Select } from "@/components/ui/input";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { setCouncilSpecialtiesAction } from "@/features/councils/actions";
import type { CouncilSpecialty } from "@/types/domain";

export function SpecialtiesEditor({ councilId, initial, options }: { councilId: string; initial: CouncilSpecialty[]; options: { id: string; code: string; name: string }[] }) {
  const [items, setItems] = useState(initial);
  const [adding, setAdding] = useState("");
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(items) !== JSON.stringify(initial);
  const byId = new Map(options.map((o) => [o.id, o]));
  const available = options.filter((o) => !items.some((i) => i.specialty_id === o.id));
  const update = (idx: number, patch: Partial<CouncilSpecialty>) => setItems((list) => list.map((x, i) => (i === idx ? { ...x, ...patch } : x)));

  return (
    <div>
      <Table>
        <thead><tr><Th>Shifr</Th><Th>Ixtisoslik</Th><Th>Turi</Th><Th className="text-center">PhD</Th><Th className="text-center">DSc</Th><Th /></tr></thead>
        <tbody>
          {items.map((it, idx) => {
            const sp = byId.get(it.specialty_id);
            return (
              <Tr key={it.specialty_id}>
                <Td className="font-mono text-xs font-semibold">{sp?.code ?? "?"}</Td>
                <Td>{sp?.name ?? "Arxivlangan ixtisoslik"}</Td>
                <Td>
                  <Select value={it.kind} onChange={(e) => update(idx, { kind: e.target.value as CouncilSpecialty["kind"] })} className="h-8 w-40 text-xs" aria-label="Ixtisoslik turi">
                    <option value="permanent">Doimiy</option>
                    <option value="one_time">Bir martalik</option>
                  </Select>
                </Td>
                <Td className="text-center"><Checkbox checked={it.degree_phd} onChange={(e) => update(idx, { degree_phd: e.target.checked })} aria-label="PhD" /></Td>
                <Td className="text-center"><Checkbox checked={it.degree_dsc} onChange={(e) => update(idx, { degree_dsc: e.target.checked })} aria-label="DSc" /></Td>
                <Td className="text-right"><Button variant="ghost" size="icon" onClick={() => setItems((l) => l.filter((_, i) => i !== idx))} aria-label="Olib tashlash"><Trash2 className="text-error" /></Button></Td>
              </Tr>
            );
          })}
          {!items.length && <tr><Td colSpan={6} className="py-6 text-center text-sm text-muted">Ixtisosliklar biriktirilmagan</Td></tr>}
        </tbody>
      </Table>
      <div className="flex flex-wrap items-center gap-2 p-3">
        <Select value={adding} onChange={(e) => setAdding(e.target.value)} className="h-8 max-w-sm text-xs" aria-label="Qo‘shiladigan ixtisoslik">
          <option value="">Ixtisoslik tanlang…</option>
          {available.map((o) => <option key={o.id} value={o.id}>{o.code} — {o.name}</option>)}
        </Select>
        <Button size="sm" variant="secondary" disabled={!adding} onClick={() => { setItems((l) => [...l, { specialty_id: adding, kind: "permanent", degree_phd: true, degree_dsc: true }]); setAdding(""); }}>
          <Plus /> Qo‘shish
        </Button>
        <div className="ml-auto flex gap-2">
          {dirty && <Button size="sm" variant="outline" onClick={() => setItems(initial)} disabled={pending}>Bekor qilish</Button>}
          <Button size="sm" disabled={!dirty || pending} onClick={() => start(async () => {
            const res = await setCouncilSpecialtiesAction(councilId, items);
            if (res.error) toast.error(res.error); else toast.success("Ixtisosliklar saqlandi");
          })}>{pending ? "Saqlanmoqda…" : "O‘zgarishlarni saqlash"}</Button>
        </div>
      </div>
    </div>
  );
}
