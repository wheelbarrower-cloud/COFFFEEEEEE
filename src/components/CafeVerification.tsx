"use client";

import { useEffect, useState } from "react";
import { errorKey, fetchMyVerification, requestVerification, type MyVerification } from "@/lib/api";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { formatNip, normalizeNip, validNip } from "@/lib/nip";
import * as I from "./Icons";
import { Button, Field, Notice, inputCls, nextOnEnter } from "./ui";

/** Owner's side of café verification: send the tax ID, then see the outcome. */
export function CafeVerification({ cafeId, verifiedAt }: { cafeId: string; verifiedAt: string | null }) {
  const { t, locale } = useI18n();
  const [request, setRequest] = useState<MyVerification | null | undefined>(undefined); // undefined while loading
  const [v, setV] = useState({ nip: "", website: "", phone: "", note: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchMyVerification(cafeId)
      .then(setRequest)
      .catch(() => setRequest(null));
  }, [cafeId, verifiedAt]);

  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((cur) => ({ ...cur, [k]: e.target.value }));

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const nip = normalizeNip(v.nip);
    if (!validNip(nip)) return setError(t("nipInvalid"));
    setBusy(true);
    setError(null);
    try {
      await requestVerification(cafeId, { ...v, nip });
      setRequest(await fetchMyVerification(cafeId));
    } catch (err) {
      setError(t(errorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  let body: React.ReactNode;
  if (verifiedAt) {
    body = (
      <p className="flex items-start gap-2 text-[14px] leading-5">
        <I.SealCheck weight="fill" className="mt-px shrink-0 text-[20px] text-crema" />
        {t("verifiedOn", { date: date(verifiedAt) })}
      </p>
    );
  } else if (request === undefined) {
    body = <p className="text-[13px] text-ink-muted">{t("loading")}</p>;
  } else if (request?.status === "pending") {
    body = (
      <div className="space-y-1 text-[14px] leading-5">
        <p>{t("verifyPending")}</p>
        <p className="text-[13px] text-ink-muted">{t("verifySent", { nip: formatNip(request.nip), date: date(request.created_at) })}</p>
      </div>
    );
  } else {
    body = (
      <form {...nextOnEnter} onSubmit={send} className="space-y-3">
        {request?.status === "rejected" && (
          <Notice>{t("verifyRejected", { reason: t(`vr_${request.reject_reason ?? "other"}` as MessageKey) })}</Notice>
        )}
        <p className="text-[13px] leading-[18px] text-ink-muted">{t("verifyIntro")}</p>
        <Field label={t("nip")}>
          <input
            required
            inputMode="numeric"
            autoComplete="off"
            maxLength={16}
            value={v.nip}
            onChange={set("nip")}
            placeholder={t("eg", { v: "123-456-32-18" })}
            aria-invalid={error === t("nipInvalid") || undefined}
            className={inputCls}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`${t("websiteOrSocial")} (${t("optional")})`}>
            <input maxLength={200} value={v.website} onChange={set("website")} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={inputCls} />
          </Field>
          <Field label={`${t("phone")} (${t("optional")})`}>
            <input type="tel" maxLength={40} value={v.phone} onChange={set("phone")} autoComplete="tel" className={inputCls} />
          </Field>
        </div>
        <Field label={`${t("verifyNote")} (${t("optional")})`}>
          <textarea maxLength={500} rows={2} value={v.note} onChange={set("note")} className={inputCls} />
        </Field>
        {error && (
          <p role="alert" className="text-[13px] leading-[18px] text-danger">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {t("sendVerification")}
        </Button>
      </form>
    );
  }

  return (
    <section aria-labelledby="verify-title" className="mx-4 mb-4 space-y-3 rounded-card bg-card p-4 shadow-card">
      <h2 id="verify-title" className="font-display text-[19px] font-semibold leading-6">
        {t("verifyTitle")}
      </h2>
      {body}
    </section>
  );
}
