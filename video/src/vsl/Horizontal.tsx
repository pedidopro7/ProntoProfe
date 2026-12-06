import React from "react";
import { AbsoluteFill, Img, Interactive, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Video } from "@remotion/media";
import {
  AudioTracks,
  BrandBackdrop,
  Captions,
  DeskScreen,
  EndCard,
  PdfFocus,
  SEARCH_TABS,
  SearchTab,
  StepTracker,
  focus,
  type AudioProps,
} from "./components";
import { C, FONT_DISPLAY, fade, loadBrandFonts } from "./theme";
import { FPS, H_CUES, H_SCENES, RENOVACAO_MENSAL_CONFIRMADA, hStart } from "./config";

loadBrandFonts();

const f = (s: number) => Math.round(s * FPS);
const X = 18; // frames de transição

/* Caixas (px CSS) medidas na interface real, viewport 1440×810 — ver public/ui/meta.json */
const BOX = {
  tabs: { x: 578, y: 213, w: 156, h: 42 },
  tab2: { x: 619, y: 234 },
  mat: { x: 1267, y: 481 },
  card: { x: 435, y: 560 },
  preview: { x: 624, y: 328 },
};

/** Regiões da página do PDF (px a 300 dpi, página 2481×3508). */
const R = {
  pageTop: { x: 0, y: 0, w: 2481, h: 1760 },
  q1: { x: 140, y: 340, w: 2200, h: 1040 },
  q2: { x: 140, y: 1470, w: 2200, h: 950 },
  fabTop: { x: 140, y: 330, w: 2200, h: 1100 },
  fabEnd: { x: 140, y: 640, w: 2200, h: 1100 },
};
const PDF_TARGET = { x: 100, y: 36, w: 1720, h: 846 }; // acima da faixa de legendas

/* ------------------------------------------------------------------ */
/* 0–7,3 s · Domingo à noite                                           */
/* ------------------------------------------------------------------ */
const Gancho: React.FC<{ footageVolume: number }> = ({ footageVolume }) => {
  const frame = useCurrentFrame();
  const push = 1 + 0.07 * (frame / f(H_SCENES.gancho));
  return (
    <AbsoluteFill style={{ background: C.navy950 }}>
      <AbsoluteFill style={{ transform: `scale(${push})` }}>
        <Video name="Filmagem: professora em casa" src={staticFile("footage/professora-domingo.mp4")} volume={footageVolume} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,26,54,.55) 0%, rgba(6,26,54,0) 35%, rgba(6,26,54,0) 70%, rgba(6,26,54,.5) 100%)" }} />
      {/* cinco abas abertas */}
      <div style={{ position: "absolute", left: 110, top: 70, display: "flex", flexWrap: "wrap", gap: 14, width: 1300 }}>
        {SEARCH_TABS.map((t, i) => {
          const at = f(3.0) + i * 7;
          const o = Math.min(fade(frame, at, 8), 1 - fade(frame, f(6.9), 8));
          return <SearchTab key={t} text={t} opacity={o} y={(1 - fade(frame, at, 10)) * -16} />;
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 7,3–29 s · O produto entra + demonstração (interface real)          */
/* ------------------------------------------------------------------ */
const Interface: React.FC = () => {
  const frame = useCurrentFrame();
  const s = f; // tempos locais (0 = 7,3 s do vídeo)
  const clickAno = s(8.1);
  const clickDisc = s(9.7);
  const clickAtiv = s(11.2);
  const pdfIn = s(12.7);
  const step = frame < clickAno + 30 ? 1 : frame < clickDisc + 12 ? 2 : 3;
  const trackerO = Math.min(fade(frame, s(3.4), 10), 1 - fade(frame, pdfIn - 6, 10));
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, X) }}>
      <BrandBackdrop />
      <DeskScreen
        shots={[
          { from: 0, src: "desk-d1-ano3" },
          { from: clickAno + 3, src: "desk-d2-ano2" },
          { from: clickDisc + 3, src: "desk-d3-mat" },
          { from: clickAtiv + 3, src: "desk-d4-material" },
        ]}
        cam={[
          { f: 0, cx: 960, cy: 540, z: 0.94 },
          { f: s(1.5), cx: 960, cy: 540, z: 1 },
          { f: s(3.2), ...focus(670, 250, 1.75) },
          { f: s(8.4), ...focus(690, 250, 1.75) },
          { f: s(9.4), ...focus(1180, 470, 1.55) },
          { f: s(9.9), ...focus(1180, 470, 1.55) },
          { f: s(10.6), ...focus(520, 470, 1.4) },
          { f: s(11.4), ...focus(520, 470, 1.4) },
          { f: s(12.1), ...focus(680, 400, 1.25) },
          { f: s(12.9), ...focus(BOX.preview.x, BOX.preview.y, 2) },
        ]}
        cursor={[
          { f: 0, x: 980, y: 640, o: 0 },
          { f: s(2.8), x: 980, y: 640, o: 0 },
          { f: s(3.1), x: 960, y: 610, o: 1 },
          { f: s(4.4), x: 660, y: 262, o: 1 },
          { f: s(7.5), x: 668, y: 268, o: 1 },
          { f: clickAno - 4, x: BOX.tab2.x, y: BOX.tab2.y, o: 1 },
          { f: clickAno + 8, x: BOX.tab2.x + 6, y: BOX.tab2.y + 8, o: 1 },
          { f: clickDisc - 4, x: BOX.mat.x - 20, y: BOX.mat.y, o: 1 },
          { f: clickDisc + 8, x: BOX.mat.x - 16, y: BOX.mat.y + 6, o: 1 },
          { f: clickAtiv - 4, x: BOX.card.x, y: BOX.card.y, o: 1 },
          { f: clickAtiv + 6, x: BOX.card.x + 4, y: BOX.card.y + 6, o: 1 },
          { f: clickAtiv + 16, x: BOX.card.x + 10, y: BOX.card.y + 12, o: 0 },
        ]}
        clicks={[clickAno, clickDisc, clickAtiv]}
        rings={[{ from: s(3.4), to: clickAno, ...BOX.tabs }]}
      />
      <StepTracker active={step} opacity={trackerO} />
      {/* aproximação da 1ª questão (PDF da atividade) */}
      <Sequence from={pdfIn} name="PDF · 1ª questão" layout="none">
        <PdfStage>
          <PdfFocus
            src="dez-1"
            region={[
              { f: 0, ...R.pageTop },
              { f: s(0.5), ...R.pageTop },
              { f: s(1.6), ...R.q1 },
            ]}
            target={PDF_TARGET}
          />
        </PdfStage>
      </Sequence>
    </AbsoluteFill>
  );
};

const PdfStage: React.FC<{ children: React.ReactNode; fadeIn?: boolean }> = ({ children, fadeIn = true }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: fadeIn ? fade(frame, 0, X) : 1 }}>
      <BrandBackdrop />
      {children}
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 29–40,5 s · Material de verdade                                     */
/* ------------------------------------------------------------------ */
const Material: React.FC = () => {
  const total = f(H_SCENES.material);
  const ui2 = f(5.5);
  const fab = f(7.7);
  return (
    <AbsoluteFill>
      <PdfStage fadeIn={false}>
        <PdfFocus
          src="dez-1"
          region={[
            { f: 0, ...R.q1 },
            { f: f(0.8), ...R.q1 },
            { f: f(2.0), ...R.q2 },
          ]}
          target={PDF_TARGET}
        />
      </PdfStage>
      <Sequence from={ui2} durationInFrames={fab - ui2 + X} name="Segunda atividade (interface)" layout="none">
        <AbsoluteFill style={{ opacity: 1 }}>
          <FadeIn>
            <BrandBackdrop />
            <DeskScreen
              shots={[{ from: 0, src: "desk-d5-material2" }]}
              cam={[
                { f: 0, ...focus(700, 430, 1.15) },
                { f: fab - ui2, ...focus(680, 400, 1.3) },
              ]}
            />
          </FadeIn>
        </AbsoluteFill>
      </Sequence>
      <Sequence from={fab} durationInFrames={total - fab} name="Segunda atividade (PDF)" layout="none">
        <FadeIn>
          <BrandBackdrop />
          <PdfFocus
            src="fab-1"
            region={[
              { f: 0, ...R.fabTop },
              { f: f(1.3), ...R.fabTop },
              { f: f(RENOVACAO_MENSAL_CONFIRMADA ? 5.5 : 3.3), ...R.fabEnd },
            ]}
            target={PDF_TARGET}
          />
        </FadeIn>
      </Sequence>
    </AbsoluteFill>
  );
};

const FadeIn: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{ opacity: fade(frame, 0, X) }}>{children}</AbsoluteFill>;
};

/* ------------------------------------------------------------------ */
/* 40,5–55,5 s · O benefício para o professor                          */
/* ------------------------------------------------------------------ */
export const PLANO_ITENS = ["Como começar a aula", "Quem pode precisar de ajuda", "O que retomar com a turma"];

const Beneficio: React.FC = () => {
  const frame = useCurrentFrame();
  const paperIn = fade(frame, 6, 22);
  const noteIn = fade(frame, 14, 22);
  const itemAt = [f(3.5), f(6.6), f(8.9)];
  return (
    <AbsoluteFill style={{ opacity: fade(frame, 0, X), background: C.navy950 }}>
      <AbsoluteFill style={{ filter: "blur(14px) brightness(.55)", transform: "scale(1.08)" }}>
        <Video name="Filmagem (fundo)" src={staticFile("footage/professora-domingo.mp4")} trimBefore={f(2.5)} playbackRate={0.35} muted />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,26,54,.15), rgba(6,26,54,.55))" }} />
      {/* atividade impressa */}
      <div
        style={{
          position: "absolute",
          left: 190,
          top: 96,
          width: 560,
          transform: `translateY(${(1 - paperIn) * 40}px) rotate(-4deg)`,
          opacity: paperIn,
          boxShadow: "0 40px 80px -24px rgba(0,0,0,.6)",
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        <Img src={staticFile("pdf/dez-1.png")} style={{ width: 560, display: "block" }} />
      </div>
      {/* caderno de planejamento */}
      <div
        style={{
          position: "absolute",
          left: 860,
          top: 150,
          width: 900,
          height: 640,
          borderRadius: 26,
          background: "#FFFDF8",
          boxShadow: "0 40px 90px -30px rgba(0,0,0,.6)",
          opacity: noteIn,
          transform: `translateY(${(1 - noteIn) * 40}px) rotate(1.5deg)`,
          padding: "56px 64px 40px 104px",
          backgroundImage: "repeating-linear-gradient(180deg, transparent 0 77px, rgba(11,45,91,.10) 77px 79px)",
          backgroundPosition: "0 132px",
        }}
      >
        {/* espiral */}
        <div style={{ position: "absolute", left: 30, top: 40, bottom: 40, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          {Array.from({ length: 9 }).map((_, i) => (
            <span key={i} style={{ width: 30, height: 30, borderRadius: 30, background: C.canvas, boxShadow: "inset 0 3px 6px rgba(0,0,0,.25)" }} />
          ))}
        </div>
        <Interactive.Div name="Título do caderno" style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 50, color: C.navy }}>
          Planejamento da semana
        </Interactive.Div>
        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 34 }}>
          {PLANO_ITENS.map((t, i) => {
            const o = fade(frame, itemAt[i], 12);
            const check = fade(frame, itemAt[i] + 10, 10);
            return (
              <div key={t} style={{ display: "flex", alignItems: "center", gap: 24, opacity: o, transform: `translateX(${(1 - o) * 24}px)` }}>
                <span style={{ width: 48, height: 48, borderRadius: 12, border: `4px solid ${C.orange}`, display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke={C.orange} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" style={{ opacity: check }}>
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 42, color: C.navy, whiteSpace: "nowrap" }}>{t}</span>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* 55,5–71 s · Fechamento                                              */
/* ------------------------------------------------------------------ */
const Fechamento: React.FC = () => {
  const end = f(3.5);
  return (
    <AbsoluteFill>
      <FadeIn>
        <BrandBackdrop />
        <DeskScreen
          shots={[{ from: 0, src: "desk-d2-ano2" }]}
          cam={[
            { f: 0, ...focus(700, 300, 1.35) },
            { f: f(1.6), ...focus(670, 250, 1.8) },
          ]}
          cursor={[
            { f: 0, x: 760, y: 330, o: 0 },
            { f: 10, x: 740, y: 310, o: 1 },
            { f: f(1.8), x: BOX.tab2.x + 8, y: BOX.tab2.y + 10, o: 1 },
          ]}
          rings={[{ from: f(0.8), to: end + X, ...BOX.tabs }]}
        />
      </FadeIn>
      <Sequence from={end} name="Tela final (logo + CTA)" layout="none">
        <FadeIn>
          <EndCard />
        </FadeIn>
      </Sequence>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
export type VslProps = AudioProps;

export const VslHorizontal: React.FC<VslProps> = (p) => {
  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      <Sequence name="0 · Domingo à noite" durationInFrames={f(hStart.produto) + X}>
        <Gancho footageVolume={p.footageVolume} />
      </Sequence>
      <Sequence name="1 · Produto + demonstração" from={f(hStart.produto)} durationInFrames={f(H_SCENES.produto + H_SCENES.demo) + 1}>
        <Interface />
      </Sequence>
      <Sequence name="2 · Material de verdade" from={f(hStart.material)} durationInFrames={f(H_SCENES.material) + X}>
        <Material />
      </Sequence>
      <Sequence name="3 · Benefício" from={f(hStart.beneficio)} durationInFrames={f(H_SCENES.beneficio) + X}>
        <Beneficio />
      </Sequence>
      <Sequence name="4 · Fechamento" from={f(hStart.fechamento)}>
        <Fechamento />
      </Sequence>
      {p.showCaptions ? <Captions cues={H_CUES} /> : null}
      <AudioTracks voiceoverFile={p.voiceoverFile} musicFile={p.musicFile} musicVolume={p.musicVolume} />
    </AbsoluteFill>
  );
};
