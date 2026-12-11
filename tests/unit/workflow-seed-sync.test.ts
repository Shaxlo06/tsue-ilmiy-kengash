// TS dastlabki konfiguratsiyasi va SQL seed bir xil bo‘lishi kerak (CLAUDE.md qoida 7)
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { INITIAL_STAGE_REQUIREMENTS, INITIAL_WORKFLOW_STAGES } from "@/features/councils/initial-config";

const sql = (f: string) => readFileSync(path.resolve(__dirname, "../../supabase/seed", f), "utf8");

describe("seed sinxronligi", () => {
  it("bosqichlar 0001 seed bilan mos", () => {
    const s = sql("0001_initial_config.sql");
    for (const d of INITIAL_WORKFLOW_STAGES) expect(s).toContain(`('${d.code}',${d.order},'${d.name}','${d.phase}')`);
  });
  it("davomiylik va bandlar 0002 seed bilan mos", () => {
    const s = sql("0002_stage_requirements.sql");
    for (const d of INITIAL_WORKFLOW_STAGES) expect(s).toContain(`('${d.code}', ${d.default_duration_days})`);
    for (const r of INITIAL_STAGE_REQUIREMENTS) {
      expect(s).toContain(`('${r.code}', '${r.name.replace(/'/g, "''")}')`);
      expect(s).toContain(`('${r.stage_code}', '${r.code}')`);
    }
  });
  it("band kodlari takrorlanmaydi", () => {
    const codes = INITIAL_STAGE_REQUIREMENTS.map((r) => r.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});
