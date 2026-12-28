# Importação — 1º ao 5º ano, pacote geral (28/12/2026)

**Publicadas em 28/12/2026 por autorização do responsável** (630 cadastros). Revisão registrada em 28/12 como feita fora da plataforma, por declaração do responsável; o checklist da plataforma não foi preenchido. Envio com 0 erros; tamanho de todos os arquivos conferido no Storage e amostra de 8 atividades com SHA-256 igual ao original.

| Ano | Atividades | Versões | Guia do professor |
|---|---|---|---|
| 1º, 2º e 3º | 90 cada (10 por disciplina) | colorida, cinza, contorno | sim |
| 4º convencional | 90 | colorida, cinza, contorno | sim |
| 4º letra maiúscula | 90 (código com `-MAI`) | colorida, cinza, contorno | sim (mesmo guia) |
| 5º convencional | 90 | colorida, contorno — **falta a cinza** | **não recebido** |
| 5º letra maiúscula | 90 (código com `-MAI`) | colorida, cinza, contorno | **não recebido** |

Total: 630 cadastros (450 atividades distintas) e 2.250 PDFs.

## Conferências
- 1º ao 4º: código impresso em cada página de cada versão comparado ao guia (90/90 em todas).
- 5º: as páginas são imagens, sem texto. A ordem dos códigos foi conferida por OCR do rodapé (e a olho onde o OCR falhou); títulos e comandos foram transcritos da imagem.
- Cada página do 1º ao 4º herdava as imagens do pacote inteiro (até 16 MB por PDF). `scripts/enxugar-pdf.py` removeu o que a página não usa e só trocou o arquivo quando a renderização (60 dpi) ficou idêntica.

## Decisões
- **Sem mês de referência**: valem para qualquer mês (filtro, início e montagem da semana). Não entram na matriz de cobertura, que é por mês.
- **Letra maiúscula** é um cadastro separado, com "(letra maiúscula)" no título.
- **Objetivo curricular**: o texto do guia está nas instruções. O selo de código só foi preenchido quando o guia cita um código EF sem a ressalva "por afinidade". O próprio guia avisa que o alinhamento à 3ª edição (2026) ainda não foi conferido.

## Para observar na revisão
- 5º ano: em várias folhas a ilustração encobre a parte de baixo das letras do comando (ex.: TPA-05-02, TPA-05-05). Corrigir na origem.
- 5º ano: sem guia não há gabarito nem objetivo; não dá para cumprir o checklist.
- 1º ano: "Dia ou noite?" aparece duas vezes, em disciplinas diferentes.

## Otimização
`scripts/otimizar-pdf.py` recomprime as imagens sem perda (pixels idênticos; página conferida a 150 dpi): 617 → 467 MB. Armazenamento total: 892 → 742 MB.

## Repetir
`scripts/preparar-pacote-geral.mjs` (separa e confere) → `scripts/enxugar-pdf.py` → `scripts/otimizar-pdf.py` → `scripts/importar-pacote-geral.mjs <pastas> --simular` → sem `--simular`. Código já cadastrado é pulado.
