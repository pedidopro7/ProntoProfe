-- Autorização e registro de download centralizados no banco.
-- Retorna os dados necessários para o servidor personalizar o PDF.
create or replace function public.register_download(
  p_material uuid, p_file_role text, p_ip_hash text default null, p_user_agent text default null, p_device_hash text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  m public.materials;
  f public.material_files;
  p public.profiles;
  v_cfg jsonb := coalesce(public.setting('downloads'), '{}'::jsonb);
  v_code text;
  v_hour int; v_day int; v_distinct int; v_devices int;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  if v_uid is null then raise exception 'Não autenticado' using errcode = '42501'; end if;
  select * into p from public.profiles where id = v_uid;
  if p.suspended_at is not null then raise exception 'Conta suspensa. Fale com o atendimento.' using errcode = '42501'; end if;
  if p_file_role not in ('main','main_bw','answer_key') then raise exception 'Arquivo inválido.'; end if;

  select * into m from public.materials where id = p_material;
  if m.id is null or not (public.material_visible(m) or public.is_staff()) then
    raise exception 'Material não disponível para a sua conta.' using errcode = '42501';
  end if;
  if not m.is_free_sample and not public.is_staff() then
    if not public.has_grade(m.grade_id) then
      raise exception 'Este material não pertence ao seu ano escolar.' using errcode = '42501';
    end if;
    if not public.has_active_subscription() then
      raise exception 'ASSINATURA_NECESSARIA' using errcode = 'P0002';
    end if;
  end if;

  -- limites por hora/dia
  select count(*) into v_hour from public.downloads where user_id = v_uid and created_at > now() - interval '1 hour';
  select count(*) into v_day from public.downloads where user_id = v_uid and created_at > now() - interval '1 day';
  if v_hour >= coalesce((v_cfg->>'per_hour')::int, 40) or v_day >= coalesce((v_cfg->>'per_day')::int, 150) then
    insert into public.abuse_alerts (user_id, alert_type, details)
    select v_uid, 'download_rate_limit', jsonb_build_object('hour', v_hour, 'day', v_day)
    where not exists (select 1 from public.abuse_alerts where user_id = v_uid and alert_type = 'download_rate_limit' and created_at > now() - interval '1 day');
    raise exception 'Você atingiu o limite temporário de downloads. Tente novamente mais tarde.' using errcode = 'P0003';
  end if;

  select * into f from public.material_files where material_id = p_material and file_role = p_file_role and is_current
   order by version desc limit 1;
  if f.id is null then raise exception 'Arquivo indisponível.'; end if;

  loop
    v_code := 'D-';
    for i in 1..8 loop
      v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
      if i = 4 then v_code := v_code || '-'; end if;
    end loop;
    exit when not exists (select 1 from public.downloads where code = v_code);
  end loop;

  insert into public.downloads (code, user_id, material_id, file_role, material_version, ip_hash, user_agent)
  values (v_code, v_uid, p_material, p_file_role, m.version, left(p_ip_hash, 64), left(p_user_agent, 300));

  if p_device_hash is not null then
    insert into public.user_devices (user_id, device_hash, ip_hash, label)
    values (v_uid, left(p_device_hash, 64), left(p_ip_hash, 64), left(p_user_agent, 120))
    on conflict (user_id, device_hash) do update set last_seen_at = now(), ip_hash = excluded.ip_hash;
    select count(*) into v_devices from public.user_devices where user_id = v_uid and last_seen_at > now() - interval '30 days';
    if v_devices >= coalesce((v_cfg->>'devices_alert_30d')::int, 6) then
      insert into public.abuse_alerts (user_id, alert_type, details)
      select v_uid, 'many_devices', jsonb_build_object('devices_30d', v_devices)
      where not exists (select 1 from public.abuse_alerts where user_id = v_uid and alert_type = 'many_devices' and created_at > now() - interval '7 days');
    end if;
  end if;

  select count(distinct material_id) into v_distinct from public.downloads where user_id = v_uid and created_at > now() - interval '1 day';
  if v_distinct >= coalesce((v_cfg->>'distinct_materials_alert_per_day')::int, 80) then
    insert into public.abuse_alerts (user_id, alert_type, details)
    select v_uid, 'bulk_downloads', jsonb_build_object('distinct_materials_24h', v_distinct)
    where not exists (select 1 from public.abuse_alerts where user_id = v_uid and alert_type = 'bulk_downloads' and created_at > now() - interval '1 day');
  end if;

  return jsonb_build_object(
    'code', v_code, 'license_code', p.license_code, 'full_name', p.full_name,
    'bucket', f.storage_bucket, 'path', f.storage_path, 'title', m.title, 'slug', m.slug, 'file_role', p_file_role,
    'watermark', coalesce(public.setting('watermark'), '{}'::jsonb)
  );
end $$;
revoke execute on function public.register_download(uuid, text, text, text, text) from public, anon;
grant execute on function public.register_download(uuid, text, text, text, text) to authenticated;
