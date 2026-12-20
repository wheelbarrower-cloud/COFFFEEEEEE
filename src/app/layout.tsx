import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import { Suspense } from "react";
import { BottomNav, BottomNavView } from "@/components/BottomNav";
import { OfflineBanner } from "@/components/OfflineBanner";
import { OnboardingGate } from "@/components/OnboardingGate";
import { Providers } from "@/components/Providers";
import "./globals.css";

const sans = DM_Sans({ variable: "--font-dm", subsets: ["latin", "latin-ext"] });
const display = Fraunces({ variable: "--font-fraunces", subsets: ["latin", "latin-ext"], weight: ["600"] });

export const metadata: Metadata = {
  title: "Crema Club",
  description: "A photo and video feed, latte art camera and café map for coffee lovers.",
  applicationName: "Crema Club",
  appleWebApp: { capable: true, title: "Crema Club", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f6eedf",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <Providers>
          {/* On phones the app fills the screen; on larger screens it sits in a phone-sized frame like the Figma. */}
          <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-bg md:h-[min(844px,calc(100dvh-48px))] md:w-[390px] md:rounded-[40px] md:border md:border-line md:shadow-[0_28px_60px_-24px_rgba(43,22,13,0.45)]">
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
          </div>
        </Providers>
      </body>
    </html>
  );
}
