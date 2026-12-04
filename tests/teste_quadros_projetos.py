# Teste (04/12/2026): Quadros de projetos (Kanban) + aprovação — migração 0032, regras (PR_APROVACOES), modelos e tela.
#  - banco real (PostgreSQL local): as duas coleções existem com a regra "função comunicacao grava; leitor lê";
#  - regras de aprovação (funções puras no navegador): ninguém pula a revisão; devolver/retirar exigem comentário; histórico completo;
#  - tela: criar quadro pelo modelo "Campanha de evento" (25 cartões, sem responsável nem prazo) e em branco; mover; aprovar; publicar;
#    retirar aprovação; arrastar e soltar com as mesmas regras; arquivar; filtros; celular (colunas empilhadas, sem rolagem lateral);
#  - o que já existia (publicações) continua intacto.
# Rodar a partir da pasta do site:  python3 tests/teste_quadros_projetos.py   (precisa do PostgreSQL local: pg_ctlcluster 16 main start)
import asyncio, subprocess, time, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
from supabase_falso import preparar_banco, psql
SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8884
srv = subprocess.Popen(["python3", "-m", "http.server", str(PORT), "-d", SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
B = f"http://localhost:{PORT}"
def ok(c, m):
    print(("OK  " if c else "FALHOU ") + m); assert c, m

def teste_banco():
    preparar_banco('prt_quadros')   # aplica TODAS as migrações (0001 a 0032) do zero
    l = psql("select nome||'|'||coalesce(funcao_escrita,'-')||'|'||nivel_leitura||'|'||nivel_escrita||'|'||sensivel from public.colecoes where nome in ('com_quadros','com_cartoes') order by nome", db='prt_quadros')
    print(l)
    ok(l == ['com_cartoes|comunicacao|leitor|administrador|false', 'com_quadros|comunicacao|leitor|administrador|false'], "0032 cria as duas coleções com a regra da Comunicação (leitor lê; função comunicacao grava)")
    # rodar a 0032 de novo não estraga nada (idempotente)
    sql = open(os.path.join(SITE, 'supabase', 'migrations', '0032_quadros_projetos.sql')).read()
    subprocess.run(['su', 'postgres', '-c', 'psql -X -q -v ON_ERROR_STOP=1 -d prt_quadros'], input=sql, capture_output=True, text=True, check=True)
    ok(psql("select count(*) from public.colecoes where nome in ('com_quadros','com_cartoes')", db='prt_quadros') == ['2'], "a 0032 pode rodar de novo (idempotente)")
    ok(psql("select count(*) from public.colecoes where nome in ('com_posts','com_projetos')", db='prt_quadros') == ['2'], "coleções antigas da Comunicação continuam")

async def aba(pg, t, **k):
    await pg.evaluate("t=>{const b=document.querySelector(`[data-tab=${t}]`);const c=b&&b.closest('.area-col');if(c&&!c.classList.contains('aberta')&&!document.querySelector('.areas.inicio'))c.querySelector('.area-titulo')?.click()}", t)
    await pg.click(f'[data-tab="{t}"]', **k)

async def main():
    teste_banco()
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script("try{localStorage.setItem('pr_imp2611_auto','true')}catch(e){}")
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(B + "/login.html"); await pg.click('[data-m="cadastro"]')
        await pg.fill('#n', 'Admin Teste'); await pg.fill('#e', 'a@t.com'); await pg.fill('#s', 'senha12345'); await pg.fill('#s2', 'senha12345'); await pg.fill('#w', '21999990000'); await pg.check('#cc-lgpd-ok'); await pg.click('#f button.btn-large')
        await pg.wait_for_url("**/area-restrita.html")

        # ---------- regras de aprovação (puras) ----------
        r = await pg.evaluate("""() => { const A = PR_APROVACOES, c = (coluna, ap) => ({ id: 'x', coluna, aprovacao: ap || null, hist: [] }), t = [], e = f => { try { f(); return 'ok'; } catch (x) { return x.message; } };
          t.push(A.validar(c('a_fazer'), 'aprovada').ok);                       // 0 pular revisão
          t.push(A.validar(c('producao'), 'aprovada').ok);                      // 1
          t.push(A.validar(c('aprovacao'), 'aprovada').ok);                     // 2
          t.push(A.validar(c('aprovacao'), 'publicada').ok);                    // 3 publicar sem aprovar
          t.push(A.validar(c('aprovada', {por:'x'}), 'publicada').ok);          // 4
          t.push(A.validar(c('aprovada'), 'publicada').ok);                     // 5 aprovada sem registro de aprovação
          t.push(e(() => A.devolver(c('aprovacao'), 'Ana', '2026-12-04T13:00:00Z', '  ')));                       // 6 sem comentário
          const d = A.devolver(c('aprovacao'), 'Ana', '2026-12-04T13:00:00Z', 'Trocar a foto'); t.push(d.coluna + '|' + d.hist[0].acao + '|' + d.hist[0].coment); // 7
          const a = A.aprovar(c('aprovacao'), 'Leo', '2026-12-04T13:05:00Z', ''); t.push(a.coluna + '|' + a.aprovacao.por + '|' + a.aprovacao.em); // 8
          t.push(e(() => A.mover(a, 'producao', 'Leo', 'x', '')));              // 9 retirar sem comentário
          const r = A.mover(a, 'producao', 'Leo', '2026-12-04T13:10:00Z', 'Faltou o logo'); t.push(r.aprovacao === null && r.hist.length === 2 && a.aprovacao.por === 'Leo'); // 10 original não muda; histórico acumula
          t.push(A.destinosRapidos(c('producao')).join(','));                   // 11
          t.push(A.destinosRapidos(c('aprovada', {por:'x'})).join(','));        // 12
          return t; }""")
        print(r)
        ok(r[0] is False and r[1] is False and r[2] is True, "só se aprova o que está em Em aprovação")
        ok(r[3] is False and r[4] is True and r[5] is False, "só se publica o que foi aprovado (com registro)")
        ok('comentário' in r[6], "devolver exige comentário")
        ok(r[7] == 'producao|devolveu|Trocar a foto', "devolver registra no histórico")
        ok(r[8] == 'aprovada|Leo|2026-12-04T13:05:00Z', "aprovar registra quem e quando")
        ok('comentário' in r[9] and r[10] is True, "retirar aprovação exige comentário; apaga a aprovação; histórico acumula; original não muda")
        ok(r[11] == 'a_fazer,aprovacao' and r[12] == 'publicada', "destinos rápidos (sem aprovar/devolver/retirar)")

        # ---------- tela ----------
        await aba(pg, 'comunicacao')
        ok(await pg.is_visible('[data-s="quadros"]'), "aba 'Quadros de projetos' aparece na etapa Planejar")
        ok('Quadros de projetos' in await pg.inner_text('.etapa-com[aria-label="Planejar"]'), "...dentro de Planejar")
        await pg.click('[data-s="quadros"]')
        ok('Ainda não há quadros' in await pg.inner_text('#com-sub'), "começa sem quadros (nada inventado)")
        modelos = await pg.eval_on_selector_all('#qd-m option', 'o=>o.map(x=>x.textContent)'); print(modelos)
        ok(len(modelos) == 2 and modelos[0].startswith('Em branco') and modelos[1].startswith('Campanha de evento'), "dois modelos: Em branco e Campanha de evento")
        await pg.click('#qd-novo button[type=submit]')
        ok('nome' in (await pg.inner_text('#com-sub')).lower() and not await pg.evaluate("PR_DADOS.db.get('com_quadros',[]).length"), "exige nome do quadro")
        await pg.fill('#qd-n', 'Encontro Estacional de Verão'); await pg.select_option('#qd-m', 'evento'); await pg.click('#qd-novo button[type=submit]')
        cs = await pg.evaluate("PR_DADOS.db.get('com_cartoes',[])"); qs = await pg.evaluate("PR_DADOS.db.get('com_quadros',[])")
        ok(len(qs) == 1 and len(cs) == 25, f"quadro criado com 25 cartões do modelo ({len(cs)})")
        ok(sum(1 for c in cs if c['tipo'] == 'fisica') == 5 and sum(1 for c in cs if c['tipo'] == 'digital') == 20, "5 peças físicas e 20 digitais")
        ok(all(c['coluna'] == 'a_fazer' and c['resp'] == '' and c['prazo'] == '' and c['aprovacao'] is None for c in cs), "todos em A fazer, sem responsável, sem prazo, sem aprovação (nada inventado)")
        ok(any('Azulejo' in c['titulo'] for c in cs) and any('Cartaz' in c['titulo'] for c in cs) and any('QR Code do Wi-Fi' in c['titulo'] for c in cs), "peças físicas do briefing presentes")
        ok(not any('senha' in (c.get('obs') or '').lower() and any(ch.isdigit() for ch in c['obs']) for c in cs), "nenhuma senha de Wi-Fi no modelo")
        cols = await pg.eval_on_selector_all('.qd-col h4', 'h=>h.map(x=>x.textContent.trim().replace(/\\s+\\d+$/,""))')
        ok(cols == ['A fazer', 'Em produção', 'Em aprovação', 'Aprovada', 'Publicada'], f"5 colunas padrão {cols}")
        ok(await pg.eval_on_selector_all('.qd-col[data-col="a_fazer"] .qd-card', 'c=>c.length') == 25, "25 cartões na coluna A fazer")

        # mover pelo seletor (celular/teclado) e regras
        t0 = cs[0]['id']
        await pg.select_option(f'select[data-mv="{t0}"]', 'producao')
        ok(await pg.eval_on_selector_all('.qd-col[data-col="producao"] .qd-card', 'c=>c.length') == 1, "mover para Em produção pelo seletor")
        opts = await pg.eval_on_selector_all(f'select[data-mv="{t0}"] option', 'o=>o.map(x=>x.value)'); print(opts)
        ok('aprovada' not in opts and 'publicada' not in opts, "o seletor não oferece Aprovada nem Publicada a quem está em produção")
        await pg.select_option(f'select[data-mv="{t0}"]', 'aprovacao')
        ok(await pg.is_visible(f'[data-c="{t0}"] [data-a="aprovar"]'), "em Em aprovação aparece o botão Aprovar")
        # arrastar e soltar com a mesma regra: outro cartão (A fazer) solto em Aprovada é recusado
        t1 = cs[1]['id']
        await pg.drag_and_drop(f'[data-c="{t1}"]', '.qd-col[data-col="aprovada"]')
        ok('aprovação' in (await pg.inner_text('.qd-msg')).lower() or 'aprova' in (await pg.inner_text('.qd-msg')).lower(), "arrastar A fazer → Aprovada é recusado com explicação")
        ok(await pg.evaluate("id=>PR_DADOS.db.get('com_cartoes',[]).find(c=>c.id===id).coluna", t1) == 'a_fazer', "...e o cartão fica onde estava")
        await pg.drag_and_drop(f'[data-c="{t1}"]', '.qd-col[data-col="producao"]')
        ok(await pg.evaluate("id=>PR_DADOS.db.get('com_cartoes',[]).find(c=>c.id===id).coluna", t1) == 'producao', "arrastar A fazer → Em produção funciona")
        # aprovar
        await pg.click(f'[data-c="{t0}"] [data-a="aprovar"]')
        c0 = await pg.evaluate("id=>PR_DADOS.db.get('com_cartoes',[]).find(c=>c.id===id)", t0)
        ok(c0['coluna'] == 'aprovada' and c0['aprovacao']['por'] == 'Admin Teste' and c0['aprovacao']['em'].startswith('20'), "Aprovar grava quem aprovou e quando")
        ok('Aprovado por Admin Teste' in await pg.inner_text(f'[data-c="{t0}"]'), "o cartão mostra 'Aprovado por … em …'")
        # detalhe: publicar, retirar aprovação (exige comentário)
        await pg.click(f'[data-c="{t0}"] [data-a="abrirc"]')
        ok(await pg.is_visible('[data-a="publicar-f"]') and await pg.is_visible('[data-a="retirar-f"]'), "detalhe da peça aprovada oferece Publicar e Retirar aprovação")
        await pg.click('[data-a="retirar-f"]')
        ok('comentário' in (await pg.inner_text('.qd-msg')).lower() and (await pg.evaluate("id=>PR_DADOS.db.get('com_cartoes',[]).find(c=>c.id===id).coluna", t0)) == 'aprovada', "retirar aprovação sem comentário é recusado")
        await pg.fill('#qd-com', 'Faltou o logo'); await pg.click('[data-a="retirar-f"]')
        c0 = await pg.evaluate("id=>PR_DADOS.db.get('com_cartoes',[]).find(c=>c.id===id)", t0)
        ok(c0['coluna'] == 'producao' and c0['aprovacao'] is None and [h['acao'] for h in c0['hist']] == ['criou', 'moveu', 'moveu', 'aprovou', 'retirou aprovação'], f"aprovação retirada com histórico completo {[h['acao'] for h in c0['hist']]}")
        # fluxo até publicar, pelo detalhe
        await pg.select_option(f'select[data-mv="{t0}"]', 'aprovacao'); await pg.click(f'[data-c="{t0}"] [data-a="abrirc"]')
        await pg.fill('#qd-cr', 'Maria'); await pg.fill('#qd-cz', '2026-12-10'); await pg.click('[data-a="aprovar-f"]')
        c0 = await pg.evaluate("id=>PR_DADOS.db.get('com_cartoes',[]).find(c=>c.id===id)", t0)
        ok(c0['coluna'] == 'aprovada' and c0['resp'] == 'Maria' and c0['prazo'] == '2026-12-10', "aprovar pelo detalhe também salva as edições do formulário")
        await pg.click(f'[data-c="{t0}"] [data-a="abrirc"]'); await pg.click('[data-a="publicar-f"]')
        ok(await pg.evaluate("id=>PR_DADOS.db.get('com_cartoes',[]).find(c=>c.id===id).coluna", t0) == 'publicada', "publicar depois de aprovar")
        ok('Aprovado por Admin Teste' in await pg.inner_text(f'.qd-col[data-col="publicada"] [data-c="{t0}"]'), "cartão publicado continua mostrando a aprovação")
        # devolver exige comentário
        t2 = cs[2]['id']; await pg.select_option(f'select[data-mv="{t2}"]', 'producao'); await pg.select_option(f'select[data-mv="{t2}"]', 'aprovacao')
        await pg.click(f'[data-c="{t2}"] [data-a="abrirc"]'); await pg.click('[data-a="devolver-f"]')
        ok('comentário' in (await pg.inner_text('.qd-msg')).lower(), "devolver sem comentário é recusado")
        await pg.fill('#qd-com', 'Ajustar o texto'); await pg.click('[data-a="devolver-f"]')
        ok(await pg.evaluate("id=>PR_DADOS.db.get('com_cartoes',[]).find(c=>c.id===id).coluna", t2) == 'producao', "devolver com comentário volta para Em produção")
        # novo cartão, edição, atraso, filtros e arquivo
        await pg.click('[data-a="novoc"]'); await pg.click('#qd-fc button[type=submit]')
        ok('título' in (await pg.inner_text('.qd-msg')).lower(), "novo cartão exige título")
        await pg.fill('#qd-ct', 'Convite para a rádio local'); await pg.select_option('#qd-cp', 'outro'); await pg.fill('#qd-cz', '2020-01-01'); await pg.click('#qd-fc button[type=submit]')
        ok(await pg.eval_on_selector_all('.qd-card.atras', 'c=>c.length') >= 1, "prazo vencido aparece como atrasado")
        await pg.select_option('#qd-ft', 'fisica'); n = await pg.eval_on_selector_all('.qd-card', 'c=>c.length')
        ok(n == 5, f"filtro por tipo Física mostra as 5 peças físicas ({n})"); await pg.select_option('#qd-ft', '')
        await pg.select_option('#qd-fr', 'Maria'); n = await pg.eval_on_selector_all('.qd-card', 'c=>c.length'); ok(n == 1, "filtro por responsável"); await pg.select_option('#qd-fr', '')
        nid = (await pg.evaluate("PR_DADOS.db.get('com_cartoes',[]).find(c=>c.titulo==='Convite para a rádio local').id"))
        await pg.click(f'[data-c="{nid}"] [data-a="abrirc"]'); await pg.click('[data-a="arqc"]')
        ok(await pg.eval_on_selector_all(f'[data-c="{nid}"]', 'c=>c.length') == 0, "cartão arquivado some da visão")
        ok(await pg.evaluate("PR_DADOS.db.get('com_cartoes',[]).length") == 26, "...mas continua guardado (nada é apagado)")
        await pg.check('#qd-arqc'); ok(await pg.eval_on_selector_all(f'[data-c="{nid}"]', 'c=>c.length') == 1, "'Mostrar arquivados' traz de volta")
        # renomear coluna (as regras seguem pelo id)
        await pg.click('[data-a="editq"]'); await pg.fill('#qd-c-aprovada', 'Aprovada pela coordenação'); await pg.click('#qd-fq button[type=submit]')
        ok('Aprovada pela coordenação' in await pg.inner_text('.qd-col[data-col="aprovada"] h4'), "coluna renomeada")
        ok(await pg.evaluate("id=>PR_APROVACOES.validar({coluna:'aprovacao'},'aprovada').ok"), "...e a regra de aprovação continua valendo")
        # quadro em branco
        await pg.click('[data-a="voltar"]'); await pg.fill('#qd-n', 'Marcha Mundial'); await pg.click('#qd-novo button[type=submit]')
        ok(await pg.eval_on_selector_all('.qd-card', 'c=>c.length') == 0 and 'Quadro criado.' in await pg.inner_text('.qd-msg'), "quadro em branco nasce vazio")
        ok(await pg.evaluate("PR_DADOS.db.get('com_cartoes',[]).length") == 26, "cartões do outro quadro intactos")
        await pg.click('[data-a="voltar"]'); lista = await pg.inner_text('.qd-quadros'); print(lista.replace('\n', ' | '))
        ok('Encontro Estacional de Verão' in lista and 'Marcha Mundial' in lista and 'aguardando aprovação' not in lista.split('Marcha Mundial')[0].split('Encontro')[0], "lista mostra os dois quadros")
        await pg.click('[data-a="arqq"]' if False else '.qd-q:nth-child(2) [data-a="abrirq"]'); await pg.click('[data-a="arqq"]'); await pg.click('[data-a="voltar"]')
        ok('Marcha Mundial' not in await pg.inner_text('.qd-quadros'), "quadro arquivado some da lista")

        # ---------- celular ----------
        await pg.set_viewport_size({'width': 390, 'height': 800})
        await pg.click('.qd-q [data-a="abrirq"]')
        larg = await pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]"); print(larg)
        ok(larg[0] <= larg[1] + 1, "celular: sem rolagem lateral")
        xs = await pg.eval_on_selector_all('.qd-col', 'c=>c.map(x=>Math.round(x.getBoundingClientRect().left))')
        ok(len(set(xs)) == 1, "celular: colunas empilhadas")
        ok(await pg.eval_on_selector('.qd-card select[data-mv]', 'e=>e.getBoundingClientRect().height') >= 40, "celular: botões e seletor com área de toque confortável")

        # publicações já existentes seguem intactas (a aba nova não mexe nelas)
        ok(await pg.evaluate("Array.isArray(PR_DADOS.db.get('com_posts',[]))"), "publicações continuam acessíveis")
        ok(not errs, f"sem erros de JavaScript {errs[:2]}")
        await b.close()
    print("TUDO OK")
try:
    asyncio.run(main())
finally:
    srv.terminate()
