# Arquitetura

```
Navegador/PWA ──> Next.js (Vercel)
                   ├─ Server Components: leitura com sessão do usuário (RLS)
                   ├─ Server Actions: mutações (validação zod) → Supabase com sessão do usuário
                   ├─ /api/download/[id]: register_download (RPC, autoriza+registra) → lê original → carimba PDF (pdf-lib) → stream no-store
                   ├─ /api/webhooks/mercadopago: x-signature + consulta à API do MP + billing_apply_payment idempotente
                   ├─ /api/cron/publicar: agendados + expiração (Vercel Cron, CRON_SECRET)
                   └─ middleware: renova sessão e protege /app, /admin, /onboarding
Supabase: Postgres (RLS em todas as tabelas, funções SECURITY DEFINER com search_path vazio), Auth, Storage privado `materials-private`
Mercado Pago: preapproval (cartão recorrente) e Checkout Pro (Pix avulso por vencimento), webhooks assinados
```

## Decisões
- **Autorização no banco**: regras críticas em funções SQL (`complete_onboarding`, `request_grade_change`, `register_download`, `set_material_status`) — a UI só reflete. O cliente nunca recebe chave de serviço.
- **Service role apenas no servidor** (`src/lib/supabase/admin.ts`, `server-only`) para webhook, storage privado, exclusão de conta e cron.
- **Arquivos**: originais em bucket privado sem política de leitura para professores; demonstrativos versionados em `content/demo` (bucket lógico `bundled`) fora de `/public`. Não há URLs persistentes: o PDF personalizado é gerado e transmitido a cada download (equivale a link temporário).
- **Gateway: Mercado Pago** (decisão do negócio, 05/12/2026). Cartão: Assinaturas sem plano (`/preapproval`), o professor autoriza no checkout do MP e a renovação é automática. Pix: Checkout Pro restrito a Pix, **uma cobrança (`charges`) por vencimento**, gerada no checkout, pelo botão "Pagar com Pix" do painel e pelo cron alguns dias antes do vencimento. Webhook `/api/webhooks/mercadopago` valida `x-signature`, consulta o recurso na API do MP e aplica via `billing_apply_payment` (atômica, `FOR UPDATE`, `applied_at` por pagamento). Idempotência: índice único de assinatura "viva" por professor, índice único de cobrança por (assinatura, vencimento), `X-Idempotency-Key` nas criações no MP, `payments.provider_payment_id` único. Cancelamento no cartão só é registrado depois que a API do MP confirma `cancelled`. Cobrança real bloqueada salvo `MP_ENV=production` **e** `app_settings.billing.charge_real_payments=true`.
- **Sem IA na v1**: relatórios usam composição determinística; nenhum dado de criança sai da plataforma.
- **Multi-rede**: `networks` → `grades` → `grade_subjects`; currículo (`curriculum_documents/versions`, `learning_objectives`) e calendário por rede. Nova rede = dados, não código.
- **PWA**: manifest + service worker que cacheia apenas estáticos públicos; nunca PDFs, API ou páginas autenticadas; página offline.
- **Custos**: Supabase Free/Pro, Vercel Hobby/Pro, Mercado Pago (taxa por transação), sem serviços pagos adicionais.

- **Prévia x arquivo:** a imagem pública já nasce com a marca d'água (`preview-stamp.ts` no painel, `scripts/marca-previa.mjs` nas importações). O PDF limpo só sai por `/api/download`, com login, limite e licença.
- **Início:** as folhas do ano vão de uma vez (até 270 registros leves) e a escolha acontece no navegador, guardada no endereço.
- **Busca por pedido:** `matcher` em `smart-search.ts` é nulo; enquanto for, vale a busca por palavras.

## Pastas
`src/app/(site)` público · `(auth)` login/cadastro · `app/` área do professor · `admin/` painel · `api/` rotas · `src/lib` regras compartilhadas · `src/components` design system · `supabase/migrations` · `tests/`.
