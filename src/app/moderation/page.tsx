"use client";

import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Button, Notice } from "@/components/ui";
import { fetchOpenReports, moderate, type OpenReport } from "@/lib/api";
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
    </>
  );
}
