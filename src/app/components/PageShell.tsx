import { Suspense } from "react";
import { getSession } from "@/lib/session";
import AppNav from "@/app/components/AppNav";
import PageHeader from "@/app/components/PageHeader";

async function NavLoader() {
  const session = await getSession();
  if (!session) return null;
  return <AppNav role={session.role} />;
}

// Kerangka halaman: navigasi (rel samping di laptop, bar bawah di HP) + judul halaman
export default function PageShell({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-neutral-50 pb-28 text-neutral-900 lg:pb-0 lg:pl-20">
      <Suspense fallback={null}>
        <NavLoader />
      </Suspense>
      <PageHeader title={title} subtitle={subtitle}>
        {action}
      </PageHeader>
      {children}
    </div>
  );
}
