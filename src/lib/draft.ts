// Holds the photo or video picked in the camera until the New post screen takes it.
export type Draft = { blob: Blob; kind: "photo" | "video"; source: "camera" | "gallery"; mode: "latte" | "places" };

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

// Set when someone taps "Join" on the weekly challenge, so New post can pre-select it.
let challengeId: string | null = null;
export function setChallengeDraft(id: string | null) {
  challengeId = id;
}
export function peekChallengeDraft() {
  return challengeId;
}
