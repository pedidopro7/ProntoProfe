-- 026: seis capas novas e letra da turma no pedido do planner e nova versão da Política de Privacidade.
-- Não destrutiva: só amplia os valores aceitos; aceites da versão anterior continuam registrados.
alter table public.leads_planner drop constraint if exists leads_planner_capa_check;
alter table public.leads_planner add constraint leads_planner_capa_check check (capa in (
  'professora','prof-2-cacheada','prof-3-loira','prof-4-lousa','prof-5-leitura','prof-6-trancas','prof-7-black-power',
  'lousa','doodles','floral','arcoiris'));
-- letra da turma para a capa (ex.: 3º ano B); opcional
alter table public.leads_planner add column if not exists turma text check (turma ~ '^[A-Z]$');
update public.legal_documents set is_current = false where doc_type = 'privacy' and version <> '2026-12-v2';
insert into public.legal_documents (doc_type, version, is_current) values ('privacy', '2026-12-v2', true)
on conflict (doc_type, version) do update set is_current = true;
