-- 021 — Índices apontados pela auditoria de desempenho (11/12). Aditivo; tabelas ainda pequenas (criação instantânea).
-- Métricas do admin filtram downloads por período (sem usuário).
create index if not exists downloads_created_at_idx on public.downloads (created_at desc);
-- Acervo do professor: ano + tipo + status, ordenado por publicação.
create index if not exists materials_grade_kind_status_pub_idx on public.materials (grade_id, kind, status, published_at desc);
-- Limpeza diária de rate_limits por janela (a PK começa por bucket e não serve a esse filtro).
create index if not exists rate_limits_window_start_idx on public.rate_limits (window_start);
