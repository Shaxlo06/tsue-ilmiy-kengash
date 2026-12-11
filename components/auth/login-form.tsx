"use client";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { Eye, EyeOff, LifeBuoy, LogIn, ShieldCheck } from "lucide-react";
import { loginAction } from "@/features/auth/actions";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function LoginForm({ t, demo }: { t: Dictionary["login"]; demo: boolean }) {
  const [state, action, pending] = useActionState(loginAction, undefined);
  const [show, setShow] = useState(false);
  return (
    <div className="w-full max-w-sm">
      <div className="mb-6">
        <div className="mb-3 grid size-11 place-items-center rounded-xl bg-secondary text-accent">
          <ShieldCheck className="size-5" />
        </div>
        <h1 className="text-2xl font-extrabold text-brand">{t.title}</h1>
        <p className="mt-1 text-sm text-muted">{t.lead}</p>
        {demo && (
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-xs text-text">
            <Badge tone="demo">DEMO</Badge>
            <span>Lokal demo rejim. Hisoblar: <code className="font-mono">.demo-data/credentials.txt</code></span>
          </p>
        )}
      </div>
      <form
        // React 19 `action` forma avtomatik tozalaydi; xato bo'lganda kiritilgan qiymatlar saqlanishi uchun qo'lda yuboramiz
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
        className="space-y-4" noValidate>
        <div>
          <Label htmlFor="username">{t.username}</Label>
          <Input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required placeholder="kotib.2303" className="h-11" aria-invalid={Boolean(state?.error)} />
        </div>
        <div>
          <Label htmlFor="password">{t.password}</Label>
          <div className="relative">
            <Input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required className="h-11 pr-11" aria-invalid={Boolean(state?.error)} />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-text" aria-label={show ? t.hide : t.show}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm text-text">
            <Checkbox name="remember" /> {t.remember}
          </label>
          <Link href="/forgot-password" className="text-sm font-semibold text-accent hover:underline">{t.forgot}</Link>
        </div>
        {state?.error && <p role="alert" className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">{state.error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          <LogIn /> {pending ? t.submitting : t.submit}
        </Button>
      </form>
      <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-xs text-muted">
        <span>{t.noSignup}</span>
        <Link href="/support" className="flex items-center gap-1 font-semibold text-accent hover:underline"><LifeBuoy className="size-3.5" />{t.support}</Link>
      </div>
    </div>
  );
}
