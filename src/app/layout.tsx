import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  openGraph: { type: "website", locale: "vi_VN", siteName: "WareStack" },
  title: { default: "WareStack: phần mềm quản lý kho cho doanh nghiệp Việt Nam", template: "%s · WareStack" },
  description: "Quản lý nhập kho, xuất kho, tồn theo lô và hạn dùng. Làm đúng việc ở kho, số liệu truy ngược được.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a2540" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;700&display=swap" />
      </head>
      <body className="ws-root">{children}</body>
    </html>
  );
}
