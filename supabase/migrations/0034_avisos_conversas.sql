-- 0034 — Avisos no celular (Web Push) para as Conversas. Só ADITIVA; pode rodar mais de uma vez.
-- Depende da 0033. Não altera dados existentes.
--
-- Como funciona:
--  1) cada pessoa liga os avisos no próprio aparelho (botão em Conversas) e o aparelho entrega uma "inscrição" (push_inscricoes);
--  2) ao entrar uma mensagem nova, um gatilho chama a função de servidor `push-conversas` (Edge Function);
--  3) a função avisa os OUTROS membros da conversa. O aviso diz só "Nova mensagem" e o nome da conversa, nunca o texto.
-- As chaves do serviço de aviso (VAPID) ficam na tabela `push_config`, criadas pela própria função no primeiro uso:
-- a chave privada nunca sai do servidor e nunca passa por conversa, código ou navegador.

do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net não instalado: %', sqlerrm;
end $$;

-- ---------- tabelas (RLS ligado, SEM política: só as funções abaixo e a função de servidor acessam) ----------
create table if not exists public.push_config (
  id int primary key check (id = 1),
  publica text not null,
  privada text not null,
  criado_em timestamptz not null default now()
);

create table if not exists public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  endpoint text not null unique check (endpoint ~* '^https://[^[:space:]]+$' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 8 and 100),
  agente text not null default '' check (char_length(agente) <= 200),
  criado_em timestamptz not null default now()
);
create index if not exists push_inscricoes_user_idx on public.push_inscricoes (user_id);

alter table public.conversa_mensagens add column if not exists avisado_em timestamptz;

alter table public.push_config enable row level security;
alter table public.push_inscricoes enable row level security;
revoke all on public.push_config, public.push_inscricoes from anon, authenticated;

-- ---------- funções chamadas pelo navegador (conta aprovada) ----------
-- Chave PÚBLICA do serviço de aviso (a privada nunca é devolvida).
create or replace function public.push_chave() returns text
language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  perform public.pr_conv_exige_aprovado();
  select publica into v from public.push_config where id = 1;
  return v;
end $$;

create or replace function public.push_registrar(p_endpoint text, p_p256dh text, p_auth text, p_agente text default '') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.pr_conv_exige_aprovado();
  insert into public.push_inscricoes(user_id, endpoint, p256dh, auth, agente)
    values (auth.uid(), btrim(coalesce(p_endpoint, '')), btrim(coalesce(p_p256dh, '')), btrim(coalesce(p_auth, '')), left(coalesce(p_agente, ''), 200))
    on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth, agente = excluded.agente, criado_em = now();
  -- no máximo 8 aparelhos por pessoa (os mais antigos saem)
  delete from public.push_inscricoes where id in (
    select id from public.push_inscricoes where user_id = auth.uid() order by criado_em desc offset 8);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.push_remover(p_endpoint text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.pr_conv_exige_aprovado();
  delete from public.push_inscricoes where endpoint = btrim(coalesce(p_endpoint, '')) and user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

-- ---------- gatilho: mensagem nova → chama a função de servidor (nunca impede a mensagem de ser salva) ----------
create or replace function public.pr_conv_avisar() returns trigger
language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  if new.excluido_em is null then
    begin
      perform net.http_post(
        url := 'https://yhzsuokwglznehvbclwd.supabase.co/functions/v1/push-conversas',
        headers := '{"Content-Type": "application/json"}'::jsonb,
        body := jsonb_build_object('mensagem_id', new.id),
        timeout_milliseconds := 5000);
    exception when others then
      null; -- sem aviso é aceitável; perder a mensagem não
    end;
  end if;
  return new;
end $$;

drop trigger if exists conversa_mensagens_avisar on public.conversa_mensagens;
create trigger conversa_mensagens_avisar after insert on public.conversa_mensagens
  for each row execute function public.pr_conv_avisar();

do $$
declare f text;
begin
  foreach f in array array['push_chave()', 'push_registrar(text,text,text,text)', 'push_remover(text)', 'pr_conv_avisar()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['push_chave()', 'push_registrar(text,text,text,text)', 'push_remover(text)'] loop
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

select c.relname as tabela, c.relrowsecurity as rls
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname in ('push_config', 'push_inscricoes') order by 1;
