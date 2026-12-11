"use client";
import { Button } from "@/components/ui/button";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-xl border border-error/30 bg-error/5 p-6 text-center">
      <p className="font-bold text-error">Xatolik yuz berdi</p>
      <p className="mt-1 text-sm text-muted">Sahifani yuklab bo‘lmadi. {error.digest && <span className="font-mono text-xs">({error.digest})</span>}</p>
      <Button className="mt-4" variant="outline" onClick={reset}>Qayta urinish</Button>
    </div>
  );
}
