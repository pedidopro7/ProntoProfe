-- Materiais DEMONSTRATIVOS (is_demo = true) para testar os fluxos.
-- Arquivos versionados no repositório em content/demo (bucket lógico "bundled").
-- Não são conteúdos curriculares validados: nenhum objetivo de aprendizagem foi vinculado.
with n as (select id from public.networks where slug = 'sme-sp'),
g as (select code, id from public.grades where network_id = (select id from n)),
s as (select slug, id from public.subjects),
data(slug, kind, grade, subject, title, description, theme, category, month, pages, minutes, difficulty, answer, bw, free, instructions) as (values
 ('demo-dezenas-e-unidades','activity','EF1-2','matematica','Dezenas e unidades',
  'Atividade de composição e decomposição de números até 99, com representação por barrinhas, antecessor/sucessor e problema contextualizado.',
  'Sistema de numeração', null, 11, 2, 50, 2, false, true, false,
  'Retome o agrupamento de 10 em 10 com material concreto antes de aplicar. A questão 2 pode ser feita em duplas.'),
 ('demo-fabula-formiga-vento','activity','EF1-2','lingua-portuguesa','Leitura: A formiga e o vento',
  'Fábula original com questões de localização de informação, compreensão e reconhecimento da moral, além de registro por desenho.',
  'Fábulas', null, 11, 2, 50, 2, false, false, false,
  'Faça a leitura compartilhada em voz alta antes da leitura individual. Converse sobre o significado da moral.'),
 ('demo-caca-palavras-animais','game','EF1-1','lingua-portuguesa','Caça-palavras: animais',
  'Caça-palavras com nomes de animais em letras de forma, apoiando a leitura de palavras.',
  'Animais', 'caca-palavras', 11, 1, 20, 1, false, false, true,
  'Leia a lista de palavras com a turma antes de iniciar. Incentive a busca pela letra inicial.'),
 ('demo-diagnostica-matematica-3','assessment','EF1-3','matematica','Avaliação diagnóstica de Matemática',
  'Seis questões sobre escrita numérica, adição e subtração, comparação, sequência e sistema monetário. Acompanha gabarito.',
  'Diagnóstico', 'diagnostica', 11, 1, 40, 2, true, false, false,
  'Aplique individualmente. Use o gabarito para mapear necessidades da turma.'),
 ('demo-meio-ambiente-4','activity','EF1-4','ciencias','Cuidando do meio ambiente',
  'Classificação de atitudes, proposta de solução para um problema do bairro e criação de cartaz.',
  'Meio ambiente', null, 11, 1, 50, 1, false, false, true,
  'Relacione com o Dia Mundial do Meio Ambiente (5 de junho) ou projetos da escola.')
)
insert into public.materials (kind, network_id, grade_id, subject_id, title, slug, description, theme, category, reference_month, school_year,
  page_count, estimated_minutes, difficulty, has_answer_key, has_bw_version, is_free_sample, is_demo, instructions, status, published_at)
select d.kind::public.material_kind, (select id from n), g.id, s.id, d.title, d.slug, d.description, d.theme, d.category, d.month, 2026,
  d.pages, d.minutes, d.difficulty, d.answer, d.bw, d.free, true, d.instructions, 'published', now()
from data d join g on g.code = d.grade join s on s.slug = d.subject
on conflict (network_id, slug) do nothing;

insert into public.material_files (material_id, file_role, storage_bucket, storage_path, version)
select m.id, f.role, 'bundled', f.path, 1
from (values
 ('demo-dezenas-e-unidades','main','demo/matematica-dezenas-unidades.pdf'),
 ('demo-dezenas-e-unidades','main_bw','demo/matematica-dezenas-unidades-pb.pdf'),
 ('demo-fabula-formiga-vento','main','demo/lp-fabula-formiga-vento.pdf'),
 ('demo-caca-palavras-animais','main','demo/jogo-caca-palavras-animais.pdf'),
 ('demo-diagnostica-matematica-3','main','demo/avaliacao-diagnostica-matematica-3ano.pdf'),
 ('demo-diagnostica-matematica-3','answer_key','demo/avaliacao-diagnostica-matematica-3ano-gabarito.pdf'),
 ('demo-meio-ambiente-4','main','demo/ciencias-meio-ambiente-4ano.pdf')
) f(slug, role, path)
join public.materials m on m.slug = f.slug
where not exists (select 1 from public.material_files x where x.material_id = m.id and x.file_role = f.role);

insert into public.material_status_history (material_id, to_status, note)
select id, 'published', 'Seed demonstrativo' from public.materials where is_demo
and not exists (select 1 from public.material_status_history h where h.material_id = materials.id);
