"use client";

import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Button, Field, Notice, inputCls } from "@/components/ui";
import { createChallenge, errorKey, fetchOpenReports, moderate, type OpenReport } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function ModerationPage() {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const [reports, setReports] = useState<OpenReport[] | null>(null);

  const load = useCallback(() => fetchOpenReports().then(setReports).catch(() => setReports([])), []);
  useEffect(() => {
    if (profile?.is_moderator) load();
  }, [profile, load]);

  if (!profile?.is_moderator)
    return (
      <>
        <Header title={t("moderation")} />
        <div className="px-5">
          <Notice>{t("notModerator")}</Notice>
        </div>
      </>
    );

  return (
    <>
      <Header title={t("moderation")} />
      <ul className="space-y-3 px-5 pb-6">
        {reports === null && <li className="text-[13px] text-ink-muted">{t("loading")}</li>}
        {reports?.length === 0 && <Notice>{t("noReports")}</Notice>}
        {reports?.map((r) => (
          <li key={r.id} className="rounded-[18px] border border-line bg-surface p-4">
            <p className="text-[12px] text-ink-muted">
              {r.target_type} · {r.reason} · {new Date(r.created_at).toLocaleString(locale)}
            </p>
            <p className="mt-1 line-clamp-3 text-[15px]">{r.preview ?? r.target_id}</p>
            <div className="mt-3 flex gap-2">
              {r.target_type !== "profile" && (
                <Button className="!px-4 !py-2 !text-[13px]" onClick={() => moderate(r.id, "hide").then(load)}>
                  {t("hide")}
                </Button>
              )}
              <Button variant="secondary" className="!px-4 !py-2 !text-[13px]" onClick={() => moderate(r.id, "dismiss").then(load)}>
                {t("restore")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <ChallengeForm />
    </>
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
    <form onSubmit={save} className="mx-5 mb-8 space-y-3 rounded-[20px] border border-line bg-surface/60 p-4">
      <h2 className="font-display text-[18px] font-semibold leading-6">{t("newChallenge")}</h2>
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
