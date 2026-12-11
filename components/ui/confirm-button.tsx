"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "./button";
import { Dialog } from "./dialog";

/** Tasdiqlash dialogi bilan server amalini bajaruvchi tugma. */
export function ConfirmButton({ action, title, description, confirmLabel = "Tasdiqlash", successMessage, children, ...btn }: ButtonProps & { action: () => Promise<{ error?: string } | void>; title: string; description: string; confirmLabel?: string; successMessage?: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button type="button" {...btn} onClick={() => setOpen(true)}>{children}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <p className="text-sm text-muted">{description}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>Bekor qilish</Button>
          <Button
            variant={btn.variant === "danger" ? "danger" : "primary"}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await action();
                if (res && "error" in res && res.error) toast.error(res.error);
                else {
                  if (successMessage) toast.success(successMessage);
                  setOpen(false);
                }
              })
            }
          >
            {pending ? "Bajarilmoqda…" : confirmLabel}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
