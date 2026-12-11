import { requireSession } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { can, isGlobalRole, ROLE_LABELS } from "@/lib/auth/permissions";
import { getDictionary } from "@/lib/i18n/server";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { AppShell } from "@/components/dashboard/app-shell";
import { NAV_BY_ROLE } from "@/components/dashboard/nav-config";

export default async function DashboardLayout({ children }: LayoutProps<"/">) {
  const s = await requireSession();
  const store = getStore();
  const { t } = await getDictionary();
  const [councils, notifications] = await Promise.all([
    store.listCouncils({ councilIds: s.councilIds }),
    store.listNotifications(s.user.id),
  ]);
  const allCouncils = s.assignments.some((a) => a.council_id) ? await store.listCouncils({ councilIds: null, includeArchived: true }) : councils;
  const codeOf = (id: string | null) => {
    const c = allCouncils.find((x) => x.id === id);
    return c ? shortCouncilCode(c.code) : null;
  };

  // Ruxsat bo'lmagan bandlar sidebar'dan olib tashlanadi (server tomonida)
  const nav = NAV_BY_ROLE[s.active.role]
    .map((g) => ({ ...g, items: g.items.filter((it) => !it.permission || can(s.active, it.permission)) }))
    .filter((g) => g.items.length);

  return (
    <AppShell
      nav={nav}
      user={{ full_name: s.user.full_name, username: s.user.username, position: s.user.position }}
      roles={s.assignments.map((a) => ({ id: a.id, label: ROLE_LABELS[a.role], council: codeOf(a.council_id), active: a.id === s.active.id }))}
      councils={councils.length ? councils.map((c) => ({ id: c.id, label: `${shortCouncilCode(c.code)} — ${c.name}` })) : null}
      selectedCouncilId={s.selectedCouncilId}
      canSelectAll={isGlobalRole(s.active.role)}
      notifications={notifications.slice(0, 30).map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, read: Boolean(n.read_at), created_at: n.created_at }))}
      demo={s.mode === "demo"}
      t={t.common}
    >
      {children}
    </AppShell>
  );
}
