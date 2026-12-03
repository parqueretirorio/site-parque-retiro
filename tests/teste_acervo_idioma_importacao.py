# Teste do campo Idioma no acervo, do exemplar "0 = a conferir" e da importação de lista de livros (só acrescenta, confere duplicados,
# pede confirmação, é repetível sem duplicar). Dados fictícios, no navegador. Rodar a partir da pasta do site:
#   python3 tests/teste_acervo_idioma_importacao.py
import asyncio, subprocess, time, os, json, tempfile
from playwright.async_api import async_playwright
SITE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT=8791
srv=subprocess.Popen(["python3","-m","http.server",str(PORT),"-d",SITE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
U=f"http://localhost:{PORT}/"
def ok(c,m):
    print(("OK  " if c else "FALHOU ")+m); assert c,m
async def aba(pg,t):
    await pg.evaluate("t=>{const b=document.querySelector(`[data-tab=${t}]`);const c=b&&b.closest('.area-col');if(c&&!c.classList.contains('aberta')&&!document.querySelector('.areas.inicio'))c.querySelector('.area-head, button, h2')&&c.querySelector('.area-head, button, h2').click()}",t)
    await pg.click(f'[data-tab="{t}"]')
async def db(pg,k,d=None): return await pg.evaluate("([k,d])=>PR_DADOS.db.get(k,d)",[k,d if d is not None else []])
LISTA={'tipo':'pr-acervo-lista','versao':1,'livros':[
 {'titulo':'Fala Silo -2002','autor':'A definir','idioma':'Português','exemplares':13,'obs':''},
 {'titulo':'Humanizar la Tierra, 1997','autor':'A definir','idioma':'Espanhol','exemplares':1,'obs':''},
 {'titulo':'Luz en el umbral','autor':'Rosita Ergas','idioma':'Espanhol','exemplares':1,'obs':''},
 {'titulo':'Canarias 78','autor':'A definir','idioma':'Espanhol','exemplares':0,'obs':'Sem quantidade'},
 {'titulo':'Fala de Silo','autor':'Silo','idioma':'Português','exemplares':2,'obs':''},   # já existe no acervo (semente)
 {'titulo':'Luz en el umbral','autor':'Rosita Ergas','idioma':'Espanhol','exemplares':5,'obs':''},  # repetido na lista
 {'titulo':'','autor':'x','exemplares':1}]}
async def main():
    tmp=tempfile.mkdtemp(); fl=os.path.join(tmp,'lista.json'); json.dump(LISTA,open(fl,'w',encoding='utf-8'),ensure_ascii=False)
    fx=os.path.join(tmp,'invalido.json'); open(fx,'w').write('{"tipo":"outra-coisa"}')
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(accept_downloads=True); await ctx.add_init_script("try{localStorage.setItem('pr_imp2611_auto','true')}catch(e){}"); pg=await ctx.new_page()
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        pg.on("dialog",lambda d:asyncio.ensure_future(d.accept()))
        net=[]; pg.on("request",lambda r:net.append(r.url) if not r.url.startswith(U) and not r.url.startswith("data:") and 'cdnjs' not in r.url and 'fonts.' not in r.url else None)
        await pg.goto(U+"login.html"); await pg.click('[data-m="cadastro"]')
        await pg.fill('#n','Admin Teste'); await pg.fill('#e','admin@teste.com'); await pg.fill('#s','senha12345'); await pg.fill('#s2','senha12345'); await pg.fill('#w','21999990000')
        await pg.check('#cc-lgpd-ok'); await pg.click('#f button.btn-large')
        await pg.wait_for_url("**/area-restrita.html")

        # ---------- 1. Cadastro com Idioma e exemplar 0
        await aba(pg,'acervo'); await pg.click('[data-bs="gestao"]')
        ok(await pg.locator('#g-i').count()==1,"campo Idioma aparece no cadastro do livro")
        ok(await pg.get_attribute('#g-n','min')=='0',"exemplares aceita 0 (a conferir)")
        await pg.fill('#g-t','Livro Teste Um'); await pg.fill('#g-a','Autor Um'); await pg.fill('#g-i','Espanhol'); await pg.fill('#g-l','Estante 1'); await pg.fill('#g-n','0')
        await pg.click('#fl button.btn-large')
        L=await db(pg,'livros'); novo=[l for l in L if l['titulo']=='Livro Teste Um'][0]
        ok(novo['idioma']=='Espanhol' and novo['exemplares']==0,"livro gravado com idioma e 0 exemplar (não vira 1)")
        ok('Espanhol' in await pg.inner_text('.doc-table'),"tabela de gestão mostra a coluna/valor Idioma")
        await pg.fill('#g-t','Livro Teste Dois'); await pg.fill('#g-a','Autor Dois'); await pg.fill('#g-l','Estante 2'); await pg.fill('#g-n','3')
        await pg.click('#fl button.btn-large')
        ok([l for l in await db(pg,'livros') if l['titulo']=='Livro Teste Dois'][0].get('idioma','')=='',"idioma é opcional")
        # livro antigo sem campo idioma continua igual (1 exemplar por padrão)
        sem=await pg.evaluate("()=>{const l=PR_DADOS.db.get('livros',[]);l.push({id:'velho',titulo:'Livro Velho',autor:'X',local:'Y'});PR_DADOS.db.set('livros',l);return 1}")
        # ---------- 2. Consulta: busca por idioma e selo a conferir
        await pg.goto(U+"area-restrita.html"); await pg.wait_for_selector('[data-tab]'); await aba(pg,'acervo')
        await pg.fill('#q','espanhol'); ok('Livro Teste Um' in await pg.inner_text('#grid') and 'Livro Teste Dois' not in await pg.inner_text('#grid'),"consulta encontra livros pelo idioma")
        ok('Espanhol' in await pg.inner_text('#grid'),"consulta mostra o idioma do livro")
        # ---------- 3. Importação
        await pg.click('[data-bs="gestao"]'); await pg.click('#imp-det summary')
        antes=len(await db(pg,'livros'))
        async with pg.expect_download() as dl: await pg.click('#imp-bk')
        d=await dl.value; cop=json.load(open(await d.path(),encoding='utf-8'))
        ok(cop['tipo']=='pr-acervo-copia' and len(cop['livros'])==antes,"cópia do acervo baixada antes de importar, com todos os livros")
        await pg.set_input_files('#imp-f',fx); ok('não é uma lista' in await pg.inner_text('#imp-out'),"arquivo de outro tipo é recusado sem gravar")
        ok(len(await db(pg,'livros'))==antes,"nada mudou após arquivo recusado")
        await pg.set_input_files('#imp-f',fl); await pg.wait_for_selector('#imp-ok')
        tx=await pg.inner_text('#imp-out')
        ok('4 livro(s) novo(s)' in tx,"prévia: 4 novos (Fala Silo, Humanizar, Luz, Canarias)")
        ok('1 já existe' in tx and '1 repetido' in tx and '1 linha(s) inválida' in tx,"prévia: aponta existente, repetido e inválido")
        ok(len(await db(pg,'livros'))==antes,"a prévia não grava nada")
        await pg.click('#imp-ok')
        L=await db(pg,'livros'); ok(len(L)==antes+4,"importação adicionou só os 4 livros novos")
        can=[l for l in L if l['titulo']=='Canarias 78'][0]; luz=[l for l in L if l['titulo']=='Luz en el umbral'][0]; fala=[l for l in L if l['titulo']=='Fala Silo -2002'][0]
        ok(can['exemplares']==0 and fala['exemplares']==13 and luz['exemplares']==1 and luz['autor']=='Rosita Ergas',"quantidades e autor reconhecido gravados; repetido não somou")
        ok(can['autor']=='A definir' and can['local']=='' and fala['idioma']=='Português',"autor 'A definir', localização vazia, idioma gravado")
        ok(all(l['id'] for l in L) and len({l['id'] for l in L})==len(L),"todos os livros têm id único")
        ok([l for l in L if l['id']=='velho'][0]['titulo']=='Livro Velho' and any(l['titulo']=='Fala de Silo' and l['exemplares']==1 for l in L),"livros anteriores ficaram intactos (o existente não foi alterado)")
        ok('4 livro(s) adicionados' in await pg.inner_text('#conteudo, main, body'),"mensagem de conclusão")
        # repetir a mesma importação não duplica
        await pg.click('#imp-det summary'); await pg.set_input_files('#imp-f',fl); await pg.wait_for_selector('#imp-out table')
        ok('0 livro(s) novo(s)' in await pg.inner_text('#imp-out') and not await pg.locator('#imp-ok').count(),"repetir a importação não oferece nada novo")
        ok(len(await db(pg,'livros'))==antes+4,"sem duplicados após repetir")
        # ---------- 4. Consulta e relatório após importar
        await pg.goto(U+"area-restrita.html"); await pg.wait_for_selector('[data-tab]'); await aba(pg,'acervo')
        await pg.fill('#q','Canarias'); await pg.wait_for_timeout(100)
        ok('Canarias 78' in await pg.inner_text('#grid'),"livro importado aparece na consulta")
        ok(not errs,f"sem erros de JavaScript {errs}")
        ok(not net,f"nenhuma requisição externa {net}")
        await b.close(); print("\nTODOS OS TESTES PASSARAM")
try: asyncio.run(main())
finally: srv.terminate()
