"use client";
import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { TempPasswordPanel } from "@/components/users/temp-password-panel";
import { applicantSchema, type ApplicantFormValues } from "@/validations/applicant";
import { createApplicantAction, updateApplicantAction } from "@/features/applicants/actions";

export type CouncilOption = {
  id: string;
  label: string;
  specialties: { id: string; label: string; phd: boolean; dsc: boolean }[];
};

export function ApplicantForm({
  id,
  defaults,
  councils,
  canCreateAccount,
}: {
  id?: string;
  defaults: ApplicantFormValues;
  councils: CouncilOption[];
  canCreateAccount: boolean;
}) {
  const router = useRouter();
  const { register, handleSubmit, control } = useForm<ApplicantFormValues>({ defaultValues: defaults });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [createAccount, setCreateAccount] = useState(false);
  const [created, setCreated] = useState<{ id: string; username: string; tempPassword: string } | null>(null);
  const [pending, start] = useTransition();
  const councilId = useWatch({ control, name: "council_id" });
  const degree = useWatch({ control, name: "degree_type" });
  const specialties = useMemo(
    () => (councils.find((c) => c.id === councilId)?.specialties ?? []).filter((s) => (degree === "DSC" ? s.dsc : s.phd)),
    [councils, councilId, degree],
  );

  const onSubmit = (raw: ApplicantFormValues) => {
    // Tahrirlashda kengash o'zgarmaydi (disabled maydon qiymati yuborilmaydi)
    const values = { ...raw, council_id: id ? defaults.council_id : raw.council_id };
    const parsed = applicantSchema.safeParse(values);
    if (!parsed.success) {
      const fe: Record<string, string> = {};
      for (const i of parsed.error.issues) fe[String(i.path[0])] ??= i.message;
      setErrors(fe);
      toast.error("Formadagi xatolarni tuzating");
      return;
    }
    setErrors({});
    start(async () => {
      const res = id ? await updateApplicantAction(id, values) : await createApplicantAction(values, createAccount);
      if (res.fieldErrors) setErrors(res.fieldErrors);
      if (res.account && res.applicantId) {
        setCreated({ id: res.applicantId, ...res.account });
        return;
      }
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(id ? "Ma’lumotlar saqlandi" : "Talabgor ro‘yxatga olindi");
      router.push(`/applicants/${res.applicantId}`);
    });
  };

  if (created)
    return (
      <Card className="max-w-xl">
        <CardHeader><CardTitle>Talabgor ro‘yxatga olindi va hisob yaratildi</CardTitle></CardHeader>
        <CardContent>
          <TempPasswordPanel username={created.username} password={created.tempPassword} onDone={() => router.push(`/applicants/${created.id}`)} />
        </CardContent>
      </Card>
    );

  const err = (k: keyof ApplicantFormValues) => <FieldError>{errors[k]}</FieldError>;
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 xl:grid-cols-2" noValidate>
      <Card>
        <CardHeader><CardTitle>Talabgor</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="full_name">F.I.Sh.</Label>
            <Input id="full_name" {...register("full_name")} aria-invalid={Boolean(errors.full_name)} autoComplete="off" />
            {err("full_name")}
          </div>
          <div>
            <Label htmlFor="birth_date">Tug‘ilgan sana</Label>
            <Input id="birth_date" type="date" {...register("birth_date")} aria-invalid={Boolean(errors.birth_date)} />
            {err("birth_date")}
          </div>
          <div>
            <Label htmlFor="degree_type">Ilmiy daraja</Label>
            <Select id="degree_type" {...register("degree_type")} aria-invalid={Boolean(errors.degree_type)}>
              <option value="PHD">PhD — falsafa doktori</option>
              <option value="DSC">DSc — fan doktori</option>
            </Select>
            {err("degree_type")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="supervisor_name">Ilmiy rahbar (maslahatchi)</Label>
            <Input id="supervisor_name" {...register("supervisor_name")} placeholder="F.I.Sh., ilmiy darajasi" />
            {err("supervisor_name")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="performing_organization">Dissertatsiya bajarilgan tashkilot</Label>
            <Input id="performing_organization" {...register("performing_organization")} />
            {err("performing_organization")}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Kengash va dissertatsiya</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="council_id">Ilmiy kengash</Label>
            <Select id="council_id" {...register("council_id")} disabled={Boolean(id)} aria-invalid={Boolean(errors.council_id)}>
              <option value="">— Tanlang —</option>
              {councils.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
            {err("council_id")}
          </div>
          <div>
            <Label htmlFor="specialty_id">Ixtisoslik</Label>
            <Select id="specialty_id" {...register("specialty_id")} aria-invalid={Boolean(errors.specialty_id)} disabled={!specialties.length}>
              <option value="">{councilId ? (specialties.length ? "— Tanlang —" : "Bu daraja uchun ixtisoslik yo‘q") : "Avval kengashni tanlang"}</option>
              {specialties.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </Select>
            {err("specialty_id")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="dissertation_title">Dissertatsiya mavzusi</Label>
            <Textarea id="dissertation_title" rows={4} {...register("dissertation_title")} aria-invalid={Boolean(errors.dissertation_title)} />
            {err("dissertation_title")}
          </div>
          {!id && canCreateAccount && (
            <label className="flex items-start gap-2 text-sm sm:col-span-2">
              <Checkbox checked={createAccount} onChange={(e) => setCreateAccount(e.target.checked)} className="mt-0.5" />
              <span>
                <span className="font-semibold">Talabgor uchun tizimga kirish hisobini yaratish</span>
                <span className="block text-xs text-muted">Login avtomatik (phd.2026.0001 kabi), vaqtinchalik parol faqat bir marta ko‘rsatiladi.</span>
              </span>
            </label>
          )}
          {!id && !canCreateAccount && (
            <p className="text-xs text-muted sm:col-span-2">Talabgorning tizimga kirish hisobini Super Admin yaratadi.</p>
          )}
        </CardContent>
      </Card>
      <div className="flex justify-end gap-2 xl:col-span-2">
        <Button asChild variant="ghost"><Link href={id ? `/applicants/${id}` : "/applicants"}>Bekor qilish</Link></Button>
        <Button type="submit" disabled={pending}>{pending ? "Saqlanmoqda…" : id ? "Saqlash" : "Ro‘yxatga olish"}</Button>
      </div>
    </form>
  );
}
