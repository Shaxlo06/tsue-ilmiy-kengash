"use client";
import Link from "next/link";
import { motion, useMotionValue, useTransform, animate } from "motion/react";
import { useEffect } from "react";
import { ICONS } from "./icons";
import type { IconName } from "./nav-config";

export function KpiCard({ label, value, href, icon, index, hint }: { label: string; value: number; href: string; icon: IconName; index: number; hint?: string }) {
  const Icon = ICONS[icon];
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString("ru-RU"));
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.8, ease: "easeOut" });
    return () => c.stop();
  }, [mv, value]);
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.03, duration: 0.25 }}>
      <Link
        href={href}
        className="group flex h-full items-start gap-3 rounded-[var(--radius-card)] border border-border bg-card p-3 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-accent transition-colors group-hover:bg-primary">
          <Icon className="size-[18px]" />
        </span>
        <span className="min-w-0">
          <motion.span className="block text-2xl font-extrabold leading-none tabular-nums text-brand">{rounded}</motion.span>
          <span className="mt-1 block text-xs font-semibold leading-tight text-muted">{label}</span>
          {hint && <span className="mt-0.5 block text-[10px] text-muted/80">{hint}</span>}
        </span>
      </Link>
    </motion.div>
  );
}
