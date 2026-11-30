-- Capa/pré-visualização (imagem pública da 1ª página, baixa resolução — nunca o PDF)
alter table public.materials add column if not exists cover_url text;
update public.materials set cover_url = '/previews/' || slug || '.webp' where is_demo and cover_url is null;
