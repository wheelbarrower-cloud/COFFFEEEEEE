import type { Metadata } from "next";
import { CreditsList } from "@/components/CreditsList";

export const metadata: Metadata = { title: "Photo credits · Cupshot" };

export default function CreditsPage() {
  return <CreditsList />;
}
