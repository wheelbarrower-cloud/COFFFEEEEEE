import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of use · Cupshot" };

export default function TermsPage() {
  return <LegalPage doc="terms" />;
}
