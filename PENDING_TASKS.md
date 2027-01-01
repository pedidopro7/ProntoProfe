# Pendências reais (revisado em 01/01/2027)

## Auditoria geral de 01/01/2027 — depende do responsável
- **Espaço:** 857 MB de 1 GB no Supabase gratuito, e sem cópia de segurança restaurável. Plano Pro antes do próximo pacote e das vendas.
- **Páginas legais** ainda mostram "Minuta preparada para revisão jurídica" e "encarregado a definir", com a venda já ligada.
- **Plano de teste de R$ 1,00:** uma conta ativa até 06/01/2027; a rotina gera um Pix de R$ 1,00 de renovação. Cancelar a assinatura se não for mais usar.
- **Equipe de conteúdo** (editor e revisor) lê nomes de professores e mensagens de atendimento. Decidir se fica só com administrador.
- FAQ promete acervo atualizado "todos os meses": manter o calendário de publicação ou mudar o texto.

## Auditoria geral de 01/01/2027 — técnicas
- Relatórios têm retenção de dois anos na política, sem rotina que apague: criar antes de 12/2028.
- CSP completa segue em modo de aviso; aplicar após conferir login com Google e Mercado Pago.
- Primeira confirmação real da busca de pagamentos: conferir no próximo Pix pago.

## Atividades no centro (0.21.0)
- O limite de 10 vale também para quem já assina e para as fundadoras.
- **Conteúdo que falta criar:** nenhuma cruzadinha; nenhuma folha de Páscoa, Natal, Dia das Mães, Dia dos Pais e outras datas. Os botões aparecem sozinhos quando as folhas forem publicadas com o tipo ou a data.
- Temas organizados por título e assunto: conferir e ajustar no cadastro de cada atividade.
- Página `/fundadoras` informa "10 atividades por mês" em texto fixo: atualizar junto se o limite geral mudar.
- Busca por pedido: ligar quando houver serviço contratado (`docs/BUSCA-POR-PEDIDO.md`).

## Auditoria de 31/12/2026 — o que ficou para depois
- Ordenar por "mais baixadas": só 4 downloads registrados até agora; fazer quando houver uso real.
- Coleções semanais e baixar várias folhas de uma vez (ZIP ou PDF único): precisa manter a licença em cada folha e o limite de downloads.
- Área de sondagem (PS, SSVC, SCVC, SA, A): guarda dados de crianças; definir antes o mínimo a registrar.
- Período de teste e plano anual: decisão comercial do responsável.

## Atividades — resolver por último (decisão do responsável, 31/12/2026)
Não bloqueiam o desenvolvimento. Retomar só quando a estrutura estiver pronta.
1. **Códigos curriculares:** 53 atividades sem código; 143 aproximações para um olhar pedagógico (`docs/codigos-resultado-final.xlsx`, em amarelo).
2. **Guias em PDF do 1º ao 4º ano:** ainda imprimem o código curricular antigo; precisam ser gerados de novo.
3. **5º ano:** falta o Guia do Professor e a versão cinza convencional; há folhas em que a ilustração encobre o comando.
4. **Fundadoras, até 01/02/2027:** publicar MC-03-01, CR-03-01 e CR-03-03; letra cursiva e "de máquina", prometidas na página.
5. **445 atividades citadas na planilha sem PDF recebido** (prefixos TEM-, CRU-, MAT-, V3-, P90-).
6. **Fevereiro, 1º ano:** revisar as 180 atividades em `/admin/revisao?fila=sem-revisao`.
7. **Acervo desigual:** Avaliações e Jogos têm pouquíssimos itens por ano; só o 1º ano tem material com mês definido.
8. **Demonstrativos:** arquivar os 5 materiais de exemplo.

## Técnicas (31/12)
- React #418 (diferença entre a tela do servidor e a do navegador) aparece às vezes no primeiro acesso logo após o servidor ligar; o React se recupera sozinho. Já existia antes da 0.19.0; causa não investigada.
- E2E completo (`run.mjs`, `fresh-journey.mjs`) atualizado para as telas novas, mas **não executado**: faltam as credenciais de teste neste ambiente.
- Reavaliar `loading.tsx` na área logada ao subir para o Next 16 (ver `src/components/nav-progress.tsx`).

## Oferta fundadora (30/12)
- Registrar cada compra em Admin → Fundadoras após receber; a liberação na conta é automática. Tirar a página do ar ao esgotar as 50 vagas.
- Renovação de 02/2028 pelo preço de fundadora: sem cobrança automática; definir o fluxo antes de 01/2028.
- Teste em navegador da tela do admin e do cadastro de fundadora: falta o arquivo local de credenciais e2e neste ambiente.

## Planner 2027 (28/12)
- Geração e envio do planner ficam por conta do responsável; o sistema só registra os pedidos.
- Privacidade 2026-12-v2 promete guardar pedidos por até 12 meses: apagar os vencidos a partir de dezembro/2027 (sem rotina automática).
- Definir o encarregado de dados (DPO) e o contato público; revisão jurídica.

## Novas (11/12) — dependem do responsável
- Confirmar os limites iniciais da conta gratuita (Admin → Configurações → Gratuito × assinante): 3 planejamentos/mês, 2 relatórios/mês, montar semana e lote só assinantes, agenda pessoal livre.
- Supabase **Pro** (backups restauráveis) antes de escalar a cobrança — hoje plano Free, sem backup.
- Credenciais **sandbox** do Mercado Pago (Access Token de teste + segredo do webhook de teste) para homologar sem cobrança real: configurar como variáveis da Vercel em um ambiente Preview (nunca no chat).
- Regra comercial: cancelar a assinatura do cartão no Mercado Pago quando o acesso expira por falta de pagamento? (AUDITORIA B7)
- Códigos curriculares publicados em 31/12/2026 (397 de 450). Para voltar atrás: `audit_logs`, ação `curriculum.codes_replaced`. Não reimportar o pacote sem usar essa planilha.
- Cupons prontos para uso (029). Testar o primeiro cupom real com um pagamento Pix de valor baixo.

## Bloqueiam o lançamento da assinatura
1. **Mercado Pago** — credenciais de produção e webhook (modo produção) configurados na Vercel em 06/12. Falta: **primeiro ciclo real** (Pix R$ 39,90 + assinatura no cartão, liberação, cancelamento) (a cobrança real já está ligada; o Pix de R$ 1,00 de 06/12 foi liberado automaticamente); estornar os pagamentos de teste pelo painel do MP depois. Recomendado: renovar Access Token/Client Secret de produção e a assinatura do webhook (foram compartilhados no chat) e atualizar a Vercel.
2. ✅ (06/12) **Supabase Auth → URL Configuration** — link de confirmação abre `pronto-profe-nu.vercel.app/onboarding` (testado com e-mail real).
   Antes: Site URL `https://pronto-profe-nu.vercel.app`; Redirect URLs `https://pronto-profe-nu.vercel.app/auth/callback` e `/auth/confirm`. (Não é legível/editável pelas ferramentas desta sessão.)
3. ✅ (06/12) **SMTP:** Gmail `prontoprofe@gmail.com` (remetente "ProntoProfe") — confirmado com e-mail real. Limite ~500/dia; migrar para Resend + domínio próprio antes das assinaturas pagas.
   Antes: Supabase Auth → SMTP próprio (ex.: Resend) — o SMTP padrão tem limite muito baixo. **Teste bloqueado:** entrega real de confirmação e recuperação (exige caixa de e-mail real; não enviamos para endereços de teste).
4. **Supabase Auth → proteção contra senhas vazadas** (Authentication → Passwords) — alerta ativo no Advisor.

## Login com Google (06/12)
- Provedor Google ativo no Supabase (cliente OAuth "ProntoProfe Web", projeto Google Cloud `prontoprofe-516917`); botão ligado via `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.
- Ao trocar para domínio próprio: adicionar o domínio em "Origens JavaScript autorizadas" do cliente OAuth. O redirect `https://vllcgvjkzpttxypbvjhi.supabase.co/auth/v1/callback` não muda.
- Renovar a chave secreta do cliente OAuth (foi compartilhada no chat) e atualizar no Supabase.
- Apple: exige Apple Developer (US$ 99/ano) — não configurado.

## Antes da abertura pública
5. Contas de teste: `e2e.admin`, `e2e.assinante`, `e2e.gratuito`, `e2e.cobranca`, `e2e.editor` (@prontoprofe.test). Limpeza pronta: `node scripts/cleanup-test-data.mjs --contas` (requer `.env.local` com a chave de serviço). Crie antes a sua conta admin real (SQL em DATABASE.md).
6b. Próximos pacotes: mesmo formato (ZIP + Indice.csv) → `node scripts/import-pacote.mjs <pasta> --ano N --mes M --ano-letivo 2027 --preparar` (só gera e confere localmente), depois sem `--preparar` e com `--publicar`; validar com `scripts/validar-pacote.mjs`. Storage: ~240 MB por pacote de 180 (fontes embutidas em cada folha) — acompanhar a cota do plano Supabase.
7. Domínio próprio (opcional, recomendado): adicionar em Vercel → Domains; DNS no registrador; depois atualizar `NEXT_PUBLIC_SITE_URL`, Supabase Auth e URL do webhook no Mercado Pago.
8. Trocar a chave secreta do Supabase (foi compartilhada no chat): Supabase → Settings → API Keys → nova secret key; atualizar `SUPABASE_SERVICE_ROLE_KEY` na Vercel.
9. Revisão jurídica de Termos/Privacidade/Assinatura; CNPJ e canal de atendimento público (WhatsApp já em /contato; falta e-mail).

## Aparelho físico
11. **PWA**: instalar no Android (Chrome → botão “Instalar aplicativo”) e no iPhone (Safari → Compartilhar → Tela de Início); conferir ícone, abertura em tela cheia e página offline. **Bloqueado:** não há aparelho nesta sessão.

## Produto (pós-lançamento)
Exportação de planejamento em PDF com a marca; visualizar todas as páginas antes de baixar; e-mails transacionais próprios.
