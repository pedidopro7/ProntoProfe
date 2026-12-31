-- 031: foco nas atividades. Aditiva: não apaga nem altera dados de professores.
--  1. limite mensal de atividades diferentes (app_settings.downloads.activities_per_month)
--  2. temas e tipos (caça-palavras, recortar e colar…) preenchidos no acervo já publicado
--  3. datas comemorativas com antecedência (app_settings.holidays.days_before)
--  4. painel: o que cada professor baixa, por semana, mês e disciplina
--  5. armazenamento das prévias com marca d'água

-- ===== 1. Limite mensal =====
-- a folha em letra comum e a em MAIÚSCULA (código com -MAI) são a mesma atividade
create or replace function public.activity_key(p_code text, p_id uuid) returns text
language sql immutable set search_path = '' as $$ select coalesce(regexp_replace(p_code, '-MAI$', ''), p_id::text) $$;

update public.app_settings
   set value = value || '{"activities_per_month": 10}'::jsonb,
       description = 'Limites e alertas de download. activities_per_month: atividades diferentes por professor no mês (null = sem limite)'
 where key = 'downloads' and not value ? 'activities_per_month';

-- exceção por professor; linha com valor nulo = sem limite
create table if not exists public.teacher_limits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  activities_per_month int check (activities_per_month between 0 and 1000),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.teacher_limits enable row level security;
revoke all on public.teacher_limits from anon, authenticated;
grant select, insert, update, delete on public.teacher_limits to authenticated;
grant all on public.teacher_limits to service_role;
create policy admin_all on public.teacher_limits for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy staff_read on public.teacher_limits for select to authenticated using ((select public.is_staff()));

create or replace function public.sp_month_start() returns timestamptz
language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' $$;

-- uso interno: recebem o id de qualquer pessoa, por isso não são expostas
create or replace function public.download_limit(p_user uuid) returns int
language plpgsql stable security definer set search_path = '' as $$
declare v public.teacher_limits;
begin
  if (select role <> 'teacher' from public.profiles where id = p_user) then return null; end if;
  select * into v from public.teacher_limits where user_id = p_user;
  if found then return v.activities_per_month; end if;
  return (public.setting('downloads')->>'activities_per_month')::int;
end $$;

-- conta a atividade no mês em que ela foi baixada pela primeira vez; repetir ou trocar de versão não conta
create or replace function public.downloads_used(p_user uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from (
    select min(d.created_at) as first_at from public.downloads d join public.materials m on m.id = d.material_id
     where d.user_id = p_user group by public.activity_key(m.code, m.id)) x
   where x.first_at >= public.sp_month_start() $$;
revoke execute on function public.download_limit(uuid), public.downloads_used(uuid) from public, anon, authenticated;
grant execute on function public.download_limit(uuid), public.downloads_used(uuid) to service_role;

create or replace function public.my_download_quota() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('limit', public.download_limit(auth.uid()), 'used', public.downloads_used(auth.uid()),
    'resets_on', ((public.sp_month_start() at time zone 'America/Sao_Paulo') + interval '1 month')::date)
  where auth.uid() is not null $$;
revoke execute on function public.my_download_quota() from public, anon;
grant execute on function public.my_download_quota() to authenticated;

-- o limite geral aparece nos planos do site (número público; app_settings continua fechado)
create or replace function public.activities_per_month() returns int
language sql stable security definer set search_path = '' as $$
  select (value->>'activities_per_month')::int from public.app_settings where key = 'downloads' $$;
revoke execute on function public.activities_per_month() from public;
grant execute on function public.activities_per_month() to anon, authenticated;

-- a checagem entra depois da trava por usuário: dois toques seguidos não passam do limite
do $$
declare src text; mark text := '  loop' || chr(10) || '    v_code := ''D-'';';
begin
  select pg_get_functiondef('public.register_download(uuid,text,text,text,text)'::regprocedure) into src;
  if position('LIMITE_MENSAL' in src) > 0 then return; end if;
  if position(mark in src) = 0 then raise exception 'register_download mudou: revise a migration 031'; end if;
  execute replace(src, mark, $q$  -- limite mensal de atividades diferentes: o que já foi baixado um dia continua livre
  if public.download_limit(v_uid) is not null
     and not exists (select 1 from public.downloads d join public.materials x on x.id = d.material_id
                      where d.user_id = v_uid and public.activity_key(x.code, x.id) = public.activity_key(m.code, m.id))
     and public.downloads_used(v_uid) >= public.download_limit(v_uid) then
    raise exception 'LIMITE_MENSAL' using errcode = 'P0003';
  end if;

$q$ || mark);
end $$;
revoke execute on function public.register_download(uuid, text, text, text, text) from public, anon;
grant execute on function public.register_download(uuid, text, text, text, text) to authenticated;

-- ===== 2. Datas comemorativas =====
create table if not exists public.holidays (
  slug text primary key check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  -- fixa: mes/dia · pascoa: dias a partir do domingo de Páscoa · domingo: enésimo domingo do mês
  rule text not null check (rule in ('fixa','pascoa','domingo')),
  month int check (month between 1 and 12), day int check (day between 1 and 31),
  offset_days int, nth int check (nth between 1 and 4),
  check (case rule when 'fixa' then month is not null and day is not null when 'pascoa' then offset_days is not null else month is not null and nth is not null end)
);
alter table public.holidays enable row level security;
revoke all on public.holidays from anon, authenticated;
grant select, insert, update, delete on public.holidays to authenticated;
grant all on public.holidays to service_role;
create policy read_all on public.holidays for select to authenticated using (true);
create policy admin_write on public.holidays for insert to authenticated with check ((select public.is_admin()));
create policy admin_update on public.holidays for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_delete on public.holidays for delete to authenticated using ((select public.is_admin()));

insert into public.holidays (slug, name, rule, month, day, offset_days, nth) values
 ('aniversario-sao-paulo','Aniversário de São Paulo','fixa',1,25,null,null),
 ('carnaval','Carnaval','pascoa',null,null,-47,null),
 ('pascoa','Páscoa','pascoa',null,null,0,null),
 ('povos-indigenas','Dia dos Povos Indígenas','fixa',4,19,null,null),
 ('tiradentes','Tiradentes','fixa',4,21,null,null),
 ('dia-das-maes','Dia das Mães','domingo',5,null,null,2),
 ('festa-junina','Festa Junina','fixa',6,24,null,null),
 ('dia-dos-pais','Dia dos Pais','domingo',8,null,null,2),
 ('folclore','Dia do Folclore','fixa',8,22,null,null),
 ('independencia','Independência do Brasil','fixa',9,7,null,null),
 ('dia-das-criancas','Dia das Crianças','fixa',10,12,null,null),
 ('dia-dos-professores','Dia dos Professores','fixa',10,15,null,null),
 ('proclamacao-republica','Proclamação da República','fixa',11,15,null,null),
 ('consciencia-negra','Dia da Consciência Negra','fixa',11,20,null,null),
 ('natal','Natal','fixa',12,25,null,null)
on conflict (slug) do nothing;

insert into public.app_settings (key, value, description) values
 ('holidays', '{"days_before": 25}', 'Datas comemorativas: quantos dias antes as atividades da data ganham destaque no Início')
on conflict (key) do nothing;

-- domingo de Páscoa (calendário gregoriano, algoritmo de Meeus/Jones/Butcher)
create or replace function public.easter(y int) returns date
language plpgsql immutable set search_path = '' as $$
declare a int := y % 19; b int := y / 100; c int := y % 100; h int; l int; m int; n int;
begin
  h := (19 * a + b - b / 4 - (b - (b + 8) / 25 + 1) / 3 + 15) % 30;
  l := (32 + 2 * (b % 4) + 2 * (c / 4) - h - c % 4) % 7;
  m := (a + 11 * h + 22 * l) / 451;
  n := h + l - 7 * m + 114;
  return make_date(y, n / 31, n % 31 + 1);
end $$;

create or replace function public.holiday_date(h public.holidays, y int) returns date
language sql immutable set search_path = '' as $$
  select case h.rule when 'fixa' then make_date(y, h.month, h.day)
    when 'pascoa' then public.easter(y) + h.offset_days
    else make_date(y, h.month, 1) + (7 - extract(dow from make_date(y, h.month, 1))::int) % 7 + 7 * (h.nth - 1) end $$;

-- as datas que estão chegando, da mais próxima para a mais distante (inclui o próprio dia)
create or replace function public.upcoming_holidays(p_today date default null) returns table (slug text, name text, on_date date, days_left int)
language sql stable security definer set search_path = '' as $$
  with t as (select coalesce(p_today, (now() at time zone 'America/Sao_Paulo')::date) as d,
                    coalesce((public.setting('holidays')->>'days_before')::int, 25) as n)
  select h.slug, h.name, x.on_date, x.on_date - t.d
    from t, public.holidays h, lateral (values (public.holiday_date(h, extract(year from t.d)::int)), (public.holiday_date(h, extract(year from t.d)::int + 1))) x(on_date)
   where x.on_date between t.d and t.d + t.n order by 3, 1 $$;
revoke execute on function public.upcoming_holidays(date) from public, anon;
grant execute on function public.upcoming_holidays(date) to authenticated;

alter table public.materials add column if not exists holiday text references public.holidays(slug) on update cascade on delete set null;
create index if not exists materials_holiday_idx on public.materials (holiday) where holiday is not null;

-- ===== 3. Temas, tipos e datas do acervo publicado =====
-- Organização para achar mais rápido; não é código nem habilidade curricular. Editável em Admin › Conteúdos.
-- Códigos do pacote de fevereiro (PP-M-01-02-B-20-V1) aparecem resumidos como PP-M-20.
create temp table _org (campo text, valor text, codigos text) on commit drop;
insert into _org values
-- Matemática
('theme','Números e contagem','M-01-01 M-01-02 M-01-03 PP-M-01 PP-M-02 PP-M-03 PP-M-04 PP-M-05 PP-M-06 PP-M-07 PP-M-08 PP-M-09 PP-M-10 PP-M-11 PP-M-12 M-02-01 M-03-01 M-03-02 M-04-01'),
('theme','Contas e problemas','M-01-04 M-01-05 PP-M-13 PP-M-14 PP-M-15 PP-M-16 PP-M-17 PP-M-18 PP-M-19 M-02-02 M-02-03 M-02-04 M-02-05 M-03-03 M-03-04 M-03-05 M-03-06 M-04-02 M-04-03 M-04-10 M-05-08'),
('theme','Frações e porcentagem','M-04-04 M-05-01 M-05-03'),
('theme','Formas e espaço','M-01-06 M-01-08 M-02-09 M-03-09 M-03-10 M-04-07 M-05-06 M-05-09 M-05-10'),
('theme','Dinheiro, medidas e tempo','M-01-10 M-02-06 M-02-07 M-02-08 M-03-07 M-03-08 M-04-05 M-04-06 M-05-02 M-05-04 M-05-05'),
('theme','Gráficos, tabelas e chance','M-01-09 M-02-10 M-04-08 M-04-09 M-05-07'),
('theme','Padrões e sequências','M-01-07 PP-M-20'),
-- Língua Portuguesa
('theme','Nome próprio','LP-01-01 PP-LP-01 PP-LP-02 PP-LP-03 PP-LP-19'),
('theme','Letras, sílabas e sons','LP-01-04 LP-01-06 LP-02-06'),
('theme','Rimas e poemas','LP-01-03 LP-01-05 PP-LP-09 LP-02-03 LP-02-07 LP-04-03'),
('theme','Palavras e vocabulário','LP-01-02 LP-01-08 LP-01-09 PP-LP-10 LP-03-07 LP-03-10 LP-05-06'),
('theme','Listas, bilhetes e placas','LP-01-07 PP-LP-04 PP-LP-05 PP-LP-06 PP-LP-07 PP-LP-08 PP-LP-11 PP-LP-12 PP-LP-13 PP-LP-17 PP-LP-18'),
('theme','Leitura e interpretação','LP-01-10 PP-LP-14 LP-02-01 LP-02-02 LP-02-04 LP-02-10 LP-03-01 LP-03-02 LP-03-03 LP-03-05 LP-04-01 LP-04-02 LP-04-04 LP-04-09 LP-05-01 LP-05-02 LP-05-03 LP-05-10'),
('theme','Produção de texto','PP-LP-15 PP-LP-16 PP-LP-20 LP-02-05 LP-03-04 LP-03-06 LP-04-05 LP-05-04 LP-05-05 LP-05-07 LP-05-09'),
('theme','Gramática e ortografia','LP-02-08 LP-02-09 LP-03-08 LP-03-09 LP-04-06 LP-04-07 LP-04-08 LP-04-10 LP-05-08'),
-- Arte
('theme','Desenho, pintura e cores','A-01-01 A-01-02 A-01-03 A-01-08 A-01-10 PP-A-01 PP-A-02 PP-A-03 PP-A-04 PP-A-06 PP-A-07 PP-A-08 PP-A-11 A-02-01 A-02-02 A-02-05 A-02-08 A-03-02 A-03-03 A-03-06 A-03-08 A-03-09 A-04-02 A-05-07'),
('theme','Colagem, escultura e construção','A-01-07 PP-A-05 PP-A-10 A-02-09 A-04-08 A-05-06 A-05-10'),
('theme','Música e sons','A-01-05 A-01-06 PP-A-17 PP-A-18 A-02-03 A-02-04 A-03-01 A-03-05 A-03-10 A-04-04 A-04-06 A-05-05 A-05-09'),
('theme','Teatro e personagens','PP-A-13 PP-A-19 A-02-06 A-03-04 A-03-07 A-04-05 A-04-09 A-05-08'),
('theme','Dança e corpo','A-01-04 PP-A-12 PP-A-14 PP-A-15 PP-A-16 A-02-07 A-04-03 A-05-03 A-05-04'),
('theme','Conhecer obras e artistas','A-01-09 PP-A-09 PP-A-20 A-02-10 A-04-01 A-04-07 A-04-10 A-05-01 A-05-02'),
-- Ciências
('theme','Materiais e misturas','C-01-01 PP-C-01 PP-C-02 PP-C-03 PP-C-04 PP-C-05 PP-C-07 PP-C-08 C-02-01 C-02-05 C-03-01 C-03-02 C-03-08 C-03-10 C-04-08'),
('theme','Luz, som e energia','C-01-02 PP-C-11 PP-C-12 PP-C-13 C-03-03 C-03-04 C-05-01 C-05-02'),
('theme','Dia, noite e céu','C-01-03 PP-C-10 PP-C-14 PP-C-15 C-02-07 C-04-01 C-04-07 C-05-03'),
('theme','Corpo e saúde','C-01-04 C-01-07 C-01-10 PP-C-16 PP-C-17 PP-C-18 C-02-03 C-03-07 C-04-04 C-04-05 C-05-05 C-05-06 C-05-09'),
('theme','Animais, plantas e seres vivos','C-01-05 C-01-06 C-01-09 PP-C-19 PP-C-20 C-02-02 C-02-04 C-02-08 C-02-09 C-03-05 C-03-06 C-04-02 C-04-03 C-04-06 C-04-09'),
('theme','Água, clima e ambiente','C-01-08 PP-C-06 PP-C-09 C-02-06 C-02-10 C-03-09 C-04-10 C-05-04 C-05-07 C-05-08 C-05-10'),
-- História
('theme','Como os brinquedos são feitos','H-01-03 H-01-04 H-01-07 H-01-10 PP-H-02 PP-H-03 PP-H-04 PP-H-05 PP-H-20'),
('theme','Brinquedos de ontem e de hoje','H-01-02 H-01-05 PP-H-06 PP-H-08 PP-H-09 PP-H-10 PP-H-11 PP-H-12'),
('theme','Brincar junto','H-01-01 H-01-06 H-01-09 PP-H-01 PP-H-07 PP-H-15 PP-H-16 PP-H-17 PP-H-18 PP-H-19'),
('theme','Brinquedos de muitos lugares','H-01-08 PP-H-13 PP-H-14'),
('theme','Minha história e minha família','H-02-01 H-02-04 H-02-06'),
('theme','Ontem e hoje','H-02-02 H-02-03 H-02-07 H-03-04 H-03-07'),
('theme','Memória e documentos','H-02-05 H-02-10 H-03-01 H-03-02 H-03-06 H-03-10'),
('theme','Dia a dia da turma','H-02-08 H-02-09'),
('theme','Festas da comunidade','H-03-03 H-03-08'),
('theme','Bairro e comunidade','H-03-05 H-03-09'),
('theme','Rios de São Paulo','H-04-01 H-04-02 H-04-03 H-04-05 H-04-08'),
('theme','Rios do Brasil e do mundo','H-04-06 H-04-07 H-04-10'),
('theme','Água, povos e direitos','H-04-04 H-04-09'),
('theme','Cidades no tempo','H-05-01 H-05-02 H-05-04 H-05-07 H-05-08 H-05-10'),
('theme','Povos e culturas','H-05-03 H-05-05 H-05-06 H-05-09'),
-- Geografia
('theme','A escola e a convivência','G-01-01 G-01-05 G-01-06 G-01-10 PP-G-01 PP-G-02 PP-G-03 PP-G-04'),
('theme','Mapas e localização','G-01-02 G-01-03 G-01-04 PP-G-11 PP-G-12 PP-G-13 PP-G-14 PP-G-15 PP-G-16 PP-G-17 PP-G-18 PP-G-20 G-02-01 G-02-02 G-02-03 G-02-05 G-02-08 G-02-10 G-03-02 G-03-05 G-03-09 G-03-10 G-04-01 G-04-04 G-04-06 G-04-07 G-04-09 G-05-01 G-05-02 G-05-05 G-05-06'),
('theme','Casas e ruas','PP-G-05 PP-G-06 PP-G-07 PP-G-08 PP-G-19'),
('theme','Paisagem, tempo e natureza','G-01-07 G-01-08 G-02-04 G-02-06 G-03-01 G-03-07 G-03-08 G-05-09'),
('theme','Transportes e trajetos','G-01-09 PP-G-09 PP-G-10 G-04-08 G-05-03'),
('theme','Bairro e cidade','G-02-07 G-02-09 G-03-06 G-04-02 G-04-10 G-05-04 G-05-07 G-05-08 G-05-10'),
('theme','Campo e cidade','G-03-03 G-03-04'),
('theme','Povos e territórios','G-04-03 G-04-05'),
-- Educação Física
('theme','Jogos e brincadeiras','EF-01-01 EF-01-02 PP-EF-01 PP-EF-02 PP-EF-03 PP-EF-04 PP-EF-05 PP-EF-06 PP-EF-07 PP-EF-08 PP-EF-09 PP-EF-15 EF-02-01 EF-02-03 EF-02-07 EF-02-09 EF-02-10 EF-03-01 EF-03-03 EF-03-08 EF-03-10 EF-04-03 EF-04-09 EF-05-05'),
('theme','Esportes e alvos','EF-01-03 PP-EF-10 PP-EF-11 PP-EF-14 EF-03-02 EF-03-07 EF-04-01 EF-04-02 EF-04-04 EF-04-08 EF-04-10 EF-05-01 EF-05-06 EF-05-09 EF-05-10'),
('theme','Danças','EF-01-05 EF-01-06 EF-02-04 EF-03-04 EF-04-05 EF-05-03'),
('theme','Ginástica e equilíbrio','EF-01-04 PP-EF-16 PP-EF-17 PP-EF-18 PP-EF-19 PP-EF-20 EF-02-02 EF-03-06 EF-04-06 EF-05-07'),
('theme','Lutas e jogos de oposição','EF-01-07 EF-01-08 EF-02-05 EF-03-05 EF-05-08'),
('theme','Percursos e aventura','EF-01-09 EF-01-10 EF-02-06 EF-04-07 EF-05-04'),
('theme','Corpo, saúde e combinados','PP-EF-12 PP-EF-13 EF-02-08 EF-03-09 EF-05-02'),
-- Língua Inglesa
('theme','Cumprimentos e nomes','LI-01-01 PP-LI-01 PP-LI-02 PP-LI-03 PP-LI-04 PP-LI-05 PP-LI-06 PP-LI-07 LI-02-01 LI-03-08'),
('theme','Cores e números','LI-01-06 LI-02-02 LI-02-03 LI-03-05 LI-03-07'),
('theme','Animais e natureza','LI-01-03 LI-01-04 LI-02-04 LI-03-01 LI-03-06 LI-03-09'),
('theme','Corpo e sentimentos','LI-01-02 PP-LI-14 PP-LI-15 PP-LI-16 PP-LI-17 LI-02-09 LI-02-10 LI-03-10 LI-04-06'),
('theme','Comidas e gostos','LI-01-05 LI-01-09 LI-01-10 LI-02-05 LI-04-05'),
('theme','Família e casa','LI-01-08 PP-LI-08 PP-LI-09 PP-LI-10 LI-02-06 LI-04-01'),
('theme','Rotina, horas e escola','LI-01-07 PP-LI-11 PP-LI-12 LI-02-07 LI-02-08 LI-04-03 LI-04-07 LI-04-09 LI-05-01 LI-05-02 LI-05-03 LI-05-05 LI-05-07 LI-05-08 LI-05-10'),
('theme','Histórias, músicas e diálogos','PP-LI-13 PP-LI-18 PP-LI-19 PP-LI-20 LI-04-08 LI-04-10'),
('theme','Lugares e transportes','LI-03-02 LI-03-03 LI-04-02 LI-04-04 LI-05-09'),
('theme','Tempo e roupas','LI-03-04'),
('theme','Jogos e pesquisas','LI-05-04 LI-05-06'),
-- Tecnologias para Aprendizagem
('theme','Robôs e passo a passo','TPA-01-03 TPA-01-04 TPA-01-05 TPA-01-06 PP-TPA-05 PP-TPA-06 PP-TPA-07 PP-TPA-08 PP-TPA-09 PP-TPA-10 TPA-02-01 TPA-02-02 TPA-02-03 TPA-02-04 TPA-02-05 TPA-03-01 TPA-03-02 TPA-03-03 TPA-03-04 TPA-04-01 TPA-04-02 TPA-04-03 TPA-04-04 TPA-04-05 TPA-05-01 TPA-05-02 TPA-05-10'),
('theme','Aparelhos e mensagens','TPA-01-01 TPA-01-02 TPA-01-07 PP-TPA-01 PP-TPA-02 PP-TPA-03 PP-TPA-04 TPA-02-10 TPA-04-06 TPA-04-09'),
('theme','Segurança na internet','TPA-01-08 PP-TPA-17 PP-TPA-18 TPA-02-06 TPA-02-07 TPA-03-07 TPA-04-08 TPA-05-04 TPA-05-08'),
('theme','Criar histórias e vídeos','TPA-01-10 PP-TPA-11 PP-TPA-12 PP-TPA-13 PP-TPA-14 PP-TPA-19 TPA-02-08 TPA-03-10 TPA-04-10 TPA-05-06'),
('theme','Pesquisar e conferir','PP-TPA-15 PP-TPA-16 TPA-03-06 TPA-03-08 TPA-05-03 TPA-05-09'),
('theme','Dados e organização','TPA-03-05 TPA-03-09 TPA-05-07'),
('theme','Autoria e respeito','TPA-01-09 PP-TPA-20 TPA-02-09 TPA-04-07 TPA-05-05'),
-- Tipos (só quando o próprio título ou a descrição da folha dizem)
('category','caca-palavras','LP-03-10'),
('category','bingo','LI-02-04'),
('category','recorte-cole','A-02-09 C-01-05 C-04-02 EF-01-06 EF-02-04 LI-01-07 LI-01-10 LI-02-07 TPA-01-03 TPA-01-06'),
('category','ligar','C-01-04 C-01-09 C-02-04 C-02-05 C-02-10 C-03-04 C-03-05 C-04-09 G-01-05 G-02-09 G-03-09 G-05-10 H-01-03 H-01-08 H-02-03 LP-01-04 LP-01-09 LP-02-07 LP-03-07 M-03-09 EF-05-02 TPA-03-09'),
('category','experimento','C-02-01 C-02-02 C-03-01 C-03-02 C-03-03 C-04-04 C-04-07 C-04-08 C-04-10 C-05-06 C-05-10 PP-C-02 PP-C-04 PP-C-05 PP-C-12 PP-C-13'),
('category','ordenar','C-01-07 C-02-06 C-02-08 C-04-01 C-04-05 C-05-04 G-03-04 G-03-07 G-05-08 H-01-07 H-02-09 H-03-03 H-03-04 H-03-07 H-04-02 H-05-02 LP-01-08 LP-01-10 LP-02-10 LP-03-03 M-03-02 TPA-02-05 TPA-03-04 TPA-04-09 EF-02-06 LI-05-04'),
('category','quadrinhos','LP-03-06 LP-05-09 LI-04-08 TPA-01-10 TPA-02-08'),
-- Datas
('holiday','festa-junina','EF-03-04 H-03-08'),
('holiday','povos-indigenas','G-04-05 H-05-06'),
('holiday','consciencia-negra','H-05-05 A-04-03 EF-03-05'),
('holiday','carnaval','EF-04-05'),
('holiday','aniversario-sao-paulo','H-05-01 G-04-03');

create temp table _org_cod on commit drop as
  select o.campo, o.valor, c.cod from _org o, lateral unnest(string_to_array(o.codigos, ' ')) c(cod);
do $$
declare dup text;
begin
  select string_agg(distinct cod, ' ') into dup from (select cod from _org_cod group by campo, cod having count(*) > 1) x;
  if dup is not null then raise exception 'código repetido na organização: %', dup; end if;
end $$;

with alvo as (select id, regexp_replace(public.activity_key(code, id), '^(PP-[A-Z]+)-01-02-B-(\d\d)-V1$', '\1-\2') as cod from public.materials where code is not null)
update public.materials m set
  theme = coalesce(m.theme, (select valor from _org_cod c where c.campo = 'theme' and c.cod = alvo.cod)),
  category = coalesce(m.category, (select valor from _org_cod c where c.campo = 'category' and c.cod = alvo.cod)),
  holiday = coalesce(m.holiday, (select valor from _org_cod c where c.campo = 'holiday' and c.cod = alvo.cod))
from alvo where alvo.id = m.id and exists (select 1 from _org_cod c where c.cod = alvo.cod);

-- ===== 4. Painel: professores e atividades =====
-- "atividades" = folhas diferentes no período; letra comum/maiúscula, cor e P&B da mesma folha contam uma vez
create or replace function public.admin_activity_report(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_from timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 3650));
begin
  if not public.is_staff() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  return (
    with d as (
      select d.user_id, d.created_at, public.activity_key(m.code, m.id) as k, m.id as material_id, m.title, m.subject_id, m.grade_id
        from public.downloads d join public.materials m on m.id = d.material_id join public.profiles p on p.id = d.user_id and p.role = 'teacher'),
    per as (select user_id, k, min(subject_id::text)::uuid as subject_id, min(grade_id::text)::uuid as grade_id, min(title) as title from d where created_at >= v_from group by 1, 2),
    tot as (select user_id, count(distinct k) as total, count(*) as files, max(created_at) as last_at,
              count(distinct k) filter (where created_at >= date_trunc('week', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') as week,
              count(distinct k) filter (where created_at >= public.sp_month_start()) as month from d group by 1),
    top as (select distinct on (user_id) user_id, subject_id, count(distinct k) as n from d group by 1, 2 order by 1, 3 desc, 2)
    select jsonb_build_object(
      'teachers', coalesce((select jsonb_agg(to_jsonb(x) order by x.month desc, x.total desc, x.name) from (
          select p.id, p.full_name as name, p.license_code, p.suspended_at is not null as suspended,
            (select string_agg(g.name, ', ' order by g.position) from public.teacher_grades tg join public.grades g on g.id = tg.grade_id where tg.user_id = p.id and tg.active) as grades,
            coalesce(t.week, 0) as week, coalesce(t.month, 0) as month, coalesce(t.total, 0) as total, t.last_at,
            s.name as top_subject, top.n as top_n, public.download_limit(p.id) as "limit", public.downloads_used(p.id) as used
          from public.profiles p left join tot t on t.user_id = p.id left join top on top.user_id = p.id left join public.subjects s on s.id = top.subject_id
          where p.role = 'teacher') x), '[]'),
      'subjects', coalesce((select jsonb_agg(to_jsonb(x) order by x.n desc, x.name) from (select s.name, count(*) as n from per join public.subjects s on s.id = per.subject_id group by 1) x), '[]'),
      'grades', coalesce((select jsonb_agg(to_jsonb(x) order by x.position) from (select g.name, g.position, count(*) as n from per join public.grades g on g.id = per.grade_id group by 1, 2) x), '[]'),
      'top', coalesce((select jsonb_agg(to_jsonb(x)) from (select k, min(title) as title, count(*) as n from per group by 1 order by 3 desc, 2 limit 10) x), '[]'),
      'activities', (select count(*) from per), 'active_teachers', (select count(distinct user_id) from per)));
end $$;

create or replace function public.admin_teacher_activity(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  return (
    with d as (
      select d.created_at, d.created_at at time zone 'America/Sao_Paulo' as t, d.file_role, public.activity_key(m.code, m.id) as k, m.title, m.theme, m.subject_id
        from public.downloads d join public.materials m on m.id = d.material_id where d.user_id = p_user),
    today as (select (now() at time zone 'America/Sao_Paulo') as t)
    select jsonb_build_object(
      'limit', public.download_limit(p_user), 'used', public.downloads_used(p_user),
      'custom', exists (select 1 from public.teacher_limits where user_id = p_user),
      'total', (select count(distinct k) from d), 'files', (select count(*) from d),
      'weeks', (select jsonb_agg(jsonb_build_object('from', w::date, 'n', (select count(distinct k) from d where d.t >= w and d.t < w + interval '7 days')) order by w)
                  from today, generate_series(date_trunc('week', today.t) - interval '11 weeks', date_trunc('week', today.t), interval '1 week') w),
      'months', (select jsonb_agg(jsonb_build_object('from', w::date, 'n', (select count(distinct k) from d where d.t >= w and d.t < w + interval '1 month')) order by w)
                  from today, generate_series(date_trunc('month', today.t) - interval '11 months', date_trunc('month', today.t), interval '1 month') w),
      'subjects', coalesce((select jsonb_agg(to_jsonb(x) order by x.n desc, x.name) from (select s.name, count(distinct k) as n from d join public.subjects s on s.id = d.subject_id group by 1) x), '[]'),
      'themes', coalesce((select jsonb_agg(to_jsonb(x)) from (select theme as name, count(distinct k) as n from d where theme is not null group by 1 order by 2 desc, 1 limit 5) x), '[]'),
      'versions', coalesce((select jsonb_agg(to_jsonb(x) order by x.n desc) from (select file_role as name, count(*) as n from d group by 1) x), '[]')));
end $$;
revoke execute on function public.admin_activity_report(int), public.admin_teacher_activity(uuid) from public, anon;
grant execute on function public.admin_activity_report(int), public.admin_teacher_activity(uuid) to authenticated;

-- ===== 5. Prévias com marca d'água =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('material-previews', 'material-previews', true, 5242880, array['image/webp','image/jpeg'])
on conflict (id) do nothing;
create policy previews_staff_insert on storage.objects for insert to authenticated with check (bucket_id = 'material-previews' and public.is_staff());
create policy previews_staff_update on storage.objects for update to authenticated using (bucket_id = 'material-previews' and public.is_staff()) with check (bucket_id = 'material-previews' and public.is_staff());
create policy previews_staff_read on storage.objects for select to authenticated using (bucket_id in ('material-previews','material-covers') and public.is_staff());
create policy previews_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'material-previews' and public.is_admin());

-- última etapa das prévias (botão em Admin › Configurações): só fecha as imagens sem marca quando nenhuma folha depende delas
create or replace function public.close_clean_covers() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Acesso negado.' using errcode = '42501'; end if;
  select count(*) into n from public.materials where cover_url like '%/material-covers/%';
  if n > 0 then return n; end if;
  update public.materials set cover_url = replace(cover_url, '/previews/', '/previews/marca/') where cover_url like '/previews/%' and cover_url not like '/previews/marca/%';
  update storage.buckets set public = false where id = 'material-covers';
  return 0;
end $$;
revoke execute on function public.close_clean_covers() from public, anon;
grant execute on function public.close_clean_covers() to authenticated;

-- os Termos passam a explicar o limite: quem se cadastrar daqui em diante aceita a versão nova; aceites antigos ficam como estão
update public.legal_documents set is_current = false where doc_type = 'terms' and version <> '2027-01-v1' and is_current;
insert into public.legal_documents (doc_type, version, is_current) values ('terms', '2027-01-v1', true) on conflict do nothing;
