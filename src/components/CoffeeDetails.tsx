"use client";

import type { BeanAverages, CoffeeFields } from "@/lib/api";
import { fmtSeconds } from "@/lib/coffee";
import { useI18n, type MessageKey } from "@/lib/i18n";
import * as I from "./Icons";
import { Stars } from "./Stars";

/** The coffee behind a post: beans, roaster, method, the recipe, and what everyone else's cups of the same beans average. */
export function CoffeeDetails({ coffee, avg }: { coffee: CoffeeFields; avg: BeanAverages | null | undefined }) {
  const { t, locale } = useI18n();
  const num = (n: number, digits = 1) => n.toLocaleString(locale, { maximumFractionDigits: digits });

  const facts = (
    [
      [<I.CoffeeBean key="i" />, t("beans"), coffee.beans],
      [<I.Storefront key="i" />, t("roaster"), coffee.roaster],
      [<I.MapPin key="i" />, t("origin"), coffee.origin],
      [<I.Fire key="i" />, t("roast"), coffee.roast && t(coffee.roast === "light" ? "roastLight" : coffee.roast === "medium" ? "roastMedium" : "roastDark")],
      [<I.Drop key="i" />, t("method"), coffee.method && t(`m_${coffee.method}` as MessageKey)],
    ] as [React.ReactNode, string, string | null][]
  ).filter(([, , v]) => v);

  const recipe = (
    [
      [t("statDose"), coffee.dose_g && `${num(coffee.dose_g)} g`],
      [t("statYield"), coffee.yield_g && `${num(coffee.yield_g)} g`],
      [t("ratio"), coffee.dose_g && coffee.yield_g && `1:${num(coffee.yield_g / coffee.dose_g)}`],
      [t("statTime"), coffee.brew_time_s && fmtSeconds(coffee.brew_time_s)],
      [t("statTemp"), coffee.temp_c && `${coffee.temp_c}°C`],
    ] as [string, string | null][]
  ).filter(([, v]) => v);

  return (
    <div className="space-y-4 overflow-y-auto overscroll-contain px-5 pb-6 text-[14px] leading-5">
      <ul className="divide-y divide-line overflow-hidden rounded-card bg-surface">
        {facts.map(([icon, k, v]) => (
          <li key={k} className="flex items-center gap-3 px-4 py-3">
            <span className="text-[19px] text-crema">{icon}</span>
            <span className="text-ink-muted">{k}</span>
            <span className="ml-auto text-right font-semibold">{v}</span>
          </li>
        ))}
        {coffee.bean_rating ? (
          <li className="flex items-center gap-3 px-4 py-3">
            <span className="text-[19px] text-crema">
              <I.Star />
            </span>
            <span className="text-ink-muted">{t("beanRating")}</span>
            <Stars value={coffee.bean_rating} size={15} className="ml-auto" />
          </li>
        ) : null}
      </ul>

      {recipe.length > 0 && (
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink/85">{t("recipe")}</p>
          <dl className="grid grid-cols-3 gap-2">
            {recipe.map(([k, v]) => (
              <div key={k} className="rounded-field border border-line bg-card px-3 py-2.5">
                <dt className="text-[11.5px] font-medium text-ink-muted">{k}</dt>
                <dd className="font-display mt-0.5 text-[18px] font-semibold tabular-nums leading-6">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {coffee.beans && (
        <div className="rounded-card bg-[#1b120c] p-4 text-white">
          <p className="flex items-center gap-2 text-[12.5px] font-semibold text-white/70">
            <I.UsersThree weight="fill" className="text-[16px] text-[#f2c27b]" />
            {t("communityAvg")}
            {avg ? ` · ${t("basedOn", { n: avg.posts })}` : ""}
          </p>
          {avg === undefined ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <span className="h-12 rounded-field bg-white/8" />
              <span className="h-12 rounded-field bg-white/8" />
            </div>
          ) : avg ? (
            <dl className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  [t("beanRating"), avg.rating && `${Number(avg.rating).toLocaleString(locale)} / 5`],
                  [t("statDose"), avg.dose_g && `${Number(avg.dose_g).toLocaleString(locale)} g`],
                  [t("ratio"), avg.ratio && `1:${Number(avg.ratio).toLocaleString(locale)}`],
                  [t("statTime"), avg.brew_time_s && fmtSeconds(Number(avg.brew_time_s))],
                  [t("statTemp"), avg.temp_c && `${avg.temp_c}°C`],
                ] as [string, string | null][]
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="rounded-field bg-white/8 px-3 py-2">
                    <dt className="text-[11.5px] text-white/60">{k}</dt>
                    <dd className="font-display text-[17px] font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
            </dl>
          ) : null}
        </div>
      )}
    </div>
  );
}
