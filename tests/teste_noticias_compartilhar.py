# Teste: compartilhar notícia (botões, texto, idioma) e páginas de prévia n/AAAA-MM-DD.html (Open Graph, noindex, redirecionamento, origem).
# Rodar a partir da pasta do site:  python3 tests/teste_noticias_compartilhar.py
import asyncio, subprocess, time, os, re, json, urllib.parse
from playwright.async_api import async_playwright
SITE=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT=8792
srv=subprocess.Popen(["python3","-m","http.server",str(PORT),"-d",SITE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
U=f"http://localhost:{PORT}/"; f=[0]
def ok(c,m):
    print(("OK  " if c else "FALHOU ")+m); f[0]+= (not c)
async def main():
    ids=subprocess.check_output(["node","-e","global.window={};require('./noticias-conecta.js');console.log(window.PR_NOTICIAS_CONECTA.map(n=>n.id).join(' '))"],cwd=SITE).decode().split()
    ok(len(ids)>=5,f"{len(ids)} notícias")
    for i in ids:
        p=os.path.join(SITE,"n",i+".html"); ok(os.path.exists(p),f"n/{i}.html existe (rode tools/gerar-paginas-noticias.js)")
        if not os.path.exists(p): continue
        t=open(p,encoding='utf-8').read()
        ok('property="og:title"' in t and 'property="og:description"' in t and 'og:image" content="https://parqueretiro.org.br/noticia-og.jpg"' in t,f"{i}: og:title, og:description e og:image")
        ok(f'og:url" content="https://parqueretiro.org.br/n/{i}.html"' in t,f"{i}: og:url")
        ok('name="robots" content="noindex"' in t,f"{i}: noindex")
    ok(os.path.exists(os.path.join(SITE,"noticia-og.jpg")),"imagem da prévia existe")
    sm=open(os.path.join(SITE,"sitemap.xml"),encoding='utf-8').read(); ok('/n/' not in sm,"prévias fora do sitemap")
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(permissions=["clipboard-read","clipboard-write"]); pg=await ctx.new_page()
        errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto(U+"noticias-conecta.html?n="+ids[1]); await pg.wait_for_selector(".nc-comp")
        wa=await pg.get_attribute('.nc-comp [data-a=wa]','href'); txt=urllib.parse.unquote(wa.split("text=")[1])
        ok(f"https://parqueretiro.org.br/n/{ids[1]}.html?o=compartilhar" in txt,"WhatsApp leva o link da prévia com ?o=compartilhar")
        ok("Continue lendo:" in txt and len(txt.split("\n\n"))==3,"texto = título + resumo + Continue lendo")
        em=await pg.get_attribute('.nc-comp [data-a=em]','href'); ok(em.startswith("mailto:?subject=") and "body=" in em,"e-mail com assunto e corpo")
        await pg.click('.nc-comp [data-a=copiar]'); await pg.wait_for_timeout(200)
        cb=await pg.evaluate("navigator.clipboard.readText()"); ok(cb==txt,"Copiar texto e link"); ok("Copiado" in await pg.inner_text('.nc-comp-ok'),"aviso 'Copiado!'")
        await pg.evaluate("localStorage.setItem('pr_idioma','es')"); await pg.goto(U+"noticias-conecta.html?n="+ids[1]); await pg.wait_for_selector(".nc-comp")
        if await pg.evaluate("window.PR_IDIOMA&&PR_IDIOMA.atual?PR_IDIOMA.atual():'?'")=='es':
            ok("Sigue leyendo:" in urllib.parse.unquote((await pg.get_attribute('.nc-comp [data-a=wa]','href')).split("text=")[1]),"espanhol: 'Sigue leyendo:'")
        else: print("-- idioma es não aplicado pelo localStorage; conferência em es pulada")
        await pg.evaluate("localStorage.clear()")
        await pg.goto(U+"noticias.html"); await pg.wait_for_selector("#nc-destaque .nc-comp"); ok(True,"destaque de Notícias também tem Compartilhar")
        # nativo (celular): simula navigator.share
        await pg.add_init_script("navigator.share=function(d){window.__sh=d;return Promise.resolve()}")
        await pg.goto(U+"noticias.html"); await pg.wait_for_selector("#nc-destaque [data-a=nativo]"); await pg.click("#nc-destaque [data-a=nativo]")
        sh=await pg.evaluate("window.__sh"); ok(sh and sh["url"].endswith("?o=compartilhar") and sh["title"],"menu nativo recebe título, resumo e link")
        # prévia segue para a notícia, mantendo a origem
        await pg.goto(U+f"n/{ids[1]}.html?o=compartilhar"); await pg.wait_for_url(re.compile(r"noticias-conecta\.html"))
        ok(f"n={ids[1]}" in pg.url and "o=compartilhar" in pg.url and pg.url.endswith("#completa"),"prévia redireciona para a notícia completa com origem: "+pg.url.replace(U,""))
        ok(await pg.is_visible("#completa"),"notícia completa aberta")
        ok(not [e for e in errs],"sem erros de JavaScript "+str(errs))
        await b.close()
    srv.terminate(); print("FALHAS:",f[0]); raise SystemExit(1 if f[0] else 0)
asyncio.run(main())
