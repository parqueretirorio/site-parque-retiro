# Teste: Comunicação > "Arquivos do Drive" (com-drive.js) e álbum do site (album-drive.js), com a função "drive" simulada.
import asyncio, subprocess, time, os
from playwright.async_api import async_playwright
SITE=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT=8841
srv=subprocess.Popen(["python3","-m","http.server",str(PORT),"-d",SITE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
def ok(c,m):
    print(("OK  " if c else "FALHOU ")+m); assert c,m
FAKE="""window.__chamadas=[];window.__arqs=[{id:'a1',nome:'texto.txt',tipo:'text/plain',tamanho:2048,pasta:false,link:'https://drive.google.com/x'}];
PR_SUPABASE.funcao=async(n,c)=>{window.__chamadas.push(c.acao);
 if(c.acao==='listar')return{status:200,corpo:{ok:true,pasta:{id:'p',nome:c.nome,link:'https://drive.google.com/drive/folders/p'},arquivos:window.__arqs}};
 if(c.acao==='enviar'){window.__arqs.push({id:'a2',nome:c.arquivo.nome,tipo:c.arquivo.tipo,tamanho:5,pasta:false});return{status:200,corpo:{ok:true}}}
 if(c.acao==='apagar'){window.__arqs=window.__arqs.filter(a=>a.id!==c.id);return{status:200,corpo:{ok:true}}}
 return{status:200,corpo:{ok:true,vazio:true}}};"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(); await ctx.add_init_script("try{localStorage.setItem('pr_imp2611_auto','true')}catch(e){}"); pg=await ctx.new_page()
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("dialog",lambda d:asyncio.ensure_future(d.accept()))
        await pg.goto(f"http://localhost:{PORT}/login.html"); await pg.click('[data-m="cadastro"]')
        await pg.fill('#n','Admin Teste'); await pg.fill('#e','a@t.com'); await pg.fill('#s','senha12345'); await pg.fill('#s2','senha12345'); await pg.fill('#w','21999990000'); await pg.check('#cc-lgpd-ok'); await pg.click('#f button.btn-large')
        await pg.wait_for_url("**/area-restrita.html")
        await pg.evaluate("t=>{const b=document.querySelector(`[data-tab=${t}]`);const c=b&&b.closest('.area-col');if(c&&!c.classList.contains('aberta')&&!document.querySelector('.areas.inicio'))c.querySelector('.area-titulo').click()}","comunicacao")
        await pg.click('[data-tab="comunicacao"]')
        # desligado
        await pg.evaluate("PR_CONFIG_DADOS.drive.ativo=false")
        await pg.click('[data-s="drive"]')
        ok('ainda não estão ligados' in await pg.inner_text('#com-sub'),"desligado: mostra aviso e não chama o servidor")
        ok(await pg.evaluate("(window.__chamadas||[]).length")==0,"nenhuma chamada ao Drive enquanto desligado")
        # ligado
        await pg.evaluate("PR_CONFIG_DADOS.drive.ativo=true;"+FAKE+";0")
        await pg.click('[data-s="pub"]'); await pg.click('[data-s="drive"]')
        id=await pg.evaluate("PR_DADOS.db.get('com_projetos',[]).find(p=>p.ativa!==false).id")
        await pg.select_option('#dv-proj',id); await pg.wait_for_selector('.dv-item')
        ok('texto.txt' in await pg.inner_text('#com-sub'),"lista os arquivos da pasta da campanha")
        await pg.set_input_files('#dv-up',files=[{"name":"nota.txt","mimeType":"text/plain","buffer":b"ola"}]); await pg.wait_for_function("document.querySelectorAll('.dv-item').length==2")
        ok('nota.txt' in await pg.inner_text('#com-sub'),"envia arquivo e atualiza a lista")
        await pg.click('[data-apagar="a1"]'); await pg.wait_for_function("document.querySelectorAll('.dv-item').length==1")
        ok('texto.txt' not in await pg.inner_text('#com-sub'),"apaga arquivo")
        # álbum do site
        await pg.goto(f"http://localhost:{PORT}/fotos.html")
        ok(await pg.locator('#album-drive img').count()==0,"álbum desligado: nada muda na página")
        await pg.route("**/functions/v1/drive",lambda r:r.fulfill(status=200,content_type="application/json",headers={"access-control-allow-origin":"*"},body='{"ok":true,"fotos":[{"id":"f1","nome":"a.jpg","evento":"Festival"},{"id":"f2","nome":"b.jpg","evento":"Festival"}]}'))
        await pg.add_init_script("window.addEventListener('DOMContentLoaded',()=>{})")
        pg2=await ctx.new_page(); await pg2.route("**/config-dados.js",lambda r:r.fulfill(status=200,content_type="application/javascript",body=open(SITE+'/config-dados.js').read().replace("drive: { ativo: false }","drive: { ativo: true }")))
        await pg2.route("**/functions/v1/drive",lambda r:r.fulfill(status=200,content_type="application/json",headers={"access-control-allow-origin":"*","access-control-allow-headers":"*"},body='{"ok":true,"fotos":[{"id":"f1","nome":"a.jpg","evento":"Festival"},{"id":"f2","nome":"b.jpg","evento":"Festival"}]}'))
        await pg2.goto(f"http://localhost:{PORT}/fotos.html"); await pg2.wait_for_selector('#album-drive img')
        ok(await pg2.locator('#album-drive img').count()==2 and 'Festival' in await pg2.inner_text('#album-drive'),"álbum ligado: mostra as fotos do Drive por evento")
        ok(not errs,"sem erros de JavaScript "+str(errs))
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
