import type { Metadata, Viewport } from "next";
import "./globals.css";
import RegisterSW from "@/app/components/RegisterSW";

export const metadata: Metadata = {
  title: "Dimsum Nagih",
  description: "Aplikasi kasir untuk warung makanan",
  applicationName: "Dimsum Nagih",
  appleWebApp: {
    capable: true,
    title: "Dimsum Nagih",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f97316",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}