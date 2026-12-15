# Teste de ponta a ponta das Conversas (conversas.js + migração 0033) contra o PostgreSQL de verdade (Supabase "falso").
# Rodar a partir da pasta do site:  PYTHONPATH=tests python3 tests/teste_conversas_ui.py   (PostgreSQL 16 local ligado)
# Cenário: o administrador cria "2027 - Abertura de Escola" e copia o link; uma pessoa sem sessão abre o link, passa pelo login e
# cai direto na conversa; uma pessoa com cadastro pendente guarda o convite e, aprovada dias depois, também cai na conversa;
# mensagens, resposta, reação e apagar aparecem para os outros; quem não foi convidado não vê nada.
import asyncio, subprocess, time, os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from supabase_falso import SupabaseFalso, preparar_banco, psql

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8857
URL_SB = 'https://yhzsuokwglznehvbclwd.supabase.co'; DB = 'prt_conversas_ui'
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
B = f'http://localhost:{PORT}'
FA = os.environ.get('FA_LOCAL')


def ok(c, m):
    print(('OK  ' if c else 'FALHOU ') + m); assert c, m


async def nova(br, sb, storage=None, **kw):
    ctx = await br.new_context(storage_state=storage, **kw)
    await ctx.route(URL_SB + '/**', sb.tratar)
    await ctx.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    pg = await ctx.new_page(); erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    return ctx, pg, erros


async def login(pg, email, senha):
    await pg.fill('#e', email); await pg.fill('#s', senha); await pg.click('#f button.btn-large')


async def main():
    preparar_banco(DB)
    sb = SupabaseFalso(URL_SB, DB)
    sb.criar_conta('leo@x.com', 'senhaLeo123', 'Leonidas França', nivel='administrador', status='aprovado')
    sb.criar_conta('beto@x.com', 'senhaBeto123', 'Beto Silva', nivel='leitor', status='aprovado')
    sb.criar_conta('cida@x.com', 'senhaCida123', 'Cida Souza')  # pendente
    sb.criar_conta('dora@x.com', 'senhaDora123', 'Dora Fora', nivel='leitor', status='aprovado')
    async with async_playwright() as p:
        br = await p.chromium.launch()

        # 1) administrador cria a conversa e copia o convite
        cl, leo, e_leo = await nova(br, sb)
        await leo.goto(B + '/login.html?servidor=1'); await login(leo, 'leo@x.com', 'senhaLeo123')
        await leo.wait_for_url('**/area-restrita.html', timeout=8000)
        await leo.goto(B + '/area-restrita.html#t=conversas'); await leo.reload()
        await leo.wait_for_selector('#cv-novo', timeout=8000)
        ok(True, 'administrador vê "Nova conversa" na ferramenta Conversas')
        await leo.click('#cv-novo'); await leo.fill('#cv-n', '2027 - Abertura de Escola'); await leo.fill('#cv-d', 'Conversa da Abertura')
        await leo.click('#cv-f button.btn-large')
        await leo.wait_for_selector('.rc-cab h3', timeout=8000)
        ok('2027 - Abertura de Escola' in await leo.inner_text('.rc-cab h3'), 'conversa criada e aberta')
        await leo.click('#cv-pessoas'); await leo.wait_for_selector('#cv-link')
        link = await leo.input_value('#cv-link')
        m = re.search(r'#t=conversas&convite=([a-f0-9]{24})$', link)
        ok(bool(m), 'link de convite tem o formato #t=conversas&convite=CÓDIGO')
        codigo = m.group(1)

        # 2) Beto (aprovado, sem sessão) abre o link, passa pelo login e cai direto na conversa
        cb, beto, e_beto = await nova(br, sb)
        await beto.goto(B + '/area-restrita.html?servidor=1#t=conversas&convite=' + codigo)
        await beto.wait_for_url('**/login.html*', timeout=8000)
        ok(await beto.evaluate("localStorage.getItem('pr_convite_pend')") == codigo, 'convite guardado no navegador ao ir para o login')
        await login(beto, 'beto@x.com', 'senhaBeto123')
        await beto.wait_for_url('**/area-restrita.html*', timeout=8000)
        await beto.wait_for_selector('.rc-cab h3', timeout=10000)
        ok('2027 - Abertura de Escola' in await beto.inner_text('.rc-cab h3'), 'Beto cai direto na conversa depois do login')
        ok('Você entrou na conversa' in await beto.inner_text('#cv-dir'), 'aviso de que entrou na conversa')
        ok(await beto.evaluate("localStorage.getItem('pr_convite_pend')") is None, 'convite consumido')
        ok('convite=' not in beto.url, 'código sai da barra de endereço')

        # 3) Cida (cadastro pendente) abre o link; não entra; guarda o convite; depois de aprovada, cai na conversa
        cc, cida, e_cida = await nova(br, sb)
        await cida.goto(B + '/area-restrita.html?servidor=1#t=conversas&convite=' + codigo)
        await cida.wait_for_url('**/login.html*', timeout=8000)
        await login(cida, 'cida@x.com', 'senhaCida123')
        await cida.wait_for_function("document.querySelector('#er').textContent.includes('aprova')", timeout=8000)
        ok(await cida.evaluate("localStorage.getItem('pr_convite_pend')") == codigo, 'pendente: convite continua guardado')
        psql("alter table perfis disable trigger perfis_protege; update perfis set status='aprovado' where email='cida@x.com'; alter table perfis enable trigger perfis_protege", DB)
        await cida.close(); cida = await cc.new_page()  # outra "visita" (sessionStorage perdido, localStorage mantido)
        cida.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await cida.goto(B + '/login.html?servidor=1'); await login(cida, 'cida@x.com', 'senhaCida123')
        await cida.wait_for_url('**/area-restrita.html*', timeout=8000)
        await cida.wait_for_selector('.rc-cab h3', timeout=10000)
        ok('2027 - Abertura de Escola' in await cida.inner_text('.rc-cab h3'), 'Cida, aprovada dias depois, cai direto na conversa')

        # 4) conversa: Beto escreve; o administrador vê sem recarregar (atualização automática)
        await beto.fill('#cv-t', 'Oi, pessoal!'); await beto.keyboard.press('Enter')
        await beto.wait_for_selector('.rc-eu .rc-txt:has-text("Oi, pessoal!")', timeout=8000)
        ok(True, 'Beto vê a própria mensagem do lado direito')
        await leo.wait_for_selector('.rc-linha:not(.rc-eu) .rc-txt:has-text("Oi, pessoal!")', timeout=15000)
        ok('Beto Silva' in await leo.inner_text('.rc-linha:not(.rc-eu) .rc-nome'), 'o administrador recebe a mensagem sozinho, com o nome do Beto')

        # 5) responder, reagir e apagar
        await leo.locator('.rc-linha:not(.rc-eu) .rc-mais summary').click()
        await leo.locator('[data-resp]').first.click()
        ok('Respondendo a Beto Silva' in await leo.inner_text('#cv-cita'), 'mostra "Respondendo a…"')
        await leo.fill('#cv-t', 'Bem-vindo, Beto.'); await leo.keyboard.press('Enter')
        await beto.wait_for_selector('.rc-cit:has-text("Oi, pessoal!")', timeout=15000)
        ok(True, 'a resposta chega com a citação da mensagem original')
        await beto.locator('.rc-linha:not(.rc-eu) .rc-mais summary').click()
        await beto.locator('[data-re][data-r="👍"]').last.click()
        await leo.wait_for_selector('.rc-chip.on, .rc-chip:has-text("👍 1")', timeout=15000)
        ok(True, 'a reação 👍 aparece para a outra pessoa')
        await beto.locator('.rc-eu .rc-mais summary').first.click()
        await beto.locator('[data-ap]').first.click()
        await beto.wait_for_selector('.rc-txt em:has-text("Mensagem apagada")', timeout=8000)
        await leo.wait_for_selector('.rc-txt em:has-text("Mensagem apagada")', timeout=15000)
        ok(True, 'mensagem apagada some para todos')

        # 6) quem não foi convidado não vê nada
        cd, dora, e_dora = await nova(br, sb)
        await dora.goto(B + '/login.html?servidor=1'); await login(dora, 'dora@x.com', 'senhaDora123')
        await dora.wait_for_url('**/area-restrita.html*', timeout=8000)
        await dora.goto(B + '/area-restrita.html#t=conversas'); await dora.reload()
        await dora.wait_for_selector('#cv-esq', timeout=8000)
        await dora.wait_for_selector('#cv-esq .vazio', timeout=8000)
        ok('2027' not in await dora.inner_text('#cv-esq'), 'quem não foi convidada não vê a conversa na lista')
        ok(await dora.locator('#cv-novo').count() == 0, 'membro comum não vê "Nova conversa"')
        # link inválido mostra erro claro e não entra
        await dora.goto(B + '/area-restrita.html#t=conversas&convite=' + 'a' * 24); await dora.reload()
        await dora.wait_for_selector('#cv-dir .form-erro', timeout=8000)
        ok('convite' in (await dora.inner_text('#cv-dir .form-erro')).lower(), 'convite inválido mostra aviso e não entra')

        # 7) convite desativado: ninguém novo entra
        await leo.click('#cv-pessoas', force=True) if await leo.locator('#cv-painel[hidden]').count() == 0 else None
        if await leo.locator('#cv-painel[hidden]').count(): await leo.click('#cv-pessoas')
        await leo.click('#cv-ativo'); await leo.wait_for_selector('#cv-ativo:has-text("Reativar")', timeout=8000)
        ok(True, 'administrador desativa o convite')
        await dora.goto(B + '/area-restrita.html#t=conversas&convite=' + codigo); await dora.reload()
        await dora.wait_for_selector('#cv-dir .form-erro', timeout=8000)
        ok('convite' in (await dora.inner_text('#cv-dir .form-erro')).lower(), 'com o convite desativado, o link não vale')

        # 8) celular: lista e conversa em telas separadas
        cm, cel, e_cel = await nova(br, sb, viewport={'width': 390, 'height': 800})
        await cel.goto(B + '/login.html?servidor=1'); await login(cel, 'beto@x.com', 'senhaBeto123')
        await cel.wait_for_url('**/area-restrita.html*', timeout=8000)
        await cel.goto(B + '/area-restrita.html#t=conversas'); await cel.reload()
        await cel.wait_for_selector('#cv-esq', timeout=8000)
        # com uma só conversa, ela abre direto; volta para a lista
        await cel.wait_for_selector('.rc-cab h3', timeout=8000)
        ok(await cel.locator('#cv-esq').is_hidden(), 'celular: com a conversa aberta, a lista fica escondida')
        await cel.click('#cv-volta'); await cel.wait_for_selector('#cv-esq .rc-item', timeout=8000)
        ok(await cel.locator('#cv-esq').is_visible(), 'celular: botão voltar mostra a lista')
        larg = await cel.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
        ok(larg, 'celular: nada mais largo que a tela')

        for nome, e in (('Leo', e_leo), ('Beto', e_beto), ('Cida', e_cida), ('Dora', e_dora), ('Celular', e_cel)):
            ok(not e, f'sem erros de JavaScript ({nome}) {e}')
        await br.close()
    print('OK: Conversas ponta a ponta')

try:
    asyncio.run(main())
finally:
    srv.terminate()
