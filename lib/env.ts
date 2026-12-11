import "server-only";

export type AppMode = "demo" | "supabase";

/**
 * Ishlash rejimi. Demo rejim production'da QAT'IYAN taqiqlangan:
 * NODE_ENV=production + APP_MODE=demo => xato.
 */
export function getAppMode(): AppMode {
  const mode = (process.env.APP_MODE ?? "").trim();
  const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (mode === "demo") {
    assertDemoAllowed();
    return "demo";
  }
  if (mode === "supabase" || hasSupabase) {
    if (!hasSupabase) throw new Error("APP_MODE=supabase, lekin NEXT_PUBLIC_SUPABASE_URL / ANON_KEY berilmagan");
    return "supabase";
  }
  // Hech narsa sozlanmagan: lokal ishlab chiqishda demo, production'da xato.
  assertDemoAllowed();
  return "demo";
}

export function assertDemoAllowed() {
  // Vercel production'da hech qanday istisno yo'q.
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("Demo rejim production muhitida taqiqlangan.");
  }
  // Lokal `next build && next start` tekshiruvi uchun aniq belgilangan istisno.
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_IN_PRODUCTION_BUILD !== "local-preview-only") {
    throw new Error(
      "Demo rejim production muhitida taqiqlangan. Supabase sozlamalarini kiriting (.env.example).",
    );
  }
}
