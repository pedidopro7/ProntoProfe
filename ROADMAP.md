# Roadmap

## Feito
- Fases 1–4: fundação, acervo, ferramentas (planejador, relatórios, calendário, biblioteca), admin, assinaturas Mercado Pago (Pix + cartão recorrente), webhooks idempotentes.
- 0.10: pacote 1º ano · fevereiro (180 atividades × 3 versões + guia).
- 0.11 (10/12): revisão pedagógica obrigatória, endurecimento de segurança, desempenho de RLS, calendário recorrente, textos honestos. Ver `AUDITORIA.md` e `CHECKPOINT.md`.

## Próximo (ordem de impacto)
1. 👤 **Conteúdo do 2º ao 5º ano** (bloqueia venda desses anos) e revisão das 180 atividades do 1º ano em `/admin/revisao`.
2. 👤 Decidir se planejador/relatórios/calendário são grátis (gancho de aquisição) ou pagos — hoje a página de planos diz "pago" e a conta grátis usa.
3. Landing com atividades reais (miniaturas do 1º ano) no lugar dos demonstrativos.
4. Página de aparelhos legível (navegador · sistema) e tour salvo no perfil.
5. Avaliações e jogos: além do PDF, folha de respostas/registro de resultado por turma (só após haver conteúdo).
6. Planejador: objetivos a partir do código curricular dos materiais; "copiar semana anterior".
7. Content-Security-Policy; `register_download` só pelo servidor; cupom contado no pagamento.
8. E-mails transacionais (Resend + domínio próprio) e domínio próprio.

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

## Pós-lançamento
Planos anuais, indicação, e-mails de engajamento, app nas lojas (TWA), novas redes (Grande ABC → outras redes SP → capitais), licenças institucionais.
