"use client";
import { useState, useTransition } from "react";
import { Ban, KeyRound, LockOpen, LogOut, Plus, RotateCcw, Trash2, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import {
  addAssignmentAction, forcePasswordChangeAction, removeAssignmentAction, resetPasswordAction, revokeSessionsAction, setUserStatusAction, unlockUserAction,
} from "@/features/users/actions";
import { GLOBAL_ROLES, ROLE_LABELS } from "@/lib/auth/permissions";
import { ROLES, type Role } from "@/types/domain";
import { TempPasswordPanel } from "./temp-password-panel";

export function AccountActions({ id, username, status, locked, self }: { id: string; username: string; status: "active" | "inactive" | "blocked"; locked: boolean; self: boolean }) {
  const [temp, setTemp] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmButton variant="outline" size="sm" title="Parolni tiklash" description="Yangi vaqtinchalik parol yaratiladi, barcha faol sessiyalar yopiladi va keyingi kirishda parolni o‘zgartirish majburiy bo‘ladi." confirmLabel="Tiklash"
        action={async () => { const r = await resetPasswordAction(id); if (r.tempPassword) setTemp(r.tempPassword); return r; }}>
        <RotateCcw /> Parolni tiklash
      </ConfirmButton>
      <ConfirmButton variant="outline" size="sm" title="Parolni majburiy almashtirish" description="Foydalanuvchi keyingi kirishda parolni o‘zgartirishi shart bo‘ladi." action={() => forcePasswordChangeAction(id)} successMessage="Belgilandi">
        <KeyRound /> Majburiy almashtirish
      </ConfirmButton>
      <ConfirmButton variant="outline" size="sm" title="Sessiyalarni yopish" description="Foydalanuvchining barcha qurilmalardagi faol sessiyalari bekor qilinadi." action={() => revokeSessionsAction(id)} successMessage="Sessiyalar yopildi">
        <LogOut /> Sessiyalarni yopish
      </ConfirmButton>
      {locked && <ConfirmButton variant="outline" size="sm" title="Blokdan chiqarish" description="Noto‘g‘ri urinishlar hisoblagichi nolga tushiriladi." action={() => unlockUserAction(id)} successMessage="Blokdan chiqarildi"><LockOpen /> Blokdan chiqarish</ConfirmButton>}
      {!self && status !== "active" && <ConfirmButton variant="secondary" size="sm" title="Hisobni faollashtirish" description="Foydalanuvchi tizimga qayta kira oladi." action={() => setUserStatusAction(id, "active")} successMessage="Faollashtirildi"><UserCheck /> Faollashtirish</ConfirmButton>}
      {!self && status === "active" && <ConfirmButton variant="outline" size="sm" title="Hisobni nofaol qilish" description="Foydalanuvchi tizimga kira olmaydi; sessiyalari yopiladi. Ma’lumotlar saqlanadi." action={() => setUserStatusAction(id, "inactive")} successMessage="Nofaol qilindi"><UserX /> Nofaol qilish</ConfirmButton>}
      {!self && status !== "blocked" && <ConfirmButton variant="danger" size="sm" title="Hisobni bloklash" description="Hisob bloklanadi va barcha sessiyalar darhol yopiladi." confirmLabel="Bloklash" action={() => setUserStatusAction(id, "blocked")} successMessage="Bloklandi"><Ban /> Bloklash</ConfirmButton>}
      <Dialog open={Boolean(temp)} onClose={() => setTemp(null)} title="Yangi vaqtinchalik parol">
        {temp && <TempPasswordPanel username={username} password={temp} onDone={() => setTemp(null)} />}
      </Dialog>
    </div>
  );
}

export function AddRoleForm({ userId, councils }: { userId: string; councils: { id: string; label: string }[] }) {
  const [role, setRole] = useState<Role>("COUNCIL_MEMBER");
  const [council, setCouncil] = useState(councils[0]?.id ?? "");
  const [pending, start] = useTransition();
  const global = GLOBAL_ROLES.includes(role);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={role} onChange={(e) => setRole(e.target.value as Role)} className="h-8 max-w-56 text-xs" aria-label="Rol">
        {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
      </Select>
      <Select value={global ? "" : council} disabled={global} onChange={(e) => setCouncil(e.target.value)} className="h-8 max-w-60 text-xs" aria-label="Kengash">
        {global ? <option value="">Global</option> : councils.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </Select>
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => {
        const r = await addAssignmentAction({ user_id: userId, role, council_id: global ? "" : council });
        if (r.error) toast.error(r.error); else toast.success("Rol biriktirildi");
      })}><Plus /> Rol biriktirish</Button>
    </div>
  );
}

export function RemoveRoleButton({ userId, assignmentId, label }: { userId: string; assignmentId: string; label: string }) {
  return (
    <ConfirmButton variant="ghost" size="icon" aria-label={`${label} rolini olib tashlash`} title="Rolni olib tashlash" description={`“${label}” roli bekor qilinadi. Tarix audit jurnalida saqlanadi.`} confirmLabel="Olib tashlash" action={() => removeAssignmentAction(userId, assignmentId)} successMessage="Rol olib tashlandi">
      <Trash2 className="text-error" />
    </ConfirmButton>
  );
}
