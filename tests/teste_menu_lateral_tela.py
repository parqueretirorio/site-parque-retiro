# Menu lateral na tela (04/12/2026): padrão continua o visual antigo; alternar; navegar; Comunicação > Quadros; Em planejamento; celular.
# Rodar da pasta do site: python3 tests/teste_menu_lateral_tela.py
import asyncio, subprocess, time, os, sys
os.environ['PR_MENU_PADRAO'] = '1'  # este teste verifica o padrão novo (menu lateral)
from playwright.async_api import async_playwright
SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8885
srv = subprocess.Popen(["python3", "-m", "http.server", str(PORT), "-d", SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
B = f"http://localhost:{PORT}"
def ok(c, m):
    print(("OK  " if c else "FALHOU ") + m); assert c, m
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script("try{localStorage.setItem('pr_imp2611_auto','true')}catch(e){}")
        await ctx.route("**/cdnjs.cloudflare.com/**", lambda r: r.abort())
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(B + "/login.html"); await pg.click('[data-m="cadastro"]')
        await pg.fill('#n', 'Admin Teste'); await pg.fill('#e', 'a@t.com'); await pg.fill('#s', 'senha12345'); await pg.fill('#s2', 'senha12345'); await pg.fill('#w', '21999990000'); await pg.check('#cc-lgpd-ok'); await pg.click('#f button.btn-large')
        await pg.wait_for_url("**/area-restrita.html"); await pg.wait_for_selector('#ml-alternar')
        ok(await pg.evaluate("document.body.classList.contains('visual-lateral') && !document.getElementById('menu-lateral').hidden"), "padrão: menu lateral (computador)")
        ok(await pg.evaluate("getComputedStyle(document.getElementById('areas')).display") == 'none', "caixas antigas escondidas")
        ok(await pg.locator('#lat-inicio').is_visible(), "tela de Início do menu lateral")
        # Comunicação > etapa Planejar > Quadros
        await pg.click('[data-ml-grupo]:has-text("Comissões"), [data-ml-grupo]:has-text("Comunica")') if await pg.locator('[data-ml-item="comunicacao"]').count() == 0 else None
        await pg.evaluate("document.querySelectorAll('.ml-abt').forEach(b=>{ if(b.getAttribute('aria-expanded')!=='true') b.click(); })")
        await pg.click('[data-ml-sub="comunicacao"]')
        await pg.click('[data-ml-subitem="quadros"]')
        await pg.wait_for_selector('#tab .kb, #tab [class*="qd-"]', timeout=5000)
        ok(await pg.get_attribute('[data-ml-subitem="quadros"]', 'aria-current') == 'page', "Quadros de projetos marcado como atual")
        ok(not await pg.locator('#lat-inicio').is_visible(), "Início some ao abrir uma ferramenta")
        # outra ferramenta por clique
        n = await pg.evaluate("[...document.querySelectorAll('[data-ml-item]')].length"); ok(n >= 5, f"ferramentas listadas ({n})")
        await pg.click('[data-ml-item="users"]') if await pg.locator('[data-ml-item="users"]').count() else None
        # Em planejamento (administrador)
        await pg.evaluate("(()=>{const b=document.querySelector('[data-ml-grupo=plan]'); if(b.getAttribute('aria-expanded')!=='true') b.click();})()"); await pg.click('[data-ml-plan="p_guia"]')
        ok('Guia Interno com IA' in await pg.inner_text('#tab') and 'não existe' in await pg.inner_text('#tab'), "item em planejamento mostra explicação")
        ok(await pg.locator('[data-ml-plan="p_kanban"]').count() == 0 and await pg.locator('[data-ml-plan="p_aprov"]').count() == 0, "Kanban e Aprovações não estão mais em planejamento")
        # recolher
        await pg.click('#ml-recolher'); ok(await pg.evaluate("document.getElementById('menu-lateral').classList.contains('ml-compacto')"), "menu recolhido")
        await pg.click('#ml-recolher')
        # lembra a escolha
        await pg.reload(); await pg.wait_for_selector('#ml-alternar')
        ok(await pg.evaluate("document.body.classList.contains('visual-lateral')"), "menu lateral continua após recarregar")
        # voltar ao antigo
        await pg.click('#ml-alternar')
        ok(await pg.evaluate("!document.body.classList.contains('visual-lateral') && document.getElementById('menu-lateral').hidden"), "voltar ao menu antigo")
        await pg.reload(); await pg.wait_for_selector('#ml-alternar')
        ok(await pg.evaluate("!document.body.classList.contains('visual-lateral')"), "escolha do menu antigo lembrada após recarregar")
        ok(await pg.locator('#areas .tab-btn').count() > 5, "caixas antigas continuam completas")
        # celular: sempre o antigo
        await pg.click('#ml-alternar'); await pg.set_viewport_size({'width': 390, 'height': 800}); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("!document.body.classList.contains('visual-lateral') && getComputedStyle(document.getElementById('menu-lateral')).display==='none'"), "celular: menu lateral nunca aparece")
        ok(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "celular sem rolagem lateral")
        ok(not errs, f"sem erros de JavaScript {errs[:2]}")
        await b.close()
asyncio.run(main()); srv.terminate(); print("TUDO OK")
