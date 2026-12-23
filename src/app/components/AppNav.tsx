"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/actions/auth";

type Role = "ADMIN" | "KASIR";
type IconName =
  | "bag"
  | "clock"
  | "chart"
  | "wallet"
  | "utensils"
  | "user"
  | "logout"
  | "more";

type Item = {
  href: string;
  label: string;
  icon: IconName;
  admin?: boolean;
  primary?: boolean; // tampil langsung di bar bawah (HP)
};

const ITEMS: Item[] = [
  { href: "/", label: "Kasir", icon: "bag", primary: true },
  { href: "/riwayat", label: "Riwayat", icon: "clock", primary: true },
  { href: "/laporan", label: "Laporan", icon: "chart", admin: true, primary: true },
  { href: "/pengeluaran", label: "Pengeluaran", icon: "wallet", admin: true },
  { href: "/kelola-menu", label: "Menu", icon: "utensils", admin: true },
  { href: "/pengaturan", label: "Akun", icon: "user" },
];

function Icon({ name, className = "h-6 w-6" }: { name: IconName; className?: string }) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "bag":
      return (
        <svg {...common}>
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      );
    case "clock":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case "chart":
      return (
        <svg {...common}>
          <path d="M3 3v18h18" />
          <path d="M18 17V9" />
          <path d="M13 17V5" />
          <path d="M8 17v-3" />
        </svg>
      );
    case "wallet":
      return (
        <svg {...common}>
          <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
          <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </svg>
      );
    case "utensils":
      return (
        <svg {...common}>
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </svg>
      );
    case "user":
      return (
        <svg {...common}>
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case "logout":
      return (
        <svg {...common}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" x2="9" y1="12" y2="12" />
        </svg>
      );
    case "more":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="1" />
          <circle cx="19" cy="12" r="1" />
          <circle cx="5" cy="12" r="1" />
        </svg>
      );
  }
}

export default function AppNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const [more, setMore] = useState(false);

  const items = ITEMS.filter((i) => !i.admin || role === "ADMIN");
  const primary = items.filter((i) => i.primary);
  const secondary = items.filter((i) => !i.primary);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  const moreActive = secondary.some((i) => isActive(i.href));

  return (
    <>
      {/* ===== Laptop / layar lebar: rel samping ===== */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-20 flex-col items-center border-r border-neutral-200/70 bg-white/80 py-4 backdrop-blur-xl lg:flex">
        <div
          className="mb-6 flex h-11 w-11 items-center justify-center rounded-2xl text-lg font-extrabold text-white shadow-lg shadow-orange-500/30"
          style={{ background: "linear-gradient(135deg,#fb923c,#ea580c)" }}
        >
          K
        </div>

        <nav className="flex flex-1 flex-col items-center gap-1.5">
          {items.map((i) => {
            const active = isActive(i.href);
            return (
              <Link
                key={i.href}
                href={i.href}
                className={`flex w-[68px] flex-col items-center gap-1 rounded-2xl py-2.5 text-[10px] font-medium transition-colors ${
                  active
                    ? "bg-orange-500 text-white shadow-md shadow-orange-500/30"
                    : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                }`}
              >
                <Icon name={i.icon} className="h-5 w-5" />
                {i.label}
              </Link>
            );
          })}
        </nav>

        <form action={logout}>
          <button
            type="submit"
            className="flex w-[68px] flex-col items-center gap-1 rounded-2xl py-2.5 text-[10px] font-medium text-neutral-500 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <Icon name="logout" className="h-5 w-5" />
            Keluar
          </button>
        </form>
      </aside>

      {/* ===== HP / tablet: bar bawah melayang ===== */}
      <nav
        className="fixed inset-x-3 z-20 flex rounded-3xl border border-white/70 bg-white/80 px-1 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-xl lg:hidden"
        style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))" }}
      >
        {primary.map((i) => {
          const active = isActive(i.href);
          return (
            <Link
              key={i.href}
              href={i.href}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                active ? "text-orange-600" : "text-neutral-500"
              }`}
            >
              <span
                className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                  active ? "bg-orange-100" : ""
                }`}
              >
                <Icon name={i.icon} className="h-5 w-5" />
              </span>
              {i.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMore(true)}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
            moreActive ? "text-orange-600" : "text-neutral-500"
          }`}
        >
          <span
            className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
              moreActive ? "bg-orange-100" : ""
            }`}
          >
            <Icon name="more" className="h-5 w-5" />
          </span>
          Lainnya
        </button>
      </nav>

      {/* Lembar "Lainnya" (HP / tablet) */}
      {more && (
        <div
          className="fixed inset-0 z-30 flex items-end bg-black/40 lg:hidden"
          onClick={() => setMore(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white p-4 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-neutral-200" />
            <div className="grid grid-cols-3 gap-3">
              {secondary.map((i) => (
                <Link
                  key={i.href}
                  href={i.href}
                  onClick={() => setMore(false)}
                  className={`flex flex-col items-center gap-2 rounded-2xl py-4 text-sm font-medium ${
                    isActive(i.href)
                      ? "bg-orange-50 text-orange-600"
                      : "bg-neutral-50 text-neutral-700"
                  }`}
                >
                  <Icon name={i.icon} />
                  {i.label}
                </Link>
              ))}
              <form action={logout} className="contents">
                <button
                  type="submit"
                  className="flex flex-col items-center gap-2 rounded-2xl bg-red-50 py-4 text-sm font-medium text-red-600"
                >
                  <Icon name="logout" />
                  Keluar
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
