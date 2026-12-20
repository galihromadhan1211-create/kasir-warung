"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

type Result = { error?: string };

async function requireAdmin() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    throw new Error("Tidak diizinkan");
  }
}

function refresh() {
  revalidatePath("/kelola-menu");
  revalidatePath("/");
}

export async function saveMenu(input: {
  id?: number;
  name: string;
  price: number;
  categoryId: number;
}): Promise<Result & { id?: number }> {
  await requireAdmin();

  const name = input.name.trim();
  if (!name) return { error: "Nama menu wajib diisi" };
  if (!Number.isInteger(input.price) || input.price < 0) {
    return { error: "Harga tidak valid" };
  }
  const category = await prisma.category.findUnique({
    where: { id: input.categoryId },
  });
  if (!category) return { error: "Pilih kategori terlebih dahulu" };

  let id: number;
  if (input.id) {
    await prisma.menu.update({
      where: { id: input.id },
      data: { name, price: input.price, categoryId: input.categoryId },
      select: { id: true },
    });
    id = input.id;
  } else {
    const created = await prisma.menu.create({
      data: { name, price: input.price, categoryId: input.categoryId },
      select: { id: true },
    });
    id = created.id;
  }
  refresh();
  return { id };
}

export async function toggleAvailable(id: number): Promise<void> {
  await requireAdmin();
  const menu = await prisma.menu.findUnique({
    where: { id },
    select: { available: true },
  });
  if (!menu) return;
  await prisma.menu.update({
    where: { id },
    data: { available: !menu.available },
    select: { id: true },
  });
  refresh();
}

export async function deleteMenu(id: number): Promise<void> {
  await requireAdmin();
  // Riwayat transaksi tetap aman: nama & harga sudah disalin ke TransactionItem
  await prisma.menu.delete({ where: { id }, select: { id: true } });
  refresh();
}

export async function addCategory(rawName: string): Promise<Result> {
  await requireAdmin();
  const name = rawName.trim();
  if (!name) return { error: "Nama kategori wajib diisi" };
  const exist = await prisma.category.findUnique({ where: { name } });
  if (exist) return { error: "Kategori sudah ada" };
  await prisma.category.create({ data: { name } });
  refresh();
  return {};
}
