import { loadFont } from "@remotion/fonts";
import { Easing, interpolate, staticFile } from "remotion";

/** Cores da logo/app ProntoProfe (mesmos tokens de src/app/globals.css do app). */
export const C = {
  navy: "#0B2D5B",
  navy950: "#061A36",
  navy600: "#1A4380",
  orange: "#FF7A00",
  orange600: "#E86E00",
  orangeSoft: "#FFF2E5",
  ink: "#1B2433",
  muted: "#5B6577",
  line: "#E6E9EF",
  canvas: "#F7F8FB",
  white: "#FFFFFF",
};

/** Tipografia do próprio app: Nunito (títulos) + Inter (texto) — legíveis no celular. */
export const FONT_DISPLAY = "Nunito, Inter, sans-serif";
export const FONT_TEXT = "Inter, sans-serif";

let fontsLoaded = false;
export const loadBrandFonts = () => {
  if (fontsLoaded) return;
  fontsLoaded = true;
  for (const weight of ["700", "800", "900"]) {
    loadFont({ family: "Nunito", url: staticFile("fonts/Nunito-latin.woff2"), weight, format: "woff2" });
  }
  for (const weight of ["400", "500", "600", "700"]) {
    loadFont({ family: "Inter", url: staticFile("fonts/Inter-latin.woff2"), weight, format: "woff2" });
  }
};

const ease = Easing.bezier(0.45, 0, 0.2, 1);

export type Key<T extends Record<string, number>> = { f: number } & T;

/** Interpola um conjunto de valores numéricos entre keyframes (f em frames), com easing suave. */
export function keys<T extends Record<string, number>>(frame: number, ks: Key<T>[]): T {
  const out = {} as Record<string, number>;
  const names = Object.keys(ks[0]).filter((n) => n !== "f");
  if (frame <= ks[0].f) {
    for (const n of names) out[n] = ks[0][n] as number;
    return out as T;
  }
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i];
    const b = ks[i + 1];
    if (frame <= b.f) {
      const t = interpolate(frame, [a.f, b.f], [0, 1], { easing: ease });
      for (const n of names) out[n] = (a[n] as number) + ((b[n] as number) - (a[n] as number)) * t;
      return out as T;
    }
  }
  const last = ks[ks.length - 1];
  for (const n of names) out[n] = last[n] as number;
  return out as T;
}

export const fade = (frame: number, start: number, dur: number, from = 0, to = 1) =>
  interpolate(frame, [start, start + dur], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
