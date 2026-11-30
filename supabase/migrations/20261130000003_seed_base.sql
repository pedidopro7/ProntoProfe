-- ProntoProfe — dados base (idempotente)
insert into public.app_settings (key, value, description) values
 ('billing', '{"grace_days":3,"provider":"asaas","charge_real_payments":false}', 'Carência de inadimplência e gateway'),
 ('catalog', '{"show_previous_months":true}', 'Disponibilidade de materiais de meses anteriores'),
 ('grade_change', '{"free_window_months":[1,2],"max_requests_per_year":3}', 'Regras de alteração de série'),
 ('downloads', '{"per_hour":40,"per_day":150,"distinct_materials_alert_per_day":80,"devices_alert_30d":6}', 'Limites e alertas de download'),
 ('watermark', '{"show_name":"abbreviated"}', 'Identificação no PDF: full | abbreviated | none')
on conflict (key) do nothing;

insert into public.networks (slug, name, short_name, state, is_commercially_available)
values ('sme-sp', 'Rede Municipal de Ensino de São Paulo', 'Prefeitura de São Paulo', 'SP', true)
on conflict (slug) do nothing;

insert into public.grades (network_id, code, name, position)
select n.id, g.code, g.name, g.pos from public.networks n,
 (values ('EF1-1','1º ano',1),('EF1-2','2º ano',2),('EF1-3','3º ano',3),('EF1-4','4º ano',4),('EF1-5','5º ano',5)) g(code,name,pos)
where n.slug = 'sme-sp'
on conflict (network_id, code) do nothing;

insert into public.subjects (slug, name, color, icon) values
 ('lingua-portuguesa','Língua Portuguesa','#0B2D5B','book-open'),
 ('matematica','Matemática','#FF7A00','calculator'),
 ('ciencias','Ciências','#2E7D5B','flask'),
 ('historia','História','#8A5A2B','landmark'),
 ('geografia','Geografia','#1F6F8B','globe'),
 ('arte','Arte','#B23A6F','palette'),
 ('educacao-fisica','Educação Física','#C2410C','activity'),
 ('lingua-inglesa','Língua Inglesa','#4B4FA8','languages')
on conflict (slug) do nothing;

-- Grade de componentes: marcada como NÃO confirmada até verificação documental
insert into public.grade_subjects (grade_id, subject_id, confirmed_by_official_doc)
select g.id, s.id, false from public.grades g cross join public.subjects s
join public.networks n on n.id = g.network_id where n.slug = 'sme-sp'
on conflict do nothing;

insert into public.curriculum_documents (network_id, title, publisher, source_url, notes)
select n.id, 'Currículo da Cidade — Ensino Fundamental', 'Secretaria Municipal de Educação de São Paulo (SME-SP)',
  'https://educacao.sme.prefeitura.sp.gov.br/',
  'Referência oficial. Versões, componentes e objetivos de aprendizagem devem ser cadastrados somente após conferência no documento oficial. Nenhum código foi pré-cadastrado.'
from public.networks n where n.slug = 'sme-sp'
and not exists (select 1 from public.curriculum_documents d where d.network_id = n.id);

insert into public.curriculum_versions (document_id, version_label, is_current)
select d.id, 'Versão vigente — pendente de conferência', true from public.curriculum_documents d
where not exists (select 1 from public.curriculum_versions v where v.document_id = d.id);

-- Planos (valores administráveis — não fixados no código)
insert into public.plans (slug, name, description, interval, price_cents, max_grades, sort_order, features) values
 ('mensal-1-ano','Professor','Para quem leciona em um ano escolar.','monthly',3990,1,1,
   '["Todas as disciplinas do seu ano","Atividades novas todo mês","Avaliações e jogos","Planejador, relatórios e calendário"]'),
 ('mensal-acumulo','Acúmulo de cargo','Para quem leciona em dois anos escolares.','monthly',4990,2,2,
   '["Tudo do plano Professor","Acesso a dois anos escolares","Uma única conta individual"]')
on conflict (slug) do nothing;

insert into public.legal_documents (doc_type, version, is_current) values
 ('terms','2026-11-v1',true),('privacy','2026-11-v1',true),('subscription','2026-11-v1',true)
on conflict do nothing;

-- Datas comemorativas e feriados nacionais de data fixa (2027).
-- Calendário letivo da SME-SP NÃO cadastrado: aguarda publicação oficial.
insert into public.calendar_events (network_id, title, event_type, starts_on, theme_tags, verified)
select n.id, e.title, e.t, e.d::date, e.tags, true from public.networks n,
(values
 ('Confraternização Universal','holiday','2027-01-01','{}'::text[]),
 ('Aniversário da Cidade de São Paulo','holiday','2027-01-25','{sao-paulo,historia}'),
 ('Dia Mundial da Água','commemorative','2027-03-22','{agua,meio-ambiente,ciencias}'),
 ('Dia Nacional do Livro Infantil','commemorative','2027-04-18','{leitura,literatura}'),
 ('Dia dos Povos Indígenas','commemorative','2027-04-19','{povos-indigenas,historia,diversidade}'),
 ('Tiradentes','holiday','2027-04-21','{historia}'),
 ('Dia do Trabalho','holiday','2027-05-01','{}'),
 ('Dia Mundial do Meio Ambiente','commemorative','2027-06-05','{meio-ambiente,ciencias,sustentabilidade}'),
 ('Revolução Constitucionalista (feriado estadual SP)','holiday','2027-07-09','{historia,sao-paulo}'),
 ('Dia do Folclore','commemorative','2027-08-22','{folclore,cultura}'),
 ('Independência do Brasil','holiday','2027-09-07','{historia,patria}'),
 ('Dia da Árvore','commemorative','2027-09-21','{meio-ambiente,ciencias}'),
 ('Dia das Crianças / Nossa Senhora Aparecida','holiday','2027-10-12','{infancia}'),
 ('Dia do Professor','commemorative','2027-10-15','{professor}'),
 ('Finados','holiday','2027-11-02','{}'),
 ('Proclamação da República','holiday','2027-11-15','{historia}'),
 ('Dia Nacional de Zumbi e da Consciência Negra','holiday','2027-11-20','{consciencia-negra,historia,diversidade}'),
 ('Natal','holiday','2027-12-25','{}')
) e(title,t,d,tags)
where n.slug = 'sme-sp'
and not exists (select 1 from public.calendar_events c where c.title = e.title and c.starts_on = e.d::date);
