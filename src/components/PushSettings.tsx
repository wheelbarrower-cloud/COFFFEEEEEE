"use client";

import { useEffect, useId, useState } from "react";
import { Switch, inputCls } from "@/components/ui";
import { updateMyProfile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { pushState, turnOffPush, turnOnPush, type PushState } from "@/lib/push";

type Pref = "push_activity" | "push_offers" | "push_reminder";

const PREFS: [Pref, MessageKey, MessageKey | null][] = [
  ["push_activity", "pushActivity", null],
  ["push_offers", "pushOffers", null],
  ["push_reminder", "pushReminder", "pushReminderHint"],
];

const STATUS: Partial<Record<PushState, MessageKey>> = {
  unsupported: "pushUnsupported",
  install: "pushInstall",
  blocked: "pushBlocked",
};

const HOURS = Array.from({ length: 24 }, (_, h) => h);

/** "Notifications" in Settings: this device on or off, and what to send. */
export function PushSettings({ rowCls }: { rowCls: string }) {
  const { t, locale } = useI18n();
  const { user, profile, refreshProfile } = useAuth();
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const id = useId();

  useEffect(() => {
    let live = true;
    pushState()
      .then((s) => live && setState(s))
      .catch(() => live && setState("unsupported"));
    return () => {
      live = false;
    };
  }, []);

  if (!user || !profile) return null;
  const userId = user.id;

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setFailed(false);
    try {
      await job();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const setDevice = (on: boolean) =>
    run(async () => {
      if (on) setState(await turnOnPush(userId));
      else {
        await turnOffPush();
        setState("off");
      }
    });

  const setPref = (values: Partial<Record<Pref | "push_reminder_hour", boolean | number>>) =>
    run(async () => {
      await updateMyProfile(userId, values);
      await refreshProfile();
    });

  const status = STATUS[state];
  const hourLabel = (h: number) => new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(new Date(2000, 0, 1, h));

  return (
    <>
      <div className={rowCls}>
        <span className="mr-auto">
          <span id={`${id}-device`}>{t("pushThisDevice")}</span>
          <span id={`${id}-device-hint`} className="mt-0.5 block text-[12px] leading-4 text-ink-muted">
            {t(status ?? "pushDeviceHint")}
          </span>
        </span>
        <Switch
          checked={state === "on"}
          onChange={setDevice}
          labelledBy={`${id}-device`}
          describedBy={`${id}-device-hint`}
          disabled={busy || state === "loading" || !!status}
        />
      </div>

      {state === "on" &&
        PREFS.map(([pref, label, hint]) => (
          <div key={pref} className={rowCls}>
            <span className="mr-auto">
              <span id={`${id}-${pref}`}>{t(label)}</span>
              {hint && <span className="mt-0.5 block text-[12px] leading-4 text-ink-muted">{t(hint)}</span>}
            </span>
            <Switch checked={profile[pref]} onChange={(on) => setPref({ [pref]: on })} labelledBy={`${id}-${pref}`} disabled={busy} />
          </div>
        ))}

      {state === "on" && profile.push_reminder && (
        <div className={rowCls}>
          <label htmlFor={`${id}-hour`} className="mr-auto">
            {t("pushReminderAt")}
          </label>
          <select
            id={`${id}-hour`}
            value={profile.push_reminder_hour}
            onChange={(e) => setPref({ push_reminder_hour: Number(e.target.value) })}
            disabled={busy}
            className={`${inputCls} !w-auto !py-1.5 !text-[14px]`}
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </select>
        </div>
      )}

      {state === "on" && <p className="px-4 py-2.5 text-[12px] leading-4 text-ink-muted">{t("pushAllDevices")}</p>}

      {failed && (
        <p role="alert" className="px-4 py-2.5 text-[12.5px] leading-4 text-[#9b2f1c]">
          {t("pushFailed")}
        </p>
      )}
    </>
  );
}
