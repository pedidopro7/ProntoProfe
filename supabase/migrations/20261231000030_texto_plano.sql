-- O plano prometia "Avaliações e jogos", mas o acervo ainda não tem avaliações nem jogos próprios (só demonstrativos).
-- Troca apenas esse item, só se o texto ainda for o original. Preço, limites e assinaturas não mudam.
update public.plans
set features = replace(features::text, '"Avaliações e jogos"', '"Guia do professor e versão para colorir na maioria das folhas"')::jsonb
where slug = 'mensal-1-ano' and features::text like '%"Avaliações e jogos"%';
