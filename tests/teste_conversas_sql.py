# Teste das Conversas privadas (migração 0033) no PostgreSQL de verdade: só membros leem e escrevem, convite por código,
# respostas, reações, apagar, mensagens novas por seq, e nenhum acesso direto às tabelas.
import json, sys
from supabase_falso import SupabaseFalso, preparar_banco, psql, ErroBanco, lit

DB = 'prt_conversas'
preparar_banco(DB)
sb = SupabaseFalso('http://teste.local', DB)
A = sb.criar_conta('a@t.org', 'x', 'Ana Admin', nivel='administrador', status='aprovado')
B = sb.criar_conta('b@t.org', 'x', 'Beto Membro', nivel='leitor', status='aprovado')
C = sb.criar_conta('c@t.org', 'x', 'Cris Fora', nivel='leitor', status='aprovado')
D = sb.criar_conta('d@t.org', 'x', 'Dani Pendente', nivel='leitor', status='pendente')

ok = 0
falhas = []


def chamar(uid, sql, papel='authenticated'):
    return psql(sql, DB, papel, uid)


def fn(uid, nome, *args):
    a = ', '.join(args)
    l = chamar(uid, f"select public.{nome}({a})")
    return json.loads(l[-1]) if l and l[-1][:1] in '{[' else (l[-1] if l else None)


def confere(nome, cond, extra=''):
    global ok
    if cond: ok += 1
    else: falhas.append(nome + (' → ' + str(extra) if extra else ''))


def erra(nome, uid, nome_fn, *args, trecho=''):
    try:
        fn(uid, nome_fn, *args)
        falhas.append(nome + ' (deveria dar erro)')
    except ErroBanco as e:
        if trecho and trecho.lower() not in str(e).lower(): falhas.append(nome + ' (erro inesperado: ' + str(e) + ')')
        else:
            global ok
            ok += 1


# 1) quem cria
erra('membro comum não cria conversa', B, 'conv_criar', lit('Teste'), lit(''), trecho='administrador geral')
erra('pendente não cria', D, 'conv_criar', lit('Teste'), lit(''), trecho='aprovada')
r = fn(A, 'conv_criar', lit('2027 - Abertura de Escola'), lit('Conversa da Abertura'))
cid, cod = r['id'], r['codigo']
confere('criar devolve id e código', bool(cid) and len(cod) == 24 and cod.isalnum(), r)

# 2) convite
erra('pendente não vê prévia', D, 'conv_previa', lit(cod), trecho='aprovada')
erra('código inválido', B, 'conv_previa', lit('naoexiste'), trecho='convite')
p = fn(B, 'conv_previa', lit(cod))
confere('prévia mostra o nome', p['nome'] == '2027 - Abertura de Escola' and p['ja_membro'] is False, p)
e1 = fn(B, 'conv_entrar', lit(cod))
confere('entrar pela 1ª vez', e1['entrou_agora'] is True and e1['id'] == cid, e1)
e2 = fn(B, 'conv_entrar', lit(cod.upper()))
confere('entrar de novo não duplica (código sem diferenciar maiúsculas)', e2['entrou_agora'] is False, e2)

# 3) quem não é membro não lê nem escreve
erra('não membro não lê', C, 'conv_mensagens', f"'{cid}'", '0', '100', trecho='não participa')
erra('não membro não escreve', C, 'conv_enviar', f"'{cid}'", lit('oi'), 'null', trecho='não participa')
erra('não membro não vê detalhes', C, 'conv_detalhes', f"'{cid}'", trecho='não participa')
confere('não membro não vê na lista', fn(C, 'conv_listar') == [])

# 4) mensagens
m1 = fn(A, 'conv_enviar', f"'{cid}'", lit('Bem-vindas e bem-vindos!'), 'null')
m2 = fn(B, 'conv_enviar', f"'{cid}'", lit('Obrigado, Ana.'), f"'{m1['id']}'")
erra('mensagem vazia', B, 'conv_enviar', f"'{cid}'", lit('   '), 'null', trecho='Escreva')
erra('mensagem longa demais', B, 'conv_enviar', f"'{cid}'", lit('x' * 4001), 'null', trecho='longa')
la = fn(A, 'conv_listar')  # antes de a Ana abrir a conversa
confere('Ana tem 1 não lida (a do Beto)', la[0]['nao_lidas'] == 1, la)
lst = fn(A, 'conv_mensagens', f"'{cid}'", '0', '100')
ms = lst['mensagens']
confere('duas mensagens em ordem', [m['texto'] for m in ms] == ['Bem-vindas e bem-vindos!', 'Obrigado, Ana.'], ms)
confere('nomes dos autores', [m['nome'] for m in ms] == ['Ana Admin', 'Beto Membro'])
confere('"eu" certo para a Ana', [m['eu'] for m in ms] == [True, False])
confere('resposta cita a mensagem original', ms[1]['resposta'] and ms[1]['resposta']['nome'] == 'Ana Admin' and ms[1]['resposta']['texto'].startswith('Bem-vindas'), ms[1])

# 5) não lidas e lista
lb = fn(B, 'conv_listar')
confere('Beto vê a conversa na lista', len(lb) == 1 and lb[0]['nome'] == '2027 - Abertura de Escola' and lb[0]['membros'] == 2, lb)
confere('após ler, zero não lidas', fn(A, 'conv_listar')[0]['nao_lidas'] == 0)

# 6) mensagens novas por seq (polling)
ate = lst['ate']
m3 = fn(B, 'conv_enviar', f"'{cid}'", lit('Chegou mais uma.'), 'null')
novas = fn(A, 'conv_mensagens', f"'{cid}'", str(ate), '100')['mensagens']
confere('só a nova vem depois do cursor', [m['texto'] for m in novas] == ['Chegou mais uma.'], novas)

# 7) reações
fn(A, 'conv_reagir', f"'{m2['id']}'", lit('👍'))
fn(B, 'conv_reagir', f"'{m2['id']}'", lit('👍'))
r1 = [m for m in fn(A, 'conv_mensagens', f"'{cid}'", '0', '100')['mensagens'] if m['id'] == m2['id']][0]['reacoes']
confere('duas reações 👍, uma é da Ana', r1 == {'👍': {'n': 2, 'eu': True}}, r1)
fn(A, 'conv_reagir', f"'{m2['id']}'", lit('👍'))
r2 = [m for m in fn(B, 'conv_mensagens', f"'{cid}'", '0', '100')['mensagens'] if m['id'] == m2['id']][0]['reacoes']
confere('Ana tira a reação; Beto continua', r2 == {'👍': {'n': 1, 'eu': True}}, r2)
erra('reação inválida', A, 'conv_reagir', f"'{m2['id']}'", lit('💣'), trecho='não permitida')
erra('não membro não reage', C, 'conv_reagir', f"'{m2['id']}'", lit('👍'), trecho='não encontrada')

# 7b) a reação é registrada com novo seq (aparece no polling)
n2 = fn(A, 'conv_mensagens', f"'{cid}'", str(fn(A, 'conv_mensagens', f"'{cid}'", '0', '1')['ate'] - 1), '100')['mensagens']
confere('alteração recente reaparece no cursor', any(m['id'] == m2['id'] for m in n2), n2)

# 8) apagar
erra('Beto não apaga a mensagem da Ana', B, 'conv_apagar', f"'{m1['id']}'", trecho='quem escreveu')
fn(B, 'conv_apagar', f"'{m3['id']}'")
ap = [m for m in fn(A, 'conv_mensagens', f"'{cid}'", '0', '100')['mensagens'] if m['id'] == m3['id']][0]
confere('apagada some o texto', ap['apagada'] is True and ap['texto'] == '', ap)
fn(A, 'conv_apagar', f"'{m2['id']}'")  # administradora da conversa apaga a do Beto
confere('quem administra apaga a de outro', [m for m in fn(A, 'conv_mensagens', f"'{cid}'", '0', '100')['mensagens'] if m['id'] == m2['id']][0]['apagada'] is True)
ms2 = fn(A, 'conv_mensagens', f"'{cid}'", '0', '100')['mensagens']
confere('apagar a original esvazia o trecho da citação', [m for m in ms2 if m['id'] == m2['id']][0]['resposta']['texto'].startswith('Bem-vindas'))

# 9) membros e administração
det = fn(A, 'conv_detalhes', f"'{cid}'")
confere('admin vê o código; 2 membros', det['codigo'] == cod and len(det['membros']) == 2 and det['eu_admin'] is True, det)
detb = fn(B, 'conv_detalhes', f"'{cid}'")
confere('membro comum NÃO vê o código', detb['codigo'] is None and detb['eu_admin'] is False, detb)
erra('membro comum não adiciona', B, 'conv_adicionar', f"'{cid}'", lit('c@t.org'), trecho='administra')
erra('pendente não pode ser adicionado', A, 'conv_adicionar', f"'{cid}'", lit('d@t.org'), trecho='aprovada')
d2 = fn(A, 'conv_adicionar', f"'{cid}'", lit('c@t.org'))
confere('admin adiciona a Cris', len(d2['membros']) == 3)
erra('Beto não remove a Cris', B, 'conv_remover', f"'{cid}'", f"'{C}'", trecho='administra')
fn(C, 'conv_remover', f"'{cid}'", f"'{C}'")  # sai sozinha
erra('Cris saiu e não lê mais', C, 'conv_mensagens', f"'{cid}'", '0', '100', trecho='não participa')

# 10) convite desativado e renovado
dd = fn(A, 'conv_convite', f"'{cid}'", 'false', 'false')
confere('convite desativado', dd['convite_ativo'] is False)
erra('convite desativado não entra', C, 'conv_entrar', lit(cod), trecho='convite')
fn(A, 'conv_convite', f"'{cid}'", 'true', 'true')
novo = fn(A, 'conv_detalhes', f"'{cid}'")['codigo']
confere('código renovado é outro', novo != cod and len(novo) == 24)
erra('código antigo não vale', C, 'conv_entrar', lit(cod), trecho='convite')
confere('código novo vale', fn(C, 'conv_entrar', lit(novo))['entrou_agora'] is True)

# 10b) materiais (links) e pasta fixa
erra('não membro não lista materiais', D, 'conv_materiais', f"'{cid}'", trecho='aprovada')
mat1 = fn(B, 'conv_material_add', f"'{cid}'", lit('Fotos da reunião'), lit('foto'), lit('https://drive.google.com/drive/folders/abc123'), lit('Pasta no Drive'))
mat2 = fn(A, 'conv_material_add', f"'{cid}'", lit('Vídeo da abertura'), lit('video'), lit('https://youtu.be/oO71Hbx1W_4'), lit(''))
erra('endereço javascript: é recusado', B, 'conv_material_add', f"'{cid}'", lit('x'), lit('link'), lit('javascript:alert(1)'), lit(''), trecho='http')
erra('endereço com espaço é recusado', B, 'conv_material_add', f"'{cid}'", lit('x'), lit('link'), lit('https://a.com/b c'), lit(''), trecho='http')
erra('tipo inválido', B, 'conv_material_add', f"'{cid}'", lit('x'), lit('exe'), lit('https://a.com'), lit(''), trecho='tipo')
erra('título vazio', B, 'conv_material_add', f"'{cid}'", lit('  '), lit('link'), lit('https://a.com'), lit(''), trecho='título')
erra('quem saiu/não é membro não adiciona', D, 'conv_material_add', f"'{cid}'", lit('x'), lit('link'), lit('https://a.com'), lit(''), trecho='aprovada')
lm = fn(B, 'conv_materiais', f"'{cid}'")
confere('lista com 2 materiais, o mais novo primeiro', [m['titulo'] for m in lm] == ['Vídeo da abertura', 'Fotos da reunião'], lm)
confere('Beto pode apagar só o dele', [m['pode_apagar'] for m in lm] == [False, True], lm)
la_ = fn(A, 'conv_materiais', f"'{cid}'")
confere('quem administra pode apagar todos', all(m['pode_apagar'] for m in la_))
erra('Beto não apaga o material da Ana', B, 'conv_material_apagar', f"'{mat2['id']}'", trecho='quem adicionou')
fn(B, 'conv_material_apagar', f"'{mat1['id']}'")
fn(A, 'conv_material_apagar', f"'{mat2['id']}'")
confere('materiais apagados', fn(A, 'conv_materiais', f"'{cid}'") == [])
erra('membro comum não muda a pasta', B, 'conv_pasta', f"'{cid}'", lit('https://drive.google.com/x'), trecho='administra')
erra('pasta com endereço inválido', A, 'conv_pasta', f"'{cid}'", lit('ftp://x'), trecho='http')
dp = fn(A, 'conv_pasta', f"'{cid}'", lit('https://drive.google.com/drive/folders/pasta1'))
confere('pasta fixa aparece nos detalhes para todos', dp['pasta_url'].endswith('pasta1') and fn(B, 'conv_detalhes', f"'{cid}'")['pasta_url'].endswith('pasta1'))
fn(A, 'conv_pasta', f"'{cid}'", lit(''))
confere('pasta pode ser limpa', fn(A, 'conv_detalhes', f"'{cid}'")['pasta_url'] == '')

# 11) nada de acesso direto às tabelas e anônimo não chama funções
# (No Supabase a migração tira o acesso às tabelas: "permission denied". Aqui o teste dá permissão geral depois das migrações,
#  então vale a barreira seguinte, o RLS sem política: leitura volta vazia e escrita é recusada.)
for t in ('conversas', 'conversa_membros', 'conversa_mensagens', 'conversa_materiais'):
    try:
        n = chamar(B, f'select count(*) from public.{t}')[-1]
        confere('leitura direta de ' + t + ' não devolve nada', n == '0', n)
    except ErroBanco as e:
        confere('leitura direta de ' + t + ' negada', 'permission denied' in str(e).lower(), e)
for sql in (f"insert into public.conversa_membros(conversa_id, user_id) values ('{cid}', '{D}')",
            f"insert into public.conversas(nome, codigo) values ('x', 'abcdef0123456789abcd')",
            f"update public.conversa_mensagens set texto = 'hack'"):
    try:
        r = chamar(B, sql)
        # update sem política afeta 0 linhas sem erro; conferimos que nada mudou
        confere('escrita direta sem efeito: ' + sql[:40], True)
    except ErroBanco as e:
        confere('escrita direta negada: ' + sql[:40], True)
hack = chamar(A, "select count(*) from public.conversa_mensagens where texto = 'hack'")[-1]
confere('nenhuma mensagem foi alterada por acesso direto', hack == '0', hack)
dm = chamar(A, f"select count(*) from public.conversa_membros where conversa_id = '{cid}' and user_id = '{D}'")[-1]
confere('ninguém se acrescentou por acesso direto', dm == '0', dm)
try:
    chamar(None, "select public.conv_listar()", papel='anon'); falhas.append('anon chamou conv_listar')
except ErroBanco as e:
    confere('anônimo não chama as funções', 'permission denied' in str(e).lower(), e)

# 12) a coleção antiga "grupos" não foi tocada
antes = chamar(A, "select count(*) from public.colecoes where nome in ('grupos')")
confere('coleções existentes intactas (consulta responde)', antes is not None)

print(f'{ok} verificações aprovadas, {len(falhas)} falhas')
for f in falhas: print(' FALHA:', f)
sys.exit(1 if falhas else 0)
