# Teste: Álbum Parque Retiro > "Fotos do Drive" (album-curadoria.js), com a função "drive" simulada.
import asyncio, subprocess, time, os
from playwright.async_api import async_playwright
SITE=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT=8842
srv=subprocess.Popen(["python3","-m","http.server",str(PORT),"-d",SITE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
def ok(c,m):
    print(("OK  " if c else "FALHOU ")+m); assert c,m
PNG="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
FAKE="""window.__ch=[];window.__st={fotos:{'Festival':[{id:'f1',nome:'a.jpg'},{id:'f2',nome:'b.jpg'},{id:'f3',nome:'c.jpg'}]},publicadas:{}};
PR_SUPABASE.funcao=async(n,c)=>{window.__ch.push(c);const S=window.__st;
 if(c.acao==='cur_eventos')return{status:200,corpo:{ok:true,eventos:Object.keys(S[c.onde]).filter(k=>S[c.onde][k].length).map(k=>({nome:k}))}};
 if(c.acao==='cur_fotos'){const l=S[c.onde][c.evento]||[];return{status:200,corpo:{ok:true,total:l.length,fotos:l.slice(c.de,c.de+c.n)}}}
 if(c.acao==='cur_miniaturas')return{status:200,corpo:{ok:true,miniaturas:c.ids.map(id=>({id,tipo:'image/png',base64:'%s'}))}};
 if(c.acao==='cur_mover'){const de=c.para==='publicadas'?'fotos':'publicadas';const o=S[de][c.evento]||[];const mv=o.filter(f=>c.ids.includes(f.id));S[de][c.evento]=o.filter(f=>!c.ids.includes(f.id));S[c.para][c.evento]=(S[c.para][c.evento]||[]).concat(mv);return{status:200,corpo:{ok:true,movidas:mv.length,falhas:0}}}
 return{status:400,corpo:{erro:'?'}}};""" % PNG
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(); await ctx.add_init_script("try{localStorage.setItem('pr_imp2611_auto','true')}catch(e){}"); pg=await ctx.new_page()
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("dialog",lambda d:asyncio.ensure_future(d.accept()))
        await pg.goto(f"http://localhost:{PORT}/login.html"); await pg.click('[data-m="cadastro"]')
        await pg.fill('#n','Admin Teste'); await pg.fill('#e','a@t.com'); await pg.fill('#s','senha12345'); await pg.fill('#s2','senha12345'); await pg.fill('#w','21999990000'); await pg.check('#cc-lgpd-ok'); await pg.click('#f button.btn-large')
        await pg.wait_for_url("**/area-restrita.html")
        await pg.evaluate("t=>{const b=document.querySelector(`[data-tab=${t}]`);const c=b&&b.closest('.area-col');if(c&&!c.classList.contains('aberta')&&!document.querySelector('.areas.inicio'))c.querySelector('.area-titulo').click()}","album")
        await pg.click('[data-tab="album"]')
        await pg.evaluate("PR_CONFIG_DADOS.drive.ativo=false;"+FAKE+";0")
        await pg.click('[data-s="drive"]')
        ok('ainda não está ligado' in await pg.inner_text('#sub'),"desligado: mostra aviso")
        ok(await pg.evaluate("window.__ch.length")==0,"desligado: nenhuma chamada ao Drive")
        await pg.evaluate("PR_CONFIG_DADOS.drive.ativo=true;0")
        await pg.click('[data-s="cur"]'); await pg.click('[data-s="drive"]'); await pg.wait_for_selector('.dv-item')
        ok(await pg.locator('.dv-item').count()==3,"lista as 3 fotos aguardando curadoria")
        await pg.wait_for_selector('.dv-mini img'); ok(await pg.locator('.dv-mini img').count()==3,"carrega as miniaturas")
        ok(await pg.locator('#cd-mover').is_disabled(),"botão Publicar desligado sem marcar")
        await pg.check('input[data-id="f1"]'); await pg.check('input[data-id="f3"]')
        ok('(2)' in await pg.inner_text('#cd-mover'),"conta 2 marcadas")
        await pg.click('#cd-mover'); await pg.wait_for_function("document.querySelectorAll('.dv-item').length==1")
        ch=await pg.evaluate("window.__ch.filter(c=>c.acao==='cur_mover')")
        ok(len(ch)==1 and ch[0]['para']=='publicadas' and sorted(ch[0]['ids'])==['f1','f3'] and ch[0]['evento']=='Festival',"publica f1 e f3 no evento certo")
        ok('publicada' in await pg.inner_text('#sub'),"mostra aviso de publicação")
        await pg.click('[data-onde="publicadas"]'); await pg.wait_for_function("document.querySelectorAll('.dv-item').length==2")
        await pg.check('input[data-id="f1"]'); await pg.click('#cd-mover'); await pg.wait_for_function("document.querySelectorAll('.dv-item').length==1")
        ch=await pg.evaluate("window.__ch.filter(c=>c.acao==='cur_mover')")
        ok(ch[-1]['para']=='fotos' and ch[-1]['ids']==['f1'],"volta f1 para a curadoria")
        ok(not errs,"sem erros de JavaScript "+str(errs))
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
