-- 0033 — Conversas privadas entre membros (mensagens que se juntam entre pessoas) — 15/12/2026.
-- Por quê: as "Rodas de Conversa" (grupos.js) guardam as mensagens só no navegador de cada pessoa e a coleção "grupos" é legível por
-- qualquer conta aprovada. Esta migração cria um espaço novo, SEM tocar no que existe, onde só os MEMBROS leem e escrevem.
--
-- Como protege: as três tabelas têm RLS ligado e NENHUMA política (ninguém acessa direto pela API). Todo acesso passa por funções
-- (security definer) que conferem: conta aprovada + ser membro da conversa. Convite por código (link), que só funciona para quem
-- está logado e aprovado.
-- Limite honesto: não é criptografia ponta a ponta; quem administra o banco consegue ler no servidor.
-- Também guarda os MATERIAIS de cada conversa (links de arquivos, fotos, vídeos e páginas que ficam no Drive/YouTube; o site guarda só o
-- endereço) e um link fixo da pasta do grupo. A privacidade do que está no Drive/YouTube é a do próprio Google.
-- Não altera nem apaga nada existente. Pode rodar mais de uma vez.
-- Rodar UMA vez no Supabase: SQL Editor › New query › colar tudo › Run.

create sequence if not exists public.conversa_msg_seq;

create table if not exists public.conversas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  descricao text not null default '' check (char_length(descricao) <= 300),
  codigo text not null unique check (codigo ~ '^[a-f0-9]{16,32}$'),
  convite_ativo boolean not null default true,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  arquivada boolean not null default false,
  pasta_url text not null default '' check (pasta_url = '' or (pasta_url ~* '^https?://[^[:space:]]+$' and char_length(pasta_url) <= 600))
);
alter table public.conversas add column if not exists pasta_url text not null default '' check (pasta_url = '' or (pasta_url ~* '^https?://[^[:space:]]+$' and char_length(pasta_url) <= 600));

create table if not exists public.conversa_membros (
  conversa_id uuid not null references public.conversas(id) on delete cascade,
  user_id uuid not null,
  papel text not null default 'membro' check (papel in ('admin', 'membro')),
  entrou_em timestamptz not null default now(),
  lido_ate timestamptz not null default now(),
  primary key (conversa_id, user_id)
);
create index if not exists conversa_membros_user_idx on public.conversa_membros (user_id);

create table if not exists public.conversa_mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.conversas(id) on delete cascade,
  autor uuid not null,
  texto text not null default '',
  resposta_a uuid references public.conversa_mensagens(id) on delete set null,
  reacoes jsonb not null default '{}'::jsonb,
  seq bigint not null default nextval('public.conversa_msg_seq'),
  criado_em timestamptz not null default now(),
  excluido_em timestamptz,
  constraint conversa_msg_texto_ck check (excluido_em is not null or char_length(btrim(texto)) between 1 and 4000)
);
create index if not exists conversa_mensagens_conv_seq_idx on public.conversa_mensagens (conversa_id, seq);

create table if not exists public.conversa_materiais (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.conversas(id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120),
  tipo text not null default 'link' check (tipo in ('arquivo', 'foto', 'video', 'link')),
  url text not null check (url ~* '^https?://[^[:space:]]+$' and char_length(url) <= 600),
  nota text not null default '' check (char_length(nota) <= 300),
  criado_por uuid not null,
  criado_em timestamptz not null default now()
);
create index if not exists conversa_materiais_conv_idx on public.conversa_materiais (conversa_id, criado_em desc);

alter table public.conversas enable row level security;
alter table public.conversa_materiais enable row level security;
alter table public.conversa_membros enable row level security;
alter table public.conversa_mensagens enable row level security;
-- Sem políticas de propósito: só as funções abaixo (security definer) acessam estas tabelas.
revoke all on public.conversas, public.conversa_membros, public.conversa_mensagens, public.conversa_materiais from anon, authenticated;

-- ---------- auxiliares ----------
create or replace function public.pr_conv_membro(p_id uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.conversa_membros where conversa_id = p_id and user_id = auth.uid()) $$;
create or replace function public.pr_conv_admin(p_id uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.conversa_membros where conversa_id = p_id and user_id = auth.uid() and papel = 'admin') $$;

create or replace function public.pr_conv_exige_aprovado() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.pr_aprovado() then raise exception 'Entre com uma conta aprovada para usar as conversas.' using errcode = '42501'; end if;
end $$;

-- ---------- criar / listar ----------
-- Quem cria: administrador geral. (Mudar depois é só trocar esta regra.)
create or replace function public.conv_criar(p_nome text, p_descricao text default '') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; v_cod text;
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_admin() then raise exception 'Só o administrador geral cria conversas.' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_nome, ''))) < 1 then raise exception 'Dê um nome para a conversa.'; end if;
  v_cod := substr(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 1, 24);
  insert into public.conversas(nome, descricao, codigo, criado_por)
    values (btrim(p_nome), coalesce(btrim(p_descricao), ''), v_cod, auth.uid()) returning id into v_id;
  insert into public.conversa_membros(conversa_id, user_id, papel) values (v_id, auth.uid(), 'admin');
  return jsonb_build_object('id', v_id, 'codigo', v_cod);
end $$;

create or replace function public.conv_listar() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.pr_conv_exige_aprovado();
  select coalesce(jsonb_agg(x order by (x->>'ordem') desc), '[]'::jsonb) into r from (
    select jsonb_build_object(
      'id', c.id, 'nome', c.nome, 'descricao', c.descricao, 'papel', m.papel,
      'membros', (select count(*) from public.conversa_membros mm where mm.conversa_id = c.id),
      'nao_lidas', (select count(*) from public.conversa_mensagens g where g.conversa_id = c.id and g.autor <> auth.uid() and g.excluido_em is null and g.criado_em > m.lido_ate),
      'ultima', (select jsonb_build_object('texto', left(g.texto, 80), 'nome', coalesce(p.nome, ''), 'eu', g.autor = auth.uid(), 'em', g.criado_em)
                 from public.conversa_mensagens g left join public.perfis p on p.id = g.autor
                 where g.conversa_id = c.id and g.excluido_em is null order by g.seq desc limit 1),
      'ordem', coalesce((select max(g.criado_em) from public.conversa_mensagens g where g.conversa_id = c.id), c.criado_em)
    ) as x
    from public.conversas c join public.conversa_membros m on m.conversa_id = c.id and m.user_id = auth.uid()
    where not c.arquivada
  ) t;
  return r;
end $$;

-- ---------- convite por código ----------
create or replace function public.conv_previa(p_codigo text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.conversas;
begin
  perform public.pr_conv_exige_aprovado();
  select * into c from public.conversas where codigo = lower(btrim(coalesce(p_codigo, ''))) and convite_ativo and not arquivada;
  if not found then raise exception 'Este convite não é válido ou foi encerrado.' using errcode = 'P0002'; end if;
  return jsonb_build_object('nome', c.nome, 'descricao', c.descricao, 'ja_membro', public.pr_conv_membro(c.id));
end $$;

create or replace function public.conv_entrar(p_codigo text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare c public.conversas; v_n integer;
begin
  perform public.pr_conv_exige_aprovado();
  select * into c from public.conversas where codigo = lower(btrim(coalesce(p_codigo, ''))) and convite_ativo and not arquivada;
  if not found then raise exception 'Este convite não é válido ou foi encerrado.' using errcode = 'P0002'; end if;
  insert into public.conversa_membros(conversa_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  get diagnostics v_n = row_count;
  return jsonb_build_object('id', c.id, 'nome', c.nome, 'entrou_agora', v_n > 0);
end $$;

-- ---------- membros e ajustes (só quem administra a conversa) ----------
create or replace function public.conv_detalhes(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.conversas;
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_membro(p_id) then raise exception 'Você não participa desta conversa.' using errcode = '42501'; end if;
  select * into c from public.conversas where id = p_id;
  return jsonb_build_object(
    'id', c.id, 'nome', c.nome, 'descricao', c.descricao, 'eu_admin', public.pr_conv_admin(p_id),
    'codigo', case when public.pr_conv_admin(p_id) then c.codigo else null end,
    'convite_ativo', c.convite_ativo, 'pasta_url', c.pasta_url,
    'membros', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'nome', coalesce(p.nome, ''), 'papel', m.papel, 'eu', m.user_id = auth.uid()) order by m.entrou_em)
                         from public.conversa_membros m left join public.perfis p on p.id = m.user_id where m.conversa_id = p_id), '[]'::jsonb));
end $$;

create or replace function public.conv_adicionar(p_id uuid, p_email text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_user uuid;
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_admin(p_id) then raise exception 'Só quem administra a conversa adiciona pessoas.' using errcode = '42501'; end if;
  select id into v_user from public.perfis where lower(email) = lower(btrim(coalesce(p_email, ''))) and status = 'aprovado';
  if v_user is null then raise exception 'Não há conta aprovada com este e-mail.' using errcode = 'P0002'; end if;
  insert into public.conversa_membros(conversa_id, user_id) values (p_id, v_user) on conflict do nothing;
  return public.conv_detalhes(p_id);
end $$;

create or replace function public.conv_remover(p_id uuid, p_user uuid) returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.pr_conv_exige_aprovado();
  if p_user <> auth.uid() and not public.pr_conv_admin(p_id) then raise exception 'Só quem administra a conversa remove outras pessoas.' using errcode = '42501'; end if;
  if not public.pr_conv_membro(p_id) then raise exception 'Você não participa desta conversa.' using errcode = '42501'; end if;
  delete from public.conversa_membros where conversa_id = p_id and user_id = p_user;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.conv_convite(p_id uuid, p_ativo boolean default null, p_renovar boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_admin(p_id) then raise exception 'Só quem administra a conversa muda o convite.' using errcode = '42501'; end if;
  if p_ativo is not null then update public.conversas set convite_ativo = p_ativo where id = p_id; end if;
  if coalesce(p_renovar, false) then
    update public.conversas set codigo = substr(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 1, 24) where id = p_id;
  end if;
  return public.conv_detalhes(p_id);
end $$;

-- ---------- mensagens ----------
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

create or replace function public.conv_enviar(p_id uuid, p_texto text, p_resposta uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; v_seq bigint; v_resp uuid := null;
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_membro(p_id) then raise exception 'Você não participa desta conversa.' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_texto, ''))) < 1 then raise exception 'Escreva uma mensagem.'; end if;
  if char_length(p_texto) > 4000 then raise exception 'A mensagem é longa demais (máximo de 4000 letras).'; end if;
  if p_resposta is not null then select id into v_resp from public.conversa_mensagens where id = p_resposta and conversa_id = p_id; end if;
  insert into public.conversa_mensagens(conversa_id, autor, texto, resposta_a) values (p_id, auth.uid(), btrim(p_texto), v_resp) returning id, seq into v_id, v_seq;
  update public.conversa_membros set lido_ate = now() where conversa_id = p_id and user_id = auth.uid();
  return jsonb_build_object('id', v_id, 'seq', v_seq);
end $$;

create or replace function public.conv_apagar(p_msg uuid) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare m public.conversa_mensagens;
begin
  perform public.pr_conv_exige_aprovado();
  select * into m from public.conversa_mensagens where id = p_msg;
  if not found or not public.pr_conv_membro(m.conversa_id) then raise exception 'Mensagem não encontrada.' using errcode = 'P0002'; end if;
  if m.autor <> auth.uid() and not public.pr_conv_admin(m.conversa_id) then raise exception 'Só quem escreveu ou quem administra a conversa apaga a mensagem.' using errcode = '42501'; end if;
  update public.conversa_mensagens set excluido_em = now(), texto = '', reacoes = '{}'::jsonb, seq = nextval('public.conversa_msg_seq') where id = p_msg;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.conv_reagir(p_msg uuid, p_emoji text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare m public.conversa_mensagens; v_arr jsonb; v_me jsonb := to_jsonb(auth.uid()::text);
begin
  perform public.pr_conv_exige_aprovado();
  if p_emoji not in ('👍', '❤️', '🙏', '👏') then raise exception 'Reação não permitida.'; end if;
  select * into m from public.conversa_mensagens where id = p_msg and excluido_em is null;
  if not found or not public.pr_conv_membro(m.conversa_id) then raise exception 'Mensagem não encontrada.' using errcode = 'P0002'; end if;
  v_arr := coalesce(m.reacoes -> p_emoji, '[]'::jsonb);
  if v_arr @> v_me then
    v_arr := coalesce((select jsonb_agg(v) from jsonb_array_elements(v_arr) v where v <> v_me), '[]'::jsonb);
  else
    v_arr := v_arr || jsonb_build_array(v_me);
  end if;
  update public.conversa_mensagens set reacoes = jsonb_set(m.reacoes, array[p_emoji], v_arr, true), seq = nextval('public.conversa_msg_seq') where id = p_msg;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- materiais (links) e pasta fixa ----------
create or replace function public.conv_materiais(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb; v_adm boolean;
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_membro(p_id) then raise exception 'Você não participa desta conversa.' using errcode = '42501'; end if;
  v_adm := public.pr_conv_admin(p_id);
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'titulo', m.titulo, 'tipo', m.tipo, 'url', m.url, 'nota', m.nota,
           'nome', coalesce(p.nome, ''), 'eu', m.criado_por = auth.uid(), 'em', m.criado_em,
           'pode_apagar', v_adm or m.criado_por = auth.uid()) order by m.criado_em desc), '[]'::jsonb)
    into r from public.conversa_materiais m left join public.perfis p on p.id = m.criado_por where m.conversa_id = p_id;
  return r;
end $$;

create or replace function public.conv_material_add(p_id uuid, p_titulo text, p_tipo text, p_url text, p_nota text default '') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare v_id uuid; v_url text := btrim(coalesce(p_url, ''));
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_membro(p_id) then raise exception 'Você não participa desta conversa.' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_titulo, ''))) < 1 then raise exception 'Dê um título ao material.'; end if;
  if coalesce(p_tipo, '') not in ('arquivo', 'foto', 'video', 'link') then raise exception 'Escolha o tipo do material.'; end if;
  if v_url !~* '^https?://[^[:space:]]+$' or char_length(v_url) > 600 then raise exception 'O endereço precisa começar com http:// ou https:// e não ter espaços.'; end if;
  insert into public.conversa_materiais(conversa_id, titulo, tipo, url, nota, criado_por)
    values (p_id, left(btrim(p_titulo), 120), p_tipo, v_url, left(btrim(coalesce(p_nota, '')), 300), auth.uid()) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.conv_material_apagar(p_material uuid) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare m public.conversa_materiais;
begin
  perform public.pr_conv_exige_aprovado();
  select * into m from public.conversa_materiais where id = p_material;
  if not found or not public.pr_conv_membro(m.conversa_id) then raise exception 'Material não encontrado.' using errcode = 'P0002'; end if;
  if m.criado_por <> auth.uid() and not public.pr_conv_admin(m.conversa_id) then raise exception 'Só quem adicionou ou quem administra a conversa remove o material.' using errcode = '42501'; end if;
  delete from public.conversa_materiais where id = p_material;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.conv_pasta(p_id uuid, p_url text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v_url text := btrim(coalesce(p_url, ''));
begin
  perform public.pr_conv_exige_aprovado();
  if not public.pr_conv_admin(p_id) then raise exception 'Só quem administra a conversa muda a pasta do grupo.' using errcode = '42501'; end if;
  if v_url <> '' and (v_url !~* '^https?://[^[:space:]]+$' or char_length(v_url) > 600) then raise exception 'O endereço precisa começar com http:// ou https:// e não ter espaços.'; end if;
  update public.conversas set pasta_url = v_url where id = p_id;
  return public.conv_detalhes(p_id);
end $$;

-- Só quem está logado chama as funções (anon e público não).
do $$
declare f text;
begin
  foreach f in array array[
    'pr_conv_membro(uuid)', 'pr_conv_admin(uuid)', 'pr_conv_exige_aprovado()', 'conv_criar(text,text)', 'conv_listar()', 'conv_previa(text)', 'conv_entrar(text)',
    'conv_detalhes(uuid)', 'conv_adicionar(uuid,text)', 'conv_remover(uuid,uuid)', 'conv_convite(uuid,boolean,boolean)',
    'conv_mensagens(uuid,bigint,integer)', 'conv_enviar(uuid,text,uuid)', 'conv_apagar(uuid)', 'conv_reagir(uuid,text)',
    'conv_materiais(uuid)', 'conv_material_add(uuid,text,text,text,text)', 'conv_material_apagar(uuid)', 'conv_pasta(uuid,text)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- Conferência (deve listar as 4 tabelas com RLS ligado):
select c.relname as tabela, c.relrowsecurity as rls_ligado
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('conversas', 'conversa_membros', 'conversa_mensagens', 'conversa_materiais')
order by 1;
