import { afterEach, describe, expect, it, vi } from "vitest";
import { assertDemoAllowed, getAppMode } from "@/lib/env";

afterEach(() => vi.unstubAllEnvs());

describe("Demo rejim production'dan ajratilgan", () => {
  it("NODE_ENV=production da demo taqiqlangan", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_MODE", "demo");
    expect(() => getAppMode()).toThrow(/taqiqlangan/);
  });
  it("Vercel production'da istisno flag ham ishlamaydi", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("ALLOW_DEMO_IN_PRODUCTION_BUILD", "local-preview-only");
    expect(() => assertDemoAllowed()).toThrow();
  });
  it("Supabase sozlanmagan supabase rejimi xato beradi", () => {
    vi.stubEnv("APP_MODE", "supabase");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(() => getAppMode()).toThrow(/Supabase|SUPABASE/);
  });
  it("lokal ishlab chiqishda demo ruxsat etilgan", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("APP_MODE", "demo");
    expect(getAppMode()).toBe("demo");
  });
});
