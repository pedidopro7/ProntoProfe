import React from "react";
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Video } from "@remotion/media";
import {
  AudioTracks,
  BrandBackdrop,
  Camera,
  Captions,
  ClickRipple,
  EndCard,
  PdfFocus,
  SEARCH_TABS,
  SearchTab,
  ShotStack,
  StepTracker,
  type AudioProps,
} from "./components";
import { C, fade, keys, loadBrandFonts } from "./theme";
import { FPS, V_CUES, vStart } from "./config";

loadBrandFonts();

const f = (s: number) => Math.round(s * FPS);
const X = 15;

/* ------------------------------------------------------------------ */
/* Gancho reenquadrado para 9:16: da professora para a tela do notebook */
/* ------------------------------------------------------------------ */
const GanchoV: React.FC<{ footageVolume: number }> = ({ footageVolume }) => {
  const frame = useCurrentFrame();
  const W = 1920 * (1920 / 1080); // 3413 px de largura para 1920 px de altura
  const x = keys(frame, [
    { f: 0, v: -150 },
    { f: f(1.4), v: -150 },
    { f: f(6.6), v: -1850 },
  ]).v;
  return (
    <AbsoluteFill style={{ background: C.navy950, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: x, top: 0, width: W, height: 1920 }}>
        <Video name="Filmagem: professora em casa" src={staticFile("footage/professora-domingo.mp4")} volume={footageVolume} style={{ width: W, height: 1920 }} />
      </div>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,26,54,.7) 0%, rgba(6,26,54,0) 32%, rgba(6,26,54,0) 62%, rgba(6,26,54,.6) 100%)" }} />
      <div style={{ position: "absolute", left: 80, top: 170, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 16 }}>
        {SEARCH_TABS.map((t, i) => {
          const at = f(3.0) + i * 7;
          const o = Math.min(fade(frame, at, 8), 1 - fade(frame, f(6.9), 8));
          return <SearchTab key={t} big text={t} opacity={o} y={(1 - fade(frame, at, 10)) * -16} />;
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Fluxo no celular (capturas reais em 390×664 px CSS, iPhone 13)       */
/* ------------------------------------------------------------------ */
const PH = { w: 780, cssW: 390, cssH: 664 };
const SP = PH.w / PH.cssW; // 2
const PHONE = { x: (1080 - PH.w) / 2, y: 190, bezel: 18 };
const phonePt = (px: number, py: number) => ({ x: PHONE.x + px * SP, y: PHONE.y + py * SP });

const FluxoCelular: React.FC = () => {
  const frame = useCurrentFrame();
  const tapAno = f(1.2);
  const tapDisc = f(2.9);
  const tapAtiv = f(4.3);
  const taps = [
    { at: tapAno, ...phonePt(80, 340) },
    { at: tapDisc, ...phonePt(287, 345) },
    { at: tapAtiv, ...phonePt(102, 440) },
  ];
  const step = frame < tapAno + 20 ? 1 : frame < tapDisc + 10 ? 2 : 3;
  const preview = phonePt(195, 293);
  const cam = keys(frame, [
    { f: 0, cx: 540, cy: 960, z: 1 },
    { f: f(4.6), cx: 540, cy: 960, z: 1 },
    { f: f(5.8), cx: preview.x, cy: preview.y, z: 1.45 },
  ]);
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, X) }}>
      <BrandBackdrop />
      <Camera cam={cam} w={1080} h={1920}>
        <div
          style={{
            position: "absolute",
            left: PHONE.x - PHONE.bezel,
            top: PHONE.y - PHONE.bezel,
            width: PH.w + PHONE.bezel * 2,
            height: PH.cssH * SP + PHONE.bezel * 2,
            borderRadius: 74,
            background: "#0E1626",
            boxShadow: "0 50px 100px -30px rgba(11,45,91,.55)",
          }}
        />
        <div style={{ position: "absolute", left: PHONE.x, top: PHONE.y, width: PH.w, height: PH.cssH * SP, borderRadius: 58, overflow: "hidden", background: C.canvas }}>
          <ShotStack
            dir="ui"
            width={PH.w}
            frame={frame}
            shots={[
              { from: 0, src: "m1-ano3" },
              { from: tapAno + 3, src: "m2-ano2" },
              { from: f(1.9), src: "m2b-ano2-disc" },
              { from: tapDisc + 3, src: "m3-mat" },
              { from: f(3.5), src: "m3b-mat-card" },
              { from: tapAtiv + 3, src: "m4-material" },
            ]}
          />
        </div>
        {taps.map((t) => (
          <ClickRipple key={t.at} x={t.x} y={t.y} frame={frame} at={t.at} size={60} />
        ))}
      </Camera>
      <StepTracker vertical active={step} opacity={Math.min(fade(frame, 8, 10), 1 - fade(frame, f(5.2), 10))} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Questão legível: coluna esquerda da 1ª questão, ampliada             */
/* ------------------------------------------------------------------ */
const QuestaoV: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, X) }}>
      <BrandBackdrop />
      <PdfFocus
        src="dez-1"
        region={[
          { f: 0, x: 0, y: 120, w: 2481, h: 2500 },
          { f: f(0.4), x: 0, y: 120, w: 2481, h: 2500 },
          { f: f(1.5), x: 150, y: 330, w: 1010, h: 1110 },
        ]}
        target={{ x: 50, y: 170, w: 980, h: 1180 }}
      />
    </AbsoluteFill>
  );
};

export const VslVertical: React.FC<AudioProps> = (p) => {
  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      <Sequence name="0 · Domingo à noite" durationInFrames={f(vStart.fluxo) + X}>
        <GanchoV footageVolume={p.footageVolume} />
      </Sequence>
      <Sequence name="1 · Fluxo no celular" from={f(vStart.fluxo)} durationInFrames={f(vStart.questao - vStart.fluxo) + X}>
        <FluxoCelular />
      </Sequence>
      <Sequence name="2 · Questão legível" from={f(vStart.questao)} durationInFrames={f(vStart.cta - vStart.questao) + X}>
        <QuestaoV />
      </Sequence>
      <Sequence name="3 · Logo + CTA" from={f(vStart.cta)}>
        <FadeInV>
          <EndCard vertical />
        </FadeInV>
      </Sequence>
      {p.showCaptions ? <Captions vertical cues={V_CUES} /> : null}
      <AudioTracks voiceoverFile={p.voiceoverFile} musicFile={p.musicFile} musicVolume={p.musicVolume} />
    </AbsoluteFill>
  );
};

const FadeInV: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{ opacity: fade(frame, 0, X) }}>{children}</AbsoluteFill>;
};
