import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy policy · Crema Club" };

export default function PrivacyPage() {
  return <LegalPage doc="privacy" />;
}
