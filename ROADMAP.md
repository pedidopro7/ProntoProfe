# Roadmap

## Feito
- Fases 1–4: fundação, acervo, ferramentas (planejador, relatórios, calendário, biblioteca), admin, assinaturas Mercado Pago (Pix + cartão recorrente), webhooks idempotentes.
- 0.10: pacote 1º ano · fevereiro (180 atividades × 3 versões + guia).
- 0.11 (10/12): revisão pedagógica obrigatória, endurecimento de segurança, desempenho de RLS, calendário recorrente, textos honestos. Ver `AUDITORIA.md` e `CHECKPOINT.md`.
- 0.12 (11/12): gratuito × assinante configurável no admin; correções da auditoria independente; pagamento em assinatura expirada/estorno; download devolve a cota em falha; matriz de cobertura curricular (ano × disciplina × mês, revisão e códigos curriculares).

## Próximo (ordem de impacto)
1. 👤 **Conteúdo do 2º ao 5º ano** (bloqueia venda desses anos) e revisão das 180 atividades do 1º ano em `/admin/revisao`.
2. ✅ Gratuito × assinante configurável (Admin → Configurações). 👤 confirmar os limites iniciais e alinhar o texto da página de planos.
3. Landing com atividades reais (miniaturas do 1º ano) no lugar dos demonstrativos.
4. Página de aparelhos legível (navegador · sistema) e tour salvo no perfil.
5. Avaliações e jogos: além do PDF, folha de respostas/registro de resultado por turma (só após haver conteúdo).
6. Planejador: objetivos a partir do código curricular dos materiais; "copiar semana anterior".
7. Content-Security-Policy; `register_download` só pelo servidor; cupom contado no pagamento.
8. E-mails transacionais (Resend + domínio próprio) e domínio próprio.
9. **Estrutura pedagógica industrial** (seção 4 da Fase 2) — feito: revisão individual com checklist, filas, painel de diversidade, matriz de cobertura. Feito também: possíveis duplicatas (hash do PDF + título). Próximos: revisão em lote (aplicar o mesmo checklist a vários materiais vistos lado a lado — cada um ainda precisa ser aberto); didática repetitiva depende de os revisores marcarem o formato (185 publicados ainda sem formato); histórico de versões com comparação; substituição segura (nova versão passa pela revisão antes de trocar a atual); prévia do PDF na revisão.
10. Cobrança: cupom com ciclos/limite atômico/uso por professor (AUDITORIA B6) antes do primeiro cupom; homologação sandbox do Mercado Pago (👤 credenciais).

## Escala (cenários de planejamento — não são resultados de teste)
Premissas: 40 downloads/professor/mês; PDF de 1 página ≈ 0,35 MB; marca d'água aplicada em função na Vercel (gru1); banco e Storage no Supabase (sa-east-1).

| Professores | Downloads/mês | Tráfego de PDFs | Observação |
|---|---|---|---|
| 100 | 4 mil | ~1,4 GB | Plano atual sobra. |
| 1.000 | 40 mil | ~14 GB | Sem mudança. Índices/RLS de 10/12 já cobrem os caminhos quentes. |
| 5.000 | 200 mil | ~70 GB | Supabase Pro (250 GB de egress incluídos). Acompanhar CPU das funções de download. |
| 10.000 | 400 mil | ~140 GB | Pro ainda cobre. Considerar cache dos PDFs-base na memória da função (Fluid Compute reaproveita instâncias). |
| 50.000 | 2 milhões | ~700 GB | Excedente de egress (~US$ 0,09/GB ≈ US$ 40/mês) — proporcional à receita. Avaliar fila para lotes grandes e réplica de leitura se o catálogo pesar. |

Armazenamento: ~240 MB por pacote de 180 atividades (3 versões + guia). Um ano letivo completo (5 anos × 10 meses × 180) ≈ 12 GB — dentro do Pro (100 GB).
Custos que crescem com uso: egress do Storage e CPU das funções de download. Nada pago foi contratado.

### Teste de carga (plano — não executado)
Nunca contra produção. Ambiente: projeto Supabase separado (ou branch de banco) com as migrations + dados sintéticos (contas `load.*`, materiais fictícios), deploy de preview da Vercel apontando para ele, k6 a partir de uma máquina na mesma região.
Cenários: (1) login + acervo + página do material (leitura); (2) rajada de downloads personalizados (CPU da função, limite por hora, lock por usuário); (3) planejador/relatórios (escrita com gatilho de limite); (4) webhook do Mercado Pago repetido/simultâneo (idempotência). Metas: p95 < 800 ms leitura, < 2 s download; 0 erros 5xx; nenhuma cota consumida sem arquivo entregue.
Bloqueio: criar o projeto de staging pode gerar custo (👤 autorizar) — no plano Free a organização tem limite de 2 projetos ativos.

## Pós-lançamento
Planos anuais, indicação, e-mails de engajamento, app nas lojas (TWA), novas redes (Grande ABC → outras redes SP → capitais), licenças institucionais.
