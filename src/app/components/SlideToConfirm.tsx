"use client";

import { useEffect, useRef } from "react";

const THUMB = 48; // diameter tombol geser (px), sama dengan h-12 / w-12
const PAD = 4; // jarak tombol ke tepi jalur (px)

// Kurva gerak
const EASE_SNAP = "cubic-bezier(0.22, 1, 0.36, 1)"; // melambat halus saat sampai ujung
const EASE_SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)"; // memantul kecil saat kembali

type Mode = "drag" | "snap" | "spring";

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
  const thumbRef = useRef<HTMLButtonElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  // Semua gerakan memakai ref + manipulasi langsung (tanpa render ulang React)
  // supaya tetap 60 fps saat digeser.
  const drag = useRef({ active: false, startX: 0, x: 0, max: 0, lastX: 0, lastT: 0, v: 0 });
  const doneRef = useRef(false);
  const loadingRef = useRef(loading);
  const confirmRef = useRef(onConfirm);

  useEffect(() => {
    loadingRef.current = loading;
    confirmRef.current = onConfirm;
  });

  const blocked = disabled || loading;

  const maxX = () =>
    Math.max(0, (trackRef.current?.clientWidth ?? 0) - THUMB - PAD * 2);

  function apply(x: number, mode: Mode, pressed = false) {
    const thumb = thumbRef.current;
    const fill = fillRef.current;
    const text = textRef.current;
    if (!thumb || !fill || !text) return;

    const max = drag.current.max || maxX();
    const p = max > 0 ? x / max : 0;

    const move =
      mode === "drag"
        ? "none"
        : mode === "snap"
          ? `transform 0.28s ${EASE_SNAP}`
          : `transform 0.55s ${EASE_SPRING}`;
    const grow =
      mode === "drag"
        ? "none"
        : mode === "snap"
          ? `width 0.28s ${EASE_SNAP}`
          : `width 0.55s ${EASE_SPRING}`;

    thumb.style.transition = move;
    thumb.style.transform = `translate3d(${x}px,0,0) scale(${pressed ? 1.06 : 1})`;
    fill.style.transition = grow;
    fill.style.width = `${x + THUMB + PAD * 2}px`;
    text.style.transition = mode === "drag" ? "none" : "opacity 0.25s ease";
    text.style.opacity = String(Math.max(0, 1 - p * 1.8));
  }

  function reset() {
    doneRef.current = false;
    if (thumbRef.current) thumbRef.current.dataset.done = "";
    apply(0, "spring");
  }

  function complete() {
    if (doneRef.current) return;
    doneRef.current = true;
    if (thumbRef.current) thumbRef.current.dataset.done = "1";
    apply(drag.current.max || maxX(), "snap");
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(12); // getar singkat (Android); iPhone mengabaikan
    }
    // Beri waktu sebentar agar terlihat sampai ujung
    window.setTimeout(() => {
      confirmRef.current();
      // Pengaman: kalau tidak masuk proses menyimpan, kembalikan tombol
      window.setTimeout(() => {
        if (!loadingRef.current && doneRef.current) reset();
      }, 1500);
    }, 180);
  }

  // Setelah proses selesai/gagal, tombol kembali ke kiri
  useEffect(() => {
    if (!loading && doneRef.current) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (blocked || doneRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const d = drag.current;
    d.active = true;
    d.max = maxX();
    d.startX = e.clientX;
    d.x = 0;
    d.lastX = 0;
    d.lastT = performance.now();
    d.v = 0;
    apply(0, "drag", true);
  }

  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d.active) return;
    const x = Math.min(Math.max(0, e.clientX - d.startX), d.max);

    // Kecepatan geser (px per milidetik), diperhalus
    const now = performance.now();
    const dt = now - d.lastT;
    if (dt > 0) d.v = d.v * 0.6 + ((x - d.lastX) / dt) * 0.4;
    d.lastX = x;
    d.lastT = now;

    d.x = x;
    apply(x, "drag", true);
  }

  function onPointerUp() {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    const p = d.max > 0 ? d.x / d.max : 0;
    // Konfirmasi kalau sudah hampir ujung, atau digeser cepat (flick) melewati sepertiga jalur
    if (p >= 0.85 || (d.v > 0.9 && p > 0.33)) complete();
    else apply(0, "spring");
  }

  function onPointerCancel() {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    apply(0, "spring");
  }

  // Cadangan untuk keyboard (desktop)
  function onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!blocked) complete();
    }
  }

  const grey = disabled && !loading;

  return (
    <div
      ref={trackRef}
      className={`relative h-14 select-none overflow-hidden rounded-full transition-colors ${
        grey ? "bg-neutral-300" : "bg-orange-500"
      }`}
    >
      <style>{`
        .ss-shimmer{
          background:linear-gradient(90deg,rgba(255,255,255,.5) 0%,#fff 50%,rgba(255,255,255,.5) 100%);
          background-size:200% 100%;
          -webkit-background-clip:text;background-clip:text;
          -webkit-text-fill-color:transparent;color:transparent;
          animation:ss-shimmer 2.4s linear infinite;
        }
        @keyframes ss-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
        @media (prefers-reduced-motion:reduce){
          .ss-shimmer{animation:none;background:none;-webkit-text-fill-color:#fff;color:#fff}
        }
        .ss-thumb .ss-check{display:none}
        .ss-thumb[data-done="1"] .ss-arrow{display:none}
        .ss-thumb[data-done="1"] .ss-check{display:block}
      `}</style>

      {/* Warna isi mengikuti geseran */}
      <div
        ref={fillRef}
        className="absolute inset-y-0 left-0 rounded-full bg-black/15"
        style={{ width: THUMB + PAD * 2 }}
      />

      {/* Tulisan: berkilau, memudar saat digeser */}
      <div
        ref={textRef}
        className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12"
      >
        <span
          className={`text-base font-semibold tracking-wide ${
            grey ? "text-white/90" : "ss-shimmer"
          }`}
        >
          {label}
        </span>
      </div>

      {/* Tampilan saat menyimpan */}
      {loading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center pr-12 text-base font-bold text-white">
          Menyimpan...
        </div>
      )}

      {/* Tombol geser (bulat) */}
      <button
        ref={thumbRef}
        type="button"
        aria-label={label}
        aria-disabled={blocked}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onKeyDown={onKeyDown}
        className={`ss-thumb absolute top-1 flex h-12 w-12 touch-none items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.25)] will-change-transform ${
          grey ? "text-neutral-400" : "text-orange-600"
        }`}
        style={{ left: PAD, transform: "translate3d(0,0,0)" }}
      >
        {loading ? (
          <svg
            className="h-5 w-5 animate-spin"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M21 12a9 9 0 1 1-6.2-8.55" />
          </svg>
        ) : (
          <>
            <svg
              className="ss-arrow h-6 w-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
            <svg
              className="ss-check h-6 w-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </>
        )}
      </button>
    </div>
  );
}
