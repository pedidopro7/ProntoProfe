-- 025: pedidos do Planner 2027 (landing /planner2027). Aditiva.
-- Gravação só pelo servidor (/api/planner, chave de serviço); leitura, "enviado" e exclusão só pelo admin.
create table if not exists public.leads_planner (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  capa text not null check (capa in ('professora','lousa','doodles','floral','arcoiris')),
  nome text not null check (char_length(nome) between 2 and 80),
  serie_2027 text not null check (serie_2027 in ('1º ano','2º ano','3º ano','4º ano','5º ano','Ainda não sei')),
  whatsapp text not null check (whatsapp ~ '^[1-9][0-9]{9,10}$'),
  email text not null check (char_length(email) <= 254),
  aceite_contato boolean not null check (aceite_contato),
  aceite_novidades boolean not null default false,
  origem text check (char_length(origem) <= 120),
  enviado_em timestamptz
);
create index if not exists leads_planner_created_idx on public.leads_planner (created_at desc);
alter table public.leads_planner enable row level security;
revoke all on public.leads_planner from anon, authenticated;
grant select, delete on public.leads_planner to authenticated;
grant update (enviado_em) on public.leads_planner to authenticated;
grant all on public.leads_planner to service_role;
create policy admin_read on public.leads_planner for select to authenticated using ((select public.is_admin()));
create policy admin_update on public.leads_planner for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_delete on public.leads_planner for delete to authenticated using ((select public.is_admin()));
