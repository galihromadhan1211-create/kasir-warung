"use client";

import { useRef, useState } from "react";

const THUMB = 48; // lebar tombol geser (px), sama dengan w-12
const PAD = 4; // jarak tombol ke tepi jalur (px)

export default function SlideToConfirm({
  label,
  disabled = false,
  loading = false,
  onConfirm,
}: {
  label: string;
  disabled?: boolean;
  loading?: boolean;
  onConfirm: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const startX = useRef(0);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);

  const blocked = disabled || loading;

  // Jarak geser maksimum (ujung kanan jalur)
  const maxX = () =>
    Math.max(0, (trackRef.current?.clientWidth ?? 0) - THUMB - PAD * 2);

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (blocked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startX.current = e.clientX - x;
    setDragging(true);
  }

  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (!dragging) return;
    setX(Math.min(Math.max(0, e.clientX - startX.current), maxX()));
  }

  function onPointerUp() {
    if (!dragging) return;
    setDragging(false);
    // Harus digeser sampai hampir ujung agar dianggap konfirmasi
    const reached = maxX() > 0 && x >= maxX() * 0.9;
    setX(0);
    if (reached) onConfirm();
  }

  function onPointerCancel() {
    setDragging(false);
    setX(0);
  }

  // Cadangan untuk keyboard (desktop): Enter atau Spasi
  function onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!blocked) onConfirm();
    }
  }

  const grey = disabled && !loading;

  return (
    <div
      ref={trackRef}
      className={`relative h-14 select-none overflow-hidden rounded-xl ${
        grey ? "bg-neutral-300" : "bg-orange-500"
      }`}
    >
      {/* Warna isi mengikuti geseran */}
      <div
        className="absolute inset-y-0 left-0 bg-orange-700/40"
        style={{
          width: loading ? "100%" : x + THUMB + PAD,
          transition: dragging ? "none" : "width 0.2s",
        }}
      />

      {/* Tulisan, memudar saat digeser */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 text-base font-bold text-white"
        style={{ opacity: loading ? 1 : Math.max(0, 1 - x / 140) }}
      >
        {loading ? "Menyimpan..." : label}
      </div>

      {/* Tombol geser */}
      <button
        type="button"
        aria-label={label}
        aria-disabled={blocked}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onKeyDown={onKeyDown}
        className={`absolute top-1 flex h-12 w-12 touch-none items-center justify-center rounded-lg bg-white text-xl font-bold ${
          grey ? "text-neutral-400" : "text-orange-600"
        }`}
        style={
          loading
            ? {
                left: `calc(100% - ${THUMB + PAD}px)`,
                transition: "left 0.2s",
              }
            : {
                left: PAD,
                transform: `translateX(${x}px)`,
                transition: dragging ? "none" : "transform 0.2s",
              }
        }
      >
        {loading ? "…" : "➜"}
      </button>
    </div>
  );
}
