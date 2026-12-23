import { Suspense } from "react";
import PageShell from "@/app/components/PageShell";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import MenuManager from "@/app/components/MenuManager";

async function Loader() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/");

  const [categories, menus] = await Promise.all([
    prisma.category.findMany({ orderBy: { id: "asc" } }),
    prisma.menu.findMany({
      orderBy: [{ categoryId: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        price: true,
        available: true,
        categoryId: true,
        imageUpdatedAt: true,
        category: { select: { name: true } },
      },
    }),
  ]);

  return (
    <MenuManager
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      menus={menus.map((m) => ({
        id: m.id,
        name: m.name,
        price: m.price,
        available: m.available,
        categoryId: m.categoryId,
        categoryName: m.category.name,
        imageV: m.imageUpdatedAt ? m.imageUpdatedAt.getTime() : null,
      }))}
    />
  );
}

export default function KelolaMenuPage() {
  return (
    <PageShell title="Kelola Menu" subtitle="Tambah, ubah, dan atur ketersediaan menu">
      <Suspense fallback={<p className="p-10 text-center text-neutral-500">Memuat...</p>}>
        <Loader />
      </Suspense>
    </PageShell>
  );
}
