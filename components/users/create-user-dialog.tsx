"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { createUserAction, suggestUsernameAction } from "@/features/users/actions";
import { ROLE_LABELS, GLOBAL_ROLES } from "@/lib/auth/permissions";
import { ROLES, type Role } from "@/types/domain";
import { TempPasswordPanel } from "./temp-password-panel";

export function CreateUserDialog({ councils }: { councils: { id: string; label: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ username: string; password: string; userId: string } | null>(null);
  const [role, setRole] = useState<Role>("COUNCIL_MEMBER");
  const [councilId, setCouncilId] = useState(councils[0]?.id ?? "");
  const [degree, setDegree] = useState<"PHD" | "DSC">("PHD");
  const [username, setUsername] = useState("");
  const [pending, start] = useTransition();
  const global = GLOBAL_ROLES.includes(role);

  const close = () => {
    setOpen(false);
    if (result) router.push(`/users/${result.userId}`);
    setResult(null);
    setErrors({});
    setUsername("");
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus /> Yangi foydalanuvchi</Button>
      <Dialog open={open} onClose={close} title={result ? "Hisob yaratildi" : "Yangi foydalanuvchi"} description={result ? undefined : "Ochiq ro‘yxatdan o‘tish yo‘q: hisoblar faqat administrator tomonidan yaratiladi."}>
        {result ? (
          <TempPasswordPanel username={result.username} password={result.password} onDone={close} />
        ) : (
          <form
            className="grid gap-3 sm:grid-cols-2"
            action={(fd) =>
              start(async () => {
                const values = Object.fromEntries(["username", "full_name", "email", "phone", "academic_degree", "academic_title", "position"].map((k) => [k, String(fd.get(k) ?? "")]));
                const res = await createUserAction(values, { role, council_id: global ? "" : councilId });
                if (res.fieldErrors) setErrors(res.fieldErrors);
                if (res.error) toast.error(res.error);
                if (res.tempPassword && res.userId) setResult({ username: values.username.toLowerCase(), password: res.tempPassword, userId: res.userId });
              })
            }
          >
            <div>
              <Label htmlFor="cu-role">Asosiy rol</Label>
              <Select id="cu-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="cu-council">Ilmiy kengash</Label>
              <Select id="cu-council" value={global ? "" : councilId} disabled={global} onChange={(e) => setCouncilId(e.target.value)}>
                {global ? <option value="">Global rol — barcha kengashlar</option> : councils.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </Select>
            </div>
            {role === "APPLICANT" && (
              <div>
                <Label htmlFor="cu-degree">Ilmiy daraja</Label>
                <Select id="cu-degree" value={degree} onChange={(e) => setDegree(e.target.value as "PHD" | "DSC")}><option value="PHD">PhD</option><option value="DSC">DSc</option></Select>
              </div>
            )}
            <div className="sm:col-span-2">
              <Label htmlFor="cu-username">Login</Label>
              <div className="flex gap-2">
                <Input id="cu-username" name="username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="azo.2303.004" autoComplete="off" aria-invalid={Boolean(errors.username)} />
                <Button type="button" variant="secondary" disabled={pending} onClick={() => start(async () => { const u = await suggestUsernameAction(role, global ? null : councilId, degree); if (u) setUsername(u); })}><Wand2 /> Taklif</Button>
              </div>
              <FieldError>{errors.username}</FieldError>
            </div>
            <div className="sm:col-span-2"><Label htmlFor="cu-fio">F.I.Sh.</Label><Input id="cu-fio" name="full_name" aria-invalid={Boolean(errors.full_name)} /><FieldError>{errors.full_name}</FieldError></div>
            <div><Label htmlFor="cu-email">Email (ixtiyoriy)</Label><Input id="cu-email" name="email" type="email" aria-invalid={Boolean(errors.email)} /><FieldError>{errors.email}</FieldError></div>
            <div><Label htmlFor="cu-phone">Telefon (ixtiyoriy)</Label><Input id="cu-phone" name="phone" /></div>
            <div><Label htmlFor="cu-deg">Ilmiy daraja</Label><Input id="cu-deg" name="academic_degree" placeholder="i.f.d." /></div>
            <div><Label htmlFor="cu-title">Ilmiy unvon</Label><Input id="cu-title" name="academic_title" placeholder="professor" /></div>
            <div className="sm:col-span-2"><Label htmlFor="cu-pos">Lavozim / ish joyi</Label><Input id="cu-pos" name="position" /></div>
            <p className="text-xs text-muted sm:col-span-2">Saqlangach, 18 belgili kriptografik tasodifiy vaqtinchalik parol bir marta ko‘rsatiladi.</p>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="outline" onClick={close}>Bekor qilish</Button>
              <Button type="submit" disabled={pending}>{pending ? "Yaratilmoqda…" : "Hisob yaratish"}</Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
