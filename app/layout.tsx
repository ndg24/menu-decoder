import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Menu Decoder",
  description: "Understand any restaurant menu instantly",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Menu Decoder",
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#3478F6",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Menu Decoder" />
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body>
        <div className="app-shell">
          <div className="phone-frame">{children}</div>
        </div>
      </body>
    </html>
  );
}
