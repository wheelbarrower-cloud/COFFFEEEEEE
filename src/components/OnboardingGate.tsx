"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

// pages a new person can open before finishing onboarding
const OPEN = ["/welcome", "/login", "/settings", "/privacy", "/terms", "/credits"];

/** Sends people who haven't picked their interests yet to /welcome. */
export function OnboardingGate() {
  const { profile } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const needed = profile !== null && profile.interests === null;

  useEffect(() => {
    if (needed && !OPEN.some((p) => pathname.startsWith(p))) router.replace("/welcome");
  }, [needed, pathname, router]);

  return null;
}
