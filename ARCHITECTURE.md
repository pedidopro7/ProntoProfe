# Arquitetura

```
Navegador/PWA ──> Next.js (Vercel)
                   ├─ Server Components: leitura com sessão do usuário (RLS)
                   ├─ Server Actions: mutações (validação zod) → Supabase com sessão do usuário
                   ├─ /api/download/[id]: register_download (RPC, autoriza+registra) → lê original → carimba PDF (pdf-lib) → stream no-store
                   ├─ /api/webhooks/asaas: token + idempotência (webhook_events) → service role
                   ├─ /api/cron/publicar: agendados + expiração (Vercel Cron, CRON_SECRET)
                   └─ middleware: renova sessão e protege /app, /admin, /onboarding
Supabase: Postgres (RLS em todas as tabelas, funções SECURITY DEFINER com search_path vazio), Auth, Storage privado `materials-private`
Asaas: assinatura recorrente, fatura hospedada (Pix/boleto/cartão), webhooks
```

## Decisões
- **Autorização no banco**: regras críticas em funções SQL (`complete_onboarding`, `request_grade_change`, `register_download`, `set_material_status`) — a UI só reflete. O cliente nunca recebe chave de serviço.
- **Service role apenas no servidor** (`src/lib/supabase/admin.ts`, `server-only`) para webhook, storage privado, exclusão de conta e cron.
- **Arquivos**: originais em bucket privado sem política de leitura para professores; demonstrativos versionados em `content/demo` (bucket lógico `bundled`) fora de `/public`. Não há URLs persistentes: o PDF personalizado é gerado e transmitido a cada download (equivale a link temporário).
- **Gateway: Asaas** (vs. Mercado Pago): assinatura recorrente nativa com Pix + boleto + cartão na mesma assinatura (`billingType: UNDEFINED`), fatura hospedada (sem dados de cartão no nosso domínio), sandbox completo, webhooks com token, foco em PMEs brasileiras e taxas competitivas para Pix. Mercado Pago tem assinaturas mais limitadas a cartão.
- **Sem IA na v1**: relatórios usam composição determinística; nenhum dado de criança sai da plataforma.
- **Multi-rede**: `networks` → `grades` → `grade_subjects`; currículo (`curriculum_documents/versions`, `learning_objectives`) e calendário por rede. Nova rede = dados, não código.
- **PWA**: manifest + service worker que cacheia apenas estáticos públicos; nunca PDFs, API ou páginas autenticadas; página offline.
- **Custos**: Supabase Free/Pro, Vercel Hobby/Pro, Asaas (taxa por transação), sem serviços pagos adicionais.

## Pastas
`src/app/(site)` público · `(auth)` login/cadastro · `app/` área do professor · `admin/` painel · `api/` rotas · `src/lib` regras compartilhadas · `src/components` design system · `supabase/migrations` · `tests/`.
