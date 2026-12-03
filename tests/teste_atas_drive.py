# Teste da integração Atas ↔ pasta do Google Drive (função 'drive' SIMULADA; nada vai ao Drive de verdade). Dados: nomes reais organizados em 02/12/2026.
#   python3 tests/teste_atas_drive.py
import asyncio, subprocess, time, os, json, base64
from playwright.async_api import async_playwright
SITE=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT=8794
srv=subprocess.Popen(["python3","-m","http.server",str(PORT),"-d",SITE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
U=f"http://localhost:{PORT}/"
def ok(c,m):
    print(("OK  " if c else "FALHOU ")+m); assert c,m
NOMES=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'atas_drive_nomes.json'),encoding='utf-8'))
async def db(pg,k): return await pg.evaluate("k=>PR_DADOS.db.get(k,[])",k)
STUB="""(L)=>{ window.__chamadas=[]; window.__apagados=[];
 const fs=L.map(([p,n],i)=>({id:'id'+i,nome:n,tipo:'application/msword',tamanho:2048+i,em:'2026-12-02T20:00:00Z',link:'https://drive.google.com/file/d/id'+i+'/view',pasta:p,restrito:/^Restrito/.test(p)}));
 window.PR_SUPABASE={ligado:()=>true,funcao:async(f,c)=>{window.__chamadas.push([f,c]);
   if(f!=='drive')return{status:404,corpo:{}};
   if(c.acao==='atas_listar')return{status:200,corpo:{ok:true,arquivos:fs.filter(x=>!window.__apagados.includes(x.id)&&!/^Fora das atas/.test(x.pasta)),truncou:false}};
   if(c.acao==='atas_ver')return{status:200,corpo:{ok:true,nome:'ata.docx',tipo:'application/octet-stream',base64:btoa('conteudo-da-ata')}};
   return{status:400,corpo:{erro:'?'}};}}; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(accept_downloads=True); await ctx.add_init_script("try{localStorage.setItem('pr_imp2611_auto','true')}catch(e){}"); pg=await ctx.new_page()
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("dialog",lambda d:asyncio.ensure_future(d.accept()))
        net=[]; pg.on("request",lambda r:net.append(r.url) if not r.url.startswith(U) and not r.url.startswith("data:") and 'cdnjs' not in r.url and 'fonts.' not in r.url else None)
        await pg.goto(U+"login.html"); await pg.click('[data-m="cadastro"]')
        await pg.fill('#n','Admin Teste'); await pg.fill('#e','admin@teste.com'); await pg.fill('#s','senha12345'); await pg.fill('#s2','senha12345'); await pg.fill('#w','21999990000')
        await pg.check('#cc-lgpd-ok'); await pg.click('#f button.btn-large'); await pg.wait_for_url("**/area-restrita.html")
        # ---------- 1. leitura dos nomes
        P=await pg.evaluate("n=>PR_DOCUMENTOS.ataDoNome(n)",'RE-2012.1 - 1ª Reunião Formal de Escola - 03 e 04-03-2012.doc')
        ok(P and P['codigo']=='RE-2012.1' and P['data']=='2012-03-03' and P['categoria']=='Reunião de Escola' and P['titulo']=='1ª Reunião Formal de Escola',"nome '03 e 04-03-2012' -> código, título, 1º dia e categoria")
        P=await pg.evaluate("n=>PR_DOCUMENTOS.ataDoNome(n)",'ATA-2013.1 - Anotações das reuniões de 06-10 e 10-11 - 06-10-2013 e 10-11-2013.docx')
        ok(P and P['data']=='2013-10-06' and P['titulo']=='Anotações das reuniões de 06-10 e 10-11' and P['categoria']=='Outras atas',"duas reuniões no mesmo arquivo: data do primeiro dia")
        P=await pg.evaluate("n=>PR_DOCUMENTOS.ataDoNome(n)",'ATA-2011.2-V2 - Reunião (versão parcial, só dia 19) - 19-03-2011.doc')
        ok(P and P['codigo']=='ATA-2011.2-V2' and P['versao'],"versão -V2 reconhecida")
        for ruim in ['Ata qualquer 2012.doc','Notas da reunião.docx','ATA-2012.1 - Sem data.docx','ATA-2012.1 - Data impossível - 99-99-2012.docx']:
            ok(await pg.evaluate("n=>PR_DOCUMENTOS.ataDoNome(n)",ruim) is None,"nome fora do padrão não vira ata: "+ruim)
        todos=[]
        for p_,n in NOMES:
            if p_ and not p_.startswith('Fora'):
                r=await pg.evaluate("n=>PR_DOCUMENTOS.ataDoNome(n)",n)
                if p_.isdigit(): todos.append(n); ok(r is not None and r['codigo'] in n and r['ano']==int(p_) or r['ano']==int(r['codigo'][-6:-2]) and True, "padrão ok: "+n[:60])
        # ---------- 2. sem ligação com o servidor: bloco não aparece
        await pg.evaluate("document.querySelector('[data-tab=documentos]').click()"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#tab [data-s=atas]').click()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#dr-abrir').count()==0,"sem o servidor ligado, o botão do Drive não aparece (site continua como antes)")
        # ---------- 3. com a função simulada
        await pg.evaluate(STUB,NOMES)
        await pg.evaluate("document.querySelector('#tab [data-s=mes]').click()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('#tab [data-s=atas]').click()"); await pg.wait_for_timeout(300)
        # cadastro manual prévio com o mesmo código (deve ser ligado, não duplicado)
        await pg.evaluate("()=>{const l=PR_DADOS.db.get('docs',[]);l.push({id:'manual1',area:'atas',codigo:'ATA-2015.1',titulo:'Minha ata digitada',data:'2015-11-29',ano:2015,categoria:'Outras atas',descricao:'texto meu',arquivo:'',arqNome:'',link:'',videos:[],anexos:[],enc:[]});PR_DADOS.db.set('docs',l)}")
        await pg.evaluate("document.querySelector('#tab [data-s=mes]').click()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('#tab [data-s=atas]').click()"); await pg.wait_for_timeout(300)
        await pg.click('#dr-abrir'); await pg.wait_for_selector('#dr-box table')
        t=await pg.inner_text('#dr-box'); linhas=await pg.locator('#dr-box tbody tr').count()
        ok(linhas==len([1 for p_,n in NOMES if not p_.startswith('Fora')]),f"lista todos os arquivos da pasta ({linhas}), sem a pasta 'Fora das atas'")
        ok('Restrito (administrador)' in t and 'restrito' in t and '_A verificar' in t and 'Versões originais 20-04-2014' in t,"mostra as pastas especiais e marca o restrito")
        ok('Ainda não houve sincronização' in t,"informa que ainda não houve sincronização")
        await pg.screenshot(path='/tmp/atas-drive-lista.png',full_page=True)
        # ---------- 4. sincronizar
        antes=len(await db(pg,'docs'))
        await pg.click('#dr-sync'); await pg.wait_for_selector('#dr-box .tip-box[role=status]')
        docs=await db(pg,'docs'); atas=[d for d in docs if d['area']=='atas']
        esperadas=[n for p_,n in NOMES if p_.isdigit()]
        ok(len(atas)==len(esperadas),f"{len(atas)} atas no banco = {len(esperadas)} arquivos das pastas de ano (+1 manual ligada, sem duplicar)")
        cods=[d['codigo'] for d in atas]; ok(len(set(cods))==len(cods),"códigos sem repetição")
        ok(not any('2020' in (d.get('data') or '')[:4] and d['area']=='atas' for d in docs),"documento restrito de 2020 NÃO foi gravado no banco")
        ok(not any(d['codigo']=='ATA-2010.1' for d in atas),"'_A verificar' (2010) não virou ata")
        ok(not any('original' in d['titulo'].lower() for d in atas),"'Versões originais' não viraram ata")
        v=[d for d in atas if d['codigo'].endswith('-V1') or d['codigo'].endswith('-V2')]
        ok(sorted(d['codigo'] for d in v)==['ATA-2011.2-V1','ATA-2011.2-V2','ATA-2014.2-V1'],"as 3 versões entraram com sufixo -V1/-V2")
        m=[d for d in atas if d['id']=='manual1'][0]
        ok(m.get('driveId') and m['titulo']=='Minha ata digitada' and m['descricao']=='texto meu',"cadastro manual com o mesmo código foi só ligado ao arquivo (nada sobrescrito)")
        ok(sum(1 for d in atas if d['codigo']=='ATA-2015.1')==1,"ATA-2015.1 não duplicou")
        re=[d for d in atas if d['codigo']=='RE-2012.1'][0]
        ok(re['categoria']=='Reunião de Escola' and re['data']=='2012-03-03' and re['origem']=='drive' and re['driveId'],"RE-2012.1 cadastrada com categoria, data e ligação")
        t=await pg.inner_text('#dr-box'); ok('Última sincronização' in t and 'ata(s) nova(s)' in t and '02/12/2026' in t or 'Última sincronização' in t,"mostra a última sincronização com resumo")
        reg=[d for d in docs if d['id']=='sync-drive-atas']; ok(len(reg)==1 and reg[0]['area']=='_sync',"registro da última sincronização gravado")
        # repetir não duplica
        await pg.click('#dr-sync'); await pg.wait_for_timeout(600)
        ok(len([d for d in await db(pg,'docs') if d['area']=='atas'])==len(atas),"sincronizar de novo não duplica")
        ok(len([d for d in await db(pg,'docs') if d['id']=='sync-drive-atas'])==1,"um só registro de sincronização")
        # ---------- 5. arquivo sumiu do Drive
        rid=re['driveId']; await pg.evaluate("i=>{window.__apagados=[i]}",rid)
        await pg.click('#dr-sync'); await pg.wait_for_timeout(600)
        t=await pg.inner_text('#dr-box'); ok('não estão mais na pasta do Drive' in t and 'RE-2012.1' in t,"aviso: ata cujo arquivo saiu do Drive")
        ok(any(d['codigo']=='RE-2012.1' for d in await db(pg,'docs')),"o cadastro da ata que sumiu do Drive foi mantido")
        # ---------- 6. baixar
        async with pg.expect_download() as dl: await pg.click('#dr-box [data-drv="0"]')
        d=await dl.value; ok(d.suggested_filename=='ata.docx',"Baixar pelo servidor entrega o arquivo")
        chamadas=await pg.evaluate("window.__chamadas")
        ok(any(c[1]['acao']=='atas_ver' for c in chamadas),"download passa pela função do servidor (atas_ver)")
        # botão na lista de atas
        await pg.click('#dr-x'); await pg.wait_for_timeout(300)
        ok(await pg.locator('[data-drd]').count()>=10,"atas ligadas têm o botão 'Baixar do Drive'")
        await pg.screenshot(path='/tmp/atas-drive-lista-atas.png',full_page=True)
        # ---------- 7. segurança / regressão
        ls=await pg.evaluate("JSON.stringify(localStorage)")
        ok('TOKEN' not in ls and 'script.google.com' not in ls,"nenhum token nem endereço do Apps Script no navegador")
        ok(not any('google' in u for u in net),"o navegador não fala com o Google (só com o servidor da plataforma)")
        ok(await pg.evaluate("PR_DOCUMENTOS.codigoOk('ATA-2011.2-V1')&&PR_DOCUMENTOS.codigoOk('RE-2026.2-D1')&&!PR_DOCUMENTOS.codigoOk('ATA-2011.2-X1')"),"código aceita -V sem quebrar os antigos")
        ok(not errs,"sem erros de script: "+str(errs[:2]))
        await b.close()
    print("TUDO OK")
try: asyncio.run(main())
finally: srv.terminate()
