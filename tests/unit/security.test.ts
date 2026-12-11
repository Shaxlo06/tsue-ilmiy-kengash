import { describe, expect, it } from "vitest";
import { generateTemporaryPassword, hashPassword, verifyPassword } from "@/lib/security/password";
import { passwordSchema } from "@/lib/security/password-policy";
import { suggestUsername, USERNAME_RE } from "@/lib/security/username";
import { rateLimit } from "@/lib/security/rate-limit";

describe("Vaqtinchalik parol", () => {
  it("kamida 16 belgi va 4 toifa", () => {
    for (let i = 0; i < 200; i++) {
      const p = generateTemporaryPassword();
      expect(p.length).toBeGreaterThanOrEqual(16);
      expect(p).toMatch(/[a-z]/);
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/[0-9]/);
      expect(p).toMatch(/[^A-Za-z0-9]/);
    }
  });
  it("16 dan qisqa parolni rad etadi", () => expect(() => generateTemporaryPassword(12)).toThrow());
  it("takrorlanmaydi", () => {
    const s = new Set(Array.from({ length: 500 }, () => generateTemporaryPassword()));
    expect(s.size).toBe(500);
  });
  it("scrypt xesh tekshiruvi", async () => {
    const h = await hashPassword("Correct-Horse-9!");
    expect(h).not.toContain("Correct");
    expect(await verifyPassword("Correct-Horse-9!", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
  it("doimiy parol siyosati", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(passwordSchema.safeParse("alllowercase123!").success).toBe(false);
    expect(passwordSchema.safeParse("Valid-Password-2026").success).toBe(true);
  });
});

describe("Login generatori", () => {
  it("master prompt namunalariga mos", () => {
    const taken = new Set<string>();
    expect(suggestUsername({ role: "COUNCIL_CHAIR", councilShortCode: "23.03", taken })).toBe("rais.2303");
    expect(suggestUsername({ role: "DEPUTY_CHAIR", councilShortCode: "23.03", taken })).toBe("raisorin.2303");
    expect(suggestUsername({ role: "SCIENTIFIC_SECRETARY", councilShortCode: "23.03", taken })).toBe("kotib.2303");
    expect(suggestUsername({ role: "COUNCIL_MEMBER", councilShortCode: "23.03", taken })).toBe("azo.2303.001");
    expect(suggestUsername({ role: "APPLICANT", degree: "DSC", year: 2026, taken })).toBe("dsc.2026.0001");
    expect(suggestUsername({ role: "UNIVERSITY_ADMIN", taken })).toBe("prorektor.001");
  });
  it("kolliziyalarni avtomatik chetlab o‘tadi", () => {
    const taken = new Set(["azo.2303.001", "azo.2303.002", "rais.2303", "phd.2026.0001"]);
    expect(suggestUsername({ role: "COUNCIL_MEMBER", councilShortCode: "23.03", taken })).toBe("azo.2303.003");
    expect(suggestUsername({ role: "COUNCIL_CHAIR", councilShortCode: "23.03", taken })).toBe("rais.2303.001");
    expect(suggestUsername({ role: "APPLICANT", degree: "PHD", year: 2026, taken })).toBe("phd.2026.0002");
  });
  it("format regex", () => {
    for (const ok of ["superadmin", "rektor.001", "azo.2303.001", "phd.2026.0001"]) expect(USERNAME_RE.test(ok)).toBe(true);
    for (const bad of ["Admin", "a..b", ".a", "a.", "a b", "1abc", "a-b"]) expect(USERNAME_RE.test(bad)).toBe(false);
  });
});

describe("Rate limiting", () => {
  it("limitdan keyin bloklaydi", () => {
    const key = `t-${Math.random()}`;
    for (let i = 0; i < 3; i++) expect(rateLimit(key, 3, 60_000).ok).toBe(true);
    const r = rateLimit(key, 3, 60_000);
    expect(r.ok).toBe(false);
    expect(r.retryAfterMs).toBeGreaterThan(0);
  });
});
