# Ficha da atividade (E1, 04/12/2026): estado dos sinais (calendário, banner Início, redes) e tela com atalhos. Só leitura.
# Rodar da pasta do site: python3 tests/teste_ficha_atividade.py
import asyncio, subprocess, time, os, sys, json
os.environ['PR_MENU_PADRAO'] = '1'
from playwright.async_api import async_playwright
SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8888
srv = subprocess.Popen(["python3", "-m", "http.server", str(PORT), "-d", SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
B = f"http://localhost:{PORT}"
def ok(c, m):
    print(("OK  " if c else "FALHOU ") + m); assert c, m
IMG = "data:image/jpeg;base64,/9j/4AAQ"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1360, 'height': 900})
        await ctx.add_init_script("try{localStorage.setItem('pr_imp2611_auto','true')}catch(e){}")
        await ctx.route("**/cdnjs.cloudflare.com/**", lambda r: r.abort())
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(B + "/login.html"); await pg.click('[data-m="cadastro"]')
        await pg.fill('#n', 'Admin Teste'); await pg.fill('#e', 'a@t.com'); await pg.fill('#s', 'senha12345'); await pg.fill('#s2', 'senha12345'); await pg.fill('#w', '21999990000'); await pg.check('#cc-lgpd-ok'); await pg.click('#f button.btn-large')
        await pg.wait_for_url("**/area-restrita.html"); await pg.wait_for_selector('#ml-alternar')
        # ---------- função pura ----------
        r = await pg.evaluate("""(img) => { const F = PR_FICHA_ATIVIDADE.estado, a = { id: 'x1', titulo: 'Encontro', dataAtiv: '2026-12-20', status: 'publicada', destaque: true, banner: img, bannerM: '' }, o = [];
          o.push(F(a, []).calendario.ok); o.push(F(a, []).banner.nivel);
          o.push(F({ ...a, bannerM: img }, []).banner.nivel);
          o.push(F({ ...a, destaque: false }, []).banner.ok); o.push(F({ ...a, status: 'rascunho' }, []).banner.ok); o.push(F({ ...a, banner: '' }, []).banner.txt.includes('Sem banner'));
          o.push(F({ ...a, dataAtiv: '' }, []).calendario.ok);
          const ps = [{ evento: { ref: 't:x1' }, status: 'Publicada' }, { evento: { ref: 't:x1' }, status: 'Agendada' }, { evento: { ref: 't:outra' }, status: 'Publicada' }, { status: 'Ideia' }];
          const e = F(a, ps).redes; o.push(e.total + '|' + e.pub + '|' + e.prog); o.push(F(a, []).redes.ok);
          return o; }""", IMG)
        print(r)
        ok(r[0] is True and r[1] == 'parcial' and r[2] == 'completo', "banner: parcial sem imagem de celular, completo com ela; calendário ok")
        ok(r[3] is False and r[4] is False and r[5] is True, "banner não conta sem destaque, em rascunho ou sem imagem")
        ok(r[6] is False and r[7] == '2|1|1' and r[8] is False, "calendário exige data; redes contam só as publicações da atividade")
        # ---------- tela ----------
        await pg.evaluate("""(img) => { PR_DADOS.db.set('atividades', [{ id: 'a1', titulo: 'Encontro Estacional de Verão', categoria: 'encontro', origem: 'parque', dataAtiv: '2026-12-20', local: 'Parque Retiro', status: 'publicada', destaque: true, banner: img, bannerM: '', criadoPorEmail: 'a@t.com', respEmail: 'a@t.com' }, { id: 'a2', titulo: 'Reunião sem nada', categoria: 'reuniao', origem: 'parque', dataAtiv: '2026-12-10', status: 'rascunho', criadoPorEmail: 'a@t.com', respEmail: 'a@t.com' }]); PR_DADOS.db.set('com_posts', [{ id: 'p1', data: '2026-12-15', rede: 'Instagram', tema: 'x', evento: { ref: 't:a1', titulo: 'Encontro', data: '2026-12-20' }, status: 'Planejada' }]); }""", IMG)
        await pg.reload(); await pg.wait_for_selector('#ml-alternar')
        await pg.evaluate("document.querySelectorAll('.ml-abt').forEach(b=>{ if(b.getAttribute('aria-expanded')!=='true') b.click(); })")
        await pg.click('[data-ml-item="atividades"]'); await pg.wait_for_selector('[data-ficha]')
        ok(await pg.locator('[data-ficha]').count() == 2, "botão Ficha em cada atividade")
        await pg.click('[data-ficha="a1"]'); await pg.wait_for_selector('.fa-grade')
        t = await pg.inner_text('#tab')
        ok('Encontro Estacional de Verão' in t and 'guia' in t and 'não uma obrigação' in t, "ficha abre com aviso de que é guia, não obrigação")
        ok('No Calendário de Comunicação em 20/12/2026' in t and 'usa a imagem do computador' in t and '1 publicação planejada' in t, "sinais lidos dos dados reais (calendário, banner parcial, 1 publicação)")
        ok(await pg.locator('.fa-passo').count() == 5, "percurso com 5 passos")
        # atalho Quadros
        await pg.click('[data-fa="quadros"]'); await pg.wait_for_selector('#tab .qd-novo, #tab [class*="qd-"]', timeout=5000)
        ok('Quadros de projetos' in await pg.inner_text('#tab'), "atalho leva aos Quadros de projetos")
        # voltar e atividade sem nada
        await pg.click('[data-ml-item="atividades"]'); await pg.wait_for_selector('[data-ficha]')
        await pg.click('[data-ficha="a2"]'); await pg.wait_for_selector('.fa-grade')
        t2 = await pg.inner_text('#tab')
        ok('Sem banner' in t2 and 'Nenhuma publicação planejada' in t2 and 'A sinalizar' in t2, "atividade sem nada mostra o que falta, sem bloquear")
        await pg.click('[data-fa="editar"]'); await pg.wait_for_selector('#at-t')
        ok(await pg.input_value('#at-t') == 'Reunião sem nada', "atalho Editar abre a edição da atividade")
        await pg.click('#at-cancel'); await pg.click('[data-ficha="a2"]'); await pg.click('[data-fa="voltar"]'); await pg.wait_for_selector('[data-ficha]')
        ok(await pg.locator('[data-ficha]').count() == 2, "voltar leva à lista")
        ok(await pg.evaluate("PR_DADOS.db.get('atividades', []).length") == 2 and await pg.evaluate("PR_DADOS.db.get('com_posts', []).length") == 1, "a ficha não grava nada")
        ok(not errs, f"sem erros de JavaScript {errs[:2]}")
        await b.close()
asyncio.run(main()); srv.terminate(); print("TUDO OK")
