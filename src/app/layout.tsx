import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { DefaultToneMount } from "@/components/theme/default-tone-mount";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { DesktopUpdateBanner } from "@/components/layout/desktop-update-banner";
import { ErrorReporterMount } from "@/components/error/error-reporter-mount";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";

export const metadata: Metadata = {
  title: "가챠노트",
  description: "게임 일정 및 지출 관리 매니저",
  referrer: "no-referrer",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/icon-180.png",
  },
  appleWebApp: {
    capable: true,
    title: "가챠노트",
    statusBarStyle: "black-translucent",
  },
  // Standard tag next to the apple-* one Next emits for appleWebApp.capable (iOS still needs it); silences Chrome's deprecation warning.
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#0F1115",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("cl-theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen bg-app text-content">
        <ErrorReporterMount />
        {/* AuthProvider로 감싸기 */}
        <AuthProvider>
          <DefaultToneMount />
          <DesktopUpdateBanner />
          <OfflineBanner />
          <ServiceWorkerRegister />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}