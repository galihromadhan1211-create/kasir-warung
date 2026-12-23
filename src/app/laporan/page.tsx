import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { rupiah } from "@/lib/format";
import { METHOD_LABEL, ORDER_LABEL } from "@/lib/config";
import {
  addDays,
  dateStr,
  fmtDate,
  monthStart,
  todayStart,
  wallDay,
  wallHour,
} from "@/lib/time";
import PageShell from "@/app/components/PageShell";

type SearchParams = Promise<{ periode?: string }>;
type Periode = "hari" | "minggu" | "bulan";
type Point = { label: string; full: string; value: number };
type Row = { key: string; label: string; count: number; total: number; color: string };

const TABS: { key: Periode; label: string }[] = [
  { key: "hari", label: "Hari ini" },
  { key: "minggu", label: "7 hari" },
  { key: "bulan", label: "Bulan ini" },
];

const METHOD_COLOR: Record<string, string> = {
  CASH: "#10b981",
  QRIS: "#3b82f6",
  TRANSFER: "#8b5cf6",
};
const ORDER_COLOR: Record<string, string> = {
  DINE_IN: "#f97316",
  TAKEAWAY: "#64748b",
};

const DAY_MS = 86_400_000;

function shortRupiah(n: number): string {
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace(".", ",").replace(",0", "")}jt`;
  }
  if (n >= 1_000) return `${Math.round(n / 1_000)}rb`;
  return String(Math.round(n));
}

type Delta = { text: string; dir: "up" | "down" | "flat" };

function delta(cur: number, prev: number): Delta {
  if (prev === 0) {
    return cur > 0 ? { text: "Baru", dir: "up" } : { text: "Sama", dir: "flat" };
  }
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (pct === 0) return { text: "Sama", dir: "flat" };
  return { text: `${Math.abs(pct)}%`, dir: pct > 0 ? "up" : "down" };
}

async function Report({ searchParams }: { searchParams: SearchParams }) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/");

  const sp = await searchParams;
  const periode: Periode =
    sp.periode === "minggu" || sp.periode === "bulan" ? sp.periode : "hari";

  // ---- Rentang waktu (menurut waktu warung) ----
  const today = todayStart();
  let start: Date;
  let end: Date;
  let title: string;
  let prevStart: Date;
  let prevEnd: Date;
  let prevLabel: string;

  if (periode === "hari") {
    start = today;
    end = addDays(today, 1);
    title = "Hari ini";
    prevStart = addDays(today, -1);
    prevEnd = today;
    prevLabel = "kemarin";
  } else if (periode === "minggu") {
    start = addDays(today, -6);
    end = addDays(today, 1);
    title = "7 hari terakhir";
    prevStart = addDays(today, -13);
    prevEnd = addDays(today, -6);
    prevLabel = "7 hari sebelumnya";
  } else {
    start = monthStart(0);
    end = monthStart(1);
    title = fmtDate(start, { month: "long", year: "numeric" });
    // Bandingkan dengan bulan lalu pada jumlah hari yang sama
    const elapsed = Math.round((addDays(today, 1).getTime() - start.getTime()) / DAY_MS);
    prevStart = monthStart(-1);
    prevEnd = new Date(Math.min(addDays(prevStart, elapsed).getTime(), start.getTime()));
    prevLabel = "bulan lalu";
  }

  const [trxs, expenses, prev] = await Promise.all([
    prisma.transaction.findMany({
      where: { createdAt: { gte: start, lt: end } },
      include: { items: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.expense.findMany({ where: { date: { gte: start, lt: end } } }),
    prisma.transaction.aggregate({
      where: { createdAt: { gte: prevStart, lt: prevEnd } },
      _sum: { total: true },
      _count: { _all: true },
    }),
  ]);

  // ---- Ringkasan ----
  const omzet = trxs.reduce((s, t) => s + t.total, 0);
  const count = trxs.length;
  const avg = count > 0 ? Math.round(omzet / count) : 0;
  const itemsSold = trxs.reduce(
    (s, t) => s + t.items.reduce((a, i) => a + i.qty, 0),
    0
  );
  const pengeluaran = expenses.reduce((s, e) => s + e.amount, 0);
  const laba = omzet - pengeluaran;
  const margin = omzet > 0 ? Math.round((laba / omzet) * 100) : null;
  const dOmzet = delta(omzet, prev._sum.total ?? 0);

  // ---- Metode bayar & tipe pesanan ----
  const methodMap = new Map<string, { count: number; total: number }>();
  const orderMap = new Map<string, { count: number; total: number }>();
  for (const t of trxs) {
    const m = methodMap.get(t.paymentMethod) ?? { count: 0, total: 0 };
    m.count += 1;
    m.total += t.total;
    methodMap.set(t.paymentMethod, m);

    const o = orderMap.get(t.orderType) ?? { count: 0, total: 0 };
    o.count += 1;
    o.total += t.total;
    orderMap.set(t.orderType, o);
  }
  const methodRows: Row[] = [...methodMap.entries()]
    .map(([k, v]) => ({
      key: k,
      label: METHOD_LABEL[k] ?? k,
      color: METHOD_COLOR[k] ?? "#94a3b8",
      ...v,
    }))
    .sort((a, b) => b.total - a.total);
  const orderRows: Row[] = [...orderMap.entries()]
    .map(([k, v]) => ({
      key: k,
      label: ORDER_LABEL[k] ?? k,
      color: ORDER_COLOR[k] ?? "#94a3b8",
      ...v,
    }))
    .sort((a, b) => b.total - a.total);

  // ---- Menu terlaris ----
  const menuMap = new Map<string, { qty: number; revenue: number }>();
  for (const t of trxs) {
    for (const i of t.items) {
      const cur = menuMap.get(i.menuName) ?? { qty: 0, revenue: 0 };
      cur.qty += i.qty;
      cur.revenue += i.subtotal;
      menuMap.set(i.menuName, cur);
    }
  }
  const top = [...menuMap.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);
  const maxQty = top[0]?.qty ?? 1;

  // ---- Data grafik ----
  const series: Point[] = [];
  if (periode === "hari") {
    const perHour: number[] = new Array(24).fill(0);
    for (const t of trxs) perHour[wallHour(t.createdAt)] += t.total;
    const used = perHour.map((v, h) => (v > 0 ? h : -1)).filter((h) => h >= 0);
    if (used.length > 0) {
      for (let h = Math.min(...used); h <= Math.max(...used); h++) {
        const hh = String(h).padStart(2, "0");
        series.push({ label: hh, full: `pukul ${hh}.00`, value: perHour[h] });
      }
    }
  } else {
    const perDay = new Map<string, number>();
    for (const t of trxs) {
      const k = dateStr(t.createdAt);
      perDay.set(k, (perDay.get(k) ?? 0) + t.total);
    }
    const last = addDays(today, 1);
    for (let d = new Date(start); d < last; d = addDays(d, 1)) {
      series.push({
        label:
          periode === "minggu"
            ? fmtDate(d, { weekday: "short" })
            : String(wallDay(d)),
        full: fmtDate(d, { weekday: "long", day: "numeric", month: "short" }),
        value: perDay.get(dateStr(d)) ?? 0,
      });
    }
  }
  const best = series.reduce<Point | null>(
    (b, p) => (!b || p.value > b.value ? p : b),
    null
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4">
      {/* Pilihan periode */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full bg-neutral-200/70 p-1">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/laporan?periode=${t.key}`}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                periode === t.key
                  ? "bg-white text-orange-600 shadow-sm"
                  : "text-neutral-600"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </div>
        <p className="text-sm text-neutral-500">{title}</p>
      </div>

      {/* Ringkasan utama */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section
          className="overflow-hidden rounded-3xl p-5 text-white shadow-lg shadow-orange-500/20 lg:col-span-2"
          style={{
            background:
              "linear-gradient(135deg,#fb923c 0%,#f97316 45%,#ea580c 100%)",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white/80">Omzet</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight lg:text-4xl">
                {rupiah(omzet)}
              </p>
            </div>
            <DeltaBadge d={dOmzet} label={prevLabel} />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center lg:gap-3">
            <Mini label="Transaksi" value={String(count)} />
            <Mini label="Rata-rata" value={rupiah(avg)} />
            <Mini label="Item terjual" value={String(itemsSold)} />
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <StatCard tone="red" label="Pengeluaran" value={rupiah(pengeluaran)} />
          <StatCard
            tone={laba >= 0 ? "green" : "red"}
            label="Laba (omzet - pengeluaran)"
            value={rupiah(laba)}
            note={margin !== null ? `Margin ${margin}%` : undefined}
          />
        </div>
      </div>

      {/* Sorotan */}
      {((best && best.value > 0) || top[0]) && (
        <div className="flex flex-wrap gap-2">
          {best && best.value > 0 && (
            <Pill
              icon="🔥"
              text={`${periode === "hari" ? "Jam tersibuk" : "Hari terbaik"}: ${best.full} · ${rupiah(best.value)}`}
            />
          )}
          {top[0] && (
            <Pill icon="🏆" text={`Terlaris: ${top[0].name} (${top[0].qty} porsi)`} />
          )}
        </div>
      )}

      {/* Grafik + menu terlaris */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title={periode === "hari" ? "Omzet per jam" : "Omzet per hari"}
        >
          <BarChart data={series} />
        </Panel>

        <Panel title="Menu terlaris">
          {top.length === 0 ? (
            <Empty />
          ) : (
            <ol className="space-y-4">
              {top.map((m, idx) => (
                <li key={m.name}>
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        idx === 0
                          ? "bg-orange-500 text-white"
                          : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="truncate font-medium">{m.name}</span>
                        <span className="shrink-0 text-neutral-500">
                          {m.qty} porsi
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-neutral-100">
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: `${(m.qty / maxQty) * 100}%`,
                            background:
                              "linear-gradient(90deg,#fdba74,#f97316)",
                          }}
                        />
                      </div>
                      <div className="mt-1 text-xs text-neutral-400">
                        {rupiah(m.revenue)}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      {/* Rincian pembayaran & tipe pesanan */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Metode pembayaran">
          <Breakdown rows={methodRows} />
        </Panel>
        <Panel title="Tipe pesanan">
          <Breakdown rows={orderRows} />
        </Panel>
      </div>
    </div>
  );
}

/* ---------- Komponen tampilan ---------- */

function Panel({
  title,
  className = "",
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm ${className}`}
    >
      <h2 className="mb-4 font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Empty() {
  return (
    <p className="py-8 text-center text-sm text-neutral-500">
      Belum ada penjualan
    </p>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/15 px-2 py-2.5">
      <div className="text-[11px] text-white/80">{label}</div>
      <div className="text-sm font-bold lg:text-base">{value}</div>
    </div>
  );
}

function StatCard({
  tone,
  label,
  value,
  note,
}: {
  tone: "green" | "red";
  label: string;
  value: string;
  note?: string;
}) {
  const cls =
    tone === "green"
      ? "border-emerald-100 bg-emerald-50 text-emerald-700"
      : "border-red-100 bg-red-50 text-red-700";
  return (
    <div className={`rounded-2xl border p-4 ${cls}`}>
      <div className="text-xs opacity-80">{label}</div>
      <div className="mt-0.5 text-xl font-bold">{value}</div>
      {note && <div className="mt-0.5 text-xs opacity-80">{note}</div>}
    </div>
  );
}

function Pill({ icon, text }: { icon: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium shadow-sm ring-1 ring-neutral-100">
      <span>{icon}</span>
      {text}
    </span>
  );
}

function DeltaBadge({ d, label }: { d: Delta; label: string }) {
  const color =
    d.dir === "up"
      ? "text-emerald-600"
      : d.dir === "down"
        ? "text-red-600"
        : "text-neutral-500";
  const arrow = d.dir === "up" ? "▲" : d.dir === "down" ? "▼" : "•";
  return (
    <div className="shrink-0 rounded-2xl bg-white px-3 py-1.5 text-right shadow-sm">
      <div className={`text-sm font-bold ${color}`}>
        {arrow} {d.text}
      </div>
      <div className="text-[10px] text-neutral-500">vs {label}</div>
    </div>
  );
}

function Breakdown({ rows }: { rows: Row[] }) {
  const sum = rows.reduce((s, r) => s + r.total, 0);
  if (sum === 0) return <Empty />;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-neutral-100">
        {rows.map((r) => (
          <div
            key={r.key}
            style={{ width: `${(r.total / sum) * 100}%`, background: r.color }}
          />
        ))}
      </div>
      <ul className="mt-4 space-y-2.5 text-sm">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: r.color }}
              />
              {r.label}
              <span className="text-neutral-400">({r.count}x)</span>
            </span>
            <span className="font-medium">
              {rupiah(r.total)}{" "}
              <span className="font-normal text-neutral-400">
                · {Math.round((r.total / sum) * 100)}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BarChart({ data }: { data: Point[] }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  if (data.length === 0 || max === 0) return <Empty />;
  const step = Math.ceil(data.length / 10);
  return (
    <div>
      <div className="flex">
        {/* Sumbu Y */}
        <div className="flex h-44 w-11 shrink-0 flex-col justify-between pr-2 text-right text-[10px] text-neutral-400">
          <span>{shortRupiah(max)}</span>
          <span>{shortRupiah(max / 2)}</span>
          <span>0</span>
        </div>
        {/* Area grafik */}
        <div className="relative h-44 flex-1">
          <div className="absolute inset-0 flex flex-col justify-between">
            {[0, 1, 2].map((i) => (
              <div key={i} className="border-t border-dashed border-neutral-200" />
            ))}
          </div>
          <div className="relative flex h-full items-end gap-1">
            {data.map((d, i) => {
              const isBest = d.value === max;
              return (
                <div
                  key={i}
                  className="flex h-full flex-1 items-end"
                  title={`${d.full}: ${rupiah(d.value)}`}
                >
                  <div
                    className="w-full rounded-t-md"
                    style={{
                      height:
                        d.value > 0
                          ? `${Math.max((d.value / max) * 100, 3)}%`
                          : "0%",
                      background: isBest
                        ? "linear-gradient(180deg,#fb923c,#ea580c)"
                        : "#fdba74",
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {/* Label sumbu X */}
      <div className="mt-1 flex gap-1 pl-11">
        {data.map((d, i) => (
          <div
            key={i}
            className="flex-1 text-center text-[10px] text-neutral-500"
          >
            {i % step === 0 ? d.label : ""}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LaporanPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <PageShell title="Laporan" subtitle="Ringkasan penjualan, pengeluaran, dan laba">
      <Suspense
        fallback={<p className="p-10 text-center text-neutral-500">Memuat...</p>}
      >
        <Report searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
