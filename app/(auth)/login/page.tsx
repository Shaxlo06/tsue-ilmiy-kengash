import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n/server";
import { getAppMode } from "@/lib/env";
import { getDemoStore } from "@/lib/data";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Kirish" };

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(session.user.must_change_password ? "/change-password" : "/dashboard");
  const { t } = await getDictionary();
  const demo = getAppMode() === "demo";
  // Demo: baza va credentials.txt login sahifasi ochilganda darhol tayyorlanadi
  if (demo) await getDemoStore().load();
  return <LoginForm t={t.login} demo={demo} />;
}
