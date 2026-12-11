"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Bitta seriya: bosqichlar bo'yicha talabgorlar soni. Rang — accent yashil; matn — text tokenlari. */
export function StageBarChart({ data }: { data: { order: number; name: string; count: number }[] }) {
  return (
    <div className="h-[200px] w-full" role="img" aria-label="Talabgorlarning workflow bosqichlari bo‘yicha taqsimoti">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} barCategoryGap={3}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="0" />
          <XAxis dataKey="order" tickLine={false} axisLine={{ stroke: "var(--border)" }} tick={{ fill: "var(--muted)", fontSize: 11 }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} />
          <Tooltip
            cursor={{ fill: "var(--secondary)", opacity: 0.6 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as { order: number; name: string; count: number };
              return (
                <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-lg">
                  <p className="font-semibold text-text">{p.order}. {p.name}</p>
                  <p className="mt-0.5 text-muted">Talabgorlar: <b className="text-text">{p.count}</b></p>
                </div>
              );
            }}
          />
          <Bar dataKey="count" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
