import type { MessageKey } from "./i18n";

// Photo filters, applied to the live preview with CSS and to the saved photo with canvas.
export const FILTERS: { id: string; label: MessageKey; css: string }[] = [
  { id: "natural", label: "fNatural", css: "none" },
  { id: "warm", label: "fWarm", css: "sepia(0.22) saturate(1.2) contrast(1.05)" },
  { id: "crema", label: "fCrema", css: "sepia(0.35) hue-rotate(-8deg) saturate(1.1) brightness(1.04)" },
  { id: "mono", label: "fMono", css: "grayscale(1) contrast(1.1)" },
  { id: "fade", label: "fFade", css: "contrast(0.9) brightness(1.08) saturate(0.8)" },
];
