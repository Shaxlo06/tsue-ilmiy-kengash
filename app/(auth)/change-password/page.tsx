import { requireSession } from "@/lib/auth/session";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

export const metadata = { title: "Parolni o‘zgartirish" };

export default async function ChangePasswordPage() {
  const s = await requireSession({ allowPasswordChange: true });
  return <ChangePasswordForm username={s.user.username} forced={s.user.must_change_password} />;
}
