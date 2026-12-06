import React from "react";
import { AbsoluteFill, Img, Interactive, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { C, FONT_DISPLAY, FONT_TEXT, fade, keys, type Key } from "./theme";
import { CTA_TEXTO, type Cue } from "./config";

/* ------------------------------------------------------------------ */
/* Legendas: pt-BR, no máximo duas linhas, na faixa inferior            */
/* ------------------------------------------------------------------ */
export const Captions: React.FC<{ cues: Cue[]; vertical?: boolean }> = ({ cues, vertical }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cue = cues.find((c) => t >= c.from && t < c.to);
  if (!cue) return null;
  const o = Math.min(fade(frame, cue.from * fps, 4), 1 - fade(frame, cue.to * fps - 4, 4));
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", pointerEvents: "none" }}>
      <div
        style={{
          marginBottom: vertical ? 300 : 48,
          maxWidth: vertical ? 920 : 1440,
          padding: vertical ? "20px 34px" : "16px 34px",
          borderRadius: 20,
          background: "rgba(6, 26, 54, 0.86)",
          color: C.white,
          fontFamily: FONT_TEXT,
          fontWeight: 600,
          fontSize: vertical ? 52 : 44,
          lineHeight: 1.28,
          textAlign: "center",
          textWrap: "balance",
          opacity: o,
          // garante no máximo duas linhas
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {cue.text}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Faixas de áudio: locução definitiva e trilha (editáveis por props)   */
/* ------------------------------------------------------------------ */
export type AudioProps = {
  /** Caminho em public/, ex.: "audio/locucao-horizontal.mp3". Vazio = prévia sem locução. */
  voiceoverFile: string;
  /** Caminho em public/, ex.: "audio/trilha.mp3". Vazio = sem trilha. */
  musicFile: string;
  /** Volume da trilha (fica abaixo da voz). */
  musicVolume: number;
  /** Volume do som ambiente da filmagem de abertura. */
  footageVolume: number;
  showCaptions: boolean;
};

export const AudioTracks: React.FC<Pick<AudioProps, "voiceoverFile" | "musicFile" | "musicVolume">> = ({
  voiceoverFile,
  musicFile,
  musicVolume,
}) => {
  const { durationInFrames } = useVideoConfig();
  return (
    <>
      {voiceoverFile ? <Audio name="Locução" src={staticFile(voiceoverFile)} volume={1} /> : null}
      {musicFile ? (
        <Audio
          name="Trilha"
          src={staticFile(musicFile)}
          loop
          volume={(f) =>
            musicVolume *
            interpolate(f, [0, 20, durationInFrames - 45, durationInFrames - 1], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      ) : null}
    </>
  );
};

/* ------------------------------------------------------------------ */
/* Cursor e toque                                                     */
/* ------------------------------------------------------------------ */
export const CursorArrow: React.FC<{ x: number; y: number; opacity: number; scale: number; pressed: number }> = ({
  x,
  y,
  opacity,
  scale,
  pressed,
}) => (
  <svg
    width={40}
    height={40}
    viewBox="0 0 24 24"
    style={{
      position: "absolute",
      left: x - 6,
      top: y - 3,
      opacity,
      transform: `scale(${scale * (1 - 0.14 * pressed)})`,
      transformOrigin: "6px 3px",
      filter: "drop-shadow(0 3px 6px rgba(6,26,54,.35))",
    }}
  >
    <path d="M5 2.5 L5 19 L9.4 15 L12.2 21.2 L15 20 L12.3 14 L18.2 14 Z" fill="#fff" stroke={C.navy} strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);

export const ClickRipple: React.FC<{ x: number; y: number; frame: number; at: number; size?: number }> = ({ x, y, frame, at, size = 46 }) => {
  if (frame < at || frame > at + 20) return null;
  const p = interpolate(frame, [at, at + 20], [0, 1]);
  const r = size * (0.3 + 0.7 * p);
  return (
    <div
      style={{
        position: "absolute",
        left: x - r,
        top: y - r,
        width: r * 2,
        height: r * 2,
        borderRadius: r,
        border: `4px solid ${C.orange}`,
        background: "rgba(255,122,0,.18)",
        opacity: 1 - p,
      }}
    />
  );
};

/* ------------------------------------------------------------------ */
/* Indicador de etapas: Ano → Disciplina → Atividade                  */
/* ------------------------------------------------------------------ */
export const StepTracker: React.FC<{ active: number; opacity: number; vertical?: boolean }> = ({ active, opacity, vertical }) => {
  const steps = ["Ano", "Disciplina", "Atividade"];
  return (
    <div
      style={{
        position: "absolute",
        top: vertical ? 70 : 34,
        left: vertical ? 0 : undefined,
        right: vertical ? 0 : 60,
        margin: vertical ? "0 auto" : undefined,
        width: vertical ? 900 : undefined,
        display: "flex",
        justifyContent: "center",
        gap: 10,
        padding: 10,
        borderRadius: 999,
        background: "rgba(255,255,255,.96)",
        boxShadow: "0 10px 30px -10px rgba(11,45,91,.35)",
        opacity,
        fontFamily: FONT_TEXT,
      }}
    >
      {steps.map((s, i) => {
        const on = i + 1 <= active;
        const current = i + 1 === active;
        return (
          <div
            key={s}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: vertical ? "12px 22px" : "10px 20px",
              borderRadius: 999,
              background: current ? C.navy : on ? C.orangeSoft : "transparent",
              color: current ? C.white : on ? C.navy : C.muted,
              fontWeight: 700,
              fontSize: vertical ? 34 : 26,
            }}
          >
            <span
              style={{
                display: "grid",
                placeItems: "center",
                width: vertical ? 40 : 32,
                height: vertical ? 40 : 32,
                borderRadius: 99,
                background: current ? C.orange : on ? C.orange : C.line,
                color: on ? C.white : C.muted,
                fontSize: vertical ? 22 : 18,
              }}
            >
              {i + 1}
            </span>
            {s}
          </div>
        );
      })}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Janela do navegador com a interface real (capturas) + câmera        */
/* ------------------------------------------------------------------ */
export const WIN = { x: 120, y: 46, w: 1680, bar: 44, cssW: 1440, cssH: 810 };
export const S_DESK = WIN.w / WIN.cssW;
/** Converte ponto da página (px CSS do app) para coordenadas do quadro 1920×1080. */
export const pagePt = (px: number, py: number) => ({ x: WIN.x + px * S_DESK, y: WIN.y + WIN.bar + py * S_DESK });
export const focus = (px: number, py: number, z: number) => {
  const p = pagePt(px, py);
  return { cx: p.x, cy: p.y, z };
};

export type Shot = { from: number; src: string };
type Cam = { cx: number; cy: number; z: number };
type Cur = { x: number; y: number; o: number };
export type Ring = { from: number; to: number; x: number; y: number; w: number; h: number };

/** Câmera genérica: centraliza (cx, cy) do quadro não ampliado com zoom z. */
export const Camera: React.FC<{ cam: Cam; children: React.ReactNode; w?: number; h?: number }> = ({ cam, children, w = 1920, h = 1080 }) => (
  <AbsoluteFill
    style={{
      transformOrigin: "0 0",
      transform: `translate(${w / 2 - cam.cx * cam.z}px, ${h / 2 - cam.cy * cam.z}px) scale(${cam.z})`,
    }}
  >
    {children}
  </AbsoluteFill>
);

export const ShotStack: React.FC<{ shots: Shot[]; frame: number; width: number; dir: string }> = ({ shots, frame, width, dir }) => (
  <>
    {shots.map((s, i) => {
      const o = i === 0 ? 1 : fade(frame, s.from, 6);
      if (o <= 0) return null;
      return <Img key={s.src + i} src={staticFile(`${dir}/${s.src}.png`)} style={{ position: "absolute", left: 0, top: 0, width, opacity: o }} />;
    })}
  </>
);

export const DeskScreen: React.FC<{
  shots: Shot[];
  cam: Key<Cam>[];
  cursor?: Key<Cur>[];
  clicks?: number[];
  rings?: Ring[];
}> = ({ shots, cam, cursor, clicks = [], rings = [] }) => {
  const frame = useCurrentFrame();
  const c = keys(frame, cam);
  const cur = cursor ? keys(frame, cursor) : null;
  const curPt = cur ? pagePt(cur.x, cur.y) : null;
  const pressed = Math.max(0, ...clicks.map((k) => (frame >= k && frame < k + 6 ? 1 - (frame - k) / 6 : 0)));
  return (
    <AbsoluteFill>
      <Camera cam={c}>
        {/* janela */}
        <div
          style={{
            position: "absolute",
            left: WIN.x,
            top: WIN.y,
            width: WIN.w,
            height: WIN.bar + WIN.cssH * S_DESK,
            borderRadius: 22,
            overflow: "hidden",
            background: C.canvas,
            boxShadow: "0 40px 90px -30px rgba(11,45,91,.45), 0 0 0 1px rgba(11,45,91,.08)",
          }}
        >
          <div style={{ height: WIN.bar, background: "#EEF1F6", display: "flex", alignItems: "center", gap: 9, paddingLeft: 20 }}>
            {["#FF5F57", "#FEBC2E", "#28C840"].map((col) => (
              <span key={col} style={{ width: 13, height: 13, borderRadius: 13, background: col }} />
            ))}
            <span
              style={{
                marginLeft: 22,
                height: 28,
                padding: "0 18px",
                borderRadius: 9,
                background: C.white,
                display: "flex",
                alignItems: "center",
                fontFamily: FONT_TEXT,
                fontSize: 15,
                fontWeight: 600,
                color: C.navy,
              }}
            >
              ProntoProfe
            </span>
          </div>
          <div style={{ position: "relative", width: WIN.w, height: WIN.cssH * S_DESK, overflow: "hidden" }}>
            <ShotStack shots={shots} frame={frame} width={WIN.w} dir="ui" />
          </div>
        </div>
        {/* destaque (anel) */}
        {rings.map((r, i) => {
          const o = Math.min(fade(frame, r.from, 8), 1 - fade(frame, r.to - 8, 8));
          if (o <= 0) return null;
          const p = pagePt(r.x, r.y);
          const pulse = 1 + 0.04 * Math.sin((frame - r.from) / 6);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: p.x - 8,
                top: p.y - 8,
                width: r.w * S_DESK + 16,
                height: r.h * S_DESK + 16,
                borderRadius: 18,
                border: `4px solid ${C.orange}`,
                boxShadow: "0 0 0 8px rgba(255,122,0,.18)",
                opacity: o,
                transform: `scale(${pulse})`,
              }}
            />
          );
        })}
        {clicks.map((k) => {
          const pt = cursor ? pagePt(keys(k, cursor).x, keys(k, cursor).y) : null;
          return pt ? <ClickRipple key={k} x={pt.x} y={pt.y} frame={frame} at={k} size={34} /> : null;
        })}
        {cur && curPt && cur.o > 0 ? (
          <CursorArrow x={curPt.x} y={curPt.y} opacity={cur.o} scale={1 / Math.pow(c.z, 0.55)} pressed={pressed} />
        ) : null}
      </Camera>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Página do PDF em alta resolução, enquadrando uma região             */
/* ------------------------------------------------------------------ */
export const PAGE = { w: 2481, h: 3508 };
type Region = { x: number; y: number; w: number; h: number };

export const PdfFocus: React.FC<{
  src: string;
  region: Key<Region>[];
  target: { x: number; y: number; w: number; h: number };
}> = ({ src, region, target }) => {
  const frame = useCurrentFrame();
  const r = keys(frame, region);
  const s = Math.min(target.w / r.w, target.h / r.h);
  const tx = target.x + target.w / 2 - (r.x + r.w / 2) * s;
  const ty = target.y + target.h / 2 - (r.y + r.h / 2) * s;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: PAGE.w,
          height: PAGE.h,
          transformOrigin: "0 0",
          transform: `translate(${tx}px, ${ty}px) scale(${s})`,
          background: C.white,
          boxShadow: "0 60px 140px -40px rgba(11,45,91,.45), 0 0 0 2px rgba(11,45,91,.06)",
          borderRadius: 12,
        }}
      >
        <Img src={staticFile(`pdf/${src}.png`)} style={{ width: PAGE.w, height: PAGE.h, display: "block" }} />
      </div>
    </AbsoluteFill>
  );
};

/** Fundo claro com o brilho laranja da marca. */
export const BrandBackdrop: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(1200px 700px at 85% 10%, rgba(255,122,0,.16), transparent 60%), radial-gradient(1000px 800px at 0% 100%, rgba(11,45,91,.10), transparent 60%), ${C.canvas}`,
    }}
  />
);

/* ------------------------------------------------------------------ */
/* Tela final: logo + CTA                                             */
/* ------------------------------------------------------------------ */
export const EndCard: React.FC<{ vertical?: boolean }> = ({ vertical }) => {
  const frame = useCurrentFrame();
  const logoIn = fade(frame, 0, 18);
  const titleIn = fade(frame, 8, 18);
  const ctaIn = fade(frame, 18, 18);
  const pulse = 1 + 0.025 * Math.max(0, Math.sin((frame - 40) / 9));
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <BrandBackdrop />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: vertical ? "flex-start" : "center", paddingTop: vertical ? 300 : 0, marginTop: vertical ? 0 : -90 }}>
        <Img
          name="Logo"
          src={staticFile("brand/logo-vertical.png")}
          style={{ width: vertical ? 700 : 560, opacity: logoIn, transform: `translateY(${(1 - logoIn) * 24}px)` }}
        />
        <Interactive.Div
          name="Frase final"
          style={{
            marginTop: vertical ? 70 : 46,
            fontFamily: FONT_DISPLAY,
            fontWeight: 900,
            fontSize: vertical ? 76 : 62,
            lineHeight: 1.1,
            color: C.navy,
            textAlign: "center",
            maxWidth: vertical ? 900 : 1400,
            opacity: titleIn,
            transform: `translateY(${(1 - titleIn) * 20}px)`,
          }}
        >
          Sua próxima aula pode começar por aqui.
        </Interactive.Div>
        <div
          style={{
            marginTop: vertical ? 70 : 44,
            display: "flex",
            alignItems: "center",
            gap: 18,
            padding: vertical ? "34px 56px" : "26px 52px",
            borderRadius: 22,
            background: C.orange,
            color: C.white,
            fontFamily: FONT_DISPLAY,
            fontWeight: 900,
            fontSize: vertical ? 56 : 46,
            boxShadow: "0 24px 50px -18px rgba(232,110,0,.75)",
            opacity: ctaIn,
            transform: `translateY(${(1 - ctaIn) * 20}px) scale(${pulse})`,
          }}
        >
          {CTA_TEXTO}
          <svg width={vertical ? 52 : 44} height={vertical ? 52 : 44} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Abas de busca do gancho                                            */
/* ------------------------------------------------------------------ */
export const SEARCH_TABS = [
  "atividade 2º ano matemática",
  "dezenas e unidades pdf",
  "plano de aula 2º ano",
  "atividade pronta para imprimir",
  "sequência didática numeração",
];

export const SearchTab: React.FC<{ text: string; opacity: number; y: number; big?: boolean }> = ({ text, opacity, y, big }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 14,
      padding: big ? "18px 28px" : "14px 22px",
      borderRadius: 16,
      background: "rgba(255,255,255,.95)",
      boxShadow: "0 14px 34px -14px rgba(0,0,0,.55)",
      fontFamily: FONT_TEXT,
      fontWeight: 500,
      fontSize: big ? 38 : 27,
      color: C.ink,
      opacity,
      transform: `translateY(${y}px)`,
      whiteSpace: "nowrap",
    }}
  >
    <svg width={big ? 34 : 26} height={big ? 34 : 26} viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth={2.4} strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
    {text}
  </div>
);
