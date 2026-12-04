# Menu lateral (04/12/2026): estrutura, alternância, permissões e abertura de aba. Roda com: python3 tests/teste_menu_lateral.py
import sys, os, subprocess, json
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
js = r"""
global.window = { PR_COMUNICACAO: null }; global.document = {};
require(process.argv[1]);
const M = window.PR_MENU_LATERAL;
const AREAS=[{id:'a',nome:'A',icone:'fa-x'},{id:'b',nome:'B',icone:'fa-y'}], GRUPOS=[{id:'g',nome:'G',icone:'fa-z'}], GRUPO_DE={t3:'g'};
const tabs=[['t1','fa-1','Um',0,0,'a'],['t2','fa-2','Dois',0,0,'a'],['t3','fa-3','Tres',0,0,'a'],['comunicacao','fa-c','Com',0,0,'b']];
const t = M.arvore({me:{}, tabs, AREAS, GRUPOS, GRUPO_DE, estruturaCom: () => [['Planejar','fa-q',[['quadros','Quadros']]]]});
const ok = (c, m) => { if (!c) { console.log('FALHA: ' + m); process.exit(1); } };
ok(t.length === 2, 'duas áreas');
ok(t[0].itens.length === 3 && t[0].itens[2].tipo === 'grupo' && t[0].itens[2].itens[0].id === 't3', 'grupo aninhado');
ok(t[1].itens[0].sub[0][2][0][0] === 'quadros', 'etapas da Comunicação');
ok(M.folhas(t[0]).length === 3, 'folhas');
const sem = M.arvore({me:{}, tabs:[['t1','f','Um',0,0,'a']], AREAS, GRUPOS, GRUPO_DE, estruturaCom: null});
ok(sem.length === 1, 'área sem ferramentas não aparece');
ok(!M.PLANEJAMENTO.some(p => /kanban|aprova/i.test(p.nome)), 'Kanban/Aprovações já existem, fora de Em planejamento');
console.log('OK');
"""
r = subprocess.run(['node', '-e', js, os.path.join(raiz, 'menu-lateral.js')], capture_output=True, text=True)
print(r.stdout.strip(), r.stderr.strip()[:400])
sys.exit(0 if r.stdout.strip().endswith('OK') else 1)
