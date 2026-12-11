import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// Demo sessiya tokeni: base64url(payload).hmac — httpOnly cookie'da.
export const DEMO_COOKIE = "tsue_session";

let cachedSecret: string | null = null;
function secret(): string {
  if (cachedSecret) return cachedSecret;
  const env = process.env.DEMO_SESSION_SECRET;
  if (env && env.length >= 32) return (cachedSecret = env);
  const dir = path.resolve(/*turbopackIgnore: true*/ process.env.DEMO_DATA_DIR ?? path.join(process.cwd(), ".demo-data"));
  const file = path.join(dir, "session.key");
  if (existsSync(file)) return (cachedSecret = readFileSync(file, "utf8").trim());
  mkdirSync(dir, { recursive: true });
  const s = randomBytes(48).toString("base64url");
  writeFileSync(file, s, "utf8");
  return (cachedSecret = s);
}

export interface DemoTokenPayload {
  sid: string;
  uid: string;
  exp: number; // ms
}

export function signDemoToken(p: DemoTokenPayload): string {
  const body = Buffer.from(JSON.stringify(p)).toString("base64url");
  const mac = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verifyDemoToken(token: string | undefined): DemoTokenPayload | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = createHmac("sha256", secret()).update(body).digest();
  const actual = Buffer.from(mac, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as DemoTokenPayload;
    if (typeof p.exp !== "number" || p.exp < Date.now()) return null;
    return p;
  } catch {
    return null;
  }
}
