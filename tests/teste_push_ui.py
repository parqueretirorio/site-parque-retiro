# Teste de tela dos avisos no celular e da tela cheia no navegador do celular (conversas.js, migração 0034).
# O navegador de teste não tem serviço de aviso de verdade: simulamos o aparelho (Notification, PushManager, service worker) e
# conferimos o que importa para o site: o botão, a gravação da inscrição no banco, o desligar e a mensagem para quem não tem suporte.
# Rodar:  PYTHONPATH=tests python3 tests/teste_push_ui.py
import asyncio, subprocess, time, os, sys, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from supabase_falso import SupabaseFalso, preparar_banco, psql

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8858
URL_SB = 'https://yhzsuokwglznehvbclwd.supabase.co'; DB = 'prt_push_ui'
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
B = f'http://localhost:{PORT}'

APARELHO = """
(() => {
  window.__n = null;
  const chaveDe = k => k;
  const reg = { active: {}, _sub: null,
    pushManager: {
      getSubscription: async () => reg._sub,
      subscribe: async o => { reg._sub = { endpoint: 'https://push.exemplo.org/send/' + 'z'.repeat(40), options: { applicationServerKey: o.applicationServerKey.buffer },
        toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'B'.repeat(60), auth: 'a'.repeat(20) } }; },
        unsubscribe: async () => { reg._sub = null; return true; } }; return reg._sub; } },
    showNotification: async (t, o) => { window.__n = [t, o && o.body]; } };
  Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: async () => reg, register: async () => reg, ready: Promise.resolve(reg), addEventListener() {} }, configurable: true });
  window.PushManager = window.PushManager || function () {};
  window.Notification = { permission: 'default', requestPermission: async () => { window.Notification.permission = 'granted'; return 'granted'; } };
})();
"""
SEM_SUPORTE = "delete window.PushManager; try { delete window.Notification; } catch (e) {}"


def ok(c, m):
    print(('OK  ' if c else 'FALHOU ') + m); assert c, m


async def nova(br, sb, script=None, **kw):
    ctx = await br.new_context(**kw)
    await ctx.route(URL_SB + '/**', sb.tratar)
    await ctx.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    if script: await ctx.add_init_script(script)
    pg = await ctx.new_page(); erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    return ctx, pg, erros


async def entra(pg, email, senha):
    await pg.goto(B + '/login.html?servidor=1')
    await pg.fill('#e', email); await pg.fill('#s', senha); await pg.click('#f button.btn-large')
    await pg.wait_for_url('**/area-restrita.html', timeout=8000)


def inscricoes():
    return int(psql("select count(*) from public.push_inscricoes", DB)[-1])


async def main():
    preparar_banco(DB)
    sb = SupabaseFalso(URL_SB, DB)
    sb.criar_conta('leo@x.com', 'senhaLeo123', 'Leonidas França', nivel='administrador', status='aprovado')
    chave = base64.urlsafe_b64encode(os.urandom(65)).rstrip(b'=').decode()
    psql(f"insert into public.push_config(id, publica, privada) values (1, '{chave}', 'privada-de-teste-nao-vai-ao-navegador')", DB)
    async with async_playwright() as p:
        br = await p.chromium.launch()

        # 1) aparelho com suporte: ativa, grava a inscrição, mostra o aviso de teste, desliga
        cx, pg, erros = await nova(br, sb, APARELHO)
        await entra(pg, 'leo@x.com', 'senhaLeo123')
        await pg.goto(B + '/area-restrita.html#t=conversas'); await pg.reload()
        await pg.wait_for_selector('#cv-push-on', timeout=8000)
        ok(True, 'botão "Ativar avisos neste aparelho" aparece')
        await pg.click('#cv-push-on'); await pg.wait_for_selector('#cv-push-off', timeout=8000)
        ok(inscricoes() == 1, 'a inscrição do aparelho foi gravada no banco')
        n = await pg.evaluate('window.__n')
        ok(n and n[0] == 'Avisos ligados', 'aviso de teste "Avisos ligados" exibido')
        ok('privada-de-teste' not in await pg.content(), 'a chave privada não aparece na página')
        await pg.click('#cv-push-off'); await pg.wait_for_selector('#cv-push-on', timeout=8000)
        ok(inscricoes() == 0, 'desligar apaga a inscrição do banco')
        ok(not erros, 'sem erros de JavaScript: ' + str(erros)); await cx.close()

        # 2) sem suporte (ex.: iPhone sem o app na Tela de Início): explica o que fazer
        cx, pg, erros = await nova(br, sb, SEM_SUPORTE)
        await entra(pg, 'leo@x.com', 'senhaLeo123')
        await pg.goto(B + '/area-restrita.html#t=conversas'); await pg.reload()
        await pg.wait_for_selector('#cv-push', timeout=8000); await pg.wait_for_function("document.getElementById('cv-push').textContent.length > 10", timeout=8000)
        t = await pg.inner_text('#cv-push')
        ok('Tela de Início' in t and await pg.locator('#cv-push-on').count() == 0, 'sem suporte: mostra a orientação do iPhone e nenhum botão')
        ok(not erros, 'sem erros de JavaScript (sem suporte): ' + str(erros)); await cx.close()

        # 3) navegador do celular (não é o app): conversa ocupa a altura da tela, campo de escrever na base
        cx, pg, erros = await nova(br, sb, APARELHO, viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True)
        await entra(pg, 'leo@x.com', 'senhaLeo123')
        await pg.goto(B + '/area-restrita.html#t=conversas'); await pg.reload()
        await pg.wait_for_selector('#cv-novo', timeout=8000)
        await pg.click('#cv-novo'); await pg.fill('#cv-n', 'Tela cheia'); await pg.click('#cv-f button.btn-large')
        await pg.wait_for_selector('#cv-t', timeout=8000)
        await pg.wait_for_timeout(400)
        g = await pg.evaluate("""() => { const r = document.getElementById('cv-rc').getBoundingClientRect(), c = document.getElementById('cv-t').getBoundingClientRect(); return { rh: Math.round(r.height), ih: window.innerHeight, top: Math.round(r.top), cb: Math.round(c.bottom), cls: document.body.classList.contains('tela-chat') } }""")
        ok(g['cls'] and g['rh'] == g['ih'], f"conversa ocupa a altura toda da tela ({g['rh']} de {g['ih']})")
        ok(abs(g['top']) <= 2, f"a conversa começa no topo da tela depois de abrir (top={g['top']})")
        ok(g['cb'] <= g['ih'] and g['cb'] >= g['ih'] - 90, f"campo de escrever fica na base da tela (bottom={g['cb']})")
        # trocar de ferramenta solta o modo tela cheia
        await pg.evaluate("document.getElementById('cv-rc').parentElement.remove()")  # a área troca de ferramenta: o conteúdo sai da página
        await pg.evaluate("window.dispatchEvent(new Event('resize'))"); await pg.wait_for_timeout(300)
        cls = await pg.evaluate("document.body.classList.contains('tela-chat')")
        ok(not cls, 'ao sair das Conversas, o modo tela cheia é desligado')
        ok(not erros, 'sem erros de JavaScript (celular): ' + str(erros)); await cx.close()
        await br.close()
    print('TUDO OK')

try:
    asyncio.run(main())
finally:
    srv.terminate()
