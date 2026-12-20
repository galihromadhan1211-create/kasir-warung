import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

const MAX_BYTES = 500 * 1024; // batas 500 KB (foto sudah dikecilkan di browser)

type Ctx = { params: Promise<{ id: string }> };

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function refresh() {
  revalidatePath("/");
  revalidatePath("/kelola-menu");
}

// Tampilkan foto (untuk semua pengguna yang sudah login)
export async function GET(_req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session) return new Response("Belum login", { status: 401 });

  const id = parseId((await params).id);
  if (!id) return new Response("ID tidak valid", { status: 400 });

  const menu = await prisma.menu.findUnique({
    where: { id },
    select: { imageData: true },
  });
  if (!menu?.imageData) return new Response("Tidak ada foto", { status: 404 });

  return new Response(new Uint8Array(menu.imageData), {
    headers: {
      "Content-Type": "image/jpeg",
      // Alamat foto memuat ?v=waktu-ubah, jadi aman disimpan lama di browser
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}

// Unggah / ganti foto (khusus admin)
export async function POST(req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Hanya admin yang boleh mengubah foto" },
      { status: 403 }
    );
  }

  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });

  const exists = await prisma.menu.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!exists) {
    return NextResponse.json({ error: "Menu tidak ditemukan" }, { status: 404 });
  }

  const data = new Uint8Array(await req.arrayBuffer());
  if (data.length === 0) {
    return NextResponse.json({ error: "Foto kosong" }, { status: 400 });
  }
  if (data.length > MAX_BYTES) {
    return NextResponse.json({ error: "Foto terlalu besar" }, { status: 413 });
  }
  // JPEG selalu diawali byte FF D8
  if (!(data[0] === 0xff && data[1] === 0xd8)) {
    return NextResponse.json({ error: "Format foto harus JPEG" }, { status: 400 });
  }

  await prisma.menu.update({
    where: { id },
    data: { imageData: data, imageUpdatedAt: new Date() },
    select: { id: true },
  });
  refresh();
  return NextResponse.json({ ok: true });
}

// Hapus foto (khusus admin)
export async function DELETE(_req: Request, { params }: Ctx) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Hanya admin yang boleh mengubah foto" },
      { status: 403 }
    );
  }

  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });

  const exists = await prisma.menu.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!exists) {
    return NextResponse.json({ error: "Menu tidak ditemukan" }, { status: 404 });
  }

  await prisma.menu.update({
    where: { id },
    data: { imageData: null, imageUpdatedAt: null },
    select: { id: true },
  });
  refresh();
  return NextResponse.json({ ok: true });
}
