import { createHmac, timingSafeEqual } from "crypto";

/**
 * Valida o cabeçalho x-signature do Mercado Pago.
 * Manifesto: "id:{data.id};request-id:{x-request-id};ts:{ts};" assinado com HMAC-SHA256 (chave secreta do webhook).
 * data.id alfanumérico deve ir em minúsculas. Partes ausentes são omitidas do manifesto, conforme a documentação.
 */
export function verifyMpSignature(opts: { signature: string | null; requestId: string | null; dataId: string | null; secret: string; maxAgeSeconds?: number; now?: number }) {
  const { signature, requestId, dataId, secret } = opts;
  if (!signature || !secret) return false;
  const parts = Object.fromEntries(signature.split(",").map((p) => p.trim().split("=") as [string, string]));
  const ts = parts.ts, v1 = parts.v1;
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  if (opts.maxAgeSeconds) {
    const tsMs = ts.length > 10 ? Number(ts) : Number(ts) * 1000;
    if (!Number.isFinite(tsMs) || Math.abs((opts.now ?? Date.now()) - tsMs) > opts.maxAgeSeconds * 1000) return false;
  }
  let manifest = "";
  if (dataId) manifest += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(v1.toLowerCase(), "hex"));
}

export function signMpForTest(dataId: string, requestId: string, ts: string, secret: string) {
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  return `ts=${ts},v1=${createHmac("sha256", secret).update(manifest).digest("hex")}`;
}
