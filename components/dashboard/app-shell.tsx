"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import {
  Bell, Check, ChevronDown, ChevronsLeft, ChevronsRight, KeyRound, LogOut, Menu, Moon, Search, Sun, UserRound, X, Building2, Repeat,
} from "lucide-react";
import { toast } from "sonner";
import { cn, formatDate, initials } from "@/lib/utils";
import { useLocalSetting } from "@/hooks/use-local-setting";
import { logoutAction, markNotificationsReadAction, switchCouncilAction, switchRoleAction } from "@/features/auth/actions";
import type { NavGroup } from "./nav-config";
import { ICONS } from "./icons";

export interface ShellProps {
  nav: NavGroup[];
  user: { full_name: string; username: string; position: string | null };
  roles: { id: string; label: string; council: string | null; active: boolean }[];
  councils: { id: string; label: string }[] | null; // null = switcher kerak emas
  selectedCouncilId: string | null;
  canSelectAll: boolean;
  notifications: { id: string; title: string; body: string; link: string | null; read: boolean; created_at: string }[];
  demo: boolean;
  t: { search: string; logout: string; profile: string; notifications: string; allCouncils: string; soon: string };
  children: React.ReactNode;
}

const ShellCtx = createContext<{ mobileOpen: boolean; setMobileOpen: (v: boolean) => void }>({ mobileOpen: false, setMobileOpen: () => {} });

export function AppShell(props: ShellProps) {
  const [sidebar, setSidebar] = useLocalSetting("tsue-sidebar", "0");
  const collapsed = sidebar === "1";
  const pathname = usePathname();
  // Mobil menyu faqat ochilgan sahifada ochiq qoladi (navigatsiyada avtomatik yopiladi)
  const [openAt, setOpenAt] = useState<string | null>(null);
  const mobileOpen = openAt === pathname;
  const setMobileOpen = (v: boolean) => setOpenAt(v ? pathname : null);
  const toggle = () => setSidebar(collapsed ? "0" : "1");
  return (
    <ShellCtx.Provider value={{ mobileOpen, setMobileOpen }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-card focus:px-3 focus:py-2">Asosiy kontentga o‘tish</a>
      <div className="flex min-h-dvh">
        <Sidebar nav={props.nav} collapsed={collapsed} onToggle={toggle} soon={props.t.soon} />
        <div className="flex min-w-0 flex-1 flex-col">
          {props.demo && (
            <div className="bg-warning px-4 py-1 text-center text-[11px] font-bold text-white" role="status">
              DEMO REJIM — barcha ma’lumotlar sinov uchun yaratilgan va haqiqiy statistika emas
            </div>
          )}
          <Header {...props} />
          <main id="main" className="flex-1 px-4 py-4 lg:px-5">{props.children}</main>
        </div>
      </div>
    </ShellCtx.Provider>
  );
}

function Sidebar({ nav, collapsed, onToggle, soon }: { nav: NavGroup[]; collapsed: boolean; onToggle: () => void; soon: string }) {
  const pathname = usePathname();
  const { mobileOpen, setMobileOpen } = useContext(ShellCtx);
  // Eng aniq mos keladigan band faol (masalan, /applicants/new da faqat "Yangi talabgor")
  const activeHref = nav
    .flatMap((g) => g.items.map((i) => i.href))
    .filter((h): h is string => !!h && !h.includes("?") && (pathname === h || (h !== "/dashboard" && pathname.startsWith(h + "/"))))
    .sort((a, b) => b.length - a.length)[0];
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});
  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} aria-hidden />}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-card transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0",
          collapsed ? "lg:w-[68px]" : "lg:w-[248px]",
          "w-[260px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border px-3.5">
          <Image src="/brand/logo-placeholder.svg" alt="Logotip" width={34} height={34} className="shrink-0" />
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[13px] font-extrabold text-brand">TSUE Ilmiy Kengash</p>
              <p className="truncate text-[10px] font-semibold text-muted">Ilmiy kengashlar platformasi</p>
            </div>
          )}
          <button className="ml-auto rounded p-1 text-muted lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Menyuni yopish"><X className="size-4" /></button>
        </div>
        <nav aria-label="Asosiy menyu" className="flex-1 overflow-y-auto px-2 py-2">
          {nav.map((g, gi) => {
            const key = g.label ?? `g${gi}`;
            const closed = closedGroups[key];
            return (
              <div key={key} className="mb-1">
                {g.label && !collapsed && (
                  <button
                    type="button"
                    onClick={() => setClosedGroups((s) => ({ ...s, [key]: !s[key] }))}
                    className="flex w-full items-center justify-between rounded-md px-2 pb-1 pt-2.5 text-[10px] font-bold uppercase tracking-wider text-muted hover:text-text"
                    aria-expanded={!closed}
                  >
                    {g.label}
                    <ChevronDown className={cn("size-3 transition-transform", closed && "-rotate-90")} />
                  </button>
                )}
                {g.label && collapsed && <div className="mx-2 my-2 border-t border-border" />}
                {!closed && (
                  <ul className="space-y-0.5">
                    {g.items.map((it) => {
                      const Icon = ICONS[it.icon];
                      const active = it.href === activeHref;
                      const cls = cn(
                        "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-semibold transition-colors",
                        active ? "bg-primary text-brand dark:text-text" : "text-text/80 hover:bg-secondary hover:text-text",
                        collapsed && "lg:justify-center lg:px-0",
                      );
                      if (it.planned)
                        return (
                          <li key={it.label}>
                            <span className={cn(cls, "cursor-not-allowed opacity-45 hover:bg-transparent")} title={`${it.label} — ${soon}`} aria-disabled="true">
                              <Icon className="size-4 shrink-0" />
                              {!collapsed && <span className="truncate">{it.label}</span>}
                            </span>
                          </li>
                        );
                      return (
                        <li key={it.label}>
                          <Link href={it.href!} className={cls} aria-current={active ? "page" : undefined} title={collapsed ? it.label : undefined}>
                            <Icon className={cn("size-4 shrink-0", active ? "text-accent" : "text-muted group-hover:text-accent")} />
                            {!collapsed && <span className="truncate">{it.label}</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>
        <button onClick={onToggle} className="hidden h-10 shrink-0 items-center justify-center gap-2 border-t border-border text-xs font-semibold text-muted hover:bg-secondary hover:text-text lg:flex" aria-label={collapsed ? "Menyuni yoyish" : "Menyuni yig‘ish"}>
          {collapsed ? <ChevronsRight className="size-4" /> : (<><ChevronsLeft className="size-4" /> Yig‘ish</>)}
        </button>
      </aside>
    </>
  );
}

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

const panel = "absolute right-0 top-[calc(100%+6px)] z-50 rounded-xl border border-border bg-card shadow-xl";

function Header(props: ShellProps) {
  const { setMobileOpen } = useContext(ShellCtx);
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-4 lg:px-5">
        <button className="rounded-lg p-2 text-muted hover:bg-secondary lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menyuni ochish"><Menu className="size-5" /></button>
        <form
          role="search"
          className="relative hidden max-w-md flex-1 sm:block"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
          }}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={props.t.search} aria-label="Global qidiruv" className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-14 text-sm placeholder:text-muted focus:border-accent focus:outline-none" />
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-border bg-card px-1.5 text-[10px] font-semibold text-muted">Ctrl K</kbd>
        </form>
        <button className="rounded-lg p-2 text-muted hover:bg-secondary sm:hidden" onClick={() => router.push("/search")} aria-label="Qidiruv"><Search className="size-5" /></button>
        <div className="ml-auto flex items-center gap-1.5">
          {props.councils && <CouncilSwitcher {...props} />}
          {props.roles.length > 1 && <RoleSwitcher roles={props.roles} />}
          <ThemeToggle />
          <Notifications items={props.notifications} title={props.t.notifications} />
          <ProfileMenu {...props} />
        </div>
      </div>
      <Breadcrumbs pathname={pathname} />
    </header>
  );
}

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Bosh sahifa", councils: "Ilmiy kengashlar", specialties: "Ixtisosliklar", users: "Foydalanuvchilar", roles: "Rollar va vakolatlar",
  applicants: "Talabgorlar", integrations: "Integratsiyalar", audit: "Audit jurnali", search: "Qidiruv", profile: "Profil", new: "Yangi", edit: "Tahrirlash",
};

function Breadcrumbs({ pathname }: { pathname: string }) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length <= 1 && parts[0] === "dashboard") return null;
  return (
    <nav aria-label="Breadcrumb" className="border-t border-border/60 px-4 py-1.5 text-xs text-muted lg:px-5">
      <ol className="flex flex-wrap items-center gap-1">
        <li><Link href="/dashboard" className="hover:text-accent">Bosh sahifa</Link></li>
        {parts.filter((p) => p !== "dashboard").map((p, i, arr) => {
          const href = "/" + arr.slice(0, i + 1).join("/");
          const label = SEGMENT_LABELS[p] ?? (/^[0-9a-f-]{36}$/.test(p) ? "Batafsil" : p);
          const last = i === arr.length - 1;
          return (
            <li key={href} className="flex items-center gap-1">
              <span aria-hidden>/</span>
              {last ? <span className="font-semibold text-text" aria-current="page">{label}</span> : <Link href={href} className="hover:text-accent">{label}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function CouncilSwitcher({ councils, selectedCouncilId, canSelectAll, t }: ShellProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!councils) return null;
  return (
    <label className="relative hidden items-center md:flex">
      <span className="sr-only">Ilmiy kengashni tanlash</span>
      <Building2 className="pointer-events-none absolute left-2.5 size-4 text-accent" />
      <select
        value={selectedCouncilId ?? ""}
        disabled={pending || (!canSelectAll && councils.length <= 1)}
        onChange={(e) =>
          start(async () => {
            const res = await switchCouncilAction(e.target.value || null);
            if (res && "error" in res && res.error) toast.error(res.error);
            router.refresh();
          })
        }
        className="h-9 max-w-[220px] appearance-none rounded-lg border border-border bg-background pl-8 pr-7 text-xs font-semibold text-text focus:border-accent focus:outline-none"
      >
        {canSelectAll && <option value="">{t.allCouncils}</option>}
        {councils.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-3.5 text-muted" />
    </label>
  );
}

function RoleSwitcher({ roles }: { roles: ShellProps["roles"] }) {
  const { open, setOpen, ref } = usePopover();
  const [pending, start] = useTransition();
  const active = roles.find((r) => r.active);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" className="flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold hover:bg-secondary">
        <Repeat className="size-3.5 text-accent" />
        <span className="hidden max-w-[150px] truncate lg:inline">{active?.label}{active?.council ? ` · ${active.council}` : ""}</span>
        <ChevronDown className="size-3.5 text-muted" />
      </button>
      {open && (
        <div className={cn(panel, "w-72 p-1")} role="menu">
          <p className="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-muted">Rolni almashtirish</p>
          {roles.map((r) => (
            <button
              key={r.id}
              role="menuitemradio"
              aria-checked={r.active}
              disabled={pending || r.active}
              onClick={() => start(async () => { await switchRoleAction(r.id); })}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-secondary disabled:cursor-default"
            >
              <span>
                <span className="block font-semibold">{r.label}</span>
                {r.council && <span className="block text-xs text-muted">Kengash {r.council}</span>}
              </span>
              {r.active && <Check className="size-4 text-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ThemeToggle() {
  const [theme, setTheme] = useLocalSetting("tsue-theme", "light");
  const dark = theme === "dark";
  return (
    <button
      onClick={() => {
        const next = !dark;
        document.documentElement.classList.toggle("dark", next);
        setTheme(next ? "dark" : "light");
      }}
      className="rounded-lg p-2 text-muted hover:bg-secondary hover:text-text"
      aria-label={dark ? "Yorug‘ rejim" : "Qorong‘i rejim"}
    >
      {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  );
}

function Notifications({ items, title }: { items: ShellProps["notifications"]; title: string }) {
  const { open, setOpen, ref } = usePopover();
  const router = useRouter();
  const [, start] = useTransition();
  const unread = items.filter((n) => !n.read).length;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="relative rounded-lg p-2 text-muted hover:bg-secondary hover:text-text" aria-label={`${title}${unread ? `: ${unread} ta o‘qilmagan` : ""}`} aria-expanded={open}>
        <Bell className="size-[18px]" />
        {unread > 0 && <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-error px-1 text-[9px] font-bold leading-4 text-white">{unread}</span>}
      </button>
      {open && (
        <div className={cn(panel, "w-[340px]")}>
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
            <p className="text-sm font-bold text-brand">{title}</p>
            {unread > 0 && (
              <button className="text-xs font-semibold text-accent hover:underline" onClick={() => start(async () => { await markNotificationsReadAction("all"); router.refresh(); })}>
                Barchasini o‘qildi deb belgilash
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">Bildirishnomalar yo‘q</li>}
            {items.map((n) => (
              <li key={n.id}>
                <button
                  className={cn("block w-full border-b border-border/60 px-3 py-2.5 text-left hover:bg-secondary/60", !n.read && "bg-secondary/40")}
                  onClick={() => start(async () => {
                    if (!n.read) await markNotificationsReadAction([n.id]);
                    setOpen(false);
                    if (n.link) router.push(n.link);
                    router.refresh();
                  })}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">{!n.read && <span className="size-1.5 rounded-full bg-accent" />}{n.title}</span>
                  <span className="mt-0.5 block text-xs text-muted">{n.body}</span>
                  <span className="mt-1 block text-[10px] text-muted">{formatDate(n.created_at, true)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProfileMenu({ user, t, demo }: ShellProps) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label="Profil menyusi" className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-secondary">
        <span className="grid size-8 place-items-center rounded-full bg-brand text-xs font-bold text-white dark:text-background">{initials(user.full_name)}</span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block max-w-[160px] truncate text-xs font-bold">{user.full_name}</span>
          <span className="block text-[10px] text-muted">{user.username}</span>
        </span>
      </button>
      {open && (
        <div className={cn(panel, "w-60 p-1")} role="menu">
          <div className="border-b border-border px-3 py-2.5">
            <p className="truncate text-sm font-bold">{user.full_name}</p>
            <p className="text-xs text-muted">{user.username}{demo && " · demo"}</p>
          </div>
          <Link href="/profile" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-secondary" role="menuitem" onClick={() => setOpen(false)}><UserRound className="size-4 text-muted" />{t.profile}</Link>
          <Link href="/change-password" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-secondary" role="menuitem"><KeyRound className="size-4 text-muted" />Parolni o‘zgartirish</Link>
          <form action={logoutAction}>
            <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-error hover:bg-error/10" role="menuitem"><LogOut className="size-4" />{t.logout}</button>
          </form>
        </div>
      )}
    </div>
  );
}

