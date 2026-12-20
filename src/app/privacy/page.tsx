import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy policy · Cupshot" };

export default function PrivacyPage() {
  return <LegalPage doc="privacy" />;
}
