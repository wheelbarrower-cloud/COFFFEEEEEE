// Polish tax ID (NIP): 10 digits, the last one a checksum. The database checks it again.

const WEIGHTS = [6, 5, 7, 2, 3, 4, 5, 6, 7];

/** Digits only, without a "PL" prefix, spaces or dashes. */
export function normalizeNip(input: string) {
  return input.replace(/^\s*PL/i, "").replace(/[\s-]/g, "");
}

export function validNip(nip: string) {
  if (!/^\d{10}$/.test(nip)) return false;
  const sum = WEIGHTS.reduce((acc, w, i) => acc + w * Number(nip[i]), 0);
  return sum % 11 === Number(nip[9]);
}

/** 123-456-32-18 */
export function formatNip(nip: string) {
  return /^\d{10}$/.test(nip) ? `${nip.slice(0, 3)}-${nip.slice(3, 6)}-${nip.slice(6, 8)}-${nip.slice(8)}` : nip;
}
