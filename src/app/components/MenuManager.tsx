"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { rupiah } from "@/lib/format";
import {
  saveMenu,
  toggleAvailable,
  deleteMenu,
  addCategory,
} from "@/app/actions/menu";

type Category = { id: number; name: string };
type MenuRow = {
  id: number;
  name: string;
  price: number;
  available: boolean;
  categoryId: number;
  categoryName: string;
  imageV: number | null;
};

const imgUrl = (id: number, v: number) => `/api/menu-image/${id}?v=${v}`;

// Kecilkan foto di browser (maks. 640 px, JPEG) supaya ringan
async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak mendukung pemrosesan foto");
  ctx.fillStyle = "#ffffff"; // PNG transparan jadi latar putih
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const toBlob = (q: number) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Gagal memproses foto"))),
        "image/jpeg",
        q
      )
    );

  let blob = await toBlob(0.8);
  for (const q of [0.65, 0.5]) {
    if (blob.size <= 300 * 1024) break;
    blob = await toBlob(q);
  }
  return blob;
}

async function uploadImage(menuId: number, blob: Blob) {
  const res = await fetch(`/api/menu-image/${menuId}`, {
    method: "POST",
    headers: { "Content-Type": "image/jpeg" },
    body: blob,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? "Foto gagal diunggah");
  }
}

export default function MenuManager({
  categories,
  menus,
}: {
  categories: Category[];
  menus: MenuRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [sheet, setSheet] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id ?? 0);
  const [error, setError] = useState("");

  // Foto
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [newCat, setNewCat] = useState("");
  const [catError, setCatError] = useState("");

  function resetPreview(next: string | null) {
    setPreview((prev) => {
      if (prev && prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return next;
    });
  }

  function openNew() {
    setEditId(null);
    setName("");
    setPrice("");
    setCategoryId(categories[0]?.id ?? 0);
    setPhoto(null);
    resetPreview(null);
    setRemovePhoto(false);
    setError("");
    setSheet(true);
  }

  function openEdit(m: MenuRow) {
    setEditId(m.id);
    setName(m.name);
    setPrice(String(m.price));
    setCategoryId(m.categoryId);
    setPhoto(null);
    resetPreview(m.imageV ? imgUrl(m.id, m.imageV) : null);
    setRemovePhoto(false);
    setError("");
    setSheet(true);
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // supaya foto yang sama bisa dipilih ulang
    if (!file) return;
    setError("");
    setPhotoBusy(true);
    try {
      const blob = await compressImage(file);
      setPhoto(blob);
      setRemovePhoto(false);
      resetPreview(URL.createObjectURL(blob));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto");
    } finally {
      setPhotoBusy(false);
    }
  }

  function clearPhoto() {
    setPhoto(null);
    resetPreview(null);
    setRemovePhoto(true);
  }

  function submit() {
    setError("");
    startTransition(async () => {
      const r = await saveMenu({
        id: editId ?? undefined,
        name,
        price: Number(price),
        categoryId,
      });
      if (r.error || !r.id) {
        setError(r.error ?? "Gagal menyimpan menu");
        return;
      }
      try {
        if (photo) {
          await uploadImage(r.id, photo);
        } else if (removePhoto && editId !== null) {
          await fetch(`/api/menu-image/${r.id}`, { method: "DELETE" });
        }
      } catch (err) {
        setError(
          (err instanceof Error ? err.message : "Foto gagal diunggah") +
            " (data menu sudah tersimpan)"
        );
        router.refresh();
        return;
      }
      setSheet(false);
      router.refresh();
    });
  }

  function remove(m: MenuRow) {
    if (!confirm(`Hapus "${m.name}"? Riwayat transaksi lama tetap aman.`)) return;
    startTransition(async () => {
      await deleteMenu(m.id);
    });
  }

  function submitCategory() {
    setCatError("");
    startTransition(async () => {
      const r = await addCategory(newCat);
      if (r.error) setCatError(r.error);
      else setNewCat("");
    });
  }

  const input =
    "mb-3 mt-1 w-full rounded-lg border border-neutral-300 px-3 py-3 text-base";

  return (
    <div className={`mx-auto w-full max-w-5xl ${pending ? "opacity-70" : ""}`}>
      {/* Tambah kategori */}
      <div className="p-4 pb-0 lg:max-w-md">
        <div className="flex gap-2">
          <input
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="Kategori baru (mis. Snack)"
            className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2"
          />
          <button
            onClick={submitCategory}
            className="rounded-lg bg-neutral-800 px-4 py-2 text-sm font-semibold text-white"
          >
            Tambah
          </button>
        </div>
        {catError && <p className="mt-1 text-sm text-red-600">{catError}</p>}
      </div>

      {/* Daftar menu */}
      <ul className="grid gap-3 p-4 pb-20 lg:grid-cols-2 lg:pb-28 xl:grid-cols-3">
        {menus.map((m) => (
          <li key={m.id} className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-neutral-100 text-2xl">
                {m.imageV ? (
                  <img
                    src={imgUrl(m.id, m.imageV)}
                    alt={m.name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  "🍽️"
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{m.name}</div>
                    <div className="text-sm text-neutral-500">
                      {m.categoryName} · {rupiah(m.price)}
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      startTransition(async () => {
                        await toggleAvailable(m.id);
                      })
                    }
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      m.available
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {m.available ? "Tersedia" : "Habis"}
                  </button>
                </div>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => openEdit(m)}
                className="flex-1 rounded-lg border border-neutral-300 py-2 text-sm font-medium"
              >
                Ubah
              </button>
              <button
                onClick={() => remove(m)}
                className="flex-1 rounded-lg border border-red-300 py-2 text-sm font-medium text-red-600"
              >
                Hapus
              </button>
            </div>
          </li>
        ))}
        {menus.length === 0 && (
          <p className="py-10 text-center text-neutral-500 lg:col-span-2 xl:col-span-3">Belum ada menu</p>
        )}
      </ul>

      {/* Tombol tambah menu */}
      <div className="fixed inset-x-0 bottom-[84px] z-20 p-4 lg:bottom-0 lg:left-20 lg:flex lg:justify-center">
        <button
          onClick={openNew}
          className="w-full rounded-xl bg-orange-500 py-4 text-lg font-bold text-white shadow-lg active:scale-95 lg:max-w-md"
        >
          + Tambah menu
        </button>
      </div>

      {/* Form tambah / ubah */}
      {sheet && (
        <div className="fixed inset-0 z-30 flex items-end bg-black/50 lg:items-center lg:justify-center">
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 lg:max-w-lg lg:rounded-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editId ? "Ubah menu" : "Tambah menu"}
              </h2>
              <button
                onClick={() => setSheet(false)}
                className="rounded-lg px-3 py-1 text-neutral-600"
              >
                Tutup ✕
              </button>
            </div>

            {/* Foto */}
            <label className="text-sm font-medium">Foto menu (opsional)</label>
            <div className="mb-3 mt-1 flex items-center gap-3">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-neutral-100 text-3xl">
                {preview ? (
                  <img src={preview} alt="Pratinjau" className="h-full w-full object-cover" />
                ) : (
                  "🍽️"
                )}
              </div>
              <div className="flex flex-col gap-2">
                <label className="cursor-pointer rounded-lg border border-neutral-300 px-4 py-2 text-center text-sm font-medium active:bg-neutral-100">
                  {photoBusy ? "Memproses..." : preview ? "Ganti foto" : "Pilih foto"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={onPickFile}
                    disabled={photoBusy}
                    className="hidden"
                  />
                </label>
                {preview && (
                  <button
                    type="button"
                    onClick={clearPhoto}
                    className="rounded-lg px-4 py-1 text-sm font-medium text-red-600"
                  >
                    Hapus foto
                  </button>
                )}
              </div>
            </div>

            <label className="text-sm font-medium">Nama menu</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={input}
            />

            <label className="text-sm font-medium">Harga (Rp)</label>
            <input
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
              className={input}
            />

            <label className="text-sm font-medium">Kategori</label>
            {categories.length === 0 ? (
              <p className="mb-3 mt-1 text-sm text-red-600">
                Tambahkan kategori dulu di bagian atas halaman.
              </p>
            ) : (
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
                className={`${input} bg-white`}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

            <button
              onClick={submit}
              disabled={pending || photoBusy || categories.length === 0}
              className="w-full rounded-xl bg-orange-500 py-4 text-lg font-bold text-white disabled:bg-neutral-300"
            >
              {pending ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
