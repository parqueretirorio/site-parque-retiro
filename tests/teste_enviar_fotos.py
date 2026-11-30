# Teste: página pública de envio de fotos (enviar-fotos.js) com a função "drive" simulada.
import asyncio, subprocess, time, os, tempfile, json
from playwright.async_api import async_playwright
from PIL import Image
SITE=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT=8844
srv=subprocess.Popen(["python3","-m","http.server",str(PORT),"-d",SITE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
def ok(c,m):
    print(("OK  " if c else "FALHOU ")+m); assert c,m
d=tempfile.mkdtemp(); fs=[]
for i in range(3):
    p=f"{d}/f{i}.jpg"; Image.new("RGB",(3000,2000),(i*60,100,200)).save(p,"JPEG"); fs.append(p)
ruim=f"{d}/ruim.jpg"; open(ruim,"wb").write(b"nao sou imagem")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context()).new_page(); recebidos=[]
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        async def rota(r):
            h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
            if r.request.method=='OPTIONS': return await r.fulfill(status=204,headers=h)
            c=json.loads(r.request.post_data or '{}')
            if c['acao']=='foto_info': return await r.fulfill(status=200,content_type='application/json',headers=h,body='{"ok":true,"evento":"Evento X","ativo":true}')
            if c.get('autor')=='Falha': return await r.fulfill(status=502,content_type='application/json',headers=h,body='{"erro":"Erro no Drive."}')
            if c['acao']=='foto_enviar': recebidos.append(c)
            await r.fulfill(status=200,content_type='application/json',headers=h,body='{"ok":true}')
        await pg.route("**/functions/v1/drive",rota)
        await pg.goto(f"http://localhost:{PORT}/fotos.html?c=ABCDEFGHJK123456")
        await pg.wait_for_selector('#ef-form:not([hidden])')
        await pg.goto(f"http://localhost:{PORT}/enviar-fotos.html?c=ABCDEFGHJK123456"); await pg.wait_for_selector('#ef-form:not([hidden])'); ok('fotos.html' in pg.url,"endereço antigo leva para a página Fotos")
        await pg.fill('#ef-nome','Fulano'); await pg.set_input_files('#ef-arq',fs); await pg.check('#ef-ok'); await pg.click('#ef-btn')
        await pg.wait_for_function("document.getElementById('ef-msg').textContent.includes('Muito obrigado')")
        ok(len(recebidos)==3,"enviou as 3 fotos")
        ok(all(c['arquivo']['tipo']=='image/jpeg' and len(c['arquivo']['base64'])<2_000_000 for c in recebidos),"fotos reduzidas (JPEG leve)")
        ok(all(c['autor']=='Fulano' for c in recebidos),"envia o nome do autor")
        await pg.fill('#ef-nome','Falha'); await pg.set_input_files('#ef-arq',[fs[0]]); await pg.click('#ef-btn')
        await pg.wait_for_function("document.getElementById('ef-msg').textContent.includes('Motivo')")
        ok('Erro no Drive' in await pg.inner_text('#ef-msg'),"falha do servidor mostra o motivo")
        ok(errs==[],"sem erros de JavaScript %s"%errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
