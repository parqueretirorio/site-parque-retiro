# Teste dos avisos no celular das Conversas (migração 0034) no PostgreSQL de verdade.
# Confere: inscrição só de conta aprovada, só a própria pessoa mexe nela, limite de 8 aparelhos, endpoint https, chave privada nunca
# chega ao navegador, tabelas sem acesso direto e, principalmente, que o gatilho de aviso NUNCA impede a mensagem de ser salva
# (aqui o PostgreSQL de teste não tem pg_net, então o gatilho cai no tratamento de erro).
import json, sys
from supabase_falso import SupabaseFalso, preparar_banco, psql, ErroBanco, lit

DB = 'prt_push'
preparar_banco(DB)
sb = SupabaseFalso('http://teste.local', DB)
A = sb.criar_conta('a@t.org', 'x', 'Ana Admin', nivel='administrador', status='aprovado')
B = sb.criar_conta('b@t.org', 'x', 'Beto Membro', nivel='leitor', status='aprovado')
D = sb.criar_conta('d@t.org', 'x', 'Dani Pendente', nivel='leitor', status='pendente')
ok = 0; falhas = []


def chamar(uid, sql, papel='authenticated'):
    return psql(sql, DB, papel, uid)


def confere(nome, cond, extra=''):
    global ok
    if cond: ok += 1
    else: falhas.append(nome + (' → ' + str(extra) if extra else ''))


def erra(nome, uid, sql, trecho=''):
    try:
        chamar(uid, sql); falhas.append(nome + ' (deveria dar erro)')
    except ErroBanco as e:
        confere(nome, (not trecho) or trecho.lower() in str(e).lower(), e)


EP = lambda n: f"https://push.exemplo.org/send/{n}" + 'x' * 30
P256 = 'B' * 60; AUTH = 'a' * 20
reg = lambda uid, n, extra='': chamar(uid, f"select public.push_registrar({lit(EP(n))}, {lit(P256)}, {lit(AUTH)}, {lit('Teste')})")
su = lambda sql: chamar(None, sql, papel=None)  # dono do banco (ignora RLS), só para conferir
conta = lambda q='': int(su(f"select count(*) from public.push_inscricoes {q}")[-1])

# 1) chave pública: nula até a função de servidor criar; a privada nunca é devolvida
confere('push_chave sem chaves devolve vazio', chamar(B, "select coalesce(public.push_chave(), 'NULO')")[-1] == 'NULO')
chamar(None, "insert into public.push_config(id, publica, privada) values (1, 'PUBLICA_xxxxxxxxxxxxxxxxxxxxxxxx', 'PRIVADA_SECRETA_yyyyyyyyyyyyyyyy')", papel=None)
v = chamar(B, "select public.push_chave()")[-1]
confere('push_chave devolve a pública', v.startswith('PUBLICA_'), v)
confere('a privada não aparece na resposta', 'PRIVADA' not in v)
confere('autenticado não vê a chave privada por acesso direto', chamar(B, "select count(*) from public.push_config")[-1] == '0')

# 2) inscrição
reg(B, 1); confere('Beto se inscreve', conta(f"where user_id = '{B}'") == 1)
reg(B, 1); confere('inscrever de novo o mesmo aparelho não duplica', conta(f"where user_id = '{B}'") == 1)
reg(A, 1); confere('o mesmo aparelho em outra conta passa para a nova dona', conta(f"where user_id = '{A}'") == 1 and conta(f"where user_id = '{B}'") == 0)
for n in range(2, 13): reg(B, n)
confere('no máximo 8 aparelhos por pessoa', conta(f"where user_id = '{B}'") == 8, conta(f"where user_id = '{B}'"))
erra('endereço http (sem s) é recusado', B, f"select public.push_registrar('http://x.org/a', {lit(P256)}, {lit(AUTH)}, '')")
erra('chave curta é recusada', B, f"select public.push_registrar({lit(EP(99))}, 'curta', {lit(AUTH)}, '')")
erra('conta pendente não se inscreve', D, f"select public.push_registrar({lit(EP(50))}, {lit(P256)}, {lit(AUTH)}, '')", 'aprovada')
erra('conta pendente não lê a chave', D, "select public.push_chave()", 'aprovada')

# 3) remover: só a própria
chamar(B, f"select public.push_remover({lit(EP(5))})")
confere('Beto remove o seu aparelho', conta(f"where endpoint = {lit(EP(5))}") == 0)
chamar(B, f"select public.push_remover({lit(EP(1))})")
confere('Beto não remove aparelho de outra pessoa', conta(f"where endpoint = {lit(EP(1))}") == 1)

# 4) sem acesso direto às tabelas
for t in ('push_inscricoes', 'push_config'):
    try:
        confere('leitura direta não devolve linhas: ' + t, chamar(B, f"select count(*) from public.{t}")[-1] == '0')
    except ErroBanco:
        confere('leitura direta negada: ' + t, True)
try:
    chamar(None, "select public.push_chave()", papel='anon'); falhas.append('anon chamou push_chave')
except ErroBanco as e:
    confere('anônimo não chama push_chave', 'permission denied' in str(e).lower(), e)
try:
    chamar(B, "select public.pr_conv_avisar()"); falhas.append('função do gatilho chamada direto')
except ErroBanco as e:
    confere('função do gatilho não é chamável pelo navegador', True)

# 5) o gatilho nunca impede a mensagem
cid = json.loads(chamar(A, "select public.conv_criar('Teste push', '')")[-1])['id']
cod = json.loads(chamar(A, f"select public.conv_detalhes('{cid}')")[-1])['codigo']
chamar(B, f"select public.conv_entrar('{cod}')")
r = json.loads(chamar(B, f"select public.conv_enviar('{cid}', 'olá com gatilho')")[-1])
confere('mensagem é salva mesmo sem pg_net (gatilho não bloqueia)', bool(r.get('id')), r)
n = su(f"select count(*) from public.conversa_mensagens where conversa_id = '{cid}'")[-1]
confere('mensagem está no banco', n == '1', n)
col = chamar(A, "select count(*) from information_schema.columns where table_name = 'conversa_mensagens' and column_name = 'avisado_em'")[-1]
confere('coluna avisado_em existe', col == '1')
# a mensagem do navegador não expõe avisado_em
m = chamar(A, f"select public.conv_mensagens('{cid}', 0, 10)")[-1]
confere('conv_mensagens não expõe avisado_em', 'avisado_em' not in m)

print(f'{ok} verificações aprovadas, {len(falhas)} falhas')
for f in falhas: print(' FALHA:', f)
sys.exit(1 if falhas else 0)
