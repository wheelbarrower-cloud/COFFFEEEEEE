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
          {/* Phones: the app fills the screen with a tab bar below. Tablets and computers: a side rail on the left and the content in a centred column. */}
          <div
            id="app"
            className="relative isolate flex h-dvh w-full flex-col overflow-hidden bg-bg md:grid md:grid-cols-[84px_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)] md:bg-surface lg:grid-cols-[232px_minmax(0,1fr)]"
          >
            <OfflineBanner />
            <main className="relative min-h-0 w-full flex-1 overflow-y-auto bg-bg md:col-start-2 md:row-start-2 md:mx-auto md:max-w-[720px] md:border-x md:border-line lg:max-w-[760px] wide:max-w-none">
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
