# PRD — ProntoProfe

## Visão
Devolver tempo aos professores com materiais pedagógicos prontos e ferramentas simples. Pergunta-guia de toda decisão: **isso realmente economiza tempo do professor?**
Posicionamento: benefício humano, não "plataforma de IA". Empresa independente — nunca sugerir vínculo oficial com a Prefeitura/SME.

## Público
Professores do EF I (1º–5º ano), rede municipal de São Paulo (única rede comercial na v1). Arquitetura multi-rede.

## Regras de negócio (implementadas no banco)
1. **Assinatura individual e intransferível.**
2. **Acesso por ano escolar**: 1 ano; ou até 2 com **acúmulo de cargo**. Professor vê só materiais publicados dos seus anos + amostras grátis. Aplicado por RLS (`material_visible`) e por `register_download`.
3. **Onboarding** (`complete_onboarding`): nome, rede, ano(s), acúmulo, aceite versionado de Termos+Privacidade (obrigatório). Não pode ser refeito.
4. **Troca de série** (`request_grade_change`): automática em jan/fev (1x/ano, configurável em `app_settings.grade_change`) ou quando apenas reduz acesso; caso contrário fica pendente para aprovação admin. Máx. 3 solicitações/ano; uma pendente por vez; 3+ no ano gera alerta. Histórico completo em `teacher_grades` (revogações) e `grade_change_requests`.
5. **Download**: exige assinatura ativa (active, trialing válido, past_due dentro da carência, canceled até o fim do período) + ano autorizado; exceto amostras. Limites/hora/dia configuráveis. Cada PDF é gerado no servidor com rodapé de licença (nome abreviado, código PP-xxxxxx, código de download, data) e metadados.
6. **Preços nunca no código**: tabela `plans` (R$ 39,90 e R$ 49,90 semeados como hipótese), adicional de acúmulo configurável, cupons.
7. **Fluxo editorial**: rascunho → em produção → aguardando revisão → (aguardando correção) → aprovado → agendado/publicado → arquivado. Só revisor/admin aprova e publica; publicação exige PDF principal.
8. **Relatórios**: banco de frases pedagógicas (src/lib/report-phrases.ts, linguagem descritiva, sem diagnósticos), modelos por bimestre e lote da turma (reports.inputs.batch/order); organizador determinístico usando apenas o que o professor escreveu; identificação por iniciais; alerta de termos clínicos; revisão obrigatória antes de imprimir; retenção padrão 2 anos.
9. **Antiabuso proporcional**: alertas (limite de downloads, muitos materiais distintos/24h, muitos dispositivos/30d, trocas frequentes) para revisão humana; suspensão só manual, fundamentada e contestável.

## Módulos
Landing · Auth · Onboarding · Dashboard · Atividades · Avaliações · Jogos · Material (download protegido) · Biblioteca (favoritos, pastas, histórico) · Planejador (lista/calendário, sugestões do acervo, impressão, duplicação) · Relatórios · Calendário (mês/semana/lista, datas → materiais) · Notificações · Perfil (dados, séries, sessões, LGPD) · Assinatura · Atendimento · Admin (métricas, conteúdo, professores, séries, alertas, financeiro, planos/cupons, atendimento, calendário, currículo, notificações, configurações, auditoria).
