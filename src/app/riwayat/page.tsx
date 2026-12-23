import { Suspense } from "react";
import PageShell from "@/app/components/PageShell";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { METHOD_LABEL } from "@/lib/config";
import { addDays, dateStr, fmtTime, parseDateStr, todayStart } from "@/lib/time";

type SearchParams = Promise<{ tanggal?: string }>;

async function RiwayatList({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;

  // Tanggal dari URL (?tanggal=2026-10-25); kalau tidak valid, pakai hari ini
  const start = parseDateStr(sp.tanggal) ?? todayStart();
  const end = addDays(start, 1);
  const tanggal = dateStr(start);

  const trxs = await prisma.transaction.findMany({
    where: { createdAt: { gte: start, lt: end } },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });

  const omzet = trxs.reduce((s, t) => s + t.total, 0);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <form method="get" className="flex gap-2 p-4 lg:max-w-md">
        <input
          type="date"
          name="tanggal"
          defaultValue={tanggal}
          className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base"
        />
        <button
          type="submit"
          className="rounded-lg bg-orange-500 px-4 py-2 font-semibold text-white"
        >
          Tampilkan
        </button>
      </form>

      <div className="mx-4 grid grid-cols-2 gap-3 lg:max-w-md">
        <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
          <div className="text-xs text-neutral-500">Transaksi</div>
          <div className="text-xl font-bold">{trxs.length}</div>
        </div>
        <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
          <div className="text-xs text-neutral-500">Omzet</div>
          <div className="text-xl font-bold">{rupiah(omzet)}</div>
        </div>
      </div>

      <ul className="grid gap-3 p-4 lg:grid-cols-2 xl:grid-cols-3">
        {trxs.map((t) => {
          const ringkas = t.items.map((i) => `${i.qty}x ${i.menuName}`).join(", ");
          return (
            <li key={t.id}>
              <Link
                href={`/struk/${t.code}`}
                className="block rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm active:scale-95"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{t.code}</span>
                  <span className="font-bold">{rupiah(t.total)}</span>
                </div>
                <div className="mt-0.5 text-xs text-neutral-500">
                  {fmtTime(t.createdAt)}{" "}
                  · {METHOD_LABEL[t.paymentMethod] ?? t.paymentMethod}
                </div>
                <div className="mt-1 truncate text-sm text-neutral-600">
                  {ringkas}
                </div>
              </Link>
            </li>
          );
        })}
        {trxs.length === 0 && (
          <p className="py-10 text-center text-neutral-500 lg:col-span-2 xl:col-span-3">
            Belum ada transaksi pada tanggal ini
          </p>
        )}
      </ul>
    </div>
  );
}

export default function RiwayatPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <PageShell title="Riwayat" subtitle="Daftar transaksi per tanggal">
      <Suspense fallback={<p className="p-10 text-center text-neutral-500">Memuat...</p>}>
        <RiwayatList searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
