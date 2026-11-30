import "server-only";
import { createHmac, randomBytes } from "crypto";

export function hmac(value: string) {
  const secret = process.env.APP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "dev-only-secret";
  return createHmac("sha256", secret).update(value).digest("hex").slice(0, 32);
}

/** Código curto e legível para identificar cada download no rodapé do PDF. */
export function downloadCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  let s = "";
  for (const b of bytes) s += alphabet[b % alphabet.length];
  return `D-${s.slice(0, 4)}-${s.slice(4)}`;
}

export function timingSafeEqualStr(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
