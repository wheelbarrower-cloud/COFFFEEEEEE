"use client";

import { useEffect, useState } from "react";
import { errorKey, fetchMyCafe, saveMyCafe } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { CafeVerification } from "./CafeVerification";
import * as I from "./Icons";
import { Button, Field, Notice, inputCls, nextOnEnter } from "./ui";

export function CafeForm({ ownerId }: { ownerId: string }) {
  const { t } = useI18n();
  const [id, setId] = useState<string | null>(null);
  const [verifiedAt, setVerifiedAt] = useState<string | null>(null);
  const [v, setV] = useState({ name: "", area: "", city: "", lat: "", lng: "", closes_at: "", discount_pct: "", specialty: false, description: "", discount_note: "", discount_until: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchMyCafe(ownerId).then((c) => {
      if (!c) return;
      setId(c.id);
      setVerifiedAt(c.verified_at ?? null);
      setV({
        name: c.name,
        area: c.area ?? "",
        city: c.city ?? "",
        lat: String(c.lat),
        lng: String(c.lng),
        closes_at: c.closes_at?.slice(0, 5) ?? "",
        discount_pct: c.discount_pct ? String(c.discount_pct) : "",
        specialty: c.specialty,
        description: c.description ?? "",
        discount_note: c.discount_note ?? "",
        discount_until: c.discount_until ?? "",
      });
    });
  }, [ownerId]);

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((cur) => ({ ...cur, [k]: e.target instanceof HTMLInputElement && e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  function locate() {
    navigator.geolocation?.getCurrentPosition((p) =>
      setV((cur) => ({ ...cur, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })),
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await saveMyCafe(id, {
        name: v.name,
        area: v.area || null,
        city: v.city || null,
        lat: Number(v.lat),
        lng: Number(v.lng),
        closes_at: v.closes_at || null,
        discount_pct: v.discount_pct ? Number(v.discount_pct) : null,
        specialty: v.specialty,
        description: v.description || null,
        discount_note: v.discount_note || null,
        discount_until: v.discount_until || null,
      });
      // a new café gets its id, and a rename may have removed the badge
      const saved = await fetchMyCafe(ownerId);
      setId(saved?.id ?? null);
      setVerifiedAt(saved?.verified_at ?? null);
      setMsg(t("saved_"));
    } catch (err) {
      setMsg(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form {...nextOnEnter} onSubmit={save} className="mx-4 mb-4 space-y-3 rounded-card bg-card p-4 shadow-card">
        <h2 className="font-display flex items-center gap-2 text-[19px] font-semibold leading-6"><I.Storefront weight="fill" className="text-crema" />{t("yourCafe")}</h2>
        <Field label={t("cafeName")} hint={verifiedAt ? t("renameWarning") : undefined}>
          <input required minLength={2} maxLength={60} value={v.name} onChange={set("name")} autoCapitalize="words" className={inputCls} />
        </Field>
        <Field label={t("description")}>
          <textarea maxLength={300} rows={2} value={v.description} onChange={set("description")} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("area")}>
            <input maxLength={60} value={v.area} onChange={set("area")} autoCapitalize="words" className={inputCls} />
          </Field>
          <Field label={t("city")}>
            <input maxLength={60} value={v.city} onChange={set("city")} autoCapitalize="words" className={inputCls} />
          </Field>
          <Field label={t("latitude")}>
            <input required inputMode="decimal" value={v.lat} onChange={set("lat")} className={inputCls} />
          </Field>
          <Field label={t("longitude")}>
            <input required inputMode="decimal" value={v.lng} onChange={set("lng")} className={inputCls} />
          </Field>
        </div>
        <button type="button" onClick={locate} className="flex items-center gap-1.5 text-[13px] font-semibold text-crema underline-offset-2 hover:underline">
          {t("useLocation")}
        </button>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("closesAt")}>
            <input type="time" value={v.closes_at} onChange={set("closes_at")} className={inputCls} />
          </Field>
          <Field label={t("discountPct")} hint={verifiedAt ? undefined : t("discountNeedsVerify")}>
            <input type="number" inputMode="numeric" min={1} max={50} value={v.discount_pct} onChange={set("discount_pct")} className={inputCls} />
          </Field>
        </div>
        <Field label={t("discountNote")} hint={t("discountNoteHint")}>
          <input maxLength={120} value={v.discount_note} onChange={set("discount_note")} className={inputCls} />
        </Field>
        <Field label={t("discountUntil")}>
          <input type="date" value={v.discount_until} onChange={set("discount_until")} className={inputCls} />
        </Field>
        <label className="flex items-center gap-3 text-[15px]">
          <input type="checkbox" checked={v.specialty} onChange={set("specialty")} className="h-4 w-4 accent-[var(--color-crema)]" />
          {t("specialtyCoffee")}
        </label>
        {msg && <Notice>{msg}</Notice>}
        <Button type="submit" disabled={busy}>
          {t("saveCafe")}
        </Button>
      </form>
      {id ? (
        <CafeVerification cafeId={id} verifiedAt={verifiedAt} />
      ) : (
        <p className="mx-5 mb-4 text-[13px] text-ink-muted">{t("verifySaveFirst")}</p>
      )}
    </>
  );
}
