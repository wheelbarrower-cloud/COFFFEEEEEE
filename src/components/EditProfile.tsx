"use client";

import { useEffect, useState } from "react";
import { Button, Field, Notice, inputCls, nextOnEnter } from "@/components/ui";
import { updateMyProfile, uploadMedia } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { squareAvatar } from "@/lib/media";
import { mediaUrl } from "@/lib/supabase";
import { Avatar } from "./Avatar";
import * as I from "./Icons";

export function EditProfile({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const { profile, user } = useAuth();
  const [username, setUsername] = useState(profile?.username ?? "");
  const [name, setName] = useState(profile?.display_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [cafe, setCafe] = useState(profile?.kind === "cafe");
  // the new picture, with a preview address until it's saved
  const [avatar, setAvatar] = useState<{ file: File; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (avatar) URL.revokeObjectURL(avatar.url);
    },
    [avatar],
  );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setMsg(null);
    try {
      let avatar_path = profile?.avatar_path ?? null;
      if (avatar) avatar_path = await uploadMedia(user.id, await squareAvatar(avatar.file), "jpg");
      await updateMyProfile(user.id, { username: username.toLowerCase(), display_name: name || null, bio: bio || null, avatar_path, kind: cafe ? "cafe" : "person" });
      onDone();
    } catch (err) {
      setMsg((err as { message?: string }).message ?? t("errGeneric"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form {...nextOnEnter} onSubmit={save} className="space-y-4 overflow-y-auto overscroll-contain px-5 pb-6">
      <label className="flex cursor-pointer flex-col items-center gap-2">
        <span className="relative">
          <Avatar src={avatar?.url ?? mediaUrl(profile?.avatar_path)} name={username || "?"} size={84} />
          <span className="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full bg-accent text-[14px] text-on-accent ring-[3px] ring-card">
            <I.Camera weight="fill" />
          </span>
        </span>
        <span className="text-[13.5px] font-semibold text-crema">{t("changePhoto")}</span>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            setAvatar(file ? { file, url: URL.createObjectURL(file) } : null);
          }}
          className="sr-only"
        />
      </label>
      <Field label={t("username")} hint={t("usernameHint")}>
        <input value={username} onChange={(e) => setUsername(e.target.value)} required pattern="[a-zA-Z0-9._]{3,24}" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={inputCls} />
      </Field>
      <Field label={t("displayName")}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} autoComplete="name" autoCapitalize="words" className={inputCls} />
      </Field>
      <Field label={t("bio")}>
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} rows={3} className={`${inputCls} resize-none`} />
      </Field>
      <label className="flex items-center gap-3 rounded-field bg-surface px-4 py-3 text-[15px] font-medium">
        <I.Storefront weight="fill" className="text-[20px] text-crema" />
        <span className="flex-1">{t("cafeAccount")}</span>
        <input type="checkbox" checked={cafe} onChange={(e) => setCafe(e.target.checked)} className="h-5 w-5 accent-[var(--color-crema)]" />
      </label>
      {msg && <Notice tone="error">{msg}</Notice>}
      <div className="flex gap-2 pt-1">
        <Button type="submit" disabled={busy} className="flex-1">
          {t("saveChanges")}
        </Button>
        <Button type="button" variant="secondary" onClick={onDone}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
