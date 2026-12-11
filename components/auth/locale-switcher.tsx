"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Globe } from "lucide-react";
import { setLocaleAction } from "@/features/auth/actions";
import { cn } from "@/lib/utils";

const LABELS = { uz: "O‘zb", ru: "Рус", en: "Eng" } as const;

export function LocaleSwitcher({ locale }: { locale: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-0.5" role="group" aria-label="Til tanlash">
      <Globe className="ml-1.5 size-3.5 text-muted" aria-hidden />
      {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          aria-pressed={locale === l}
          onClick={() => start(async () => { await setLocaleAction(l); router.refresh(); })}
          className={cn("rounded-md px-2 py-1 text-xs font-semibold", locale === l ? "bg-brand text-white dark:text-background" : "text-muted hover:bg-secondary")}
        >
          {LABELS[l]}
        </button>
      ))}
    </div>
  );
}
