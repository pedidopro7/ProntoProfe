-- setting() é usada apenas por funções SECURITY DEFINER (executam como dono). Clientes não devem ler configurações.
revoke execute on function public.setting(text) from public, anon, authenticated;
grant execute on function public.setting(text) to service_role;
