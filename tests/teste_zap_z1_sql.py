# Teste do ZAP Z1 (migração 0035) no PostgreSQL de verdade: @menção, "visto por", enquete e confirmação de presença.
import json, sys
from supabase_falso import SupabaseFalso, preparar_banco, psql, ErroBanco, lit

DB = 'prt_zap_z1'
preparar_banco(DB)
sb = SupabaseFalso('http://teste.local', DB)
A = sb.criar_conta('a@t.org', 'x', 'Ana Admin', nivel='administrador', status='aprovado')
B = sb.criar_conta('b@t.org', 'x', 'Beto Membro', nivel='leitor', status='aprovado')
C = sb.criar_conta('c@t.org', 'x', 'Cris Fora', nivel='leitor', status='aprovado')
E = sb.criar_conta('e@t.org', 'x', 'Edu Membro', nivel='leitor', status='aprovado')
ok = 0; falhas = []


def chamar(uid, sql, papel='authenticated'):
    return psql(sql, DB, papel, uid)


def fn(uid, sql):
    l = chamar(uid, 'select ' + sql)
    return json.loads(l[-1]) if l and l[-1][:1] in '{["' else (l[-1] if l else None)


def confere(nome, cond, extra=''):
    global ok
    if cond: ok += 1
    else: falhas.append(nome + (' → ' + str(extra) if extra else ''))


def erra(nome, uid, sql, trecho=''):
    try:
        chamar(uid, 'select ' + sql); falhas.append(nome + ' (deveria dar erro)')
    except ErroBanco as e:
        confere(nome, (not trecho) or trecho.lower() in str(e).lower(), e)


cid = fn(A, "public.conv_criar('Grupo Z1', '')")['id']
cod = fn(A, f"public.conv_detalhes('{cid}')")['codigo']
for u in (B, E): chamar(u, f"select public.conv_entrar('{cod}')")
msgs = lambda uid, apos=0: fn(uid, f"public.conv_mensagens('{cid}', {apos}, 100)")['mensagens']

# 1) menção: só quem é da conversa conta; Cris (de fora) e eu mesmo não contam
r = fn(A, f"public.conv_enviar('{cid}', 'Oi @Beto Membro e @Cris Fora', null, array['{B}', '{C}', '{A}']::uuid[])")
mA = [m for m in msgs(A) if m['id'] == r['id']][0]
confere('menção guarda só quem é da conversa (e não a própria pessoa)', mA['citados'] == [B], mA['citados'])
mB = [m for m in msgs(B) if m['id'] == r['id']][0]
confere('o citado vê que foi citado', mB['eu_citado'] is True)
mE = [m for m in msgs(E) if m['id'] == r['id']][0]
confere('quem não foi citado não aparece como citado', mE['eu_citado'] is False)
r2 = fn(A, f"public.conv_enviar('{cid}', 'sem menção')")
confere('envio antigo (3 argumentos) continua funcionando', bool(r2.get('id')))

# 2) visto por: só o autor vê, e só depois que a pessoa abriu a conversa
mA = [m for m in msgs(A) if m['id'] == r['id']][0]
confere('autor vê quem já viu (Beto e Edu abriram a conversa)', sorted(mA['lidos']) == ['Beto Membro', 'Edu Membro'], mA['lidos'])
confere('quem recebeu não vê a lista de "visto por"', [m for m in msgs(B) if m['id'] == r['id']][0]['lidos'] is None)
r3 = fn(B, f"public.conv_enviar('{cid}', 'resposta do Beto')")
m3 = [m for m in msgs(B) if m['id'] == r3['id']][0]
confere('mensagem nova ainda sem leitores', m3['lidos'] == [], m3['lidos'])
msgs(A)  # Ana abre a conversa
m3 = [m for m in msgs(B) if m['id'] == r3['id']][0]
confere('depois que Ana abre, Beto vê "visto por Ana"', m3['lidos'] == ['Ana Admin'], m3['lidos'])

# 3) enquete
e = fn(A, f"public.conv_enquete('{cid}', 'Qual horário?', array['9h', '14h', '  ', '19h'], 'enquete', '')")
me = [m for m in msgs(B) if m['id'] == e['id']][0]
confere('enquete é mensagem do tipo enquete com 3 opções (a vazia é descartada)', me['tipo'] == 'enquete' and [o['t'] for o in me['enquete']['opcoes']] == ['9h', '14h', '19h'], me['enquete'])
erra('enquete com 1 opção é recusada', A, f"public.conv_enquete('{cid}', 'x', array['só uma'], 'enquete', '')", '2 a 6')
erra('enquete com 7 opções é recusada', A, f"public.conv_enquete('{cid}', 'x', array['1','2','3','4','5','6','7'], 'enquete', '')", '2 a 6')
erra('pergunta vazia é recusada', A, f"public.conv_enquete('{cid}', '  ', array['a','b'], 'enquete', '')")
erra('quem é de fora não cria enquete', C, f"public.conv_enquete('{cid}', 'x', array['a','b'], 'enquete', '')", 'participa')
chamar(B, f"select public.conv_votar('{e['id']}', 1)")
chamar(E, f"select public.conv_votar('{e['id']}', 1)")
chamar(A, f"select public.conv_votar('{e['id']}', 2)")
me = [m for m in msgs(B) if m['id'] == e['id']][0]['enquete']
confere('totais: 0, 2, 1', [o['n'] for o in me['opcoes']] == [0, 2, 1] and me['total'] == 3, me)
confere('Beto vê o próprio voto na opção 14h', [o['eu'] for o in me['opcoes']] == [False, True, False], me)
confere('nomes de quem votou aparecem', sorted(me['opcoes'][1]['quem']) == ['Beto Membro', 'Edu Membro'], me['opcoes'][1])
chamar(B, f"select public.conv_votar('{e['id']}', 0)")
me = [m for m in msgs(B) if m['id'] == e['id']][0]['enquete']
confere('trocar o voto move o voto (não duplica)', [o['n'] for o in me['opcoes']] == [1, 1, 1] and me['total'] == 3, me)
chamar(B, f"select public.conv_votar('{e['id']}', null)")
me = [m for m in msgs(B) if m['id'] == e['id']][0]['enquete']
confere('tirar o voto', me['total'] == 2, me)
erra('opção inexistente é recusada', B, f"public.conv_votar('{e['id']}', 5)", 'inválida')
erra('quem é de fora não vota', C, f"public.conv_votar('{e['id']}', 0)", 'não encontrada')
conf = fn(A, f"public.conv_enviar('{cid}', 'x')")
erra('não se vota em mensagem comum', B, f"public.conv_votar('{conf['id']}', 0)", 'não encontrada')

# 4) mudança de voto aparece para quem busca só as novas (cursor)
ate = fn(B, f"public.conv_mensagens('{cid}', 0, 100)")['ate']
chamar(E, f"select public.conv_votar('{e['id']}', 0)")
novas = fn(B, f"public.conv_mensagens('{cid}', {ate}, 100)")['mensagens']
confere('voto novo faz a enquete reaparecer nas "novas"', any(m['id'] == e['id'] for m in novas))

# 5) presença
p = fn(A, f"public.conv_enquete('{cid}', 'Encontro de 20/12', array[]::text[], 'presenca', 'Sábado, 9h')")
mp = [m for m in msgs(B) if m['id'] == p['id']][0]
confere('presença tem as 4 opções fixas', [o['t'] for o in mp['enquete']['opcoes']] == ['Presencial', 'Virtual', 'Ainda não sei', 'Não vou'], mp['enquete'])
confere('presença guarda quando e título', mp['enquete']['quando'] == 'Sábado, 9h' and mp['texto'].startswith('Confirmação de presença'), mp)
chamar(B, f"select public.conv_votar('{p['id']}', 0)")
mp = [m for m in msgs(A) if m['id'] == p['id']][0]['enquete']
confere('confirmar presença conta 1 Presencial', mp['opcoes'][0]['n'] == 1 and mp['opcoes'][0]['quem'] == ['Beto Membro'], mp)

# 6) apagar enquete esconde o resultado; votos antigos não vazam
chamar(A, f"select public.conv_apagar('{e['id']}')")
ma = [m for m in msgs(B) if m['id'] == e['id']][0]
confere('enquete apagada não mostra resultado', ma['apagada'] and ma['enquete'] is None)
erra('não se vota em enquete apagada', B, f"public.conv_votar('{e['id']}', 0)", 'não encontrada')

# 7) acesso
confere('conversa_votos sem acesso direto', chamar(B, "select count(*) from public.conversa_votos")[-1] == '0')
try:
    chamar(None, f"select public.conv_votar('{p['id']}', 0)", papel='anon'); falhas.append('anônimo votou')
except ErroBanco as e2:
    confere('anônimo não vota', 'permission denied' in str(e2).lower(), e2)
try:
    chamar(B, f"select public.pr_conv_enquete_json('{p['id']}')"); falhas.append('função auxiliar chamável pelo navegador')
except ErroBanco as e2:
    confere('função auxiliar não é chamável pelo navegador', 'permission denied' in str(e2).lower(), e2)
sup = psql("select count(*) from public.conversa_mensagens where tipo = 'enquete'", DB)[-1]
confere('constraint de tipo existe', psql("select count(*) from pg_constraint where conname = 'conversa_msg_tipo_ck'", DB)[-1] == '1')

print(f'{ok} verificações aprovadas, {len(falhas)} falhas')
for f in falhas: print(' FALHA:', f)
sys.exit(1 if falhas else 0)
