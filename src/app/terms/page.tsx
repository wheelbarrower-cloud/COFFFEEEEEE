import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of use · Crema Club" };

export default function TermsPage() {
  return <LegalPage doc="terms" />;
}
