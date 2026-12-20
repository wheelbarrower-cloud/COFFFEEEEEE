// Holds the photo or video picked in the camera until the New post screen takes it.
export type Draft = { blob: Blob; kind: "photo" | "video" };

let draft: Draft | null = null;

export function setDraft(d: Draft) {
  draft = d;
}
export function peekDraft() {
  return draft;
}
export function clearDraft() {
  draft = null;
}
