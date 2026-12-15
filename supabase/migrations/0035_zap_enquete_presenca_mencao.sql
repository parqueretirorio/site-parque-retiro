-- 0035 — ZAP (Conversas): @menção, "visto por", enquete e confirmação de presença. ADITIVA (exceto a troca de conv_enviar por
-- uma versão com mais um parâmetro opcional, que é a mesma função do 0033). Pode rodar mais de uma vez. Depende de 0033 e 0034.
--  - mensagem ganha `tipo` (texto | enquete | presenca), `dados` (pergunta e opções) e `mencoes` (quem foi citado);
--  - votos ficam em `conversa_votos` (RLS ligado, sem política: só as funções abaixo mexem);
--  - "visto por": quem escreveu vê os nomes de quem já abriu a conversa depois da mensagem (como no WhatsApp).

alter table public.conversa_mensagens add column if not exists tipo text not null default 'texto';
alter table public.conversa_mensagens add column if not exists dados jsonb;
alter table public.conversa_mensagens add column if not exists mencoes uuid[] not null default '{}';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'conversa_msg_tipo_ck') then
    alter table public.conversa_mensagens add constraint conversa_msg_tipo_ck check (tipo in ('texto', 'enquete', 'presenca'));
  end if;
end $$;

create table if not exists public.conversa_votos (
  msg_id uuid not null references public.conversa_mensagens(id) on delete cascade,
  user_id uuid not null,
  opcao int not null check (opcao between 0 and 9),
  votado_em timestamptz not null default now(),
  primary key (msg_id, user_id)
);
alter table public.conversa_votos enable row level security;
revoke all on public.conversa_votos from anon, authenticated;

-- Resultado de uma enquete/presença: opções com total, nomes de quem votou e o meu voto.
create or replace function public.pr_conv_enquete_json(p_msg uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'pergunta', m.dados->>'pergunta', 'quando', coalesce(m.dados->>'quando', ''),
    'total', (select count(*) from public.conversa_votos v where v.msg_id = m.id),
    'opcoes', coalesce((
      select jsonb_agg(jsonb_build_object('t', o.t, 'n', coalesce(c.n, 0), 'eu', coalesce(c.eu, false), 'quem', coalesce(c.quem, '[]'::jsonb)) order by o.i)
      from jsonb_array_elements_text(m.dados->'opcoes') with ordinality as o(t, i)
      left join (
        select v.opcao, count(*) as n, bool_or(v.user_id = auth.uid()) as eu,
               jsonb_agg(coalesce(p.nome, '') order by v.votado_em) as quem
        from public.conversa_votos v left join public.perfis p on p.id = v.user_id
        where v.msg_id = m.id group by v.opcao) c on c.opcao = o.i - 1
    ), '[]'::jsonb))
  from public.conversa_mensagens m where m.id = p_msg
$$;

-- Envio de mensagem de texto, agora com pessoas citadas (só contam as que fazem parte da conversa).
drop function if exists public.conv_enviar(uuid, text, uuid);
create or replace function public.conv_enviar(p_id uuid, p_texto text, p_resposta uuid default null, p_mencoes uuid[] default '{}') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; v_seq bigint; v_resp uuid := null; v_men uuid[];
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_membro(p_id) then raise exception 'Você não participa desta conversa.' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_texto, ''))) < 1 then raise exception 'Escreva uma mensagem.'; end if;
  if char_length(p_texto) > 4000 then raise exception 'A mensagem é longa demais (máximo de 4000 letras).'; end if;
  if p_resposta is not null then select id into v_resp from public.conversa_mensagens where id = p_resposta and conversa_id = p_id; end if;
  select coalesce(array_agg(user_id), '{}') into v_men from public.conversa_membros
   where conversa_id = p_id and user_id = any(coalesce(p_mencoes, '{}')) and user_id <> auth.uid();
  insert into public.conversa_mensagens(conversa_id, autor, texto, resposta_a, mencoes) values (p_id, auth.uid(), btrim(p_texto), v_resp, v_men) returning id, seq into v_id, v_seq;
  update public.conversa_membros set lido_ate = now() where conversa_id = p_id and user_id = auth.uid();
  return jsonb_build_object('id', v_id, 'seq', v_seq);
end $$;

-- Cria uma enquete (2 a 6 opções) ou uma confirmação de presença (opções fixas) como mensagem da conversa.
create or replace function public.conv_enquete(p_id uuid, p_pergunta text, p_opcoes text[] default '{}', p_tipo text default 'enquete', p_quando text default '') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; v_seq bigint; v_op text[]; v_perg text := btrim(coalesce(p_pergunta, '')); v_texto text;
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_membro(p_id) then raise exception 'Você não participa desta conversa.' using errcode = '42501'; end if;
  if coalesce(p_tipo, '') not in ('enquete', 'presenca') then raise exception 'Tipo inválido.'; end if;
  if char_length(v_perg) < 1 or char_length(v_perg) > 200 then raise exception 'Escreva a pergunta (até 200 letras).'; end if;
  if p_tipo = 'presenca' then
    v_op := array['Presencial', 'Virtual', 'Ainda não sei', 'Não vou'];
    v_texto := 'Confirmação de presença: ' || v_perg;
  else
    select coalesce(array_agg(left(btrim(o.x), 80)), '{}') into v_op from unnest(coalesce(p_opcoes, '{}')) as o(x) where char_length(btrim(o.x)) > 0;
    if coalesce(array_length(v_op, 1), 0) < 2 or array_length(v_op, 1) > 6 then raise exception 'Uma enquete precisa de 2 a 6 opções.'; end if;
    v_texto := v_perg;
  end if;
  insert into public.conversa_mensagens(conversa_id, autor, texto, tipo, dados)
    values (p_id, auth.uid(), v_texto, p_tipo, jsonb_build_object('pergunta', v_perg, 'opcoes', to_jsonb(v_op), 'quando', left(btrim(coalesce(p_quando, '')), 120)))
    returning id, seq into v_id, v_seq;
  update public.conversa_membros set lido_ate = now() where conversa_id = p_id and user_id = auth.uid();
  return jsonb_build_object('id', v_id, 'seq', v_seq);
end $$;

-- Votar (ou trocar o voto). p_opcao nulo tira o voto.
create or replace function public.conv_votar(p_msg uuid, p_opcao int) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare m public.conversa_mensagens;
begin
  perform public.pr_conv_exige_aprovado();
  select * into m from public.conversa_mensagens where id = p_msg and excluido_em is null and tipo in ('enquete', 'presenca');
  if not found or not public.pr_conv_membro(m.conversa_id) then raise exception 'Enquete não encontrada.' using errcode = 'P0002'; end if;
  if p_opcao is null then
    delete from public.conversa_votos where msg_id = p_msg and user_id = auth.uid();
  else
    if p_opcao < 0 or p_opcao >= jsonb_array_length(m.dados->'opcoes') then raise exception 'Opção inválida.'; end if;
    insert into public.conversa_votos(msg_id, user_id, opcao) values (p_msg, auth.uid(), p_opcao)
      on conflict (msg_id, user_id) do update set opcao = excluded.opcao, votado_em = now();
  end if;
  update public.conversa_mensagens set seq = nextval('public.conversa_msg_seq') where id = p_msg;
  return jsonb_build_object('ok', true);
end $$;

-- Leitura das mensagens: agora com tipo, resultado da enquete, citados e "visto por" (só nas mensagens de quem pergunta).
create or replace function public.conv_mensagens(p_id uuid, p_apos bigint default 0, p_limite integer default 200) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r jsonb; v_ate bigint;
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_membro(p_id) then raise exception 'Você não participa desta conversa.' using errcode = '42501'; end if;
  p_limite := least(greatest(coalesce(p_limite, 200), 1), 500);
  select coalesce(max(seq), 0) into v_ate from public.conversa_mensagens where conversa_id = p_id;
  select coalesce(jsonb_agg(x order by (x->>'seq')::bigint), '[]'::jsonb) into r from (
    select jsonb_build_object(
      'id', m.id, 'seq', m.seq, 'autor', m.autor, 'eu', m.autor = auth.uid(), 'nome', coalesce(p.nome, ''),
      'texto', case when m.excluido_em is null then m.texto else '' end,
      'apagada', m.excluido_em is not null, 'em', m.criado_em,
      'tipo', m.tipo,
      'enquete', case when m.excluido_em is null and m.tipo in ('enquete', 'presenca') then public.pr_conv_enquete_json(m.id) else null end,
      'citados', case when m.excluido_em is null then to_jsonb(m.mencoes) else '[]'::jsonb end,
      'eu_citado', m.excluido_em is null and auth.uid() = any(m.mencoes),
      'lidos', case when m.autor = auth.uid() and m.excluido_em is null then
         coalesce((select jsonb_agg(coalesce(pl.nome, '') order by mb.lido_ate)
                   from public.conversa_membros mb left join public.perfis pl on pl.id = mb.user_id
                   where mb.conversa_id = m.conversa_id and mb.user_id <> m.autor and mb.lido_ate >= m.criado_em), '[]'::jsonb) else null end,
      'resposta', case when q.id is null then null else jsonb_build_object('id', q.id, 'nome', coalesce(pq.nome, ''),
                    'texto', case when q.excluido_em is null then left(q.texto, 120) else '' end) end,
      'reacoes', case when m.excluido_em is not null then '{}'::jsonb else
        coalesce((select jsonb_object_agg(e.key, jsonb_build_object('n', jsonb_array_length(e.value), 'eu', e.value @> to_jsonb(auth.uid()::text)))
                  from jsonb_each(m.reacoes) e where jsonb_array_length(e.value) > 0), '{}'::jsonb) end
    ) as x
    from (select * from public.conversa_mensagens where conversa_id = p_id and seq > coalesce(p_apos, 0) order by seq desc limit p_limite) m
    left join public.perfis p on p.id = m.autor
    left join public.conversa_mensagens q on q.id = m.resposta_a
    left join public.perfis pq on pq.id = q.autor
  ) t;
  update public.conversa_membros set lido_ate = now() where conversa_id = p_id and user_id = auth.uid();
  return jsonb_build_object('mensagens', r, 'ate', v_ate);
end $$;

do $$
declare f text;
begin
  foreach f in array array['pr_conv_enquete_json(uuid)', 'conv_enviar(uuid,text,uuid,uuid[])', 'conv_enquete(uuid,text,text[],text,text)', 'conv_votar(uuid,int)', 'conv_mensagens(uuid,bigint,integer)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  revoke execute on function public.pr_conv_enquete_json(uuid) from authenticated;
end $$;

select c.relname as tabela, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname = 'conversa_votos';
