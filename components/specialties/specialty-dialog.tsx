"use client";
import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FieldError, Input, Label } from "@/components/ui/input";
import { saveSpecialtyAction } from "@/features/councils/actions";

export function SpecialtyDialog({ specialty }: { specialty?: { id: string; code: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  return (
    <>
      {specialty ? (
        <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label={`${specialty.code} ni tahrirlash`}><Pencil /></Button>
      ) : (
        <Button onClick={() => setOpen(true)}><Plus /> Yangi ixtisoslik</Button>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title={specialty ? "Ixtisoslikni tahrirlash" : "Yangi ixtisoslik"}>
        <form
          className="space-y-3"
          action={(fd) =>
            start(async () => {
              const res = await saveSpecialtyAction(specialty?.id ?? null, { code: fd.get("code"), name: fd.get("name") });
              if (res.fieldErrors) setErrors(res.fieldErrors);
              if (res.error) toast.error(res.error);
              if (res.ok) {
                toast.success("Saqlandi");
                setErrors({});
                setOpen(false);
              }
            })
          }
        >
          <div><Label htmlFor="sp-code">Shifr</Label><Input id="sp-code" name="code" defaultValue={specialty?.code} placeholder="08.00.07" aria-invalid={Boolean(errors.code)} /><FieldError>{errors.code}</FieldError></div>
          <div><Label htmlFor="sp-name">Nomi</Label><Input id="sp-name" name="name" defaultValue={specialty?.name} aria-invalid={Boolean(errors.name)} /><FieldError>{errors.name}</FieldError></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Bekor qilish</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saqlanmoqda…" : "Saqlash"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
