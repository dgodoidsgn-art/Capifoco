-- CapiFoco no Garmin: funções compactas para o app do Forerunner.
-- O Garmin tem pouca memória e a internet passa pelo celular, então o servidor faz as contas
-- (iniciar, pausar, concluir pomodoro…) e devolve só o necessário.
-- Rode uma vez no SQL Editor. Pode rodar de novo sem problema.

-- ---------- utilitários ----------
create or replace function public._g_uid(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  select user_id into u from devices where token = p_token;
  if u is null then raise exception 'aparelho_desconectado'; end if;
  update devices set last_seen = now() where token = p_token;
  return u;
end $$;

create or replace function public._g_now() returns bigint
language sql volatile as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

-- data local (AAAA-MM-DD) de um instante em ms, com o fuso do relógio em segundos
create or replace function public._g_day(p_ms bigint, p_tz int) returns text
language sql immutable as $$
  select to_char((to_timestamp(p_ms / 1000.0) at time zone 'UTC') + make_interval(secs => p_tz), 'YYYY-MM-DD')
$$;

-- sábado no fuso do relógio: pausa longa de 2h depois do 2º foco, meta de 8 focos (400 min)
create or replace function public._g_sat(p_tz int) returns boolean
language sql stable as $$
  select extract(isodow from (now() at time zone 'UTC') + make_interval(secs => p_tz)) = 6
$$;
create or replace function public._g_satset(s jsonb, p_tz int) returns jsonb
language sql stable as $$
  select case when _g_sat(p_tz) then s || '{"long":120,"goal":400}'::jsonb else s end
$$;

-- número em base 36 (igual ao toString(36) do site)
create or replace function public._g_b36(p_n bigint) returns text
language plpgsql immutable as $$
declare s text := ''; d text := '0123456789abcdefghijklmnopqrstuvwxyz'; n bigint := p_n;
begin
  if n <= 0 then return '0'; end if;
  while n > 0 loop s := substr(d, (n % 36)::int + 1, 1) || s; n := n / 36; end loop;
  return s;
end $$;

create or replace function public._g_doc(u uuid, c text, i text) returns jsonb
language sql stable security definer set search_path = public as $$
  select data from docs where user_id = u and coll = c and id = i
$$;

create or replace function public._g_put(u uuid, c text, i text, d jsonb) returns void
language sql security definer set search_path = public as $$
  insert into docs(user_id, coll, id, data, updated_at) values (u, c, i, d, now())
  on conflict (user_id, coll, id) do update set data = excluded.data, updated_at = now()
$$;

-- mescla até 2 níveis (igual ao watch_put com p_merge)
create or replace function public._g_merge(u uuid, c text, i text, d jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare m jsonb; k text;
begin
  m := coalesce(_g_doc(u, c, i), '{}'::jsonb);
  for k in select jsonb_object_keys(d) loop
    if jsonb_typeof(m -> k) = 'object' and jsonb_typeof(d -> k) = 'object' then
      m := jsonb_set(m, array[k], (m -> k) || (d -> k));
    else
      m := jsonb_set(m, array[k], d -> k, true);
    end if;
  end loop;
  perform _g_put(u, c, i, m);
end $$;

create or replace function public._g_int(j jsonb, k text, def int) returns int
language sql immutable as $$
  select case when jsonb_typeof(j -> k) = 'number' then round((j ->> k)::numeric)::int else def end
$$;

create or replace function public._g_bool(j jsonb, k text, def boolean) returns boolean
language sql immutable as $$
  select case when jsonb_typeof(j -> k) = 'boolean' then (j ->> k)::boolean else def end
$$;

create or replace function public._g_big(j jsonb, k text) returns bigint
language sql immutable as $$
  select case when jsonb_typeof(j -> k) = 'number' then round((j ->> k)::numeric)::bigint else 0 end
$$;

-- duração do modo em ms, pelos ajustes
-- sábado (horário de Brasília)?
create or replace function public._g_sat() returns boolean
language sql stable as $$
  select extract(dow from (now() at time zone 'America/Sao_Paulo')) = 6
$$;

-- rotina do dia (focos de 50 min, pausas de 10):
--   semana: 5 focos → pausa de 3h → 5 focos (10 no dia)
--   sábado: 2 focos → pausa de 2h → 1 foco → pausa de 1h → 5 focos (8 no dia)
-- o último foco do dia não tem pausa. c = focos completos de hoje (já contando o que acabou)
-- ritmo do dia vem dos Ajustes (Foco e pausas); sem ajuste, vale o padrão (semana 5 + 3h + 5; sábado 2 + 2h + 1 + 1h + 5)
create or replace function public._g_satown(s jsonb) returns boolean
language sql stable as $$ select _g_sat() and coalesce((s ->> 'satOn')::boolean, true) $$;

create or replace function public._g_total(s jsonb) returns int
language sql stable as $$
  select case when _g_satown(s) then _g_int(s, 'satTotal', 8) else _g_int(s, 'total', 10) end
$$;

-- minutos da pausa que vem depois do c-ésimo foco
create or replace function public._g_brk(s jsonb, c int) returns int
language sql stable as $$
  select case
    when _g_satown(s) and c = _g_int(s, 'satA1', 2) then _g_int(s, 'satL1', 120)
    when _g_satown(s) and c = _g_int(s, 'satA2', 3) then _g_int(s, 'satL2', 60)
    when not _g_satown(s) and c = _g_int(s, 'every', 5) then _g_int(s, 'long', 180)
    else _g_int(s, 'short', 20) end
$$;

create or replace function public._g_next(s jsonb, c int) returns text
language sql stable as $$
  select case
    when c >= _g_total(s) then 'focus'
    when _g_brk(s, c) > _g_int(s, 'short', 20) then 'long'
    else 'short' end
$$;

-- versões antigas (sem ajustes) continuam existindo para quem ainda chamar
create or replace function public._g_next(c int) returns text language sql stable as $$ select _g_next('{}'::jsonb, c) $$;
create or replace function public._g_brk(c int) returns int language sql stable as $$ select _g_brk('{}'::jsonb, c) $$;

create or replace function public._g_dur(s jsonb, p_mode text) returns bigint
language sql stable as $$
  select 60000::bigint * greatest(1, case p_mode
    when 'short' then _g_int(s, 'short', 20)
    when 'long'  then case when _g_satown(s) then _g_int(s, 'satL1', 120) else _g_int(s, 'long', 180) end
    else _g_int(s, 'focus', 50) end)
$$;

create or replace function public._g_fresh(s jsonb, p_mode text, task jsonb, cyc int, sid text) returns jsonb
language sql stable as $$
  select jsonb_build_object('mode', p_mode, 'running', false, 'endsAt', 0,
    'remaining', _g_dur(s, p_mode), 'duration', _g_dur(s, p_mode), 'sessionId', sid,
    'taskId', coalesce(task, 'null'::jsonb), 'cycle', cyc)
$$;

create or replace function public._g_sid() returns text
language sql volatile as $$ select 's' || _g_b36(_g_now()) || substr(md5(random()::text), 1, 4) $$;

-- ---------- tarefas ----------
create or replace function public._g_isrep(t jsonb) returns boolean
language sql immutable as $$ select coalesce(t ->> 'repeat', 'none') not in ('', 'none') $$;

create or replace function public._g_donenow(t jsonb, p_day text) returns boolean
language sql immutable as $$
  select case when _g_isrep(t) then coalesce((t -> 'doneDays' ->> p_day) = 'true', false)
              else coalesce((t ->> 'done') = 'true', false) end
$$;

-- tarefa aberta hoje (mesmas regras do site)
create or replace function public._g_open(t jsonb, p_day text) returns boolean
language sql immutable as $$
  select not _g_donenow(t, p_day)
    and (not _g_isrep(t) or case t ->> 'repeat'
          when 'weekdays' then extract(isodow from p_day::date) between 1 and 5
          when 'monsat' then extract(isodow from p_day::date) <> 7
          else true end)
    and (_g_isrep(t) or coalesce(t ->> 'due', '') in ('', 'null') or (t ->> 'due') <= p_day)
$$;

-- pomodoros completos da tarefa (repetidas: só os de hoje)
create or replace function public._g_count(p_id text, t jsonb, dd jsonb) returns int
language sql immutable as $$
  select case when _g_isrep(t) then
      (select count(*)::int from jsonb_each(coalesce(dd -> 'sessions', '{}'::jsonb)) e
        where jsonb_typeof(e.value) = 'object' and e.value ->> 'taskId' = p_id and coalesce(e.value ->> 'full', 'true') <> 'false')
    else
      (select count(*)::int from jsonb_each(case when jsonb_typeof(t -> 'poms') = 'object' then t -> 'poms' else '{}'::jsonb end))
    end
$$;

-- pomodoros completos do dia (contam para a pausa longa)
create or replace function public._g_full(dd jsonb, focus int) returns int
language sql immutable as $$
  select count(*)::int from jsonb_each(coalesce(dd -> 'sessions', '{}'::jsonb)) e
  where jsonb_typeof(e.value) = 'object' and case
    when e.value ? 'full' then (e.value ->> 'full') = 'true'
    else coalesce((e.value ->> 'min')::numeric, 0) >= focus end
$$;

create or replace function public._g_daymin(dd jsonb) returns int
language sql immutable as $$
  select coalesce(round(sum(case when jsonb_typeof(e.value -> 'min') = 'number' then (e.value ->> 'min')::numeric else 0 end))::int, 0)
  from jsonb_each(coalesce(dd -> 'sessions', '{}'::jsonb)) e
$$;

-- primeira tarefa aberta (ordem alfabética, como no site)
create or replace function public._g_first(u uuid, p_day text) returns text
language sql stable security definer set search_path = public as $$
  select id from docs where user_id = u and coll = 'app/tasks' and _g_open(data, p_day)
  order by lower(coalesce(data ->> 'title', '')) limit 1
$$;

-- registra um foco no dia e na tarefa
create or replace function public._g_log(u uuid, tz int, sid text, mins numeric, task_id text, p_at bigint, p_full boolean) returns void
language plpgsql security definer set search_path = public as $$
declare k text := _g_day(p_at, tz); t jsonb; e jsonb;
begin
  if task_id is not null then t := _g_doc(u, 'app/tasks', task_id); end if;
  e := jsonb_build_object('min', mins, 'taskId', coalesce(to_jsonb(task_id), 'null'::jsonb),
    'title', coalesce(t ->> 'title', ''), 'cat', coalesce(t -> 'cat', 'null'::jsonb), 'at', p_at, 'full', p_full);
  perform _g_merge(u, 'app/days', k, jsonb_build_object('date', k, 'sessions', jsonb_build_object(sid, e)));
  if t is not null then
    perform _g_merge(u, 'app/tasks', task_id, jsonb_build_object(case when p_full then 'poms' else 'pmin' end, jsonb_build_object(sid, mins)));
  end if;
end $$;

-- ---------- o que o Garmin mostra ----------
create or replace function public._g_state(u uuid, tz int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  nowm bigint := _g_now(); dkey text := _g_day(nowm, tz);
  s jsonb := _g_satset(coalesce(_g_doc(u, 'root', 'settings'), '{}'::jsonb), tz);
  t jsonb := _g_doc(u, 'root', 'timer');
  dd jsonb := _g_doc(u, 'app/days', dkey);
  ph jsonb := _g_doc(u, 'root', 'phase');
  run boolean; lft bigint; tid text; ttl text; tasks jsonb; br jsonb; phj jsonb := 'null'::jsonb;
  c int; nm text; nx jsonb; blk jsonb;
begin
  if t is null then t := _g_fresh(s, 'focus', null, 0, 'g'); end if;
  -- blocos de foco de hoje em minutos do dia [início, fim] (para a linha do dia no relógio)
  select coalesce(jsonb_agg(jsonb_build_array(greatest(0, q.m - q.d)::int, q.m::int) order by q.m), '[]'::jsonb) into blk
  from (select ((((v ->> 'at')::bigint / 1000 + tz) % 86400 + 86400) % 86400) / 60.0 as m,
               coalesce((v ->> 'min')::numeric, 0) as d
        from jsonb_each(coalesce(dd -> 'sessions', '{}'::jsonb)) e(k, v)
        where coalesce(v ->> 'at', '') ~ '^[0-9]+$' and coalesce((v ->> 'min')::numeric, 0) > 0
        order by 1 desc limit 24) q;
  run := _g_bool(t, 'running', false);
  lft := case when run then _g_big(t, 'endsAt') - nowm else coalesce(nullif(_g_big(t, 'remaining'), 0), _g_dur(s, coalesce(t ->> 'mode', 'focus'))) end;
  tid := nullif(t ->> 'taskId', '');
  if tid is not null then ttl := _g_doc(u, 'app/tasks', tid) ->> 'title'; end if;

  select coalesce(jsonb_agg(x.j), '[]'::jsonb) into tasks from (
    select jsonb_build_object('id', d.id, 't', left(coalesce(d.data ->> 'title', ''), 40),
      'est', greatest(1, _g_int(d.data, 'est', 1)), 'n', _g_count(d.id, d.data, dd)) j
    from docs d where d.user_id = u and d.coll = 'app/tasks' and _g_open(d.data, dkey)
    order by lower(coalesce(d.data ->> 'title', '')) limit 25) x;

  -- o que vem depois da etapa atual (para mostrar "depois: pausa de 20 min")
  if coalesce(t ->> 'mode', 'focus') = 'focus' then
    c := _g_full(dd, _g_int(s, 'focus', 50)) + 1;
    nm := _g_next(s, c);
  else
    nm := 'focus';
  end if;
  nx := jsonb_build_object('m', nm, 'min', case when nm = 'focus' then (_g_dur(s, nm) / 60000)::int else _g_brk(s, c) end);

  br := coalesce(s -> 'breath', '{}'::jsonb);
  if ph is not null and _g_big(ph, 'start') > 0 then
    phj := jsonb_build_object('name', coalesce(nullif(ph ->> 'name', ''), 'Nova fase'), 'el', ((nowm - _g_big(ph, 'start')) / 1000)::int);
  end if;

  return jsonb_build_object(
    'ok', true,
    't', jsonb_build_object('m', coalesce(t ->> 'mode', 'focus'), 'r', run, 'left', greatest(-2000000000, least(2000000000, lft))::int,
      'dur', least(2000000000, _g_big(t, 'duration'))::int, 'e', _g_big(t, 'endsAt')::text,
      'task', coalesce(to_jsonb(tid), 'null'::jsonb), 'tt', coalesce(ttl, ''), 'cy', _g_int(t, 'cycle', 0), 'nx', nx),
    's', jsonb_build_object('goal', _g_int(s, 'goal', 500), 'every', case when _g_satown(s) then _g_int(s,'satA1',2) else _g_int(s,'every',5) end,
      'rounds', least(10, greatest(1, _g_int(br, 'rounds', 3))), 'breaths', least(60, greatest(10, _g_int(br, 'breaths', 30))),
      'rec', least(40, greatest(5, _g_int(br, 'recover', 20)))),
    'tasks', tasks,
    'day', jsonb_build_object('min', _g_daymin(dd), 'full', _g_full(dd, _g_int(s, 'focus', 50)), 'blk', blk,
      'tot', _g_total(s), 'aft', case when _g_satown(s) then _g_int(s, 'satA1', 2) else _g_int(s, 'every', 5) end),
    'ph', phj,
    -- canal secreto do espelho ao vivo (o Garmin manda a respiração para o site/PC por ele)
    'ch', coalesce(_g_doc(u, 'root', 'live') ->> 'ch', ''));
end $$;

-- ---------- funções que o Garmin chama ----------

-- troca o código de 6 dígitos por uma chave própria do Garmin
create or replace function public.garmin_pair(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return jsonb_build_object('ok', true, 'token', claim_pair(p_code, 'Garmin'));
end $$;

create or replace function public.garmin_state(p_token text, p_tz int) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return _g_state(_g_uid(p_token), p_tz);
end $$;

-- ações do timer: start, pause, skip, reset, task (p_arg = id ou vazio), complete (p_arg = endsAt)
create or replace function public.garmin_act(p_token text, p_tz int, p_act text, p_arg text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := _g_uid(p_token); nowm bigint := _g_now();
  s jsonb := _g_satset(coalesce(_g_doc(u, 'root', 'settings'), '{}'::jsonb), p_tz);
  t jsonb := _g_doc(u, 'root', 'timer');
  run boolean; md text; ends bigint; el bigint; tid text; nxt text; task jsonb; dd jsonb;
  c int; nmode text; cyc int; n jsonb; overdue boolean; dk text; at_ms bigint;
begin
  -- iniciar/pausar feitos sem conexão chegam depois com a hora em que foram feitos (ms);
  -- vale se for da última hora, para o timer não "andar" o tempo em que ficou na fila
  at_ms := nowm;
  if p_act in ('start', 'pause') and coalesce(p_arg, '') ~ '^[0-9]{12,14}$' then
    if abs(nowm - p_arg::bigint) < 3600000 then at_ms := p_arg::bigint; end if;
  end if;
  if t is null then t := _g_fresh(s, 'focus', null, 0, _g_sid()); end if;
  run := _g_bool(t, 'running', false);
  md := coalesce(t ->> 'mode', 'focus');
  ends := _g_big(t, 'endsAt');
  tid := nullif(t ->> 'taskId', '');

  -- Flow do relógio: p_arg = "min|sid|atMs|full|taskId" (grava o foco livre no mesmo histórico)
  if p_act = 'flow' then
    declare a text[] := string_to_array(coalesce(p_arg, ''), '|'); fm numeric; fsid text; fat bigint; ffull boolean; ftid text;
    begin
      if array_length(a, 1) >= 4 and a[1] ~ '^[0-9]+(\.[0-9]+)?$' and a[3] ~ '^[0-9]{12,14}$' and a[2] ~ '^[A-Za-z0-9_-]{1,40}$' then
        fm := least(600, a[1]::numeric); fsid := 'gf' || a[2]; fat := a[3]::bigint; ffull := a[4] = '1';
        ftid := nullif(coalesce(a[5], ''), '');
        if ftid is not null and _g_doc(u, 'app/tasks', ftid) is null then ftid := null; end if;
        if fm >= 1 and abs(nowm - fat) < 7 * 86400000::bigint then
          perform _g_log(u, p_tz, fsid, fm, ftid, fat, ffull);
        end if;
      end if;
    end;
    return _g_state(u, p_tz);
  end if;

  if p_act = 'start' and not run then
    t := t || jsonb_build_object('running', true, 'endsAt', at_ms + coalesce(nullif(_g_big(t, 'remaining'), 0), _g_dur(s, md)));
    perform _g_put(u, 'root', 'timer', t);

  elsif p_act = 'pause' and run then
    t := t || jsonb_build_object('running', false, 'remaining', greatest(0, ends - at_ms));
    perform _g_put(u, 'root', 'timer', t);

  elsif p_act = 'long' and md = 'short' then
    -- virar a pausa curta em pausa longa, contando do zero a partir de agora
    perform _g_put(u, 'root', 'timer', _g_fresh(s, 'long', t -> 'taskId', _g_int(t, 'cycle', 0), _g_sid())
      || jsonb_build_object('running', true, 'endsAt', nowm + _g_dur(s, 'long')));

  elsif p_act = 'skip' and md <> 'focus' then
    perform _g_put(u, 'root', 'timer', _g_fresh(s, 'focus', t -> 'taskId', 0, _g_sid()));

  elsif p_act = 'reset' then
    -- reiniciar um foco no meio guarda os minutos já focados (sem contar como pomodoro)
    if md = 'focus' then
      el := _g_big(t, 'duration') - greatest(0, case when run then ends - nowm else _g_big(t, 'remaining') end);
      if el >= 60000 then
        perform _g_log(u, p_tz, coalesce(t ->> 'sessionId', 's') || 'p', round(el / 60000.0, 1), tid, nowm, false);
      end if;
    end if;
    perform _g_put(u, 'root', 'timer', _g_fresh(s, md, t -> 'taskId', _g_int(t, 'cycle', 0), _g_sid()));

  elsif p_act = 'done' and coalesce(nullif(p_arg, ''), tid) is not null then
    -- concluir uma tarefa pelo relógio (a atual ou a escolhida na tela de tarefas) e já puxar a próxima da lista
    dk := _g_day(nowm, p_tz);
    nxt := coalesce(nullif(p_arg, ''), tid);
    task := _g_doc(u, 'app/tasks', nxt);
    if task is not null and not _g_donenow(task, dk) then
      if _g_isrep(task) then
        perform _g_merge(u, 'app/tasks', nxt, jsonb_build_object('doneDays', jsonb_build_object(dk, true), 'doneAt', nowm));
      else
        perform _g_merge(u, 'app/tasks', nxt, jsonb_build_object('done', true, 'doneAt', nowm));
      end if;
    end if;
    if tid is not distinct from nxt then
      perform _g_put(u, 'root', 'timer', t || jsonb_build_object('taskId', coalesce(to_jsonb(_g_first(u, dk)), 'null'::jsonb)));
    end if;

  elsif p_act = 'task' then
    perform _g_put(u, 'root', 'timer', t || jsonb_build_object('taskId', coalesce(to_jsonb(nullif(p_arg, '')), 'null'::jsonb)));

  elsif p_act = 'complete' and run and ends::text = p_arg and ends <= nowm + 3000 then
    -- o tempo acabou: registra o pomodoro, conclui a tarefa se bateu a estimativa e prepara a próxima etapa
    overdue := nowm - ends > 90000;
    nxt := tid; nmode := 'focus'; cyc := 0;
    if md = 'focus' then
      perform _g_log(u, p_tz, coalesce(t ->> 'sessionId', 's'), round(_g_big(t, 'duration') / 60000.0), tid, ends, true);
      dk := _g_day(ends, p_tz);
      dd := _g_doc(u, 'app/days', dk);
      if _g_bool(s, 'autoDone', true) and tid is not null then
        task := _g_doc(u, 'app/tasks', tid);
        if task is not null and not _g_donenow(task, dk)
           and _g_count(tid, task, dd) >= greatest(1, _g_int(task, 'est', 1)) then
          if _g_isrep(task) then
            perform _g_merge(u, 'app/tasks', tid, jsonb_build_object('doneDays', jsonb_build_object(dk, true), 'doneAt', nowm));
          else
            perform _g_merge(u, 'app/tasks', tid, jsonb_build_object('done', true, 'doneAt', nowm));
          end if;
          nxt := _g_first(u, dk);
        end if;
      end if;
      c := _g_full(dd, _g_int(s, 'focus', 50));
      -- semana: pausa de 3h depois do 5º foco; sábado: 2h depois do 2º e 1h depois do 3º
      nmode := _g_next(s, c);   -- pausa de 10, almoço/pausa longa ou nada (último foco do dia)
      cyc := c;
    end if;
    n := _g_fresh(s, nmode, to_jsonb(nxt), cyc, 's' || _g_b36(ends));
    if nmode <> 'focus' then   -- a pausa começa sozinha (com a duração certa para este ponto do dia); o foco espera o seu play
      n := n || jsonb_build_object('running', true, 'endsAt', ends + 60000::bigint * _g_brk(s, c),
        'duration', 60000::bigint * _g_brk(s, c), 'remaining', 60000::bigint * _g_brk(s, c));
    end if;
    perform _g_put(u, 'root', 'timer', n);
  end if;

  return _g_state(u, p_tz);
end $$;

-- grava uma sessão de Wim Hof no mesmo histórico do site
create or replace function public.garmin_breath(p_token text, p_rec jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := _g_uid(p_token); nowm bigint := _g_now();
begin
  perform _g_put(u, 'app/breath', 'b' || _g_b36(nowm) || substr(md5(random()::text), 1, 4),
    p_rec || jsonb_build_object('at', nowm));
  return jsonb_build_object('ok', true);
end $$;

-- ajustes do Wim Hof feitos no Garmin (rodadas, respirações, recuperação)
create or replace function public.garmin_breathcfg(p_token text, p_tz int, p_rounds int, p_breaths int, p_rec int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := _g_uid(p_token);
begin
  perform _g_merge(u, 'root', 'settings', jsonb_build_object('breath', jsonb_build_object(
    'rounds', least(10, greatest(1, p_rounds)),
    'breaths', least(60, greatest(10, p_breaths)),
    'recover', least(40, greatest(5, p_rec)))));
  return _g_state(u, p_tz);
end $$;

-- usado pelo relógio em segundo plano (app fechado): resposta pequena; se o tempo acabou,
-- registra o pomodoro e passa para a próxima etapa, avisando qual terminou em "fin"
create or replace function public.garmin_bg(p_token text, p_tz int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s jsonb; t jsonb; fin text;
begin
  s := garmin_state(p_token, p_tz);
  t := s->'t';
  if coalesce((t->>'r')::boolean, false) and coalesce((t->>'left')::bigint, 1) <= 0 and t->>'e' is not null then
    fin := t->>'m';
    s := garmin_act(p_token, p_tz, 'complete', t->>'e');
    t := s->'t';
  end if;
  return jsonb_build_object('ok', true, 'fin', fin,
    't', jsonb_build_object('m', t->'m', 'r', t->'r', 'left', t->'left', 'tt', t->'tt'));
end $$;

-- usado pelo mostrador do CapiFoco: só o resumo (timer, meta do dia e fase), sem lista de tarefas.
-- Não conclui o timer: quem registra o fim e avisa é o app (garmin_bg).
create or replace function public.garmin_face(p_token text, p_tz int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s jsonb; t jsonb;
begin
  s := garmin_state(p_token, p_tz);
  t := s->'t';
  return jsonb_build_object('ok', true,
    't', jsonb_build_object('m', t->'m', 'r', t->'r', 'left', t->'left', 'dur', t->'dur',
      'tt', to_jsonb(left(coalesce(t->>'tt', ''), 30))),
    'g', jsonb_build_object('min', s->'day'->'min', 'full', s->'day'->'full', 'goal', s->'s'->'goal'),
    'ph', s->'ph');
end $$;

-- permissões: só as funções garmin_* ficam abertas (protegidas pela chave do aparelho)
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like '\_g\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
revoke all on function public.garmin_pair(text) from public;
revoke all on function public.garmin_state(text, int) from public;
revoke all on function public.garmin_act(text, int, text, text) from public;
revoke all on function public.garmin_breath(text, jsonb) from public;
grant execute on function public.garmin_pair(text) to anon, authenticated;
grant execute on function public.garmin_state(text, int) to anon, authenticated;
grant execute on function public.garmin_act(text, int, text, text) to anon, authenticated;
grant execute on function public.garmin_breath(text, jsonb) to anon, authenticated;
revoke all on function public.garmin_breathcfg(text, int, int, int, int) from public;
grant execute on function public.garmin_breathcfg(text, int, int, int, int) to anon, authenticated;
revoke all on function public.garmin_bg(text, int) from public;
grant execute on function public.garmin_bg(text, int) to anon, authenticated;
revoke all on function public.garmin_face(text, int) from public;
grant execute on function public.garmin_face(text, int) to anon, authenticated;
