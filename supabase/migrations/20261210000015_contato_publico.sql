-- 015: canais públicos de contato configuráveis no Admin → Configurações (sem dado inventado no código)
insert into public.app_settings (key, value, description)
values ('contact', '{"email": null, "whatsapp": null}'::jsonb,
  'Canais públicos exibidos em /contato. email: endereço de atendimento; whatsapp: número com DDI, só dígitos (ex.: 5511999999999). null = não exibir.')
on conflict (key) do nothing;
