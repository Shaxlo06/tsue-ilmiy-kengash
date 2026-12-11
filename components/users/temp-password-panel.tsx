"use client";
import { useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Vaqtinchalik parol — faqat bir marta ko'rsatiladi; dialog yopilgach qayta olinmaydi. */
export function TempPasswordPanel({ username, password, onDone }: { username: string; password: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
        <p className="flex items-center gap-2 font-bold"><KeyRound className="size-4 text-warning" /> Vaqtinchalik parol faqat hozir ko‘rsatiladi</p>
        <p className="mt-1 text-xs text-muted">Uni foydalanuvchiga xavfsiz kanal orqali (shaxsan) topshiring. Birinchi kirishda parolni o‘zgartirish majburiy. Tizim bu parolni saqlamaydi va qayta ko‘rsata olmaydi.</p>
      </div>
      <dl className="grid grid-cols-[90px_1fr] items-center gap-2 text-sm">
        <dt className="text-muted">Login</dt><dd className="font-mono font-bold">{username}</dd>
        <dt className="text-muted">Parol</dt>
        <dd className="flex items-center gap-2">
          <code className="select-all rounded bg-surface-2 px-2 py-1 font-mono text-sm" data-testid="temp-password">{password}</code>
          <Button type="button" size="sm" variant="outline" onClick={async () => { await navigator.clipboard.writeText(password); setCopied(true); }}><Copy />{copied ? "Nusxalandi" : "Nusxalash"}</Button>
        </dd>
      </dl>
      <div className="flex justify-end"><Button onClick={onDone}>Tushunarli, yopish</Button></div>
    </div>
  );
}
