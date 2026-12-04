/**
 * fase-c-kanban.js — CONecta Retiro (04/12/2026)
 * Quadros de projetos (Kanban) e campanhas: CONecta Comunicação › Planejar › Quadros de projetos.
 *
 * Dados (mesmo modelo das publicações; cada coleção é uma lista inteira em `db`, e o servidor guarda a versão de cada uma):
 *   com_quadros  [{ id, nome, descricao, modelo, colunas:[{id,nome,cor}], arquivado, criadoEm, criadoPor }]
 *   com_cartoes  [{ id, quadro, coluna, titulo, tipo:'digital'|'fisica'|'outro', canal, formato, resp, prazo, obs,
 *                   aprovacao:{por,em,coment}|null, hist:[{em,por,acao,de,para,coment}], arquivado, criadoEm, criadoPor }]
 * As regras de aprovação ficam em fase-c-aprovacoes.js (PR_APROVACOES); os modelos de quadro, em fase-c-modelos.js (PR_QUADRO_MODELOS).
 *
 * Como mexer no futuro:
 *  - Novo modelo de quadro: acrescente um item em MODELOS (fase-c-modelos.js). Não altera quadros já criados.
 *  - Novo campo no cartão: acrescente em formCartao() e em lerForm(); cartões antigos continuam abrindo (campo vazio).
 *  - Nada é apagado: quadros e cartões são ARQUIVADOS (somem da visão, continuam guardados e podem ser reabertos).
 */
window.PR_KANBAN = (() => {
  const TIPOS = [['digital', 'Digital'], ['fisica', 'Física'], ['outro', 'Outro']];
  const TZ = 'America/Sao_Paulo';
  const M = () => window.PR_QUADRO_MODELOS, A = () => window.PR_APROVACOES;
  const agora = () => new Date().toISOString();
  const quando = iso => { try { return new Date(iso).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso || ''; } };

  // Cria um quadro novo a partir de um modelo. Função pura: devolve { quadro, cartoes } sem gravar nada.
  function novoQuadro({ nome, descricao, modeloId, por, uid }) {
    const modelo = (M().MODELOS.find(m => m.id === modeloId)) || M().MODELOS[0];
    const t = agora();
    const quadro = { id: uid(), nome: String(nome || '').trim(), descricao: String(descricao || '').trim(), modelo: modelo.id,
      colunas: M().COLUNAS_PADRAO.map(c => ({ ...c })), arquivado: false, criadoEm: t, criadoPor: por };
    const cartoes = modelo.cartoes.map(c => ({ id: uid(), quadro: quadro.id, coluna: 'a_fazer', titulo: c.titulo, tipo: c.tipo, canal: c.canal || '',
      formato: c.formato || '', resp: '', prazo: '', obs: c.obs || '', aprovacao: null, arquivado: false, criadoEm: t, criadoPor: por,
      hist: [{ em: t, por, acao: 'criou', de: '', para: 'a_fazer', coment: 'Criado a partir do modelo "' + modelo.nome + '".' }] }));
    return { quadro, cartoes };
  }

  function abrir(el, ctx) {
    const { db, esc, uid, hoje, fmtData, me } = ctx;
    const pode = ctx.podeEditar !== false;
    const nomeMe = (me && me.nome) || 'Responsável';
    let qid = null, edit = null, editQ = false, msg = '', msgOk = false, mostraArqQ = false, mostraArqC = false, fResp = '', fTipo = '';
    const quadros = () => db.get('com_quadros', []);
    const cartoes = () => db.get('com_cartoes', []);
    const quadro = () => quadros().find(q => q.id === qid);
    const nomeCol = (q, id) => ((q.colunas || []).find(c => c.id === id) || {}).nome || id;
    const pessoas = () => db.get('users', []).filter(u => u.nome && (!u.status || u.status === 'aprovado')).map(u => u.nome);
    const aviso = () => msg ? `<p class="tip-box qd-msg ${msgOk ? 'ok' : 'erro'}" role="status">${esc(msg)}</p>` : '';
    const dizer = (m, ok) => { msg = m || ''; msgOk = !!ok; };
    const salvarCartao = c => { db.set('com_cartoes', cartoes().map(x => x.id === c.id ? c : x)); };
    const atrasado = c => c.prazo && c.prazo < hoje() && !['aprovada', 'publicada'].includes(c.coluna);

    /* ---------- Lista de quadros ---------- */
    function telaLista() {
      const todos = quadros(), vis = todos.filter(q => mostraArqQ || !q.arquivado), cs = cartoes().filter(c => !c.arquivado);
      const modelos = M().MODELOS;
      el.innerHTML = `<h3><i class="fas fa-columns" aria-hidden="true"></i> Quadros de projetos</h3>
      <p>Um quadro por projeto ou campanha. Cada peça ou tarefa vira um cartão e anda por: ${esc(M().COLUNAS_PADRAO.map(c => c.nome).join(' → '))}. Nada vai para "Aprovada" sem passar por "Em aprovação", e o registro mostra quem aprovou e quando.</p>
      ${aviso()}
      ${vis.length ? `<div class="qd-quadros">${vis.map(q => { const l = cs.filter(c => c.quadro === q.id), ok = l.filter(c => ['aprovada', 'publicada'].includes(c.coluna)).length, pend = l.filter(c => c.coluna === 'aprovacao').length;
        return `<article class="qd-q${q.arquivado ? ' arq' : ''}"><h4>${esc(q.nome)}${q.arquivado ? ' <small>(arquivado)</small>' : ''}</h4>${q.descricao ? `<p>${esc(q.descricao)}</p>` : ''}
        <p class="qd-num">${l.length} cartão(ões) · ${ok} aprovado(s)/publicado(s)${pend ? ` · <strong>${pend} aguardando aprovação</strong>` : ''}</p>
        <button type="button" class="btn-visit" data-a="abrirq" data-id="${esc(q.id)}">Abrir quadro</button></article>`; }).join('')}</div>` : '<p class="vazio">Ainda não há quadros. Crie o primeiro abaixo.</p>'}
      ${todos.some(q => q.arquivado) ? `<p><label><input type="checkbox" id="qd-arqq"${mostraArqQ ? ' checked' : ''}> Mostrar quadros arquivados</label></p>` : ''}
      ${pode ? `<form id="qd-novo" class="qd-form" novalidate><h4>Novo quadro</h4>
        <div class="form-row"><label for="qd-n">Nome do quadro *</label><input id="qd-n" maxlength="120" placeholder="Ex.: Campanha do Encontro Estacional de Verão"></div>
        <div class="form-row"><label for="qd-d">Descrição (opcional)</label><input id="qd-d" maxlength="300"></div>
        <div class="form-row"><label for="qd-m">Começar com</label><select id="qd-m">${modelos.map(m => `<option value="${esc(m.id)}">${esc(m.nome)}: ${esc(m.descricao)}</option>`).join('')}</select></div>
        <p class="ajuda-campo">O modelo só define os cartões iniciais, sem responsável nem prazo. Depois de criado, o quadro é seu: acrescente, edite ou arquive cartões à vontade.</p>
        <button type="submit" class="btn-visit btn-large">Criar quadro</button></form>` : ''}`;
    }

    /* ---------- Quadro ---------- */
    function cartaoHtml(q, c) {
      const rapidos = A().destinosRapidos(c).filter(d => d !== c.coluna);
      const tipo = (TIPOS.find(t => t[0] === c.tipo) || ['', 'Outro'])[1];
      const ap = c.aprovacao ? `<p class="qd-ap">✔ Aprovado por ${esc(c.aprovacao.por)} em ${esc(quando(c.aprovacao.em))}</p>` : '';
      return `<article class="qd-card${atrasado(c) ? ' atras' : ''}${c.arquivado ? ' arq' : ''}" draggable="${pode && !c.arquivado}" data-c="${esc(c.id)}">
        <div class="qd-t">${esc(c.titulo)}${c.arquivado ? ' <small>(arquivado)</small>' : ''}</div>
        <div class="qd-meta"><span class="qd-tipo qd-${esc(c.tipo)}">${esc(tipo)}</span>${c.canal ? ' ' + esc(c.canal) : ''}${c.formato ? ' · ' + esc(c.formato) : ''}</div>
        <div class="qd-meta">${c.resp ? 'Resp.: ' + esc(c.resp) : 'Sem responsável'}${c.prazo ? ' · prazo ' + esc(fmtData(c.prazo)) + (atrasado(c) ? ' <strong>(atrasado)</strong>' : '') : ''}</div>
        ${ap}
        <div class="qd-acoes">
          <button type="button" class="btn-sec" data-a="abrirc" data-id="${esc(c.id)}">Abrir</button>
          ${pode && !c.arquivado && c.coluna === 'aprovacao' ? `<button type="button" class="btn-visit" data-a="aprovar" data-id="${esc(c.id)}">Aprovar</button>` : ''}
          ${pode && !c.arquivado && rapidos.length ? `<select data-mv="${esc(c.id)}" aria-label="Mover o cartão ${esc(c.titulo)} para…"><option value="">Mover para…</option>${rapidos.map(d => `<option value="${esc(d)}">${esc(nomeCol(q, d))}</option>`).join('')}</select>` : ''}
        </div></article>`;
    }
    function telaQuadro() {
      const q = quadro(); if (!q) { qid = null; return telaLista(); }
      const todos = cartoes().filter(c => c.quadro === q.id);
      const vis = todos.filter(c => (mostraArqC || !c.arquivado) && (!fResp || (c.resp || '') === fResp || (fResp === '__sem' && !c.resp)) && (!fTipo || c.tipo === fTipo));
      const respostas = [...new Set(todos.map(c => c.resp).filter(Boolean))];
      const ok = todos.filter(c => !c.arquivado && ['aprovada', 'publicada'].includes(c.coluna)).length, total = todos.filter(c => !c.arquivado).length;
      el.innerHTML = `<p><button type="button" class="btn-sec" data-a="voltar">← Todos os quadros</button></p>
      <h3><i class="fas fa-columns" aria-hidden="true"></i> ${esc(q.nome)}${q.arquivado ? ' <small>(arquivado)</small>' : ''}</h3>
      ${q.descricao ? `<p>${esc(q.descricao)}</p>` : ''}
      <p class="qd-num">${total} cartão(ões) · ${ok} aprovado(s)/publicado(s) (${total ? Math.round(ok * 100 / total) : 0}%) · ${A().pendentes(todos).length} aguardando aprovação</p>
      ${aviso()}
      <div class="qd-barra no-print">
        ${pode ? `<button type="button" class="btn-visit" data-a="novoc">+ Novo cartão</button> <button type="button" class="btn-sec" data-a="editq">Editar quadro e colunas</button> <button type="button" class="btn-sec" data-a="arqq" data-id="${esc(q.id)}">${q.arquivado ? 'Reabrir quadro' : 'Arquivar quadro'}</button>` : ''}
        <label>Responsável <select id="qd-fr"><option value="">Todos</option><option value="__sem"${fResp === '__sem' ? ' selected' : ''}>Sem responsável</option>${respostas.map(r => `<option${r === fResp ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>
        <label>Tipo <select id="qd-ft"><option value="">Todos</option>${TIPOS.map(t => `<option value="${t[0]}"${t[0] === fTipo ? ' selected' : ''}>${t[1]}</option>`).join('')}</select></label>
        <label><input type="checkbox" id="qd-arqc"${mostraArqC ? ' checked' : ''}> Mostrar cartões arquivados</label>
      </div>
      ${editQ && pode ? formQuadro(q) : ''}
      <div class="qd-board">${q.colunas.map(col => { const l = vis.filter(c => c.coluna === col.id);
        return `<section class="qd-col" data-col="${esc(col.id)}" aria-label="${esc(col.nome)}"><h4 style="border-top-color:${esc(col.cor)}">${esc(col.nome)} <span class="qd-n">${l.length}</span></h4>${l.map(c => cartaoHtml(q, c)).join('') || '<p class="vazio">Nenhum cartão.</p>'}</section>`; }).join('')}</div>
      <p class="ajuda-campo">No computador, arraste o cartão entre as colunas. No celular, use "Mover para…". "Aprovada" só se alcança por "Aprovar".</p>`;
    }
    function formQuadro(q) {
      return `<form id="qd-fq" class="qd-form" novalidate><h4>Editar quadro</h4>
        <div class="form-row"><label for="qd-qn">Nome *</label><input id="qd-qn" maxlength="120" value="${esc(q.nome)}"></div>
        <div class="form-row"><label for="qd-qd">Descrição</label><input id="qd-qd" maxlength="300" value="${esc(q.descricao || '')}"></div>
        <fieldset><legend>Nomes das colunas (a ordem e as regras de aprovação não mudam)</legend>${q.colunas.map(c => `<div class="form-row"><label for="qd-c-${esc(c.id)}">${esc(M().COLUNAS_PADRAO.find(p => p.id === c.id).nome)}</label><input id="qd-c-${esc(c.id)}" data-colnome="${esc(c.id)}" maxlength="40" value="${esc(c.nome)}"></div>`).join('')}</fieldset>
        <button type="submit" class="btn-visit">Salvar</button> <button type="button" class="btn-sec" data-a="cancq">Cancelar</button></form>`;
    }

    /* ---------- Cartão (novo ou existente) ---------- */
    function telaCartao() {
      const q = quadro(), novo = edit === 'novo', c = novo ? { coluna: 'a_fazer', tipo: 'digital', hist: [] } : cartoes().find(x => x.id === edit);
      if (!q || !c) { edit = null; return telaQuadro(); }
      const dl = [...new Set(pessoas().concat(c.resp ? [c.resp] : []))];
      const aprov = c.aprovacao ? `<p class="qd-ap">✔ Aprovado por ${esc(c.aprovacao.por)} em ${esc(quando(c.aprovacao.em))}${c.aprovacao.coment ? ': ' + esc(c.aprovacao.coment) : ''}</p>` : '';
      const decisao = !novo && pode && !c.arquivado ? (c.coluna === 'aprovacao'
        ? `<div class="qd-decisao"><h4>Decisão</h4><div class="form-row"><label for="qd-com">Comentário (obrigatório para devolver)</label><textarea id="qd-com" rows="2" maxlength="500"></textarea></div><button type="button" class="btn-visit" data-a="aprovar-f">Aprovar</button> <button type="button" class="btn-sec" data-a="devolver-f">Devolver para produção</button></div>`
        : ['aprovada', 'publicada'].includes(c.coluna) ? `<div class="qd-decisao"><h4>Decisão</h4>${c.coluna === 'aprovada' ? `<button type="button" class="btn-visit" data-a="publicar-f">Marcar como publicada</button>` : ''}<div class="form-row"><label for="qd-com">Comentário (obrigatório para retirar a aprovação)</label><textarea id="qd-com" rows="2" maxlength="500"></textarea></div><button type="button" class="btn-sec" data-a="retirar-f">Retirar aprovação</button></div>` : '') : '';
      const hist = (c.hist || []).slice().reverse();
      el.innerHTML = `<p><button type="button" class="btn-sec" data-a="voltarq">← ${esc(q.nome)}</button></p>
      <h3>${novo ? 'Novo cartão' : 'Cartão'}: ${esc(c.titulo || '')}</h3>${aviso()}
      <form id="qd-fc" class="qd-form" novalidate>
        <div class="form-row"><label for="qd-ct">Título da peça ou tarefa *</label><input id="qd-ct" maxlength="160" value="${esc(c.titulo || '')}"></div>
        <div class="form-row"><label for="qd-cp">Tipo</label><select id="qd-cp">${TIPOS.map(t => `<option value="${t[0]}"${t[0] === c.tipo ? ' selected' : ''}>${t[1]}</option>`).join('')}</select></div>
        <div class="form-row"><label for="qd-cc">Canal ou local</label><input id="qd-cc" maxlength="120" value="${esc(c.canal || '')}" placeholder="Ex.: Instagram, Site, Impresso, Alojamentos"></div>
        <div class="form-row"><label for="qd-cf">Formato ou medida</label><input id="qd-cf" maxlength="160" value="${esc(c.formato || '')}" placeholder="Ex.: 1080 × 1350, A3"></div>
        <div class="form-row"><label for="qd-cr">Responsável</label><input id="qd-cr" list="qd-pessoas" maxlength="120" value="${esc(c.resp || '')}"><datalist id="qd-pessoas">${dl.map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
        <div class="form-row"><label for="qd-cz">Prazo</label><input id="qd-cz" type="date" value="${esc(c.prazo || '')}"></div>
        <div class="form-row"><label for="qd-co">Observações</label><textarea id="qd-co" rows="3" maxlength="800">${esc(c.obs || '')}</textarea></div>
        ${!novo ? `<p><strong>Coluna:</strong> ${esc(nomeCol(q, c.coluna))}</p>${aprov}` : ''}
        ${pode ? `<button type="submit" class="btn-visit btn-large">${novo ? 'Criar cartão' : 'Salvar'}</button> ` : ''}${!novo && pode ? `<button type="button" class="btn-sec" data-a="arqc">${c.arquivado ? 'Reabrir cartão' : 'Arquivar cartão'}</button>` : ''}
      </form>
      ${decisao}
      ${!novo ? `<h4>Histórico</h4><ul class="qd-hist">${hist.map(h => `<li>${esc(quando(h.em))} · <strong>${esc(h.por)}</strong> ${esc(h.acao)}${h.de && h.para ? ` (${esc(nomeCol(q, h.de))} → ${esc(nomeCol(q, h.para))})` : ''}${h.coment ? ': ' + esc(h.coment) : ''}</li>`).join('') || '<li>Sem registros.</li>'}</ul>` : ''}`;
    }
    const lerForm = base => ({ ...base, titulo: el.querySelector('#qd-ct').value.trim(), tipo: el.querySelector('#qd-cp').value, canal: el.querySelector('#qd-cc').value.trim(),
      formato: el.querySelector('#qd-cf').value.trim(), resp: el.querySelector('#qd-cr').value.trim(), prazo: el.querySelector('#qd-cz').value, obs: el.querySelector('#qd-co').value.trim() });

    const desenha = () => { if (edit) telaCartao(); else if (qid) telaQuadro(); else telaLista(); };
    // Move um cartão (rápido, sem comentário) e avisa o que aconteceu.
    function mover(id, destino, comentario) {
      const c = cartoes().find(x => x.id === id); if (!c) return;
      try { const n = A().mover(c, destino, nomeMe, agora(), comentario); salvarCartao(n); dizer(`"${c.titulo}" foi para ${nomeCol(quadro(), destino)}.`, true); return n; }
      catch (e) { dizer(e.message, false); }
    }

    el.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a, id = b.dataset.id;
      if (a === 'abrirq') { qid = id; dizer(''); }
      else if (a === 'voltar') { qid = null; editQ = false; dizer(''); }
      else if (a === 'voltarq') { edit = null; dizer(''); }
      else if (a === 'abrirc') { edit = id; dizer(''); }
      else if (a === 'novoc') { edit = 'novo'; dizer(''); }
      else if (a === 'editq') { editQ = true; dizer(''); }
      else if (a === 'cancq') { editQ = false; dizer(''); }
      else if (a === 'arqq') { db.set('com_quadros', quadros().map(q => q.id === id ? { ...q, arquivado: !q.arquivado } : q)); dizer('Quadro ' + (quadro().arquivado ? 'arquivado.' : 'reaberto.'), true); }
      else if (a === 'aprovar') mover(id, 'aprovada', '');
      else if (a === 'arqc') { const c = cartoes().find(x => x.id === edit); const n = lerForm(c); n.arquivado = !c.arquivado; n.hist = (c.hist || []).concat([{ em: agora(), por: nomeMe, acao: n.arquivado ? 'arquivou' : 'reabriu', de: '', para: '', coment: '' }]); salvarCartao(n); edit = null; dizer('Cartão ' + (n.arquivado ? 'arquivado.' : 'reaberto.'), true); }
      else if (['aprovar-f', 'devolver-f', 'publicar-f', 'retirar-f'].includes(a)) {
        const c = cartoes().find(x => x.id === edit); const base = lerForm(c); if (!base.titulo) { dizer('Informe o título do cartão.', false); return desenha(); }
        salvarCartao(base);
        const dest = { 'aprovar-f': 'aprovada', 'devolver-f': 'producao', 'publicar-f': 'publicada', 'retirar-f': 'producao' }[a];
        const com = (el.querySelector('#qd-com') || {}).value || '';
        const n = mover(c.id, dest, com); if (n) edit = null;
      } else return;
      desenha();
    });
    el.addEventListener('submit', e => {
      e.preventDefault();
      if (e.target.id === 'qd-novo') {
        const nome = el.querySelector('#qd-n').value.trim(); if (!nome) { dizer('Dê um nome ao quadro.', false); return desenha(); }
        const { quadro: q, cartoes: cs } = novoQuadro({ nome, descricao: el.querySelector('#qd-d').value, modeloId: el.querySelector('#qd-m').value, por: nomeMe, uid });
        db.set('com_quadros', quadros().concat([q])); if (cs.length) db.set('com_cartoes', cartoes().concat(cs)); qid = q.id; dizer(`Quadro criado${cs.length ? ' com ' + cs.length + ' cartões' : ''}.`, true);
      } else if (e.target.id === 'qd-fq') {
        const nome = el.querySelector('#qd-qn').value.trim(); if (!nome) { dizer('O quadro precisa de um nome.', false); return desenha(); }
        db.set('com_quadros', quadros().map(q => q.id !== qid ? q : { ...q, nome, descricao: el.querySelector('#qd-qd').value.trim(), colunas: q.colunas.map(c => ({ ...c, nome: (el.querySelector(`[data-colnome="${c.id}"]`).value.trim() || c.nome) })) }));
        editQ = false; dizer('Quadro atualizado.', true);
      } else if (e.target.id === 'qd-fc') {
        const novo = edit === 'novo', t = el.querySelector('#qd-ct').value.trim(); if (!t) { dizer('Informe o título do cartão.', false); return desenha(); }
        if (novo) { const n = lerForm({ id: uid(), quadro: qid, coluna: 'a_fazer', aprovacao: null, arquivado: false, criadoEm: agora(), criadoPor: nomeMe, hist: [{ em: agora(), por: nomeMe, acao: 'criou', de: '', para: 'a_fazer', coment: '' }] }); db.set('com_cartoes', cartoes().concat([n])); }
        else { const c = cartoes().find(x => x.id === edit); const n = lerForm(c); n.hist = (c.hist || []).concat([{ em: agora(), por: nomeMe, acao: 'editou', de: '', para: '', coment: '' }]); salvarCartao(n); }
        edit = null; dizer(novo ? 'Cartão criado.' : 'Cartão salvo.', true);
      } else return;
      desenha();
    });
    el.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset && t.dataset.mv) { if (t.value) { mover(t.dataset.mv, t.value, ''); desenha(); } }
      else if (t.id === 'qd-fr') { fResp = t.value; desenha(); }
      else if (t.id === 'qd-ft') { fTipo = t.value; desenha(); }
      else if (t.id === 'qd-arqc') { mostraArqC = t.checked; desenha(); }
      else if (t.id === 'qd-arqq') { mostraArqQ = t.checked; desenha(); }
    });
    // Arrastar e soltar (computador). As mesmas regras de aprovação valem: soltar em "Aprovada" sem passar por "Em aprovação" é recusado.
    el.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('[data-c]'); if (c && pode) { e.dataTransfer.setData('text/plain', c.dataset.c); e.dataTransfer.effectAllowed = 'move'; } });
    el.addEventListener('dragover', e => { if (e.target.closest && e.target.closest('[data-col]')) e.preventDefault(); });
    el.addEventListener('drop', e => {
      const col = e.target.closest && e.target.closest('[data-col]'); if (!col || !pode) return; e.preventDefault();
      const id = e.dataTransfer.getData('text/plain'), c = cartoes().find(x => x.id === id); if (!c || c.coluna === col.dataset.col) return;
      const v = A().validar(c, col.dataset.col);
      if (!v.ok) dizer(v.erro, false);
      else if (v.exigeComentario) dizer('Para ' + (v.acao === 'devolveu' ? 'devolver' : 'retirar a aprovação de') + ' um cartão, abra-o e escreva um comentário.', false);
      else if (col.dataset.col === 'aprovada') dizer('Para aprovar, use o botão "Aprovar" no cartão.', false);
      else mover(id, col.dataset.col, '');
      desenha();
    });
    desenha();
  }

  return { TIPOS, novoQuadro, abrir };
})();
