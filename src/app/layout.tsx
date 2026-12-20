import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import { Suspense } from "react";
import { BottomNav, BottomNavView } from "@/components/BottomNav";
import { LiveActivity } from "@/components/LiveActivity";
import { OfflineBanner } from "@/components/OfflineBanner";
import { OnboardingGate } from "@/components/OnboardingGate";
import { Providers } from "@/components/Providers";
import { ThemeColor } from "@/components/ThemeColor";
import { Toaster } from "@/components/Toast";
import "./globals.css";

const sans = DM_Sans({ variable: "--font-dm", subsets: ["latin", "latin-ext"], axes: ["opsz"] });
const display = Fraunces({ variable: "--font-fraunces", subsets: ["latin", "latin-ext"], axes: ["opsz", "SOFT"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "Cupshot",
  description: "A photo and video feed, latte art camera and café map for coffee lovers.",
  applicationName: "Cupshot",
  appleWebApp: { capable: true, title: "Cupshot", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf6f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0907" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // on Android the keyboard shrinks the app instead of covering it, so sheets and text fields stay above it
  interactiveWidget: "resizes-content",
};

// Applies the theme picked in Settings before the first paint, so there's no flash of the other one.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("cupshot.theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>
          {/* On phones the app fills the screen; on a computer it sits in a phone-sized frame. */}
          <div
            id="app"
            className="relative isolate flex h-dvh w-full flex-col overflow-hidden bg-bg md:h-[min(860px,calc(100dvh-48px))] md:w-[396px] md:rounded-[46px] md:shadow-[0_0_0_10px_#120b08,0_0_0_11px_#3a2a20,0_40px_80px_-20px_rgba(27,18,12,0.55)]"
          >
            <OfflineBanner />
            <main className="relative min-h-0 flex-1 overflow-y-auto">
              <Suspense fallback={null}>{children}</Suspense>
            </main>
            <Suspense fallback={<BottomNavView pathname="" />}>
              <BottomNav />
            </Suspense>
            <Suspense fallback={null}>
              <OnboardingGate />
            </Suspense>
            <Suspense fallback={null}>
              <ThemeColor />
            </Suspense>
            <Toaster />
            <Suspense fallback={null}>
              <LiveActivity />
            </Suspense>
          </div>
        </Providers>
      </body>
    </html>
  );
}
