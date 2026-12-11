"use client";
import Link from "next/link";
import { startTransition, useActionState } from "react";
import { LockKeyhole } from "lucide-react";
import { changePasswordAction, logoutAction } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";

export function ChangePasswordForm({ username, forced }: { username: string; forced: boolean }) {
  const [state, action, pending] = useActionState(changePasswordAction, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <div className="w-full max-w-sm">
      <div className="mb-3 grid size-11 place-items-center rounded-xl bg-secondary text-accent"><LockKeyhole className="size-5" /></div>
      <h1 className="text-2xl font-extrabold text-brand">Parolni o‘zgartirish</h1>
      <p className="mt-1 text-sm text-muted">
        {forced ? "Xavfsizlik uchun vaqtinchalik parolni o‘zingizning doimiy parolingizga almashtiring." : "Yangi parol o‘rnating."}
        {" "}Login: <b className="text-text">{username}</b>
      </p>
      <form
        // React 19 `action` forma avtomatik tozalaydi; xato bo'lganda kiritilgan qiymatlar saqlanishi uchun qo'lda yuboramiz
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
        className="mt-5 space-y-3" noValidate>
        <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
        <div><Label htmlFor="current">Joriy (vaqtinchalik) parol</Label><Input id="current" name="current" type="password" autoComplete="current-password" aria-invalid={Boolean(fe.current)} /><FieldError>{fe.current}</FieldError></div>
        <div><Label htmlFor="next">Yangi parol</Label><Input id="next" name="next" type="password" autoComplete="new-password" aria-invalid={Boolean(fe.next)} aria-describedby="pw-hint" /><FieldError>{fe.next}</FieldError></div>
        <div><Label htmlFor="confirm">Yangi parolni takrorlang</Label><Input id="confirm" name="confirm" type="password" autoComplete="new-password" aria-invalid={Boolean(fe.confirm)} /><FieldError>{fe.confirm}</FieldError></div>
        <p id="pw-hint" className="text-xs text-muted">Kamida 12 belgi: katta va kichik harf, raqam hamda maxsus belgi.</p>
        {state?.error && <p role="alert" className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">{state.error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Saqlanmoqda…" : "Parolni saqlash"}</Button>
      </form>
      <div className="mt-4 flex justify-between text-sm">
        {!forced ? <Link href="/dashboard" className="text-accent hover:underline">Bekor qilish</Link> : <span />}
        <form action={logoutAction}><button className="text-muted hover:text-text">Chiqish</button></form>
      </div>
    </div>
  );
}
