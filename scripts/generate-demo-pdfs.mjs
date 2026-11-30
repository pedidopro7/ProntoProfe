// Gera materiais DEMONSTRATIVOS originais em A4 (colorido e P&B) para testar os fluxos.
// Uso: node scripts/generate-demo-pdfs.mjs  → content/demo/*.pdf
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { mkdir, writeFile } from "fs/promises";

await mkdir("content/demo", { recursive: true });
const A4 = [595.28, 841.89];
const NAVY = rgb(0.043, 0.176, 0.357), ORANGE = rgb(1, 0.478, 0), SOFT = rgb(1, 0.949, 0.898), GRAY = rgb(0.36, 0.4, 0.47);
const BW = { NAVY: rgb(0.1, 0.1, 0.1), ORANGE: rgb(0.35, 0.35, 0.35), SOFT: rgb(0.94, 0.94, 0.94) };

async function make(file, { title, subject, grade, bw = false, pages }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${title} — ProntoProfe (demonstrativo)`);
  pdf.setAuthor("ProntoProfe");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const C = bw ? BW : { NAVY, ORANGE, SOFT };
  for (const [i, draw] of pages.entries()) {
    const page = pdf.addPage(A4);
    const W = A4[0], H = A4[1];
    // cabeçalho
    page.drawRectangle({ x: 0, y: H - 70, width: W, height: 70, color: C.SOFT });
    page.drawRectangle({ x: 0, y: H - 74, width: W, height: 4, color: C.ORANGE });
    page.drawText("Pronto", { x: 40, y: H - 42, size: 18, font: bold, color: C.NAVY });
    page.drawText("Profe", { x: 40 + bold.widthOfTextAtSize("Pronto", 18), y: H - 42, size: 18, font: bold, color: C.ORANGE });
    page.drawText(`${subject} · ${grade}`, { x: 40, y: H - 60, size: 9, font, color: GRAY });
    const tag = "MATERIAL DEMONSTRATIVO";
    page.drawText(tag, { x: W - 40 - bold.widthOfTextAtSize(tag, 8), y: H - 42, size: 8, font: bold, color: C.ORANGE });
    // identificação do aluno
    if (i === 0) {
      page.drawText(title, { x: 40, y: H - 110, size: 17, font: bold, color: C.NAVY });
      page.drawText("Nome: _____________________________________________   Data: ___/___/______", { x: 40, y: H - 140, size: 10, font, color: GRAY });
    }
    const ctx = { page, font, bold, C, W, H, y: i === 0 ? H - 175 : H - 110 };
    draw(ctx);
    page.drawText(`Página ${i + 1} de ${pages.length}`, { x: W - 95, y: 24, size: 8, font, color: GRAY });
  }
  await writeFile(`content/demo/${file}`, await pdf.save());
  console.log("ok", file);
}

const text = (c, s, { size = 11, bold = false, color, x = 40, gap = 6, width = 515 } = {}) => {
  const f = bold ? c.bold : c.font;
  const words = s.split(" ");
  let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (f.widthOfTextAtSize(t, size) > width) { c.page.drawText(line, { x, y: c.y, size, font: f, color: color ?? rgb(0.1, 0.13, 0.2) }); c.y -= size + gap; line = w; }
    else line = t;
  }
  if (line) { c.page.drawText(line, { x, y: c.y, size, font: f, color: color ?? rgb(0.1, 0.13, 0.2) }); c.y -= size + gap; }
};
const lines = (c, n, gap = 24) => { for (let i = 0; i < n; i++) { c.page.drawLine({ start: { x: 40, y: c.y }, end: { x: 555, y: c.y }, thickness: 0.6, color: rgb(0.75, 0.78, 0.82) }); c.y -= gap; } };
const box = (c, label) => { c.page.drawRectangle({ x: 40, y: c.y - 6, width: 515, height: 26, color: c.C.SOFT }); c.page.drawText(label, { x: 50, y: c.y + 2, size: 11, font: c.bold, color: c.C.NAVY }); c.y -= 36; };

// 1) Matemática — dezenas e unidades
const mathPages = [
  (c) => {
    text(c, "Objetivo: compor e decompor números até 99 em dezenas e unidades.", { size: 10, color: GRAY });
    c.y -= 6; box(c, "1. Observe o exemplo e complete o quadro.");
    text(c, "Exemplo: 34 = 3 dezenas e 4 unidades = 30 + 4");
    c.y -= 4;
    const nums = [27, 45, 58, 61, 73, 89, 92, 16];
    nums.forEach((n, i) => { const col = i % 2, row = Math.floor(i / 2); c.page.drawText(`${n} = ___ dezenas e ___ unidades = ___ + ___`, { x: 40 + col * 265, y: c.y - row * 28, size: 11, font: c.font }); });
    c.y -= 4 * 28 + 14;
    box(c, "2. Pinte as barrinhas para representar cada número (1 barra = 1 dezena).");
    [36, 52, 47].forEach((n) => {
      c.page.drawText(String(n), { x: 40, y: c.y, size: 14, font: c.bold, color: c.C.NAVY });
      for (let b = 0; b < 9; b++) c.page.drawRectangle({ x: 80 + b * 20, y: c.y - 30, width: 12, height: 44, borderColor: GRAY, borderWidth: 0.7 });
      for (let u = 0; u < 9; u++) c.page.drawRectangle({ x: 270 + (u % 5) * 18, y: c.y - (u < 5 ? 0 : 22), width: 12, height: 12, borderColor: GRAY, borderWidth: 0.7 });
      c.y -= 62;
    });
  },
  (c) => {
    box(c, "3. Escreva o número que vem antes e o que vem depois.");
    [[" ", 40, " "], [" ", 69, " "], [" ", 80, " "], [" ", 99, " "]].forEach(([, n]) => { c.page.drawText(`______   ${n}   ______`, { x: 60, y: c.y, size: 13, font: c.font }); c.y -= 30; });
    box(c, "4. Problema");
    text(c, "Na biblioteca da escola há 4 caixas com 10 livros em cada uma e mais 7 livros soltos. Quantos livros há ao todo?");
    lines(c, 3);
    text(c, "Resposta: há ______ livros.", { bold: true });
    c.y -= 10;
    box(c, "5. Desafio");
    text(c, "Descubra o número: tenho 6 dezenas e 3 unidades a mais que o número 50. Quem sou eu? ______");
  },
];
await make("matematica-dezenas-unidades.pdf", { title: "Dezenas e unidades", subject: "Matemática", grade: "2º ano", pages: mathPages });
await make("matematica-dezenas-unidades-pb.pdf", { title: "Dezenas e unidades", subject: "Matemática", grade: "2º ano", bw: true, pages: mathPages });

// 2) Língua Portuguesa — fábula original
await make("lp-fabula-formiga-vento.pdf", { title: "Leitura: A formiga e o vento", subject: "Língua Portuguesa", grade: "2º ano", pages: [
  (c) => {
    text(c, "Objetivo: ler um texto narrativo curto, localizar informações e reconhecer a moral.", { size: 10, color: GRAY });
    c.y -= 6; box(c, "Leia a fábula com atenção.");
    const fable = [
      "Numa tarde de outono, uma formiga carregava uma folha enorme até o formigueiro. O vento soprou forte e disse:",
      "— Por que tanto esforço, formiguinha? Eu levo essa folha para longe num instante!",
      "— Obrigada, vento, mas longe não é para onde eu quero ir — respondeu a formiga, segurando firme.",
      "O vento riu e soprou ainda mais. A folha girou, a formiga escorregou, mas não soltou. Passo a passo, ela chegou em casa.",
      "Naquela noite choveu muito, e a folha virou um telhado para toda a família de formigas.",
      "Moral: quem sabe aonde quer chegar não se deixa levar por qualquer vento.",
    ];
    fable.forEach((p) => { text(c, p, { size: 12, gap: 7 }); c.y -= 4; });
    c.y -= 4; text(c, "Texto original produzido para demonstração do ProntoProfe.", { size: 8, color: GRAY });
  },
  (c) => {
    box(c, "1. Quem são os personagens da fábula?"); lines(c, 2);
    box(c, "2. O que a formiga estava carregando?"); lines(c, 2);
    box(c, "3. Por que a formiga não aceitou a ajuda do vento?"); lines(c, 3);
    box(c, "4. Para que serviu a folha no final da história?"); lines(c, 2);
    box(c, "5. Com suas palavras, explique a moral da fábula."); lines(c, 3);
    box(c, "6. Desenhe a parte da história de que você mais gostou."); c.page.drawRectangle({ x: 40, y: c.y - 120, width: 515, height: 130, borderColor: GRAY, borderWidth: 0.8 });
  },
]});

// 3) Jogo — caça-palavras (animais)
const grid = [
  "GATOXPEIXE",
  "AVBCODRATO",
  "LEÃOFGHIJK",
  "IMNPATOQRS",
  "NTUVWXYZAB",
  "HCAVALOCDE",
  "AFGSAPOHIJ",
  "KLMNOPQRST",
  "UVCOELHOWX",
  "YZABCDEFGH",
];
await make("jogo-caca-palavras-animais.pdf", { title: "Caça-palavras: animais", subject: "Língua Portuguesa", grade: "1º ano", pages: [
  (c) => {
    text(c, "Encontre e circule os nomes dos animais escondidos no quadro. As palavras estão na horizontal.", { size: 11 });
    c.y -= 10;
    const size = 40, x0 = 98;
    grid.forEach((row, r) => [...row].forEach((ch, k) => {
      c.page.drawRectangle({ x: x0 + k * size, y: c.y - r * size - 30, width: size, height: size, borderColor: rgb(0.8, 0.82, 0.86), borderWidth: 0.6 });
      c.page.drawText(ch, { x: x0 + k * size + 13, y: c.y - r * size - 17, size: 17, font: c.bold, color: c.C.NAVY });
    }));
    c.y -= grid.length * size + 50;
    box(c, "Palavras: GATO · PEIXE · RATO · LEÃO · PATO · CAVALO · SAPO · COELHO");
  },
]});

// 4) Avaliação diagnóstica + gabarito
await make("avaliacao-diagnostica-matematica-3ano.pdf", { title: "Avaliação diagnóstica de Matemática", subject: "Matemática", grade: "3º ano", pages: [
  (c) => {
    text(c, "Leia cada questão com atenção. Você pode usar o espaço ao lado para fazer contas.", { size: 10, color: GRAY }); c.y -= 4;
    box(c, "1. Escreva por extenso: 245"); lines(c, 1);
    box(c, "2. Resolva: 136 + 48 = ______     205 - 73 = ______");
    box(c, "3. Marque o número maior:   ( ) 398   ( ) 389   ( ) 401   ( ) 410");
    box(c, "4. Problema"); text(c, "Ana tinha 52 figurinhas e ganhou mais 27. Depois deu 15 para o irmão. Com quantas figurinhas Ana ficou?"); lines(c, 3);
    box(c, "5. Complete a sequência: 120, 130, 140, ______, ______, ______");
    box(c, "6. Quantos centavos há em R$ 2,50? ______ centavos");
  },
]});
await make("avaliacao-diagnostica-matematica-3ano-gabarito.pdf", { title: "Gabarito — Avaliação diagnóstica", subject: "Matemática", grade: "3º ano", pages: [
  (c) => {
    ["1. Duzentos e quarenta e cinco.", "2. 136 + 48 = 184; 205 - 73 = 132.", "3. 410.", "4. 52 + 27 = 79; 79 - 15 = 64. Ana ficou com 64 figurinhas.", "5. 150, 160, 170.", "6. 250 centavos."]
      .forEach((l) => { text(c, l, { size: 12 }); c.y -= 6; });
    c.y -= 10; text(c, "Sugestão: registre quais questões cada estudante acertou para orientar o planejamento das próximas semanas.", { size: 10, color: GRAY });
  },
]});

// 5) Ciências — meio ambiente (amostra grátis)
await make("ciencias-meio-ambiente-4ano.pdf", { title: "Cuidando do meio ambiente", subject: "Ciências", grade: "4º ano", pages: [
  (c) => {
    text(c, "Objetivo: reconhecer atitudes que ajudam a preservar o ambiente na escola e em casa.", { size: 10, color: GRAY }); c.y -= 6;
    box(c, "1. Classifique as atitudes: escreva C (cuida) ou P (prejudica).");
    ["( ) Fechar a torneira enquanto escova os dentes.", "( ) Jogar lixo no chão do pátio.", "( ) Separar papel, plástico e metal para reciclagem.", "( ) Deixar a luz acesa em sala vazia.", "( ) Reaproveitar o verso de folhas de rascunho."]
      .forEach((t) => { text(c, t); c.y -= 2; });
    c.y -= 6; box(c, "2. Escolha um problema ambiental do seu bairro e proponha uma solução."); lines(c, 4);
    box(c, "3. Crie um cartaz-miniatura com uma frase de incentivo ao cuidado com o planeta.");
    c.page.drawRectangle({ x: 40, y: c.y - 170, width: 515, height: 180, borderColor: GRAY, borderWidth: 0.8 });
  },
]});

