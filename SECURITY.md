# Segurança, privacidade e antipirataria

## Controles implementados
- RLS em 37 tabelas; funções SECURITY DEFINER com `search_path=''`; EXECUTE revogado de `anon`/`public` em funções de ação e gatilhos.
- Gatilho impede autoescalada de privilégio e alteração direta de séries/licença.
- Chave de serviço só no servidor (`server-only`); nenhum segredo com prefixo `NEXT_PUBLIC_`.
- Downloads: autorização + registro atômicos no banco, limites/hora/dia, PDF gerado no servidor com identificação, `Cache-Control: private, no-store`, sem URL direta para originais, proteção contra path traversal nos arquivos empacotados.
- Webhook Mercado Pago: validação HMAC de `x-signature` (com janela de 24h), estado sempre consultado na API do MP, aplicação idempotente no banco, valor pago menor que o cobrado não libera acesso, falhas → HTTP 500 (reenvio) sem marcar processado.
- Cron protegido por `CRON_SECRET`.
- Cabeçalhos: HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy; `poweredByHeader` desligado.
- XSS: React escapa saída; nenhuma renderização de HTML não confiável; página de erro de download escapa mensagem.
- Validação com zod nas server actions; redirecionamentos `next` restritos a caminhos internos.
- IP e dispositivo armazenados como HMAC (pseudonimização).
- Auditoria (`audit_logs`) de ações administrativas, onboarding e trocas de série.

## LGPD
Exportação de dados (JSON) e exclusão de conta no perfil; consentimentos versionados; relatórios com iniciais, retenção de 2 anos e exclusão a qualquer tempo; opt-in de marketing separado. Termos, Privacidade e Política de Assinatura são **minutas para revisão jurídica** — não declaramos conformidade integral.

## Antipirataria — limites honestos
Nenhuma técnica impede a redistribuição de um PDF. O objetivo é rastreabilidade (rodapé + metadados + registro de cada download por código) e detecção de padrões anormais, com revisão humana. Professores usando celular + computador + escola não são bloqueados.

## Supabase Advisors
Após as migrations restam avisos esperados: funções helper (`is_staff`, `has_grade`, `material_visible`…) executáveis por `authenticated`/`anon` porque são usadas nas políticas RLS e só retornam dados do próprio usuário; `rate_limits` sem política (proposital).

## Pendências de segurança
Ver PENDING_TASKS.md (chave de serviço na Vercel, proteção contra senhas vazadas no Auth, CAPTCHA no cadastro, revisão jurídica, backups/PITR no plano pago).
