"use client";
import { useForm } from "react-hook-form";
import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, FieldError, Input, Label, Select } from "@/components/ui/input";
import { councilSchema, type CouncilFormValues } from "@/validations/council";
import { createCouncilAction, updateCouncilAction } from "@/features/councils/actions";

type UserOpt = { id: string; label: string };

export function CouncilForm({ id, defaults, users }: { id?: string; defaults: CouncilFormValues; users: UserOpt[] }) {
  const { register, handleSubmit } = useForm<CouncilFormValues>({ defaultValues: defaults });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const onSubmit = (values: CouncilFormValues) => {
    const parsed = councilSchema.safeParse(values);
    if (!parsed.success) {
      const fe: Record<string, string> = {};
      for (const i of parsed.error.issues) fe[String(i.path[0])] ??= i.message;
      setErrors(fe);
      toast.error("Formadagi xatolarni tuzating");
      return;
    }
    setErrors({});
    start(async () => {
      const res = id ? await updateCouncilAction(id, values) : await createCouncilAction(values);
      if (res?.fieldErrors) setErrors(res.fieldErrors);
      if (res?.error) toast.error(res.error);
    });
  };

  const field = (name: keyof CouncilFormValues, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} {...register(name)} aria-invalid={Boolean(errors[name])} {...props} />
      <FieldError>{errors[name]}</FieldError>
    </div>
  );
  const person = (name: "chair_id" | "deputy_chair_id" | "secretary_id", label: string) => (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Select id={name} {...register(name)} aria-invalid={Boolean(errors[name])}>
        <option value="">— Tanlanmagan —</option>
        {users.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
      </Select>
      <FieldError>{errors[name]}</FieldError>
    </div>
  );
  const check = (name: "is_one_time" | "degree_phd" | "degree_dsc" | "config_verified", label: string, hint?: string) => (
    <div>
      <label className="flex items-start gap-2 text-sm"><Checkbox {...register(name)} className="mt-0.5" /><span><span className="font-semibold">{label}</span>{hint && <span className="block text-xs text-muted">{hint}</span>}</span></label>
      <FieldError>{errors[name]}</FieldError>
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 xl:grid-cols-2" noValidate>
      <Card>
        <CardHeader><CardTitle>Asosiy ma’lumotlar</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-[120px_1fr]">
          {field("number", "Tartib raqami", { type: "number", min: 1 })}
          {field("code", "Kengash shifri", { placeholder: "DSc.03/2025.27.12.I.23.01" })}
          <div className="sm:col-span-2">{field("name", "Kengash nomi")}</div>
          <div className="sm:col-span-2 grid gap-3 sm:grid-cols-3">
            {check("degree_phd", "PhD vakolati")}
            {check("degree_dsc", "DSc vakolati")}
            {check("is_one_time", "Bir martalik kengash")}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>OAK qarori va vakolat muddati</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {field("oak_decision_number", "OAK qarori raqami")}
          {field("oak_decision_date", "Qaror sanasi", { type: "date" })}
          {field("term_start", "Vakolat boshlanishi", { type: "date" })}
          {field("term_end", "Vakolat tugashi", { type: "date" })}
          <div className="sm:col-span-2">{check("config_verified", "Konfiguratsiya rasmiy OAK qarori asosida tasdiqlangan", "Belgilash uchun qaror raqami va sanasi kiritilgan bo‘lishi shart.")}</div>
        </CardContent>
      </Card>
      <Card className="xl:col-span-2">
        <CardHeader><CardTitle>Kengash rahbariyati</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          {person("chair_id", "Ilmiy kengash raisi")}
          {person("deputy_chair_id", "Rais o‘rinbosari")}
          {person("secretary_id", "Ilmiy kotib")}
          <p className="text-xs text-muted md:col-span-3">Eslatma: bu maydonlar kengash pasportidagi rahbariyatni belgilaydi. Tizimga kirish huquqlari “Foydalanuvchilar” bo‘limida rol biriktirish orqali beriladi.</p>
        </CardContent>
      </Card>
      <div className="flex justify-end gap-2 xl:col-span-2">
        <Button asChild variant="outline"><Link href={id ? `/councils/${id}` : "/councils"}>Bekor qilish</Link></Button>
        <Button type="submit" disabled={pending}>{pending ? "Saqlanmoqda…" : "Saqlash"}</Button>
      </div>
    </form>
  );
}
