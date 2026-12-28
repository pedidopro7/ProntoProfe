-- 027: pesquisa opcional respondida depois do pedido do planner. Aditiva.
-- Gravação só pelo servidor; leitura só do admin (políticas da 025).
alter table public.leads_planner
  add column if not exists pesquisa_pagaria boolean,
  add column if not exists pesquisa_preco boolean,
  add column if not exists pesquisa_preco_cents integer check (pesquisa_preco_cents > 0),
  add column if not exists pesquisa_dificuldade text check (char_length(pesquisa_dificuldade) <= 500),
  add column if not exists pesquisa_em timestamptz;
update public.legal_documents set is_current = false where doc_type = 'privacy' and version <> '2026-12-v3';
insert into public.legal_documents (doc_type, version, is_current) values ('privacy', '2026-12-v3', true)
on conflict (doc_type, version) do update set is_current = true;
