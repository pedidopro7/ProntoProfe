# Relatório de entrega — VSL ProntoProfe (06/12/2026)

> **Status: PRÉVIA.** Os vídeos ainda dependem de material aprovado (locução, trilha, acervo definitivo e confirmação da frase mensal). Não use como versão final de veiculação.

## Arquivos

| Arquivo | Formato | Duração |
|---|---|---|
| `video/out/prontoprofe-vsl-horizontal.mp4` | 1920×1080, 30 fps, H.264 + AAC | 71,0 s (2130 quadros) |
| `video/out/prontoprofe-vsl-vertical-30s.mp4` | 1080×1920, 30 fps, H.264 + AAC | 30,0 s (900 quadros) |
| `video/out/prontoprofe-vsl-previa-15s.mp4` | 1920×1080, 30 fps | 15,0 s (revisão do gancho) |

Os MP4 não são versionados no Git (são reproduzíveis com `npx remotion render`, ver README).
Prévia no Studio: `cd video && npm install && npm run dev`.

## Arquivos recebidos e conferidos

| Item | Situação |
|---|---|
| Logo (3 versões) | Recebida e usada (horizontal, vertical, emblema; fundo branco removido) |
| Filmagem “Professora preparando aula em casa” (7,8 s, 1080p) | Recebida e usada na abertura e como fundo da cena de benefício |
| Briefing | Recebido e seguido (sem preço; CTA “Ver atividades do meu ano”) |
| **Gravação de tela do produto** | **Não recebida** → usadas capturas da interface (ver abaixo) |
| **PDFs** | Não vieram anexos; usados os PDFs do acervo no repositório (`content/demo/`) |
| **Locução** | **Não recebida** → prévia montada com os tempos estimados do roteiro; faixa pronta (`voiceoverFile`) |
| **Trilha** | **Não recebida** → faixa editável (`musicFile`, volume 0,12) |

## Decisões tomadas

- **Fluxo da demonstração: 2º ano → Matemática → “Dezenas e unidades”.** O roteiro sugeria 3º ano “se for o fluxo da gravação enviada”; não houve gravação, e o acervo publicado não tem atividade de 3º ano (só uma avaliação). A 2ª atividade mostrada é “Leitura: A formiga e o vento” (2º ano, Língua Portuguesa).
- **Capturas da interface:** a criação de uma conta de teste em produção foi bloqueada pela política de permissões desta sessão. Por isso as telas foram geradas com o código real do app, rodando localmente, com os dados publicados do acervo (lidos do banco, somente leitura) servidos por um backend simulado. Perfil fictício: “Marina Souza”, 2º e 3º ano (acúmulo), assinatura ativa. Nada foi gravado no banco. Scripts em `video/scripts/captura/`.
- **Produto na tela a partir de 7,6 s**, com a seleção de ano enquadrada e destacada antes de 12 s. O clique em “2º ano” acontece em 15,4 s, junto com “você escolhe o ano”.
- **1ª questão:** aproximação do PDF (300 dpi), estável de 21,6 s a 29 s (≈ 7,4 s de leitura), acima da faixa de legendas.
- **Frase da renovação mensal retirada** (não confirmada). Sem ela, a cena “Material de verdade” ficou com 11,5 s e o vídeo com 71 s. Com `RENOVACAO_MENSAL_CONFIRMADA = true`, a frase volta e o vídeo passa a 75 s.
- **Benefício (40,5–55,5 s):** não há tela do planejador nos arquivos aprovados, então a cena mostra a atividade ao lado de um caderno de planejamento com os três pontos da locução.
- **Fechamento:** volta à seleção de ano e tela final com logo + “Ver atividades do meu ano”, visível por 12 s (horizontal) e 5,7 s (vertical). Sem preço.
- **Tipografia:** Nunito (títulos) + Inter (texto), as mesmas do app. Cores: navy `#0B2D5B` e laranja `#FF7A00`.
- **Vertical (30 s):** gancho reenquadrado (pan da professora para o notebook), fluxo em celular (iPhone 13), 1ª questão ampliada (coluna esquerda, texto ≈ 48 px) e CTA.

## Verificação feita nos MP4 renderizados

- Metadados (ffprobe): resolução, 30 fps, duração e número de quadros corretos nos três arquivos.
- Quadros extraídos dos arquivos finais (22 da horizontal, 14 da vertical) e revisados: ordem das cenas, cliques (ano → disciplina → atividade), leitura da 1ª questão, segunda atividade, caderno, tela final.
- Legendas: pt-BR, até duas linhas, fora da área da questão e dos controles clicados na demo. No vertical, a frase longa foi dividida em duas legendas.
- **Áudio:** a faixa existe, mas só tem o som ambiente da filmagem nos primeiros 7,3 s (máx. −20 dB). Depois disso, silêncio. **A sincronia com a voz não pôde ser verificada** porque não há locução.
- Checagens do app: `typecheck`, `test` (28/28) e `build` passaram. O `lint` da raiz acusa 7 erros que já existiam em `public/pdf.worker.min.mjs` (arquivo gerado pelo `postinstall`) e não vêm desta entrega. `video/`: `eslint` + `tsc` sem erros.

## Pendências que impedem a exportação definitiva

1. **Locução definitiva.** Inserir em `public/audio/`, apontar `voiceoverFile` e reajustar os tempos das legendas em `src/vsl/config.ts`.
2. **Trilha aprovada** (opcional).
3. **Renovação mensal.** Confirmar por escrito para religar a frase. Atenção: a própria interface exibe “Os materiais de Dezembro para o seu 2º ano estão prontos” e “Novos este mês”, e essas telas aparecem na VSL.
4. **Acervo definitivo.** Os 5 materiais publicados são **demonstrativos**: o app mostra o selo “Material demonstrativo” e o aviso “vínculo curricular pendente de revisão pedagógica”. O painel também mostra “0 materiais” em 6 das 8 disciplinas. A frase “atividades alinhadas ao Currículo da Cidade de São Paulo” só deve ir ao ar quando o acervo real estiver publicado e revisado. Depois disso, recapture as telas.
5. **Gravação de tela aprovada** (opcional), para substituir as capturas locais.
