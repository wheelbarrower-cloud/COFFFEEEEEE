"use client";

import { useI18n } from "@/lib/i18n";
import { LEGAL, legalDoc } from "@/lib/legal";
import { Screen } from "./Screen";
import { SubHeader } from "./SubHeader";

/** Privacy policy or terms of use, in the reader's language. */
export function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const { t, locale } = useI18n();
  const d = legalDoc(doc, locale);
  const updated = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(`${LEGAL.updated}T12:00:00Z`));

  return (
    <Screen>
      <article className="pb-28">
        <SubHeader title={d.title} back="/settings" backLabel={t("back")} />
        <div className="px-6">
          <p className="text-[12.5px] text-ink-muted">{t("lastUpdated", { d: updated })}</p>
          <p className="mt-3 text-[15px] leading-[23px]">{d.intro}</p>
          <ol className="mt-6 space-y-6">
            {d.sections.map((s, i) => (
              <li key={s.id} id={s.id} className="scroll-mt-20">
                <h2 className="font-display text-[17px] font-semibold leading-6">
                  <span className="mr-2 text-ink-muted">{i + 1}.</span>
                  {s.h}
                </h2>
                <div className="mt-2 space-y-2.5 text-[14.5px] leading-[22px] text-ink/90">
                  {s.body.map((b, j) =>
                    Array.isArray(b) ? (
                      <ul key={j} className="list-disc space-y-1.5 pl-5 marker:text-ink-muted">
                        {b.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p key={j}>{b}</p>
                    ),
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </article>
    </Screen>
  );
}
