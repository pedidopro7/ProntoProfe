-- Plano OCULTO de teste interno (R$ 1,00) para validar o Mercado Pago em produção sem liberar os planos públicos.
-- Acesso: /app/assinatura?plano=teste-1-real. Remover/desativar após a validação.
insert into public.plans (slug, name, description, interval, price_cents, max_grades, is_active, is_public, sort_order, features)
values ('teste-1-real', 'Teste interno (R$ 1,00)', 'Plano oculto para validar pagamentos reais. Não divulgar.', 'monthly', 100, 2, true, false, 99,
        '["Uso interno de homologação"]')
on conflict (slug) do update set price_cents = 100, is_active = true, is_public = false;
update public.app_settings set value = value || '{"test_plans":["teste-1-real"]}'::jsonb where key = 'billing';
