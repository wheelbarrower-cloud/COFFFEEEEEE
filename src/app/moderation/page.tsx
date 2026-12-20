"use client";

import { useCallback, useEffect, useState } from "react";
import { Screen } from "@/components/Screen";
import { SubHeader } from "@/components/SubHeader";
import { Button, Field, Notice, inputCls, nextOnEnter } from "@/components/ui";
import Link from "next/link";
import {
  createChallenge,
  decideVerification,
  errorKey,
  fetchOpenReports,
  fetchPendingVerifications,
  moderate,
  type OpenReport,
  type PendingVerification,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { formatNip } from "@/lib/nip";

const REJECT_REASONS = ["nip_mismatch", "not_confirmed", "not_public", "other"] as const;
// public registers where a moderator can look the tax ID up
const VAT_LIST = "https://wykazpodatnikowvat.mf.gov.pl/";
const REGON = "https://stat.gov.pl/projekty-unijne-w-statystyce/sisp/wyszukiwarka-regon/";
const sectionTitle = "font-display px-5 pb-2.5 pt-3 text-[20px] font-semibold leading-7 tracking-[-0.01em]";

const REASONS: Record<string, MessageKey> = {
  spam: "reasonSpam",
  harassment: "reasonHarassment",
  nudity: "reasonNudity",
  violence: "reasonViolence",
  not_coffee: "reasonNotCoffee",
  other: "reasonOther",
};
const TARGETS: Record<string, MessageKey> = { post: "targetPost", comment: "targetComment", review: "targetReview", profile: "targetProfile" };

export default function ModerationPage() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const [reports, setReports] = useState<OpenReport[] | null>(null);

  const load = useCallback(() => fetchOpenReports().then(setReports).catch(() => setReports([])), []);
  useEffect(() => {
    if (profile?.is_moderator) load();
  }, [profile, load]);

  const top = <SubHeader title={t("moderation")} back="/profile" backLabel={t("back")} />;
  if (!profile?.is_moderator)
    return (
      <Screen>
        {top}
        <div className="px-4 pt-2">
          <Notice>{t("notModerator")}</Notice>
        </div>
      </Screen>
    );

  return (
    <Screen>
      {top}
      <VerificationQueue />
      <h2 className={sectionTitle}>{t("reportsTitle")}</h2>
      <ul className="space-y-3 px-4 pb-6">
        {reports === null && <li className="text-[13px] text-ink-muted">{t("loading")}</li>}
        {reports?.length === 0 && <Notice>{t("noReports")}</Notice>}
        {reports?.map((r) => (
          <ReportItem key={r.id} report={r} onDone={load} />
        ))}
      </ul>
      <ChallengeForm />
    </Screen>
  );
}

function VerificationQueue() {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<PendingVerification[] | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => fetchPendingVerifications().then(setItems).catch(() => setItems([])), []);
  useEffect(() => {
    load();
  }, [load]);

  async function decide(id: string, approve: boolean, reason?: string) {
    setError(null);
    try {
      await decideVerification(id, approve, reason);
      setRejecting(null);
      await load();
    } catch (err) {
      setError(t(errorKey(err)));
    }
  }

  function copy(nip: string) {
    navigator.clipboard?.writeText(nip).then(() => setCopied(nip), () => {});
  }

  const link = "font-semibold text-crema underline-offset-2 hover:underline";
  return (
    <section aria-labelledby="verify-queue" className="pb-4">
      <h2 id="verify-queue" className={sectionTitle}>
        {t("cafesToVerify")}
      </h2>
      <ul className="space-y-3 px-4">
        {items === null && <li className="text-[13px] text-ink-muted">{t("loading")}</li>}
        {items?.length === 0 && <Notice>{t("noCafesToVerify")}</Notice>}
        {items?.map((r) => (
          <li key={r.id} className="space-y-2 rounded-card bg-card p-4 text-[14px] leading-5 shadow-card">
            <p>
              <Link href={`/cafe/${r.cafe?.id}`} className="font-display text-[17px] font-semibold">
                {r.cafe?.name}
              </Link>
              <span className="text-ink-muted"> · {[r.cafe?.area, r.cafe?.city].filter(Boolean).join(", ")}</span>
            </p>
            <p className="text-[12px] text-ink-muted">
              @{r.requester?.username} · {new Date(r.created_at).toLocaleString(locale)}
            </p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                {t("nip")}: <span className="font-semibold tabular-nums">{formatNip(r.nip)}</span>
              </span>
              <button type="button" onClick={() => copy(r.nip)} className={`text-[13px] ${link}`}>
                {copied === r.nip ? t("copied") : t("copyNip")}
              </button>
              <a href={VAT_LIST} target="_blank" rel="noreferrer" className={`text-[13px] ${link}`}>
                {t("checkVat")}
              </a>
              <a href={REGON} target="_blank" rel="noreferrer" className={`text-[13px] ${link}`}>
                {t("checkRegon")}
              </a>
            </p>
            {(r.website || r.phone) && <p className="break-words text-ink-muted">{[r.website, r.phone].filter(Boolean).join(" · ")}</p>}
            {r.note && <p className="break-words">{r.note}</p>}
            {rejecting === r.id ? (
              <div className="space-y-2 pt-1">
                <p className="text-[13px] font-medium">{t("rejectWhy")}</p>
                <div className="flex flex-wrap gap-2">
                  {REJECT_REASONS.map((reason) => (
                    <Button key={reason} variant="secondary" className="!px-3 !py-1.5 !text-[13px]" onClick={() => decide(r.id, false, reason)}>
                      {t(`vr_${reason}` as MessageKey)}
                    </Button>
                  ))}
                  <Button variant="ghost" className="!px-3 !py-1.5 !text-[13px]" onClick={() => setRejecting(null)}>
                    {t("cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2 pt-1">
                <Button className="!px-4 !py-2 !text-[13px]" onClick={() => decide(r.id, true)}>
                  {t("approve")}
                </Button>
                <Button variant="secondary" className="!px-4 !py-2 !text-[13px]" onClick={() => setRejecting(r.id)}>
                  {t("reject")}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="px-5 pt-2 text-[13px] text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

function ChallengeForm() {
  const { t } = useI18n();
  const [v, setV] = useState({ title_en: "", title_pl: "", body_en: "", body_pl: "", starts: "", ends: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((c) => ({ ...c, [k]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createChallenge({
        title_en: v.title_en,
        title_pl: v.title_pl,
        body_en: v.body_en || null,
        body_pl: v.body_pl || null,
        starts_at: new Date(v.starts).toISOString(),
        ends_at: new Date(v.ends).toISOString(),
      });
      setMsg(t("saved_"));
      setV({ title_en: "", title_pl: "", body_en: "", body_pl: "", starts: "", ends: "" });
    } catch (err) {
      setMsg(t(errorKey(err)));
    }
  }

  return (
    <form {...nextOnEnter} onSubmit={save} className="mx-4 mb-28 space-y-3 rounded-card bg-card p-4 shadow-card">
      <h2 className="font-display text-[20px] font-semibold leading-7">{t("newChallenge")}</h2>
      <Field label={t("titleEn")}>
        <input required minLength={2} maxLength={80} value={v.title_en} onChange={set("title_en")} className={inputCls} />
      </Field>
      <Field label={t("titlePl")}>
        <input required minLength={2} maxLength={80} value={v.title_pl} onChange={set("title_pl")} className={inputCls} />
      </Field>
      <Field label={t("bodyEn")}>
        <textarea maxLength={400} rows={2} value={v.body_en} onChange={set("body_en")} className={inputCls} />
      </Field>
      <Field label={t("bodyPl")}>
        <textarea maxLength={400} rows={2} value={v.body_pl} onChange={set("body_pl")} className={inputCls} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("startsAt")}>
          <input required type="datetime-local" value={v.starts} onChange={set("starts")} className={inputCls} />
        </Field>
        <Field label={t("endsAt")}>
          <input required type="datetime-local" value={v.ends} onChange={set("ends")} className={inputCls} />
        </Field>
      </div>
      {msg && <Notice>{msg}</Notice>}
      <Button type="submit">{t("createChallenge")}</Button>
    </form>
  );
}

/** One report or automatic finding. Pictures that may show nudity or violence stay blurred until tapped. */
function ReportItem({ report: r, onDone }: { report: OpenReport; onDone: () => void }) {
  const { t, locale } = useI18n();
  const [shown, setShown] = useState(r.reason !== "nudity" && r.reason !== "violence");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function decide(action: "hide" | "dismiss") {
    setBusy(true);
    setFailed(false);
    try {
      await moderate(r.id, action);
      onDone();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-card bg-card p-4 shadow-card">
      <div className="flex gap-3">
        {r.thumb && (
          <button
            type="button"
            onClick={() => setShown(true)}
            disabled={shown}
            className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[12px] bg-surface-strong"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- picture from Supabase storage */}
            <img src={r.thumb} alt={shown ? t("reportedPicture") : ""} className={`h-full w-full object-cover ${shown ? "" : "scale-110 blur-lg"}`} />
            {!shown && (
              <span className="absolute inset-0 grid place-items-center bg-ink/45 px-1 text-center text-[11px] font-semibold leading-[13px] text-on-accent">
                {t("showPicture")}
              </span>
            )}
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-ink-muted">
            {r.automatic ? t("autoCheck") : t(TARGETS[r.target_type] ?? "targetPost")} · {t(REASONS[r.reason] ?? "reasonOther")} ·{" "}
            {new Date(r.created_at).toLocaleString(locale)}
          </p>
          <p className="mt-1 line-clamp-3 text-[15px]">{r.preview ?? r.target_id}</p>
          {r.hidden !== undefined && (
            <p className={`mt-0.5 text-[12px] font-medium ${r.hidden ? "text-danger" : "text-ink-muted"}`}>
              {r.hidden ? t("hiddenNow") : t("visibleNow")}
            </p>
          )}
        </div>
      </div>
      {r.note && <p className="mt-2 text-[12.5px] leading-[17px] text-ink-muted">{r.note}</p>}
      {failed && (
        <p role="alert" className="mt-2 text-[12.5px] text-danger">
          {t("errGeneric")}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {r.target_type !== "profile" && (
          <Button className="!px-4 !py-2 !text-[13px]" disabled={busy} onClick={() => decide("hide")}>
            {t("hide")}
          </Button>
        )}
        <Button variant="secondary" className="!px-4 !py-2 !text-[13px]" disabled={busy} onClick={() => decide("dismiss")}>
          {t("restore")}
        </Button>
        {r.target_type === "post" && (
          <Link href={`/p/${r.target_id}`} className="ml-auto text-[13px] font-semibold text-crema underline underline-offset-2">
            {t("openPost")}
          </Link>
        )}
      </div>
    </li>
  );
}
