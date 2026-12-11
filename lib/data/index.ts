import "server-only";
import path from "node:path";
import { cache } from "react";
import { getAppMode } from "@/lib/env";
import type { DataStore } from "./store";
import { DemoStore } from "./demo-store";
import { SupabaseStore } from "./supabase-store";

const g = globalThis as unknown as { __demoStore?: DemoStore };

/** Demo ma'lumotlar papkasi (E2E testlar alohida papka ishlatadi) */
export function demoDataDir() {
  // Faqat lokal demo: build trace’dan chiqariladi
  return path.resolve(/*turbopackIgnore: true*/ process.env.DEMO_DATA_DIR ?? path.join(process.cwd(), ".demo-data"));
}

export function getDemoStore(): DemoStore {
  return (g.__demoStore ??= new DemoStore(demoDataDir()));
}

/** So'rov doirasidagi ombor (Supabase klienti har so'rovda yangi cookie bilan). */
export const getStore = cache((): DataStore => {
  return getAppMode() === "demo" ? getDemoStore() : new SupabaseStore();
});
