# Teste de ponta a ponta do ZAP Z1 (@menção, visto por, enquete, presença; migração 0035) contra o PostgreSQL de verdade (Supabase "falso").
# Rodar a partir da pasta do site:  PYTHONPATH=tests python3 tests/teste_conversas_ui.py   (PostgreSQL 16 local ligado)
# Cenário: o administrador cria "2027 - Abertura de Escola" e copia o link; uma pessoa sem sessão abre o link, passa pelo login e
# cai direto na conversa; uma pessoa com cadastro pendente guarda o convite e, aprovada dias depois, também cai na conversa;
# mensagens, resposta, reação e apagar aparecem para os outros; quem não foi convidado não vê nada.
import asyncio, subprocess, time, os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from supabase_falso import SupabaseFalso, preparar_banco, psql

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8861
URL_SB = 'https://yhzsuokwglznehvbclwd.supabase.co'; DB = 'prt_zap_z1_ui'
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
B = f'http://localhost:{PORT}'
FA = os.environ.get('FA_LOCAL'); OUT = os.environ.get('SHOTS', '/tmp')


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
    async with async_playwright() as p:
        br = await p.chromium.launch()
        cl, leo, e_leo = await nova(br, sb)
        await leo.goto(B + '/login.html?servidor=1'); await login(leo, 'leo@x.com', 'senhaLeo123')
        await leo.wait_for_url('**/area-restrita.html', timeout=8000)
        await leo.goto(B + '/area-restrita.html#t=conversas'); await leo.reload()
        await leo.wait_for_selector('#cv-novo', timeout=8000)
        await leo.click('#cv-novo'); await leo.fill('#cv-n', 'Grupo Z1'); await leo.click('#cv-f button.btn-large')
        await leo.wait_for_selector('.rc-cab h3', timeout=8000)
        await leo.click('#cv-pessoas'); await leo.wait_for_selector('#cv-link')
        codigo = re.search(r'convite=([a-f0-9]{24})$', await leo.input_value('#cv-link')).group(1)
        cb, beto, e_beto = await nova(br, sb)
        await beto.goto(B + '/area-restrita.html?servidor=1#t=conversas&convite=' + codigo)
        await beto.wait_for_url('**/login.html*', timeout=8000); await login(beto, 'beto@x.com', 'senhaBeto123')
        await beto.wait_for_url('**/area-restrita.html*', timeout=8000); await beto.wait_for_selector('.rc-cab h3', timeout=10000)
        await leo.click('#cv-pessoas')

        # 1) @menção: digitar @be sugere Beto; escolher; enviar; Beto vê destaque e a mensagem marcada
        await leo.click('#cv-t'); await leo.keyboard.type('Oi @be')
        await leo.wait_for_selector('#cv-sug button', timeout=5000)
        ok('Beto Silva' in await leo.inner_text('#cv-sug'), '@ sugere pessoas da conversa')
        await leo.locator('#cv-sug button').first.dispatch_event('mousedown')
        ok('@Beto Silva ' in await leo.input_value('#cv-t'), 'escolher a sugestão completa o nome')
        await leo.keyboard.type('chegou?'); await leo.keyboard.press('Enter')
        await leo.wait_for_selector('.rc-eu .cv-men', timeout=8000)
        ok(True, 'citação aparece em destaque para quem escreveu')
        await beto.wait_for_selector('.rc-citado .cv-men', timeout=15000)
        ok(True, 'Beto vê a mensagem em que foi citado, marcada')

        # 2) visto por: Beto abriu a conversa; Leo vê "Visto por Beto"
        await leo.wait_for_selector('.rc-visto:has-text("Visto por Beto")', timeout=15000)
        ok(True, 'quem escreveu vê "Visto por Beto"')
        ok(await beto.locator('.rc-linha:not(.rc-eu) .rc-visto').count() == 0, 'quem recebeu não vê "visto por"')

        # 3) enquete: Beto cria; Leo vota; Beto vê o resultado; tirar voto
        await beto.click('#cv-plus'); await beto.click('[data-novo="enquete"]')
        await beto.fill('#cv-nf-p', 'Qual horário?'); await beto.fill('#cv-nf-o1', '9h'); await beto.fill('#cv-nf-o2', '14h')
        await beto.click('#cv-nf-ok')
        await beto.wait_for_selector('.cv-enq .cv-op', timeout=8000)
        ok(await beto.locator('.cv-op').count() == 2, 'enquete aparece com 2 opções')
        await leo.wait_for_selector('.cv-op:has-text("14h")', timeout=15000)
        await leo.locator('.cv-op:has-text("14h")').click()
        await leo.wait_for_selector('.cv-op.on:has-text("14h")', timeout=8000)
        ok(True, 'voto marcado para quem votou')
        await beto.wait_for_selector('.cv-op:has-text("14h") .cv-op-n:text-is("1")', timeout=15000)
        ok('Leonidas' in await beto.inner_text('.cv-quem'), 'Beto vê o resultado e quem votou')
        await leo.locator('.cv-op.on').click()
        await beto.wait_for_selector('.cv-op:has-text("14h") .cv-op-n:text-is("0")', timeout=15000)
        ok(True, 'tocar de novo tira o voto')

        # 4) presença: formulário com 4 opções fixas
        await leo.click('#cv-plus'); await leo.click('[data-novo="presenca"]')
        await leo.fill('#cv-nf-p', 'Encontro de 20/12'); await leo.fill('#cv-nf-q', 'Sábado, 9h'); await leo.click('#cv-nf-ok')
        await beto.wait_for_selector('.cv-enq:has-text("Confirmação de presença")', timeout=15000)
        ok(await beto.locator('.cv-enq:has-text("Encontro de 20/12") .cv-op').count() == 4, 'presença tem 4 respostas')
        await beto.locator('.cv-enq:has-text("Encontro de 20/12") .cv-op:has-text("Virtual")').click()
        await leo.wait_for_selector('.cv-enq:has-text("Encontro de 20/12") .cv-op:has-text("Virtual") .cv-op-n:text-is("1")', timeout=15000)
        ok(True, 'a resposta de presença chega para os outros')

        # 5) enquete inválida mostra erro e não envia
        await leo.click('#cv-plus'); await leo.click('[data-novo="enquete"]'); await leo.fill('#cv-nf-p', 'Só uma?'); await leo.fill('#cv-nf-o1', 'A')
        await leo.click('#cv-nf-ok')
        ok(not await leo.locator('#cv-nf-er').is_hidden(), 'enquete com 1 opção mostra erro')
        await leo.click('#cv-nf-x')
        ok(await leo.locator('#cv-nf').count() == 0, 'cancelar fecha o formulário')
        ok(not e_leo and not e_beto, f'sem erros de JavaScript {e_leo} {e_beto}')
        await br.close()
    srv.terminate(); print('FIM: ok')

asyncio.run(main())
