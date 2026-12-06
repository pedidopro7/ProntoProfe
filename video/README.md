# VSL ProntoProfe — projeto Remotion

Projeto editável da VSL de lançamento (página de vendas) e do corte vertical de 30 s.

## Abrir a prévia no Remotion Studio

```bash
cd video
npm install
npm run dev            # = npx remotion studio  → http://localhost:3000
```

Composições (pasta **ProntoProfe** no Studio):

| ID | Formato | Duração | Uso |
|---|---|---|---|
| `VSL-Previa-15s` | 1920×1080, 30 fps | 15 s | revisão do gancho e da entrada do produto |
| `VSL-Horizontal` | 1920×1080, 30 fps | 71 s (75 s com a frase mensal) | página de vendas |
| `VSL-Vertical-30s` | 1080×1920, 30 fps | 30 s | redes sociais |

## Renderizar

```bash
cd video
npx remotion render VSL-Horizontal   out/prontoprofe-vsl-horizontal.mp4
npx remotion render VSL-Vertical-30s out/prontoprofe-vsl-vertical-30s.mp4
npx remotion render VSL-Previa-15s   out/prontoprofe-vsl-previa-15s.mp4
```

Sem acesso ao download do Chrome Headless Shell (ex.: sandbox), aponte um Chrome local:
`REMOTION_BROWSER_EXECUTABLE=/caminho/chrome-headless-shell npx remotion render ...`

Quadros de conferência: `node scripts/stills.mjs VSL-Horizontal /tmp/quadros 1 8 12 20`.

## Onde editar

- **Textos, legendas e tempos:** `src/vsl/config.ts` (fonte única). Os tempos atuais são estimados pelo roteiro.
- **Frase da renovação mensal:** `RENOVACAO_MENSAL_CONFIRMADA` em `src/vsl/config.ts` (hoje `false`, pendente de confirmação). Com `true`, a frase entra na legenda e a cena “Material de verdade” ganha 4 s.
- **CTA:** `CTA_TEXTO` em `src/vsl/config.ts` (“Ver atividades do meu ano”). O destino é o botão da página de vendas.
- **Cenas:** `src/vsl/Horizontal.tsx` e `src/vsl/Vertical.tsx`; componentes comuns em `src/vsl/components.tsx`; cores/fontes em `src/vsl/theme.ts` (tokens do app, Nunito + Inter).

## Faixas de áudio (prontas para o material definitivo)

Props da composição (painel direito do Studio ou `--props`):

| Prop | Padrão | Para quê |
|---|---|---|
| `voiceoverFile` | `""` | locução definitiva, ex.: `audio/locucao-horizontal.mp3` (coloque o arquivo em `public/audio/`) |
| `musicFile` | `""` | trilha aprovada, ex.: `audio/trilha.mp3` |
| `musicVolume` | `0.12` | trilha abaixo da voz (com fade de entrada/saída) |
| `footageVolume` | `0.35` | som ambiente da filmagem de abertura |
| `showCaptions` | `true` | legendas pt-BR |

Exemplo: `npx remotion render VSL-Horizontal out/prontoprofe-vsl-horizontal.mp4 --props='{"voiceoverFile":"audio/locucao-horizontal.mp3","musicFile":"audio/trilha.mp3","musicVolume":0.12,"footageVolume":0.2,"showCaptions":true}'`

Depois de inserir a locução, ajuste os `from`/`to` das legendas em `config.ts` para a leitura real.

## Material usado

- `public/brand/` — logos enviadas (fundo branco removido, sem outras alterações).
- `public/footage/professora-domingo.mp4` — filmagem enviada (abertura e fundo da cena de benefício).
- `public/ui/` — capturas da interface do ProntoProfe (desktop 1440×810 @2x e iPhone 13). Ver “Captura da interface”.
- `public/pdf/` — páginas dos PDFs do acervo (`content/demo/matematica-dezenas-unidades.pdf` e `lp-fabula-formiga-vento.pdf`) a 300 dpi.
- `public/fonts/` — Nunito e Inter (as mesmas fontes do app).

## Captura da interface

As telas foram geradas com o **código real do app** (`npm run dev` na raiz) servindo os **dados publicados do acervo** (lidos do banco, somente leitura) por um backend local simulado — sem login nem escrita em produção. Perfil fictício de demonstração: “Marina Souza”, 2º e 3º ano (acúmulo), assinatura ativa.

```bash
node video/scripts/captura/mock.mjs &                         # backend local (porta 54321)
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_mock \
NEXT_PUBLIC_SITE_URL=http://localhost:3000 npx next dev -p 3000 &   # na raiz do repositório
node video/scripts/captura/capturar-desktop.mjs video/public/ui
node video/scripts/captura/capturar-celular.mjs video/public/ui
```

Quando houver uma gravação de tela aprovada (ou o acervo definitivo publicado), substitua as imagens de `public/ui/` mantendo os nomes, ou recapture e revise as caixas em `BOX` (`Horizontal.tsx`) e as posições de toque (`Vertical.tsx`).

Relatório desta entrega: [RELATORIO_ENTREGA.md](RELATORIO_ENTREGA.md).
