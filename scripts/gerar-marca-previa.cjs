#!/usr/bin/env node
/** Gera public/previa-marca.png: a marca d'água aplicada às prévias das folhas (scripts, painel e envio de capas usam este arquivo).
 *  Requer Chromium do Playwright e a fonte Inter instalada. Uso: node scripts/gerar-marca-previa.cjs [saida.png] */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { chromium } = require("playwright");
const W = 720, H = 1019;
const line = (top, style, html, n) => `<div class="r" style="top:${top}px;${style}">${html.repeat(n)}</div>`;
let html = `<style>*{margin:0;box-sizing:border-box}body{width:${W}px;height:${H}px;overflow:hidden;position:relative;font-family:Inter}
.r{position:absolute;left:-340px;width:1600px;white-space:nowrap;transform:rotate(-28deg);display:flex;gap:40px;align-items:center;line-height:1}</style>`;
// fundo: a folha continua legível, mas a marca passa por todas as questões
for (let i = 0; i < 14; i++) html += line(-190 + i * 104, `padding-left:${i % 2 ? 0 : 170}px;font-weight:800;font-size:32px;color:rgba(11,45,91,.17)`, "<span>PRÉVIA</span><span>ProntoProfe</span>", 5);
// duas faixas que cobrem parte da folha: impresso ou em foto da tela, não dá para aplicar com a turma
for (const top of [330, 700]) html += line(top, "height:50px;background:rgba(255,255,255,.78);border-block:2px solid rgba(11,45,91,.3);font-weight:800;font-size:23px;color:rgba(11,45,91,.82)", '<span>PRÉVIA</span><span style="color:rgb(180,80,0)">ProntoProfe</span><span>baixe para usar com a turma</span>', 4);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: H } });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: process.argv[2] ?? "public/previa-marca.png", omitBackground: true });
  await b.close();
})();
