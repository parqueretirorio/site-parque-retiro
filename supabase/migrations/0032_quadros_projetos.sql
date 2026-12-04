-- 0032 — Quadros de projetos e campanhas (Fase C enxuta: Kanban + aprovação) — 04/12/2026.
-- Duas coleções novas, no mesmo modelo das publicações da Comunicação (com_posts):
--   com_quadros   lista de quadros (nome, descrição, colunas, situação)
--   com_cartoes   lista de cartões (peça, tipo digital/física/outro, canal, responsável, prazo, histórico e aprovação)
-- Quem lê: qualquer pessoa aprovada de nível leitor ou mais.
-- Quem grava: administrador, ou quem tem a função "comunicacao" (a regra de escrita é a do banco, não só a da tela).
-- Não altera nem apaga nada existente. Pode rodar mais de uma vez.
-- Rodar UMA vez no Supabase: SQL Editor › New query › colar tudo › Run.

insert into public.colecoes(nome, funcao_escrita, nivel_leitura, nivel_escrita, sensivel) values
  ('com_quadros', 'comunicacao', 'leitor', 'administrador', false),
  ('com_cartoes', 'comunicacao', 'leitor', 'administrador', false)
on conflict (nome) do update
  set funcao_escrita = excluded.funcao_escrita,
      nivel_leitura  = excluded.nivel_leitura,
      nivel_escrita  = excluded.nivel_escrita,
      sensivel       = excluded.sensivel;

-- Conferência (deve listar as duas linhas):
select nome, funcao_escrita, nivel_leitura, nivel_escrita, sensivel
from public.colecoes
where nome in ('com_quadros', 'com_cartoes')
order by nome;
