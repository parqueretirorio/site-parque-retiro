// Curadoria das fotos do Drive, DENTRO da área restrita (Álbum Parque Retiro > "Fotos do Drive"). 30/11/2026.
// As fotos NÃO publicadas ficam na pasta "Fotos" do Drive (restrita). Publicar = mover para "Publicadas" (o que o site mostra);
// "Voltar para a curadoria" = mover de volta para "Fotos". Nada é apagado. Tudo passa pela função de servidor "drive".
(function () {
'use strict';
const PAG = 24, LOTE_MOVER = 15, LOTE_MINI = 6;
const cfg = () => (window.PR_CONFIG_DADOS && window.PR_CONFIG_DADOS.drive) || {};
const chama = corpo => window.PR_SUPABASE ? window.PR_SUPABASE.funcao('drive', corpo) : Promise.resolve({ status: 0, corpo: { erro: 'Sem conexão com o servidor.' } });
const certo = r => r && r.status === 200 && r.corpo && r.corpo.ok;
const erroDe = (r, pad) => (r && r.corpo && r.corpo.erro) || pad;

function abrir(el, ctx) {
  const esc = ctx.esc;
  let onde = 'fotos', eventos = null, evento = null, fotos = [], total = 0, marcadas = new Set(), msg = '', ocupado = false, minis = {};
  const rotulo = n => n === '' ? '(fotos soltas, sem pasta de evento)' : n;

  async function carregarEventos() {
    ocupado = true; msg = ''; eventos = null; evento = null; fotos = []; total = 0; marcadas = new Set(); desenhar();
    const r = await chama({ acao: 'cur_eventos', onde });
    ocupado = false;
    if (certo(r)) { eventos = r.corpo.eventos || []; if (eventos.length) { evento = eventos[0].nome; } } else msg = erroDe(r, 'Não foi possível consultar o Drive agora.');
    desenhar(); if (evento !== null) carregarFotos(true);
  }
  async function carregarFotos(zerar) {
    if (zerar) { fotos = []; total = 0; marcadas = new Set(); }
    ocupado = true; msg = ''; desenhar();
    const r = await chama({ acao: 'cur_fotos', onde, evento, de: fotos.length, n: PAG });
    ocupado = false;
    if (certo(r)) { total = r.corpo.total || 0; fotos = fotos.concat(r.corpo.fotos || []); } else msg = erroDe(r, 'Não foi possível listar as fotos agora.');
    desenhar(); miniaturas();
  }
  async function miniaturas() {
    const faltam = fotos.filter(f => !(f.id in minis));
    for (let i = 0; i < faltam.length; i += LOTE_MINI) {
      const grupo = faltam.slice(i, i + LOTE_MINI);
      const r = await chama({ acao: 'cur_miniaturas', onde, ids: grupo.map(f => f.id) });
      grupo.forEach(f => { minis[f.id] = ''; });
      if (certo(r)) (r.corpo.miniaturas || []).forEach(m => { minis[m.id] = 'data:' + m.tipo + ';base64,' + m.base64; });
      grupo.forEach(f => { const alvo = el.querySelector('[data-mini="' + f.id + '"]'); if (alvo && minis[f.id]) alvo.innerHTML = '<img alt="Foto ' + esc(f.nome) + '" src="' + minis[f.id] + '">'; });
    }
  }
  async function mover(ids) {
    if (!ids.length) return;
    const para = onde === 'fotos' ? 'publicadas' : 'fotos';
    if (para === 'publicadas' && !confirm('Publicar ' + ids.length + ' foto(s) no site? Confira se há autorização de uso de imagem, principalmente de crianças. Dá para voltar atrás com "Voltar para a curadoria".')) return;
    ocupado = true; msg = ''; desenhar();
    let movidas = 0, falhas = 0;
    for (let i = 0; i < ids.length; i += LOTE_MOVER) {
      const r = await chama({ acao: 'cur_mover', ids: ids.slice(i, i + LOTE_MOVER), para, evento });
      if (certo(r)) { movidas += r.corpo.movidas || 0; falhas += r.corpo.falhas || 0; } else { falhas += ids.slice(i, i + LOTE_MOVER).length; msg = erroDe(r, ''); }
    }
    msg = (movidas ? movidas + ' foto(s) ' + (para === 'publicadas' ? 'publicada(s). Elas aparecem na página Fotos do site em até 1 minuto.' : 'devolvida(s) à curadoria.') : '') + (falhas ? ' ' + falhas + ' não puderam ser movidas.' + (msg ? ' ' + msg : '') : '');
    ocupado = false; marcadas = new Set(); carregarFotos(true);
  }

  function desenhar() {
    if (!cfg().ativo) { el.innerHTML = '<div class="aviso-pend"><p><strong>O Drive ainda não está ligado.</strong> A curadoria depende da ligação com o Google Drive do Parque.</p></div>'; return; }
    const guia = onde === 'fotos' ? 'Fotos ainda não publicadas' : 'Fotos já publicadas no site';
    const evs = eventos || [];
    el.innerHTML = `<p class="ajuda-txt">As fotos desta lista estão na pasta <strong>${onde === 'fotos' ? 'Fotos (restrita, não publicadas)' : 'Publicadas (aparecem no site)'}</strong> do Drive. Marque as que quer ${onde === 'fotos' ? 'publicar' : 'devolver para a curadoria'} e use o botão. Nada é apagado: as fotos só mudam de pasta.</p>
    <div class="tabs sub no-print" role="tablist"><button type="button" class="tab-btn${onde === 'fotos' ? ' active' : ''}" data-onde="fotos">Aguardando curadoria</button><button type="button" class="tab-btn${onde === 'publicadas' ? ' active' : ''}" data-onde="publicadas">Já publicadas</button></div>
    ${evs.length ? `<div class="form-row"><label for="cd-ev">Evento</label><select id="cd-ev">${evs.map(e => `<option value="${esc(e.nome)}"${e.nome === evento ? ' selected' : ''}>${esc(rotulo(e.nome))}</option>`).join('')}</select></div>` : ''}
    ${msg ? `<p class="${/não puderam|Não foi|Sem /.test(msg) ? 'form-erro' : 'tip-box'}" role="status">${esc(msg)}</p>` : ''}
    ${ocupado ? '<p class="vazio">Consultando o Drive…</p>' : ''}
    ${!ocupado && eventos && !evs.length ? `<p class="vazio">${onde === 'fotos' ? 'Nenhuma foto aguardando curadoria.' : 'Nenhuma foto publicada ainda.'}</p>` : ''}
    ${fotos.length ? `<h4 class="subsection-title">${esc(guia)}: ${fotos.length} de ${total} em “${esc(rotulo(evento || ''))}”</h4>
      <div class="no-print" style="margin:8px 0"><button type="button" class="btn-mini" id="cd-todas"><i class="fas fa-check-double"></i> Marcar as ${fotos.length} desta lista</button> <button type="button" class="btn-mini" id="cd-nenhuma">Desmarcar</button>
        <button type="button" class="btn-visit" id="cd-mover"${marcadas.size && !ocupado ? '' : ' disabled'}><i class="fas ${onde === 'fotos' ? 'fa-upload' : 'fa-undo'}"></i> ${onde === 'fotos' ? 'Publicar no site' : 'Voltar para a curadoria'} (${marcadas.size})</button></div>
      <div class="dv-grade">${fotos.map(f => `<label class="dv-item"><span class="dv-mini" data-mini="${esc(f.id)}">${minis[f.id] ? `<img alt="Foto ${esc(f.nome)}" src="${minis[f.id]}">` : '<i class="fas fa-image"></i>'}</span>
        <span class="dv-nome" title="${esc(f.nome)}"><input type="checkbox" data-id="${esc(f.id)}"${marcadas.has(f.id) ? ' checked' : ''}> ${esc(f.nome)}</span></label>`).join('')}</div>
      ${fotos.length < total && !ocupado ? '<p><button type="button" class="btn-visit" id="cd-mais">Ver mais fotos</button></p>' : ''}` : ''}`;
    el.querySelectorAll('[data-onde]').forEach(b => b.onclick = () => { if (b.dataset.onde !== onde) { onde = b.dataset.onde; minis = {}; carregarEventos(); } });
    const s = el.querySelector('#cd-ev'); if (s) s.onchange = () => { evento = s.value; carregarFotos(true); };
    el.querySelectorAll('input[data-id]').forEach(c => c.onchange = () => { c.checked ? marcadas.add(c.dataset.id) : marcadas.delete(c.dataset.id); const b = el.querySelector('#cd-mover'); if (b) { b.disabled = !marcadas.size; b.innerHTML = b.innerHTML.replace(/\(\d+\)$/, '(' + marcadas.size + ')'); } });
    const t = el.querySelector('#cd-todas'); if (t) t.onclick = () => { fotos.forEach(f => marcadas.add(f.id)); desenhar(); };
    const n = el.querySelector('#cd-nenhuma'); if (n) n.onclick = () => { marcadas = new Set(); desenhar(); };
    const m = el.querySelector('#cd-mover'); if (m) m.onclick = () => mover([...marcadas]);
    const mais = el.querySelector('#cd-mais'); if (mais) mais.onclick = () => carregarFotos(false);
  }
  desenhar(); if (cfg().ativo) carregarEventos();
}
window.PR_ALBUM_CURADORIA = { abrir };
})();
