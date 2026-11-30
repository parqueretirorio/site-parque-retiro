# Teste: faixa "Envie suas fotos" e atalho no menu (fotos-abertas.js) com a função "drive" simulada.
import asyncio, subprocess, time, os
from playwright.async_api import async_playwright
SITE=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT=8843
srv=subprocess.Popen(["python3","-m","http.server",str(PORT),"-d",SITE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
def ok(c,m):
    print(("OK  " if c else "FALHOU ")+m); assert c,m
async def rodar(ctx,ativo,lista):
    pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    async def rota(r):
        if 'foto_abertos' in (r.request.post_data or ''): await r.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body='{"ok":true,"eventos":%s}'%lista)
        else: await r.fulfill(status=200,headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'},body='{}')
    await pg.route("**/functions/v1/drive",rota)
    await pg.add_init_script("window.__x=1")
    await pg.goto(f"http://localhost:{PORT}/fotos.html"); 
    await pg.evaluate("sessionStorage.clear()")
    if ativo: await pg.add_script_tag(content="window.PR_CONFIG_DADOS.drive.ativo=true;")
    return pg,errs
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context()
        pg,errs=await rodar(ctx,False,'[]')
        ok(await pg.locator('#envie-fotos').is_hidden(),"sem eventos abertos: faixa escondida")
        ev='[{"evento":"Entre Princípios e Vivências","codigo":"AbCdEfGhJk123456","ate":"2026-12-29"}]'
        pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        async def rota(r): await r.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'},body='{"ok":true,"eventos":%s}'%ev)
        await pg.route("**/functions/v1/drive",rota)
        await pg.add_init_script("window.addEventListener('DOMContentLoaded',()=>{})")
        await pg.goto(f"http://localhost:{PORT}/fotos.html")
        ligado=await pg.evaluate("!!(window.PR_CONFIG_DADOS&&PR_CONFIG_DADOS.drive&&PR_CONFIG_DADOS.drive.ativo)")
        if ligado:
            await pg.wait_for_selector('#envie-fotos a')
            ok('Entre Princípios e Vivências' in await pg.inner_text('#envie-fotos'),"faixa mostra o evento")
            ok('29/12/2026' in await pg.inner_text('#envie-fotos'),"mostra o prazo")
            ok(await pg.locator('.nav-foto-aberta').count()==0,"sem atalho no menu (o envio abre dentro do Álbum)")
            ok('fotos.html?c=AbCdEfGhJk123456' in await pg.locator('#envie-fotos a').first.get_attribute('href'),"link aponta para a própria página Fotos")
            await pg.click('#envie-fotos a')
            await pg.wait_for_selector('#envio-fotos:not([hidden])')
            ok(await pg.locator('#envio-fotos').is_visible(),"clicar no evento abre o envio dentro do Álbum")
            ok(pg.url.endswith('fotos.html') or 'fotos.html' in pg.url,"continua na página Fotos")
        else: print("(drive.ativo está desligado no config: teste da faixa pulado)")
        ok(errs==[],"sem erros de JavaScript %s"%errs)
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
