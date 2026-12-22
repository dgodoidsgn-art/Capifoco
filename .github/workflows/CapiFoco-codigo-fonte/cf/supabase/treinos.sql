-- CapiFoco · musculação e corrida nos relógios (Galaxy Watch e Garmin)
-- As fichas e os treinos de corrida são montados no site/celular (coleções app/workouts e app/runplans);
-- os relógios leem por fit_get e gravam o que foi feito por fit_log (app/liftlog e app/runlog).
-- Rode uma vez no SQL Editor. Pode rodar de novo sem problema.

-- resposta compacta (o Garmin tem pouca memória):
--  w: [ {id, n, ex: [[nome, séries, reps, kg, descanso_s], ...]} ]
--  r: [ {id, n, w(aquecer min), k(repetições), on(s), off(s), c(soltar min)} ]
--  last: { nome_do_exercicio: última carga usada }
create or replace function public.fit_get(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid; w jsonb; r jsonb; last jsonb;
begin
  u := _g_uid(p_token);
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'n', coalesce(data->>'name','Treino'),
           'ex', (select coalesce(jsonb_agg(jsonb_build_array(
                     left(coalesce(e->>'n',''), 40),
                     coalesce((e->>'sets')::int, 3), coalesce((e->>'reps')::int, 10),
                     coalesce((e->>'kg')::numeric, 0), coalesce((e->>'rest')::int, 90)) order by o), '[]'::jsonb)
                  from jsonb_array_elements(coalesce(data->'ex','[]'::jsonb)) with ordinality as x(e, o)))
         order by coalesce((data->>'order')::numeric, 0), data->>'name'), '[]'::jsonb)
    into w from docs where user_id = u and coll = 'app/workouts';
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'n', coalesce(data->>'name','Corrida'),
           'w', coalesce((data->>'warm')::int,0), 'k', coalesce((data->>'n')::int,0),
           'on', coalesce((data->>'on')::int,0), 'off', coalesce((data->>'off')::int,0), 'c', coalesce((data->>'cool')::int,0))
         order by data->>'name'), '[]'::jsonb)
    into r from docs where user_id = u and coll = 'app/runplans';
  -- última carga de cada exercício (para o relógio sugerir)
  select coalesce(jsonb_object_agg(n, kg), '{}'::jsonb) into last from (
    select distinct on (s->>'n') s->>'n' as n, (s->>'kg')::numeric as kg
      from docs, jsonb_array_elements(coalesce(data->'sets','[]'::jsonb)) s
     where user_id = u and coll = 'app/liftlog' and (s->>'kg') is not null
     order by s->>'n', (data->>'at')::bigint desc) q;
  return jsonb_build_object('ok', true, 'w', w, 'r', r, 'last', last);
end $$;

-- grava um treino feito no relógio: p_kind = 'lift' (musculação) ou 'run' (corrida)
create or replace function public.fit_log(p_token text, p_kind text, p_id text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid; c text;
begin
  if p_kind not in ('lift','run') or p_id !~ '^[A-Za-z0-9_-]{4,40}$' or jsonb_typeof(p_data) <> 'object' then
    raise exception 'dados_invalidos';
  end if;
  if octet_length(p_data::text) > 60000 then raise exception 'grande_demais'; end if;
  u := _g_uid(p_token);
  c := case p_kind when 'lift' then 'app/liftlog' else 'app/runlog' end;
  perform _g_put(u, c, p_id, p_data || jsonb_build_object('saved', _g_now()));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.fit_get(text) from public;
revoke all on function public.fit_log(text, text, text, jsonb) from public;
grant execute on function public.fit_get(text) to anon, authenticated;
grant execute on function public.fit_log(text, text, text, jsonb) to anon, authenticated;
