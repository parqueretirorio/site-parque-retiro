# Teste da ajuda das Conversas (v1.7.2): cartão "Como usar" dentro da conversa (abre na 1ª vez, "Entendi" guarda, botão ? reabre),
# aviso na tela de entrada para quem chega por convite, mensagem pronta do convite e Conversas no guia do app.
# Rodar:  PYTHONPATH=tests python3 tests/teste_conversas_ajuda_ui.py
import asyncio, subprocess, time, os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from supabase_falso import SupabaseFalso, preparar_banco, psql

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8859
URL_SB = 'https://yhzsuokwglznehvbclwd.supabase.co'; DB = 'prt_conv_ajuda'
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
B = f'http://localhost:{PORT}'


def ok(c, m):
    print(('OK  ' if c else 'FALHOU ') + m); assert c, m


async def nova(br, sb, **kw):
    ctx = await br.new_context(**kw)
    await ctx.route(URL_SB + '/**', sb.tratar)
    await ctx.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg = await ctx.new_page(); erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    return ctx, pg, erros


async def main():
    preparar_banco(DB)
    sb = SupabaseFalso(URL_SB, DB)
    sb.criar_conta('leo@x.com', 'senhaLeo123', 'Leonidas França', nivel='administrador', status='aprovado')
    async with async_playwright() as p:
        br = await p.chromium.launch()
        # 1) quem chega por convite vê a explicação na tela de entrada (e quem não tem convite, não)
        cx, pg, erros = await nova(br, sb)
        await pg.goto(B + '/login.html?servidor=1'); await pg.wait_for_selector('#loginBox h2', timeout=8000)
        ok(await pg.locator('#aviso-convite').count() == 0, 'sem convite guardado: nenhum aviso de convite na entrada')
        await pg.evaluate("localStorage.setItem('pr_convite_pend', 'abcdef0123456789abcdef01')")
        await pg.reload(); await pg.wait_for_selector('#aviso-convite', timeout=8000)
        t = await pg.inner_text('#aviso-convite')
        ok('aprovação' in t and 'abre sozinha' in t, 'com convite guardado: explica cadastro, aprovação e que a conversa abre sozinha')
        ok(not erros, 'sem erros de JavaScript (entrada): ' + str(erros)); await cx.close()

        # 2) dentro da conversa: cartão Como usar
        cx, pg, erros = await nova(br, sb, permissions=['clipboard-read', 'clipboard-write'])
        await pg.goto(B + '/login.html?servidor=1'); await pg.fill('#e', 'leo@x.com'); await pg.fill('#s', 'senhaLeo123'); await pg.click('#f button.btn-large')
        await pg.wait_for_url('**/area-restrita.html', timeout=8000)
        await pg.goto(B + '/area-restrita.html#t=conversas'); await pg.reload()
        await pg.wait_for_selector('#cv-novo', timeout=8000)
        await pg.click('#cv-novo'); await pg.fill('#cv-n', 'Grupo de teste'); await pg.click('#cv-f button.btn-large')
        await pg.wait_for_selector('#cv-boas', timeout=8000)
        ok((await pg.inner_text('#cv-esq h3')).strip() == 'ZAP', 'a ferramenta se chama ZAP na lista')
        ok('ZAP' in await pg.inner_text('#cv-ajuda') or await pg.get_attribute('#cv-ajuda', 'aria-label') == 'Como usar o ZAP', 'o botão de ajuda fala em ZAP')
        ok('Materiais' in await pg.inner_text('#cv-boas') and 'criptografia' in await pg.inner_text('#cv-boas'), 'na primeira vez o cartão "Como usar" abre sozinho (Materiais, avisos, privacidade)')
        ok(await pg.locator('#cv-boas a[href$="ajuda-area-restrita.html?a=conversas"]').count() == 1, 'o cartão leva ao artigo "Conversas" da Central de Ajuda')
        await pg.click('#cv-boas-ok'); await pg.wait_for_function("!document.getElementById('cv-boas')", timeout=4000)
        ok(True, '"Entendi" fecha o cartão')
        await pg.click('#cv-ajuda'); await pg.wait_for_selector('#cv-boas', timeout=4000)
        ok(True, 'o botão ? reabre o cartão a qualquer momento')
        await pg.click('#cv-boas-ok')
        await pg.reload(); await pg.wait_for_selector('#cv-esq', timeout=8000)
        await pg.click('[data-abre]'); await pg.wait_for_selector('#cv-ajuda', timeout=8000); await pg.wait_for_timeout(300)
        ok(await pg.locator('#cv-boas').count() == 0, 'depois de "Entendi", o cartão não volta sozinho em outra visita')
        # 3) mensagem pronta do convite
        await pg.click('#cv-pessoas'); await pg.wait_for_selector('#cv-copia')
        await pg.click('#cv-copia'); await pg.wait_for_function("document.getElementById('cv-copia-ok').textContent.length > 0")
        copiado = await pg.evaluate("navigator.clipboard.readText()")
        ok('no ZAP do CONecta Retiro' in copiado and 'artigo "ZAP"' in copiado, 'mensagem pronta usa o nome ZAP')
        ok('Aguarde o administrador aprovar' in copiado and '#t=conversas&convite=' in copiado and 'Adicionar à Tela de Início' in copiado, 'mensagem pronta traz o passo a passo, a aprovação, o app e o link')
        ok(not erros, 'sem erros de JavaScript (conversa): ' + str(erros)); await cx.close()

        # 4) guia do app
        guia = open(os.path.join(SITE, 'app', 'ajuda-app.js'), encoding='utf-8').read()
        ok(guia.count("['conversas', 'fa-comment-dots', 'ZAP:") == 2, 'o guia do app tem "ZAP" em português e espanhol')
        c = json.load(open(os.path.join(SITE, 'ajuda', 'conteudo.json'), encoding='utf-8'))
        a = [x for x in c['artigos'] if x['id'] == 'conversas']
        ok(len(a) == 1 and any('Avisos no celular' in str(x) for x in a), 'ajuda/conteudo.json (ajuda do app) traz o artigo Conversas atualizado, com os avisos')
        await br.close()
    print('TUDO OK')

try:
    asyncio.run(main())
finally:
    srv.terminate()
