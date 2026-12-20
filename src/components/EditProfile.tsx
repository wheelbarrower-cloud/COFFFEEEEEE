"use client";

import { useState } from "react";
import { Button, Field, Notice, inputCls, nextOnEnter } from "@/components/ui";
import { uploadMedia } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { squareAvatar } from "@/lib/media";
import { sb } from "@/lib/supabase";

export function EditProfile({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const { profile, user } = useAuth();
  const [username, setUsername] = useState(profile?.username ?? "");
  const [name, setName] = useState(profile?.display_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [cafe, setCafe] = useState(profile?.kind === "cafe");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setMsg(null);
    try {
      let avatar_path = profile?.avatar_path ?? null;
      if (avatar) avatar_path = await uploadMedia(user.id, await squareAvatar(avatar), "jpg");
      const { error } = await sb()
        .from("profiles")
        .update({ username: username.toLowerCase(), display_name: name || null, bio: bio || null, avatar_path, kind: cafe ? "cafe" : "person" })
        .eq("id", user.id);
      if (error) throw error;
      onDone();
    } catch (err) {
      setMsg((err as { message?: string }).message ?? t("errGeneric"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form {...nextOnEnter} onSubmit={save} className="mx-5 mb-5 space-y-4 rounded-[20px] border border-line bg-surface/60 p-4">
      <Field label={t("changePhoto")}>
        <input type="file" accept="image/*" onChange={(e) => setAvatar(e.target.files?.[0] ?? null)} className="block w-full text-[13px] file:mr-3 file:rounded-full file:border-0 file:bg-surface-strong file:px-3 file:py-1.5 file:text-[13px] file:font-medium" />
      </Field>
      <Field label={t("username")} hint={t("usernameHint")}>
        <input value={username} onChange={(e) => setUsername(e.target.value)} required pattern="[a-zA-Z0-9._]{3,24}" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={inputCls} />
      </Field>
      <Field label={t("displayName")}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} autoComplete="name" autoCapitalize="words" className={inputCls} />
      </Field>
      <Field label={t("bio")}>
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} rows={3} className={inputCls} />
      </Field>
      <label className="flex items-center gap-3 text-[15px]">
        <input type="checkbox" checked={cafe} onChange={(e) => setCafe(e.target.checked)} className="h-4 w-4 accent-[#5a2e1a]" />
        {t("cafeAccount")}
      </label>
      {msg && <Notice>{msg}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {t("saveChanges")}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
