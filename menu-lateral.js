// Menu lateral da área restrita (CONecta Retiro) — 04/12/2026. Visual do protótipo v3 aprovado pelo Leonidas.
//
// Como funciona (sem mexer nas regras de hoje):
//  - O menu é montado a partir das MESMAS ferramentas e permissões que o visual antigo (area.js › abasDe). Quem não pode abrir uma
//    ferramenta não a vê; a permissão de verdade continua nas regras do site e do servidor. Esconder item na tela não protege dados.
//  - É opcional e lembrado neste navegador (localStorage 'pr_visual_menu': 'lateral' ou 'caixas'; sem escolha = lateral, padrão desde 04/12/2026). O visual antigo (caixas) continua
//    existindo por baixo; o botão do topo alterna entre os dois. Em telas estreitas (< 900 px) vale sempre o visual antigo.
//  - Itens: áreas (Comissões Parque Retiro, Administração) > ferramentas > grupos (Elementos, Ajude o Parque) e, na CONecta
//    Comunicação, as etapas e abas (Planejar, Criar, Divulgação...). Clicar numa aba da Comunicação abre a ferramenta já nela.
//  - "Em planejamento" (só administrador): lista informativa do que ainda NÃO existe. Não abre ferramenta; mostra uma explicação.
//
// Para acrescentar no futuro: ferramenta nova = acrescente em area.js (abasDe/AREAS/GRUPOS); aparece aqui sozinha.
// Item novo em "Em planejamento" = acrescente em PLANEJAMENTO. Quando uma funcionalidade passar a existir, REMOVA-A de lá.
(function () {
'use strict';
const CHAVE = 'pr_visual_menu';
const LARGO = '(min-width: 900px)';
// Só o que ainda não existe. (Kanban e Aprovações passaram a existir em 04/12/2026: CONecta Comunicação › Planejar › Quadros de projetos.)
const PLANEJAMENTO = [
  { id: 'p_elearn', nome: 'E-learning / Materiais de Estudo', icone: 'fa-graduation-cap', texto: 'Materiais de estudo organizados para a equipe e a comunidade. Existe apenas um esqueleto de código, sem tela. Fase C, sem prazo definido.' },
  { id: 'p_forum', nome: 'Fórum da Comunidade', icone: 'fa-comments', texto: 'Espaço de conversa da comunidade dentro da plataforma. Existe apenas um esqueleto de código, sem tela. Fase C, sem prazo definido.' },
  { id: 'p_guia', nome: 'Guia Interno com IA', icone: 'fa-robot', texto: 'Ferramenta própria de conhecimento: consulta aos documentos do Parque, responde com citação das fontes e respeita as permissões de acesso. Planejada; ainda não implementada (depende do serviço de IA e de chave de API).' },
  { id: 'p_meta', nome: 'Integração Meta (Facebook e Instagram)', icone: 'fa-share-alt', texto: 'Publicar e acompanhar Facebook e Instagram pelo CONecta. Existe apenas um esqueleto de código. Até lá, use o Meta Business Suite.' },
  { id: 'p_agenda', nome: 'Agenda de reuniões recorrentes', icone: 'fa-calendar-check', texto: 'Reuniões fixas (por exemplo, a Frente de Ação toda quinta às 19h), com remarcação. Proposta, ainda não implementada.' },
  { id: 'p_tawk', nome: 'Contato direto (Tawk.to)', icone: 'fa-headset', pend: 'aguarda conta', texto: 'Contato direto com o site. O código já foi publicado e está desligado (livechat.ativo: false) até existir a conta do Tawk.to e ficar definido quem responde e em que horário.' }
];

const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const preferencia = () => { try { return localStorage.getItem(CHAVE) !== 'caixas'; } catch (e) { return true; } }; // padrão (decisão de 04/12/2026): menu lateral; 'caixas' = visual antigo
const guarda = v => { try { localStorage.setItem(CHAVE, v ? 'lateral' : 'caixas'); } catch (e) { /* ignora */ } };

// Árvore do menu (função pura, testada sem tela). Entrada: tabs de abasDe(me) e as definições de áreas e grupos de area.js.
function arvore({ me, tabs, AREAS, GRUPOS, GRUPO_DE, estruturaCom }) {
  return AREAS.map(a => {
    const ts = tabs.filter(t => t[5] === a.id); if (!ts.length) return null;
    const itens = ts.filter(t => !GRUPO_DE[t[0]]).map(t => ({ tipo: 'item', id: t[0], nome: t[2], icone: t[1], sub: t[0] === 'comunicacao' ? (estruturaCom ? estruturaCom(me) : []) : [] }));
    GRUPOS.forEach(g => {
      const gt = ts.filter(t => GRUPO_DE[t[0]] === g.id);
      if (gt.length) itens.push({ tipo: 'grupo', id: g.id, nome: g.nome, icone: g.icone, itens: gt.map(t => ({ tipo: 'item', id: t[0], nome: t[2], icone: t[1], sub: [] })) });
    });
    return { id: a.id, nome: a.nome, icone: a.icone, itens };
  }).filter(Boolean);
}
const folhas = a => a.itens.flatMap(n => n.tipo === 'grupo' ? n.itens : [n]);

function montar(ctx) {
  const { me, tabs, irPara } = ctx;
  const app = document.getElementById('app'), topo = app.querySelector('.painel-top'), painel = document.getElementById('tab');
  const dados = arvore({ me, tabs, AREAS: ctx.AREAS, GRUPOS: ctx.GRUPOS, GRUPO_DE: ctx.GRUPO_DE, estruturaCom: window.PR_COMUNICACAO && window.PR_COMUNICACAO.estruturaMenu });
  const admin = me.nivel === 'administrador';
  const abertos = new Set(), abertosSub = new Set();
  let ativo = null, subAtivo = null, subPendente = null, compacto = false;

  /* ---------- HTML ---------- */
  const item = (n, nivel) => {
    const temSub = n.sub && n.sub.length, idSub = 'ml-sub-' + n.id;
    return `<li class="ml-li"><div class="ml-linha"><button type="button" class="ml-item" data-ml-item="${esc(n.id)}"><i class="fas ${esc(n.icone)}" aria-hidden="true"></i><span class="ml-rot">${esc(n.nome)}</span>${n.id === 'users' ? '<span class="ml-pend" hidden></span>' : ''}</button>${temSub ? `<button type="button" class="ml-chev" data-ml-sub="${esc(n.id)}" aria-expanded="false" aria-controls="${esc(idSub)}" aria-label="Mostrar as etapas de ${esc(n.nome)}"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>` : ''}</div>${temSub ? `<ul class="ml-sub" id="${esc(idSub)}" hidden>${n.sub.map(e => `<li><p class="ml-etapa"><i class="fas ${esc(e[1])}" aria-hidden="true"></i> ${esc(e[0])}</p><ul>${e[2].map(s => `<li><button type="button" class="ml-subitem" data-ml-subitem="${esc(s[0])}" data-ml-pai="${esc(n.id)}">${esc(s[1])}</button></li>`).join('')}</ul></li>`).join('')}</ul>` : ''}</li>`;
  };
  const grupo = (g, id) => `<li class="ml-li ml-grupo"><button type="button" class="ml-gbt" data-ml-grupo="${esc(id)}" aria-expanded="false" aria-controls="ml-g-${esc(id)}"><i class="fas ${esc(g.icone)}" aria-hidden="true"></i><span class="ml-rot">${esc(g.nome)}</span><i class="fas fa-chevron-right ml-seta ml-rot" aria-hidden="true"></i></button><ul class="ml-sublista" id="ml-g-${esc(id)}" hidden>${g.itens.map(n => item(n, 2)).join('')}</ul></li>`;
  const secao = a => `<li class="ml-li ml-area"><button type="button" class="ml-gbt ml-abt" data-ml-grupo="${esc(a.id)}" aria-expanded="false" aria-controls="ml-g-${esc(a.id)}"><i class="fas ${esc(a.icone)}" aria-hidden="true"></i><span class="ml-rot">${esc(a.nome)}</span><i class="fas fa-chevron-right ml-seta ml-rot" aria-hidden="true"></i></button><ul class="ml-sublista" id="ml-g-${esc(a.id)}" hidden>${a.itens.map(n => n.tipo === 'grupo' ? grupo(n, a.id + '-' + n.id) : item(n, 1)).join('')}</ul></li>`;
  const plan = `<li class="ml-li ml-area ml-plan"><button type="button" class="ml-gbt ml-abt" data-ml-grupo="plan" aria-expanded="false" aria-controls="ml-g-plan"><i class="fas fa-hourglass-half" aria-hidden="true"></i><span class="ml-rot">Em planejamento</span><i class="fas fa-chevron-right ml-seta ml-rot" aria-hidden="true"></i></button><ul class="ml-sublista" id="ml-g-plan" hidden>${PLANEJAMENTO.map(p => `<li class="ml-li"><div class="ml-linha"><button type="button" class="ml-item" data-ml-plan="${esc(p.id)}"><i class="fas ${esc(p.icone)}" aria-hidden="true"></i><span class="ml-rot">${esc(p.nome)}</span><span class="ml-tag ml-rot">${esc(p.pend || 'em breve')}</span></button></div></li>`).join('')}</ul></li>`;
  const ini = String(me.nome || '?').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const aside = document.createElement('aside');
  aside.id = 'menu-lateral'; aside.className = 'ml'; aside.setAttribute('aria-label', 'Menu da área restrita'); aside.hidden = true;
  aside.innerHTML = `<div class="ml-cab"><div class="ml-logo" aria-hidden="true">C</div><div class="ml-marca ml-rot"><strong>CONecta Retiro</strong><small>Parque de Estudo e Reflexão</small></div><button type="button" id="ml-recolher" class="ml-recolher" aria-pressed="false" aria-label="Recolher o menu"><i class="fas fa-angle-double-left" aria-hidden="true"></i></button></div>
    <div class="ml-perfil"><div class="ml-av" aria-hidden="true">${esc(ini)}</div><div class="ml-quem ml-rot"><strong>${esc(me.nome)}</strong><small>${esc(me.nivel === 'administrador' ? 'Administrador' : 'Membro')}</small></div></div>
    <nav aria-label="Ferramentas"><ul class="ml-lista">${dados.map(secao).join('')}${admin ? plan : ''}</ul></nav>`;
  app.insertBefore(aside, app.firstChild);
  const inicio = document.createElement('section');
  inicio.id = 'lat-inicio'; inicio.className = 'panel'; inicio.hidden = true;
  inicio.innerHTML = `<h3><i class="fas fa-home" aria-hidden="true"></i> Início</h3><p>Escolha uma ferramenta no menu ao lado. Você só vê o que o seu nível e as suas funções permitem.</p><p class="vazio">Prefere o visual anterior (caixas de ferramentas)? Use o botão <strong>Voltar ao menu antigo</strong> no alto da página.</p>`;
  app.insertBefore(inicio, painel);

  /* ---------- Botão de alternar ---------- */
  const alterna = document.createElement('button');
  alterna.type = 'button'; alterna.id = 'ml-alternar'; alterna.className = 'btn-visit ml-alternar';
  const sair = topo && topo.querySelector('#sair');
  if (topo) topo.insertBefore(alterna, sair || null);

  /* ---------- Estado ---------- */
  const ligado = () => preferencia() && window.matchMedia(LARGO).matches;
  const aplica = () => {
    const on = ligado();
    document.body.classList.toggle('visual-lateral', on); app.classList.toggle('ml-on', on); aside.hidden = !on;
    alterna.innerHTML = preferencia() ? '<i class="fas fa-th-large" aria-hidden="true"></i> Voltar ao menu antigo' : '<i class="fas fa-columns" aria-hidden="true"></i> Menu lateral (novo)';
    alterna.setAttribute('aria-pressed', String(preferencia()));
    inicio.hidden = !on || !!ativo || !painel.hidden;
    if (on && ativo) marca(ativo, subAtivo);
  };
  const abre = (id, sim) => { const b = aside.querySelector(`[data-ml-grupo="${CSS.escape(id)}"]`); if (!b) return; b.setAttribute('aria-expanded', String(sim)); aside.querySelector('#' + CSS.escape(b.getAttribute('aria-controls'))).hidden = !sim; sim ? abertos.add(id) : abertos.delete(id); };
  const abreSub = (id, sim) => { const b = aside.querySelector(`[data-ml-sub="${CSS.escape(id)}"]`); if (!b) return; b.setAttribute('aria-expanded', String(sim)); aside.querySelector('#' + CSS.escape(b.getAttribute('aria-controls'))).hidden = !sim; sim ? abertosSub.add(id) : abertosSub.delete(id); };
  // Marca o item atual e abre os grupos que o contêm.
  function marca(id, sub) {
    aside.querySelectorAll('[aria-current]').forEach(e => e.removeAttribute('aria-current'));
    const b = aside.querySelector(`[data-ml-item="${CSS.escape(id)}"], [data-ml-plan="${CSS.escape(id)}"]`);
    if (b) { b.setAttribute('aria-current', 'page'); let el = b.parentElement; while (el && el !== aside) { if (el.tagName === 'UL' && el.id && el.id.indexOf('ml-g-') === 0) abre(el.id.slice(5), true); el = el.parentElement; } }
    if (sub) { const s = aside.querySelector(`[data-ml-subitem="${CSS.escape(sub)}"]`); if (s) { s.setAttribute('aria-current', 'page'); abreSub(s.dataset.mlPai, true); } }
    aside.querySelectorAll('.ml-gbt, .ml-item').forEach(g => g.classList.remove('ml-tem-ativa'));
    aside.querySelectorAll('.ml-gbt').forEach(g => { const u = aside.querySelector('#' + CSS.escape(g.getAttribute('aria-controls'))); if (u && u.querySelector('[aria-current]')) g.classList.add('ml-tem-ativa'); });
  }
  document.addEventListener('pr-aba', e => {
    ativo = e.detail.id; subAtivo = subPendente; subPendente = null; inicio.hidden = true;
    if (ligado()) marca(ativo, subAtivo);
  });

  /* ---------- Cliques ---------- */
  aside.addEventListener('click', e => {
    const g = e.target.closest('[data-ml-grupo]'), it = e.target.closest('[data-ml-item]'), sc = e.target.closest('[data-ml-sub]'), si = e.target.closest('[data-ml-subitem]'), pl = e.target.closest('[data-ml-plan]');
    if (compacto && (g || sc)) { definirCompacto(false); }
    if (g) { abre(g.dataset.mlGrupo, g.getAttribute('aria-expanded') !== 'true'); return; }
    if (sc) { abreSub(sc.dataset.mlSub, sc.getAttribute('aria-expanded') !== 'true'); return; }
    if (si) { subPendente = si.dataset.mlSubitem; irPara(si.dataset.mlPai); const b = painel.querySelector(`[data-s="${CSS.escape(si.dataset.mlSubitem)}"]`); if (b) b.click(); else { subAtivo = null; } marca(si.dataset.mlPai, si.dataset.mlSubitem); painel.scrollIntoView({ block: 'nearest' }); return; }
    if (it) { subPendente = null; irPara(it.dataset.mlItem); if (it.dataset.mlItem === 'comunicacao') abreSub('comunicacao', true); painel.scrollIntoView({ block: 'nearest' }); return; }
    if (pl) {
      const p = PLANEJAMENTO.find(x => x.id === pl.dataset.mlPlan); ativo = p.id; subAtivo = null; inicio.hidden = true; painel.hidden = false;
      painel.innerHTML = `<h3><i class="fas ${esc(p.icone)}" aria-hidden="true"></i> ${esc(p.nome)}</h3><p class="tip-box" role="status"><strong>${esc(p.pend ? 'Aguarda: ' + p.pend : 'Em planejamento')}.</strong> Esta ferramenta ainda não existe para uso.</p><p>${esc(p.texto)}</p><p class="vazio">Itens em planejamento constam nos registros do projeto, sem prazo definido.</p>`;
      marca(p.id, null);
    }
  });
  const definirCompacto = v => { compacto = v; aside.classList.toggle('ml-compacto', v); const r = aside.querySelector('#ml-recolher'); r.setAttribute('aria-pressed', String(v)); r.setAttribute('aria-label', v ? 'Expandir o menu' : 'Recolher o menu'); r.querySelector('i').className = 'fas ' + (v ? 'fa-angle-double-right' : 'fa-angle-double-left'); };
  aside.querySelector('#ml-recolher').addEventListener('click', () => definirCompacto(!compacto));
  alterna.addEventListener('click', () => { guarda(!preferencia()); aplica(); });
  window.matchMedia(LARGO).addEventListener('change', aplica);
  // Contador de cadastros pendentes (mesmo número do visual antigo).
  const pend = () => { const b = document.querySelector('#areas [data-tab="users"] .badge'), s = aside.querySelector('.ml-pend'); if (s) { const n = b ? b.textContent : ''; s.textContent = n; s.hidden = !n; } };
  pend();
  aplica();
}

window.PR_MENU_LATERAL = { montar, arvore, folhas, PLANEJAMENTO };
})();
