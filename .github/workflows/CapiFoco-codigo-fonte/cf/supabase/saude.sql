-- CapiFoco · dados de saúde (Galaxy Watch, Garmin e celular)
-- Cada aparelho pareado manda o resumo do dia; tudo fica em docs, na coleção "app/health",
-- com um documento por dia (AAAA-MM-DD) e uma parte para cada fonte:
--   src.hc      → celular (Health Connect: Samsung Health + Garmin Connect + passos do próprio celular)
--   src.samsung → celular (Samsung Health: nota do sono, oxigênio e temperatura da pele)
--   src.garmin  → app do CapiFoco no Forerunner (Body Battery, estresse, passos, FC em repouso)
-- O site junta as fontes e mostra no Relatório.
-- Rode uma vez no SQL Editor. Pode rodar de novo sem problema.

create or replace function public.health_put(p_token text, p_day text, p_src text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid; d jsonb;
begin
  if p_day !~ '^\d{4}-\d{2}-\d{2}$' or p_src !~ '^[a-z_]{2,16}$' or jsonb_typeof(p_data) <> 'object' then
    raise exception 'dados_invalidos';
  end if;
  if octet_length(p_data::text) > 120000 then raise exception 'grande_demais'; end if;
  u := _g_uid(p_token);
  d := coalesce(_g_doc(u, 'app/health', p_day), '{}'::jsonb);
  d := jsonb_set(d, '{src}',
         coalesce(d -> 'src', '{}'::jsonb) || jsonb_build_object(p_src, p_data || jsonb_build_object('at', _g_now())),
         true);
  perform _g_put(u, 'app/health', p_day, d);
  return jsonb_build_object('ok', true);
end $$;

-- vários dias de uma vez (o celular manda os últimos 3 dias a cada sincronização)
create or replace function public.health_put_many(p_token text, p_src text, p_days jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text; n int := 0;
begin
  if jsonb_typeof(p_days) <> 'object' then raise exception 'dados_invalidos'; end if;
  for k in select jsonb_object_keys(p_days) loop
    perform health_put(p_token, k, p_src, p_days -> k);
    n := n + 1;
    exit when n >= 14;
  end loop;
  return jsonb_build_object('ok', true, 'n', n);
end $$;

revoke all on function public.health_put(text, text, text, jsonb) from public;
revoke all on function public.health_put_many(text, text, jsonb) from public;
grant execute on function public.health_put(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.health_put_many(text, text, jsonb) to anon, authenticated;
