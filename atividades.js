// Atividades (antigo "Eventos"): registro escrito das atividades do Parque Retiro e de atividades externas ligadas a ele.
//  - Área aberta:  atividades.html (lista com foto pequena, título, lide e "Clique aqui e leia mais")
//                  atividade.html?id=... (artigo completo, com autor no final e lista de outras atividades)
//  - Área restrita: Comissões Parque Retiro > Atividades (cadastro, edição, publicação, banner do Início)
//  - Início:       atividades marcadas com "Destacar no banner do Início" entram no carrossel (banners.js usa slidesBanner()).
// Dado: 'atividades' = [{ id, titulo, categoria, origem, dataAtiv, local, organizacao, linkExterno, lide, texto,
//        foto, banner, bannerAlt, destaque, autor, status('rascunho'|'publicada'), criadoEm, atualizadoEm, por }]
// Fotos e banners ficam como imagem reduzida dentro do próprio registro (mesma regra do Álbum e da Lojinha).
(function () {
const CATS = { evento: 'Eventos', encontro: 'Encontros', retiro: 'Retiros', reuniao: 'Reuniões' };
const CAT1 = { evento: 'Evento', encontro: 'Encontro', retiro: 'Retiro', reuniao: 'Reunião' };
const ORIGENS = { parque: 'No Parque Retiro', externa: 'Externa, com relação ao Parque Retiro' };
const BANNER_M_W = 1200, BANNER_M_H = 900; // banner opcional para celular (4:3, telas até 700 px)
const BANNER_W = 1800, BANNER_H = 600; // 3:1, a mesma proporção dos banners do Início
const MAX_BANNER = 5;                    // quantas atividades no máximo aparecem no banner do Início

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtData = d => d ? String(d).split('-').reverse().join('/') : '';
const hoje = () => new Date().toISOString().slice(0, 10);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const imgOk = s => typeof s === 'string' && /^data:image\//.test(s);
const urlOk = u => /^https?:\/\//i.test(u || '');
const getDb = () => (window.PR_DADOS && window.PR_DADOS.db) || {
  get(k, d) { try { const v = localStorage.getItem('pr_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pr_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
const todas = () => getDb().get('atividades', []);
const publicadas = () => todas().filter(a => a.status === 'publicada').sort((a, b) => String(b.dataAtiv || '').localeCompare(String(a.dataAtiv || '')) || String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')));
const hrefArtigo = id => 'atividade.html?id=' + encodeURIComponent(id);
const catDe = c => CATS[c] ? c : 'evento';

// Texto do artigo: parágrafos separados por linha em branco; endereços http(s) viram link. Tudo é escapado antes.
function corpoHtml(t) {
  return String(t || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => '<p>' + esc(p).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`) + '</p>').join('');
}
function miniatura(a, cls) {
  return imgOk(a.foto) ? `<img class="${cls}" src="${esc(a.foto)}" alt="${esc(a.bannerAlt || a.titulo)}" loading="lazy">` : `<div class="${cls} atv-sem-foto" role="img" aria-label="Atividade sem foto"><i class="fas fa-seedling"></i></div>`;
}
const selos = a => `<span class="atv-cat">${esc(CAT1[catDe(a.categoria)])}</span>${a.origem === 'externa' ? '<span class="atv-ext"><i class="fas fa-external-link-alt"></i> Atividade externa</span>' : ''}`;

/* ---------- Área aberta ---------- */
function paginaLista() {
  const el = document.getElementById('atv-lista'); if (!el) return;
  let cat = ''; try { cat = new URLSearchParams(location.search).get('cat') || ''; } catch (e) { /* sem parâmetro */ }
  if (!CATS[cat]) cat = '';
  const todasPub = publicadas(), ls = cat ? todasPub.filter(a => catDe(a.categoria) === cat) : todasPub;
  const abas = [['', 'Todas']].concat(Object.keys(CATS).map(k => [k, CATS[k]]));
  const titulo = document.querySelector('.page-hero h1'); if (titulo && cat) titulo.textContent = 'Atividades · ' + CATS[cat];
  el.innerHTML = `<nav class="atv-abas" aria-label="Tipos de atividade">${abas.map(([k, n]) => `<a href="atividades.html${k ? '?cat=' + k : ''}"${k === cat ? ' aria-current="page" class="on"' : ''}>${esc(n)}</a>`).join('')}</nav>
  ${ls.length ? `<div class="atv-lista">${ls.map(a => `<article class="atv-item">
      <a class="atv-foto" href="${hrefArtigo(a.id)}" tabindex="-1" aria-hidden="true">${miniatura(a, 'atv-img')}</a>
      <div class="atv-txt"><p class="atv-meta">${selos(a)}${a.dataAtiv ? `<span class="atv-data"><i class="far fa-calendar-alt"></i> ${esc(fmtData(a.dataAtiv))}</span>` : ''}</p>
        <h3><a href="${hrefArtigo(a.id)}">${esc(a.titulo)}</a></h3>
        <p class="atv-lide">${esc(a.lide)}</p>
        <a class="atv-mais" href="${hrefArtigo(a.id)}">Clique aqui e leia mais <i class="fas fa-arrow-right" aria-hidden="true"></i></a></div></article>`).join('')}</div>`
    : `<p class="vazio">${cat ? 'Ainda não há atividades publicadas nesta categoria.' : 'As atividades serão publicadas aqui. Volte em breve.'}</p>`}`;
}

function paginaArtigo() {
  const el = document.getElementById('atv-artigo'); if (!el) return;
  let id = ''; try { id = new URLSearchParams(location.search).get('id') || ''; } catch (e) { /* sem parâmetro */ }
  const a = publicadas().find(x => x.id === id);
  if (!a) { el.innerHTML = '<p class="vazio">Esta atividade não foi encontrada ou ainda não foi publicada.</p><p><a class="btn-visit" href="atividades.html">Ver todas as atividades</a></p>'; return; }
  document.title = a.titulo + ' | Atividades | Parque de Estudo e Reflexão Retiro';
  setTimeout(() => { if (window.PR_PARTICIPACAO) window.PR_PARTICIPACAO.botaoParticipar(el, a.id); }, 0);
  const outras = publicadas().filter(x => x.id !== a.id).sort((x, y) => (catDe(y.categoria) === catDe(a.categoria)) - (catDe(x.categoria) === catDe(a.categoria))).slice(0, 6);
  el.innerHTML = `<p class="atv-voltar"><a href="atividades.html?cat=${catDe(a.categoria)}"><i class="fas fa-arrow-left" aria-hidden="true"></i> ${esc(CATS[catDe(a.categoria)])}</a> &nbsp;·&nbsp; <a href="atividades.html">Todas as atividades</a></p>
  <p class="atv-meta">${selos(a)}${a.dataAtiv ? `<span class="atv-data"><i class="far fa-calendar-alt"></i> ${esc(fmtData(a.dataAtiv))}</span>` : ''}${a.local ? `<span class="atv-data"><i class="fas fa-map-marker-alt"></i> ${esc(a.local)}</span>` : ''}</p>
  <h2 class="atv-titulo">${esc(a.titulo)}</h2>
  <p class="atv-lide atv-lide-grande">${esc(a.lide)}</p>
  ${imgOk(a.foto) ? `<figure class="atv-figura"><img src="${esc(a.foto)}" alt="${esc(a.bannerAlt || a.titulo)}"></figure>` : ''}
  <div class="atv-corpo">${corpoHtml(a.texto)}</div>
  ${a.origem === 'externa' ? `<p class="tip-box" role="note"><i class="fas fa-info-circle"></i> Atividade realizada fora do Parque${a.organizacao ? ' por <strong>' + esc(a.organizacao) + '</strong>' : ''}, com relação ao Parque Retiro.${urlOk(a.linkExterno) ? ` <a href="${esc(a.linkExterno)}" target="_blank" rel="noopener">Mais informações</a>.` : ''}</p>` : ''}
  <p class="atv-autor"><i class="fas fa-pen-nib" aria-hidden="true"></i> <strong>Autor:</strong> ${esc(a.autor || 'Parque Retiro')}</p>
  ${outras.length ? `<section class="atv-outras" aria-labelledby="atv-outras-t"><h3 id="atv-outras-t">Outras atividades</h3><ul>${outras.map(o => `<li><a href="${hrefArtigo(o.id)}">${esc(o.titulo)}</a> <small>${esc(CAT1[catDe(o.categoria)])}${o.dataAtiv ? ' · ' + esc(fmtData(o.dataAtiv)) : ''}</small></li>`).join('')}</ul></section>` : ''}`;
}

// Slides para o banner do Início: só atividades publicadas, com banner e marcadas como destaque.
function slidesBanner() {
  try {
    return publicadas().filter(a => a.destaque && imgOk(a.banner)).slice(0, MAX_BANNER).map(a => ({ src: a.banner, alt: a.bannerAlt || a.titulo, link: a.bannerParticipar ? 'participar.html?id=' + encodeURIComponent(a.id) : hrefArtigo(a.id), mobile: imgOk(a.bannerM) ? a.bannerM : '' }));
  } catch (e) { return []; }
}

/* ---------- Imagens ---------- */
function carrega(file) {
  return new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('Não foi possível ler a imagem.')); }; im.src = u; });
}
function checa(file) {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) throw new Error('Use uma imagem JPG, PNG ou WebP.');
  if (file.size > 15 * 1048576) throw new Error('Imagem grande demais (máximo 15 MB).');
}
async function fotoPequena(file) { // lado maior 640 px
  checa(file); const im = await carrega(file), k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.78);
}
async function imagemBannerM(file) { // recorte centralizado em 4:3, no máximo 1200 x 900
  checa(file); const im = await carrega(file), alvo = BANNER_M_W / BANNER_M_H, r = im.width / im.height;
  let sw = im.width, sh = im.height, sx = 0, sy = 0;
  if (r > alvo) { sw = Math.round(im.height * alvo); sx = Math.round((im.width - sw) / 2); } else { sh = Math.round(im.width / alvo); sy = Math.round((im.height - sh) / 2); }
  const w = Math.min(BANNER_M_W, sw), h = Math.round(w / alvo), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, sx, sy, sw, sh, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.8);
}
async function imagemBanner(file) { // recorte centralizado na proporção 3:1 (sem esticar)
  checa(file); const im = await carrega(file), alvo = BANNER_W / BANNER_H, r = im.width / im.height;
  let sw = im.width, sh = im.height, sx = 0, sy = 0;
  if (r > alvo) { sw = Math.round(im.height * alvo); sx = Math.round((im.width - sw) / 2); } else { sh = Math.round(im.width / alvo); sy = Math.round((im.height - sh) / 2); }
  const w = Math.min(BANNER_W, sw), h = Math.round(w / alvo), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, sx, sy, sw, sh, 0, 0, w, h);
  return { img: c.toDataURL('image/jpeg', 0.8), aviso: im.width < BANNER_W ? `A imagem tem ${im.width} px de largura (o ideal é ${BANNER_W}); pode perder nitidez no banner.` : '' };
}

/* ---------- Atividade pronta: almoço de 29/11/2026 (cadastro com 1 clique, 26/11/2026) ---------- */
const ALMOCO_ID = 'almoco-29-11-2026';
const almocoModelo = me => ({ id: ALMOCO_ID, titulo: 'Entre Princípios e Vivências: um almoço para refletir sobre nossas ações', categoria: 'evento', origem: 'parque', dataAtiv: '2026-11-29',
  local: 'Parque de Estudo e Reflexão Retiro, Maricá/RJ', organizacao: '', linkExterno: '',
  lide: 'Um almoço e um intercâmbio sobre os 12 Princípios de Ação Válida, de Silo, domingo, 29 de novembro, a partir das 11h.',
  texto: 'Que tal um encontro para compartilhar experiências, reflexões e uma boa comida?\n\nVamos nos reunir no Parque de Estudo e Reflexão Retiro para um almoço especial e um intercâmbio sobre os 12 Princípios de Ação Válida, de Silo.\n\nEsses princípios nos convidam a refletir sobre nossas escolhas e atitudes, buscando maior coerência entre o que pensamos, sentimos e fazemos, fortalecendo a solidariedade e a não violência em nossas relações.\n\nSerá um momento de troca, aprendizado e convivência!\n\nData: 29 de novembro (domingo), a partir das 11h.\nLocal: Parque de Estudo e Reflexão Retiro, Maricá/RJ.\nColaboração para o almoço: R$ 35,00 por pessoa.\n\nConfirme sua presença pelo botão "Quero participar", para que possamos organizar nosso almoço. Esperamos você!',
  foto: '', banner: '', bannerM: '', bannerAlt: '', bannerParticipar: true, destaque: false, autor: 'Parque Retiro', status: 'publicada',
  criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), por: me.nome, criadoPorEmail: me.email, criadoPorNome: me.nome || '', respEmail: me.email, respNome: me.nome || '' });
const almocoConfig = me => ({ ativo: false, titulo: 'Entre Princípios e Vivências', data_texto: 'Domingo, 29 de novembro, a partir das 11h', local_texto: 'Parque de Estudo e Reflexão Retiro, Maricá/RJ', aviso: '',
  opcoes: [{ id: 'almoco', nome: 'Almoço de domingo (29/11)', valor_centavos: 3500 }], pix_chave: '+5521999175882', pix_nome: 'Maria da Conceição Ribeiro', pix_cidade: 'Maricá', prazo: '', vagas: '', resp_email: me.email });

/* ---------- Área restrita ---------- */
function abrir(me, root, H) {
  const { $, db, uid: uid2 } = H;
  // Decisão de 09/11 e 12/11: qualquer pessoa aprovada cria uma atividade, que aparece sem aprovação prévia, e fica responsável por ela.
  // O Administrador das Atividades (função "atividades") ou o administrador do sistema corrige e gerencia todas.
  const admAtiv = H.tem(me, 'atividades');
  const edita = true; // todos podem criar
  const minha = a => !!a && ((a.respEmail && a.respEmail === me.email) || (!a.respEmail && a.criadoPorEmail === me.email));
  const podeEd = a => admAtiv || minha(a);
  // Co-responsável (escolhido pelo responsável ou pelo Administrador das Atividades): só acompanha a participação (nome, WhatsApp, pagamento, presença).
  const ehCo = a => !!a && Array.isArray(a.coResp) && a.coResp.map(x => String(x).toLowerCase()).includes(String(me.email || '').toLowerCase());
  const pessoas = () => (db.get('users', []) || []).filter(u => (u.status || 'aprovado') === 'aprovado' && u.email);
  const S = { edit: '', msg: '', erro: '', foto: null, banner: null, bannerM: null, cat: '', part: '', ficha: '' };
  const lista = () => db.get('atividades', []);
  const draw = () => {
    if (S.ficha) { // Ficha da atividade (E1, 04/12/2026): guia de leitura + atalhos; não grava nada
      const af = lista().find(x => x.id === S.ficha);
      if (af && window.PR_FICHA_ATIVIDADE) {
        const abas = (window.PR_AREA ? window.PR_AREA.abasDe(me) : []).map(t => t[0]);
        const permite = k => k === 'editar' ? podeEd(af) : k === 'participacao' ? (podeEd(af) || ehCo(af)) : k === 'fotos' ? podeEd(af) : ['calendario', 'criar', 'planejar', 'quadros'].includes(k) ? abas.includes('comunicacao') : abas.includes(k);
        window.PR_FICHA_ATIVIDADE.abrir(me, root, { db, irPara: H.irPara, permite, editar: id => { S.ficha = ''; S.edit = id; S.foto = null; S.banner = null; S.bannerM = null; S.msg = ''; S.erro = ''; draw(); window.scrollTo(0, 0); }, participacao: id => { S.ficha = ''; S.part = id; draw(); window.scrollTo(0, 0); }, fotos: id => { const x = lista().find(y => y.id === id); if (x && window.PR_EVENTO_FOTOS) window.PR_EVENTO_FOTOS.abrir(x); } }, af, () => { S.ficha = ''; draw(); window.scrollTo(0, 0); });
        return;
      }
      S.ficha = '';
    }
    if (S.part) { const at0 = lista().find(a => a.id === S.part); if (at0 && (podeEd(at0) || ehCo(at0)) && window.PR_PARTICIPACAO) { window.PR_PARTICIPACAO.painel(me, root, H, at0, () => { S.part = ''; draw(); }); return; } S.part = ''; }
    const ed = S.edit && S.edit !== 'novo' ? lista().find(a => a.id === S.edit) : null;
    const forma = !!S.edit && (S.edit === 'novo' || podeEd(ed));
    const v = ed || { titulo: '', categoria: 'evento', origem: 'parque', dataAtiv: hoje(), local: '', organizacao: '', linkExterno: '', lide: '', texto: '', foto: '', banner: '', bannerAlt: '', destaque: false, autor: me.nome || '', status: 'rascunho' };
    if (S.foto === null) S.foto = v.foto || ''; if (S.banner === null) S.banner = v.banner || ''; if (S.bannerM === null) S.bannerM = v.bannerM || '';
    const itens = lista().filter(a => !S.cat || catDe(a.categoria) === S.cat).sort((a, b) => String(b.dataAtiv || '').localeCompare(String(a.dataAtiv || '')));
    root.innerHTML = `<h3><i class="fas fa-calendar-check"></i> Atividades</h3>
    <p>Registre por escrito o que acontece no Parque (eventos, encontros, retiros e reuniões) e também atividades externas que tenham relação com o Parque Retiro. As atividades <strong>publicadas</strong> aparecem na área aberta, em <a href="atividades.html" target="_blank" rel="noopener">O Parque &rsaquo; Atividades</a>, e as marcadas como destaque entram no banner do Início.</p>
    ${S.msg ? `<p class="tip-box" role="status">${esc(S.msg)}</p>` : ''}
    ${admAtiv && !forma && !lista().some(a => a.id === ALMOCO_ID) ? '<p class="tip-box" role="note"><i class="fas fa-utensils"></i> <strong>Atividade pronta:</strong> almoço “Entre Princípios e Vivências” (29/11). <button type="button" class="btn-visit" id="at-almoco">Cadastrar esta atividade</button></p>' : ''}
    ${edita && !forma ? '<p><button type="button" class="btn-visit" id="at-novo"><i class="fas fa-plus"></i> Nova atividade</button></p>' : ''}
    <p class="tip-box" role="note">${admAtiv ? 'Você é <strong>Administrador das Atividades</strong>: pode corrigir, publicar, transferir ou excluir qualquer atividade.' : 'Qualquer pessoa da equipe pode criar uma atividade e fica <strong>responsável por ela</strong> (editar, publicar, passar para outra pessoa). O Administrador das Atividades pode corrigir qualquer atividade.'}</p>
    ${forma ? `<form id="at-form" class="form-reserva" novalidate><h4>${ed ? 'Editar atividade' : 'Nova atividade'}</h4>
      <div class="form-row"><label for="at-t">Título *</label><input id="at-t" maxlength="120" value="${esc(v.titulo)}"></div>
      <div class="form-row"><label for="at-c">Tipo *</label><select id="at-c">${Object.keys(CATS).map(k => `<option value="${k}"${catDe(v.categoria) === k ? ' selected' : ''}>${esc(CAT1[k])}</option>`).join('')}</select></div>
      <div class="form-row"><label for="at-o">Onde acontece *</label><select id="at-o">${Object.keys(ORIGENS).map(k => `<option value="${k}"${v.origem === k ? ' selected' : ''}>${esc(ORIGENS[k])}</option>`).join('')}</select></div>
      <div class="form-row"><label for="at-d">Data da atividade *</label><input id="at-d" type="date" value="${esc(v.dataAtiv)}"></div>
      <div class="form-row"><label for="at-l">Local</label><input id="at-l" maxlength="120" value="${esc(v.local)}" placeholder="Ex.: Sala do Parque Retiro, Maricá/RJ"></div>
      <div id="at-ext" ${v.origem === 'externa' ? '' : 'hidden'}>
        <div class="form-row"><label for="at-og">Quem organiza (atividade externa)</label><input id="at-og" maxlength="120" value="${esc(v.organizacao)}"></div>
        <div class="form-row"><label for="at-u">Link com mais informações (opcional, começa com https://)</label><input id="at-u" maxlength="300" inputmode="url" value="${esc(v.linkExterno)}"></div>
      </div>
      <div class="form-row"><label for="at-li">Lide (resumo de 1 ou 2 frases, aparece na lista) *</label><textarea id="at-li" rows="2" maxlength="300">${esc(v.lide)}</textarea></div>
      <div class="form-row"><label for="at-x">Texto da atividade * <small>(separe os parágrafos com uma linha em branco)</small></label><textarea id="at-x" rows="12" maxlength="12000">${esc(v.texto)}</textarea></div>
      <div class="form-row"><label for="at-f">Foto pequena (aparece na lista e no artigo)</label><input id="at-f" type="file" accept="image/jpeg,image/png,image/webp">
        <div id="at-fp">${S.foto ? `<img src="${esc(S.foto)}" alt="Foto atual" style="max-width:160px;height:auto;margin-top:6px"> <button type="button" class="btn-visit" id="at-fx">Remover foto</button>` : ''}</div></div>
      <div class="form-row"><label for="at-a">Autor *</label><input id="at-a" maxlength="80" value="${esc(v.autor)}"></div>
      ${(() => { const rEmail = ed ? (ed.respEmail || ed.criadoPorEmail || '') : me.email, ps = pessoas(); const ok = admAtiv || minha(ed) || !ed;
        return ok ? `<div class="form-row"><label for="at-r">Responsável pela atividade</label><select id="at-r">${(ps.some(u => u.email === rEmail) ? [] : [{ email: rEmail, nome: (ed && (ed.respNome || ed.por)) || me.nome || rEmail }]).concat(ps).map(u => `<option value="${esc(u.email)}"${u.email === rEmail ? ' selected' : ''}>${esc(u.nome || u.email)}</option>`).join('')}</select><small>Quem cuida desta atividade. Para passar a outra pessoa, escolha o nome dela.</small></div>
        <div class="form-row at-co"><span id="at-co-t">Co-responsáveis</span><details class="at-co-det"><summary id="at-co-s" aria-labelledby="at-co-t at-co-s"></summary><div class="at-co-lista" role="group" aria-labelledby="at-co-t">${ps.map(u => `<label><input type="checkbox" class="at-coc" value="${esc(String(u.email).toLowerCase())}"${((ed && ed.coResp) || []).map(x => String(x).toLowerCase()).includes(String(u.email).toLowerCase()) ? ' checked' : ''}> ${esc(u.nome || u.email)}</label>`).join('') || ''}${((ed && ed.coConvidados) || []).filter(c => !ps.some(u => String(u.email).toLowerCase() === String(c.email).toLowerCase())).map(c => `<label><input type="checkbox" class="at-coc" data-convite="1" data-nome="${esc(c.nome || '')}" data-wpp="${esc(c.whatsapp || '')}" value="${esc(String(c.email).toLowerCase())}" checked> ${esc(c.nome || c.email)} <small>(convidada, aguardando cadastro)</small></label>`).join('')}</div></details>
        <details class="at-conv"><summary>Convidar quem ainda não tem cadastro</summary>
          <div class="at-conv-corpo"><p><small>A pessoa recebe o convite com o passo a passo para criar o cadastro. O e-mail dela já entra na lista de co-responsáveis; o acesso começa quando a administração aprovar o cadastro. Depois de convidar, salve a atividade.</small></p>
            <div class="form-row"><label for="cv-n">Nome</label><input id="cv-n" maxlength="120" autocomplete="off"></div>
            <div class="form-row"><label for="cv-e">E-mail (o mesmo que ela vai usar no cadastro)</label><input id="cv-e" type="email" maxlength="160" autocomplete="off"></div>
            <div class="form-row"><label for="cv-w">WhatsApp com DDD</label><input id="cv-w" type="tel" maxlength="30" autocomplete="off" placeholder="(21) 99999-9999"></div>
            <p><button type="button" class="btn-visit" id="cv-mail"><i class="fas fa-envelope"></i> Convidar por e-mail</button> <button type="button" class="btn-visit" id="cv-wpp"><i class="fab fa-whatsapp"></i> Convidar pelo WhatsApp</button></p>
            <p class="tip-box" id="cv-msg" role="status" hidden></p></div></details><small>Só aparecem pessoas que já se cadastraram e foram aprovadas. O co-responsável acompanha a participação do evento: vê nome e WhatsApp dos inscritos, a situação do pagamento e a presença, e pode confirmar pagamentos e marcar presença. Não vê e-mail, CEP nem alimentação, nem o Pix, e não escolhe outros co-responsáveis.</small></div>` : ''; })()}
      ${admAtiv ? `<fieldset class="funcoes"><legend>Banner do Início</legend>
        <label><input type="checkbox" id="at-dest"${v.destaque ? ' checked' : ''}> Destacar no banner do Início (leva para esta atividade)</label>
        <label><input type="checkbox" id="at-bpart"${v.bannerParticipar ? ' checked' : ''}> Ao clicar no banner, abrir direto o formulário de participação (configure em “Participação”)</label>
        <div class="form-row"><label for="at-b">Imagem do banner <small>(ideal: ${BANNER_W} × ${BANNER_H} px; imagens de outra proporção são recortadas no centro)</small></label><input id="at-b" type="file" accept="image/jpeg,image/png,image/webp">
          <div id="at-bp">${S.banner ? `<img src="${esc(S.banner)}" alt="Banner atual" style="max-width:360px;width:100%;height:auto;margin-top:6px;border:1px solid #ccd"> <button type="button" class="btn-visit" id="at-bx">Remover banner</button>` : ''}</div></div>
        <div class="form-row"><label for="at-bm">Imagem do banner para celular <small>(opcional: ${BANNER_M_W} × ${BANNER_M_H} px, proporção 4:3; aparece em telas de até 700 px)</small></label><input id="at-bm" type="file" accept="image/jpeg,image/png,image/webp">
          <div id="at-bmp">${S.bannerM ? `<img src="${esc(S.bannerM)}" alt="Banner para celular atual" style="max-width:200px;width:100%;height:auto;margin-top:6px;border:1px solid #ccd"> <button type="button" class="btn-visit" id="at-bmx">Remover banner do celular</button>` : ''}</div></div>
        <div class="form-row"><label for="at-ba">Descrição do banner e da foto (para quem não enxerga a imagem)</label><input id="at-ba" maxlength="200" value="${esc(v.bannerAlt)}"> <button type="button" class="btn-visit" id="at-desc"><i class="fas fa-universal-access" aria-hidden="true"></i> Ajudar a descrever</button><small>O leitor de tela lê este texto em voz alta. Diga o que a imagem mostra e o que está escrito nela.</small></div>
      </fieldset>` : ''}
      <div class="form-row"><label for="at-s">Situação</label><select id="at-s"><option value="rascunho"${v.status !== 'publicada' ? ' selected' : ''}>Rascunho (só aparece aqui)</option><option value="publicada"${v.status === 'publicada' ? ' selected' : ''}>Publicada (aparece no site)</option></select></div>
      <p class="form-erro" id="at-er" role="alert"${S.erro ? '' : ' hidden'}>${esc(S.erro)}</p>
      <button class="btn-visit btn-large"><i class="fas fa-save"></i> ${ed ? 'Salvar alterações' : 'Salvar atividade'}</button> <button type="button" class="btn-visit" id="at-cancel" style="background:#6c7a7b">Cancelar</button>
    </form>` : ''}
    <div class="rc-filtros"><div class="form-row"><label for="at-fil">Mostrar</label><select id="at-fil"><option value="">Todos os tipos</option>${Object.keys(CATS).map(k => `<option value="${k}"${S.cat === k ? ' selected' : ''}>${esc(CATS[k])}</option>`).join('')}</select></div></div>
    <h4>Atividades registradas (${itens.length})</h4>
    ${itens.length ? `<table class="doc-table"><thead><tr><th>Título</th><th>Tipo</th><th>Data</th><th>Situação</th><th>Banner</th><th>Responsável</th><th>Percurso</th><th></th></tr></thead><tbody>${itens.map(a => `<tr><td>${esc(a.titulo)}${a.origem === 'externa' ? ' <small>(externa)</small>' : ''}</td><td>${esc(CAT1[catDe(a.categoria)])}</td><td>${esc(fmtData(a.dataAtiv))}</td><td><span class="badge-status ${a.status === 'publicada' ? 'badge-disponivel' : 'badge-pend'}">${a.status === 'publicada' ? 'Publicada' : 'Rascunho'}</span></td><td>${a.destaque && imgOk(a.banner) ? 'No Início' : '-'}</td><td>${esc(a.respNome || a.por || '-')}</td><td><button class="btn-visit" data-ficha="${esc(a.id)}"><i class="fas fa-route"></i> Ficha</button></td>${!podeEd(a) && ehCo(a) ? `<td><button class="btn-visit" data-part="${esc(a.id)}"><i class="fas fa-hand-holding-heart"></i> Participação</button> <small>(co-responsável)</small></td>` : podeEd(a) ? `<td><button class="btn-visit" data-ed="${esc(a.id)}">Editar</button> <button class="btn-visit" data-part="${esc(a.id)}"><i class="fas fa-hand-holding-heart"></i> Participação</button> <button class="btn-visit" data-fotos="${esc(a.id)}"><i class="fas fa-camera"></i> Fotos do evento</button> <button class="btn-visit" data-pub="${esc(a.id)}">${a.status === 'publicada' ? 'Tirar do site' : 'Publicar'}</button> <button class="btn-visit" data-del="${esc(a.id)}" style="background:#a33">Excluir</button></td>` : '<td></td>'}</tr>`).join('')}</tbody></table>` : '<p class="vazio">Nenhuma atividade registrada ainda.</p>'}`;
    const al = $('#at-almoco', root); if (al) al.onclick = async () => {
      if (lista().some(a => a.id === ALMOCO_ID)) return;
      const l = lista(); l.push(almocoModelo(me)); if (!db.set('atividades', l)) { S.msg = 'Não foi possível salvar a atividade.'; return draw(); }
      let extra = ' Falta: abrir “Participação”, conferir os dados do Pix e marcar “Receber inscrições”.';
      try { const r = await window.PR_SUPABASE.rpc('pr_participacao_config_salvar', { p_id: ALMOCO_ID, p_cfg: almocoConfig(me) }); if (r && r.status >= 400) extra = ' Atenção: a configuração da inscrição não foi salva (a migração 0027 já foi aplicada?). Abra “Participação” depois de aplicá-la.'; } catch (e) { extra = ' Atenção: a configuração da inscrição não foi salva. Abra “Participação” e salve de novo.'; }
      S.msg = 'Atividade do almoço cadastrada e publicada.' + extra; draw();
    };
    const dsc = $('#at-desc', root); if (dsc) dsc.onclick = () => { const img = S.banner || S.foto; if (!img) { erro('Escolha antes a foto ou o banner para descrever.'); return; } if (window.PR_DESCREVER) window.PR_DESCREVER.abrir({ imagem: img, campo: $('#at-ba', root), titulo: ($('#at-t', root) || {}).value }); };
    const nv = $('#at-novo', root); if (nv) nv.onclick = () => { S.edit = 'novo'; S.foto = null; S.banner = null; S.bannerM = null; S.msg = ''; S.erro = ''; draw(); };
    $('#at-fil', root).onchange = e => { S.cat = e.target.value; draw(); };
    root.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { S.edit = b.dataset.ed; S.foto = null; S.banner = null; S.bannerM = null; S.msg = ''; S.erro = ''; draw(); window.scrollTo({ top: root.getBoundingClientRect().top + scrollY - 20 }); });
    { const upd = () => { const s = root.querySelector('#at-co-s'); if (s) { const n = root.querySelectorAll('.at-coc:checked').length; s.textContent = n ? n + (n > 1 ? ' pessoas marcadas' : ' pessoa marcada') : 'Escolher co-responsáveis'; } }; root.querySelectorAll('.at-coc').forEach(c => c.onchange = upd); const rs0 = root.querySelector('#at-r'); const sync = () => { root.querySelectorAll('.at-coc').forEach(c => { const igual = !!rs0 && c.value === String(rs0.value).toLowerCase(); c.closest('label').hidden = igual; if (igual) c.checked = false; }); upd(); }; if (rs0) rs0.onchange = sync; sync();
      const dig = s => String(s || '').replace(/\D/g, ''), wpp = n => { const d = dig(n); return d.length <= 11 ? '55' + d : d; };
      const cvMsg = (txt, erro) => { const m = root.querySelector('#cv-msg'); if (m) { m.textContent = txt; m.hidden = !txt; m.className = erro ? 'form-erro' : 'tip-box'; } };
      const convite = () => {
        const nome = (root.querySelector('#cv-n').value || '').trim(), email = (root.querySelector('#cv-e').value || '').trim().toLowerCase(), w = root.querySelector('#cv-w').value || '';
        const titulo = (root.querySelector('#at-t') || {}).value || 'atividade', data = (root.querySelector('#at-d') || {}).value;
        return { nome, email, w, titulo, data };
      };
      const incluir = c => {
        const lista = root.querySelector('.at-co-lista'); if (!lista || root.querySelector('.at-coc[value="' + c.email + '"]')) { const ex = root.querySelector('.at-coc[value="' + c.email + '"]'); if (ex) { ex.checked = true; ex.closest('label').hidden = false; } upd(); return; }
        const l = document.createElement('label'); l.innerHTML = '<input type="checkbox" class="at-coc" data-convite="1" checked> <span></span> <small>(convidada, aguardando cadastro)</small>';
        const i = l.querySelector('input'); i.value = c.email; i.dataset.nome = c.nome; i.dataset.wpp = c.w; l.querySelector('span').textContent = c.nome || c.email; i.onchange = upd; lista.appendChild(l); upd();
      };
      const texto = c => `Olá, ${c.nome.split(' ')[0] || 'tudo bem'}! ${me.nome || 'Uma pessoa da equipe'} convidou você para ser co-responsável da atividade “${c.titulo}”${c.data ? ' (' + c.data.split('-').reverse().join('/') + ')' : ''} no Parque de Estudo e Reflexão Retiro.\n\nO co-responsável acompanha quem se inscreveu (nome e WhatsApp), confirma pagamentos e marca presença.\n\nPara participar:\n1. Abra ${location.origin}/login.html e clique em Criar conta.\n2. Use este mesmo e-mail: ${c.email}\n3. Quando a administração aprovar o seu cadastro, a atividade aparece para você em Área restrita › Atividades › Participação.\n\nObrigado!`;
      const valida = c => !c.nome ? 'Informe o nome da pessoa.' : !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(c.email) ? 'Informe um e-mail válido.' : '';
      const bw = root.querySelector('#cv-wpp'); if (bw) bw.onclick = () => {
        const c = convite(), er = valida(c) || (dig(c.w).length < 10 ? 'Informe o WhatsApp com DDD.' : '');
        if (er) return cvMsg(er, true);
        incluir(c); window.open('https://wa.me/' + wpp(c.w) + '?text=' + encodeURIComponent(texto(c)), '_blank', 'noopener');
        cvMsg('Incluída como co-responsável. O WhatsApp abriu com a mensagem pronta: é só enviar. Depois, salve a atividade.');
      };
      const bm = root.querySelector('#cv-mail'); if (bm) bm.onclick = async () => {
        const c = convite(), er = valida(c); if (er) return cvMsg(er, true);
        incluir(c); const assunto = 'Convite: co-responsável da atividade “' + c.titulo + '” — Parque Retiro', corpo = texto(c);
        const manual = () => { window.location.href = 'mailto:' + encodeURIComponent(c.email) + '?subject=' + encodeURIComponent(assunto) + '&body=' + encodeURIComponent(corpo); };
        try {
          const r = window.PR_SUPABASE && window.PR_SUPABASE.funcao ? await window.PR_SUPABASE.funcao('enviar-email', { mensagens: [{ para: c.email, nome: c.nome, assunto, texto: corpo, html: '<p>' + esc(corpo).replace(/\n/g, '<br>') + '</p>' }] }) : null;
          if (r && r.status === 200 && r.corpo && (r.corpo.enviados || []).length) { cvMsg('Convite enviado por e-mail pelo Parque e pessoa incluída como co-responsável. Depois, salve a atividade.'); return; }
          cvMsg(r && r.status === 403 ? 'O envio pelo Parque é só do administrador e da Comunicação. Abri o seu programa de e-mail com a mensagem pronta; a pessoa já foi incluída. Depois, salve a atividade.' : 'Não consegui enviar pelo Parque agora. Abri o seu programa de e-mail com a mensagem pronta; a pessoa já foi incluída. Depois, salve a atividade.');
        } catch (e) { cvMsg('Não consegui enviar pelo Parque agora. Abri o seu programa de e-mail com a mensagem pronta; a pessoa já foi incluída. Depois, salve a atividade.'); }
        manual();
      };
    }
    root.querySelectorAll('[data-fotos]').forEach(b => b.onclick = () => { const a = lista().find(x => x.id === b.dataset.fotos); if (a && window.PR_EVENTO_FOTOS) window.PR_EVENTO_FOTOS.abrir(a); });
    root.querySelectorAll('[data-ficha]').forEach(b => b.onclick = () => { S.ficha = b.dataset.ficha; S.msg = ''; draw(); window.scrollTo(0, 0); });
    root.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { S.part = b.dataset.part; S.msg = ''; draw(); window.scrollTo(0, 0); });
    root.querySelectorAll('[data-pub]').forEach(b => b.onclick = () => { const l = lista(), x = l.find(a => a.id === b.dataset.pub); if (!x || !podeEd(x)) return; x.status = x.status === 'publicada' ? 'rascunho' : 'publicada'; x.atualizadoEm = new Date().toISOString(); db.set('atividades', l); if (window.PR_EVENTO_FOTOS) window.PR_EVENTO_FOTOS.garantir(x); S.msg = x.status === 'publicada' ? 'Atividade publicada no site.' : 'Atividade retirada do site (voltou a rascunho).'; draw(); });
    root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const x = lista().find(a => a.id === b.dataset.del); if (x && podeEd(x) && confirm(`Excluir a atividade "${x.titulo}"?`)) { db.set('atividades', lista().filter(a => a.id !== x.id)); S.edit = ''; S.msg = 'Atividade excluída.'; draw(); } });
    const f = $('#at-form', root); if (!f) return;
    $('#at-cancel', root).onclick = () => { S.edit = ''; S.erro = ''; draw(); };
    $('#at-o', root).onchange = e => { $('#at-ext', root).hidden = e.target.value !== 'externa'; };
    const erro = m => { const er = $('#at-er', root); er.textContent = m; er.hidden = false; };
    const px = $('#at-fx', root); if (px) px.onclick = () => { S.foto = ''; $('#at-fp', root).innerHTML = ''; };
    const bmx = () => { const b = $('#at-bmx', root); if (b) b.onclick = () => { S.bannerM = ''; $('#at-bmp', root).innerHTML = ''; }; }; bmx();
    if ($('#at-bm', root)) $('#at-bm', root).onchange = async e => { const fl = e.target.files[0]; if (!fl) return; try { S.bannerM = await imagemBannerM(fl); $('#at-bmp', root).innerHTML = `<img src="${esc(S.bannerM)}" alt="Banner para celular escolhido" style="max-width:200px;width:100%;height:auto;margin-top:6px;border:1px solid #ccd"> <button type="button" class="btn-visit" id="at-bmx">Remover banner do celular</button>`; bmx(); $('#at-er', root).hidden = true; } catch (x) { e.target.value = ''; erro(x.message || 'Imagem inválida.'); } };
    const bx = $('#at-bx', root); if (bx) bx.onclick = () => { S.banner = ''; $('#at-bp', root).innerHTML = ''; };
    $('#at-f', root).onchange = async e => { const fl = e.target.files[0]; if (!fl) return; try { S.foto = await fotoPequena(fl); $('#at-fp', root).innerHTML = `<img src="${esc(S.foto)}" alt="Foto escolhida" style="max-width:160px;height:auto;margin-top:6px">`; $('#at-er', root).hidden = true; } catch (x) { e.target.value = ''; erro(x.message || 'Imagem inválida.'); } };
    if ($('#at-b', root)) $('#at-b', root).onchange = async e => { const fl = e.target.files[0]; if (!fl) return; try { const r = await imagemBanner(fl); S.banner = r.img; $('#at-bp', root).innerHTML = `<img src="${esc(S.banner)}" alt="Banner escolhido" style="max-width:360px;width:100%;height:auto;margin-top:6px;border:1px solid #ccd">`; if (r.aviso) erro(r.aviso); else $('#at-er', root).hidden = true; } catch (x) { e.target.value = ''; erro(x.message || 'Imagem inválida.'); } };
    f.onsubmit = e => {
      e.preventDefault(); if (ed ? !podeEd(ed) : !edita) return;
      const g = id => ($('#' + id, root).value || '').trim();
      if (!g('at-t')) return erro('Informe o título.');
      if (!g('at-d')) return erro('Informe a data da atividade.');
      if (!g('at-li')) return erro('Escreva o lide (um resumo curto).');
      if (!g('at-x')) return erro('Escreva o texto da atividade.');
      if (!g('at-a')) return erro('Informe o autor.');
      const ext = g('at-o') === 'externa', link = ext ? g('at-u') : '';
      if (link && !urlOk(link)) return erro('O link precisa começar com http:// ou https://.');
      const destaque = admAtiv ? $('#at-dest', root).checked : !!(ed && ed.destaque);
      if (destaque && !S.banner) return erro('Para destacar no banner do Início, escolha a imagem do banner.');
      const agora = new Date().toISOString();
      const reg = { id: ed ? ed.id : uid2(), titulo: g('at-t'), categoria: g('at-c'), origem: g('at-o'), dataAtiv: g('at-d'), local: g('at-l'), organizacao: ext ? g('at-og') : '', linkExterno: link, lide: g('at-li'), texto: $('#at-x', root).value.trim(), foto: S.foto || '', banner: S.banner || '', bannerM: S.banner ? (S.bannerM || '') : '', bannerParticipar: admAtiv ? $('#at-bpart', root).checked : !!(ed && ed.bannerParticipar), bannerAlt: admAtiv ? g('at-ba') : (ed ? ed.bannerAlt || '' : ''), destaque, autor: g('at-a'), status: g('at-s'), criadoEm: ed ? ed.criadoEm : agora, atualizadoEm: agora, por: me.nome,
        criadoPorEmail: ed ? (ed.criadoPorEmail || '') : me.email, criadoPorNome: ed ? (ed.criadoPorNome || ed.por || '') : (me.nome || '') };
      { const rs = $('#at-r', root), re = rs ? rs.value : (ed ? ed.respEmail || '' : me.email), pu = pessoas().find(u => u.email === re);
        const cs = Array.from(root.querySelectorAll('.at-coc:checked')).map(c => c.value).filter(e => e !== String(re).toLowerCase());
        if (root.querySelector('.at-co')) { reg.coConvidados = Array.from(root.querySelectorAll('.at-coc[data-convite]:checked')).filter(c => !pessoas().some(u => String(u.email).toLowerCase() === c.value)).map(c => ({ email: c.value, nome: c.dataset.nome || '', whatsapp: c.dataset.wpp || '' })); reg.coResp = cs; reg.coRespNomes = cs.map(e => { const u = pessoas().find(x => String(x.email).toLowerCase() === e); return u ? (u.nome || e) : e; }); } else { reg.coResp = (ed && ed.coResp) || []; reg.coRespNomes = (ed && ed.coRespNomes) || []; }
        reg.respEmail = re; reg.respNome = pu ? pu.nome : (ed && ed.respNome) || (re === me.email ? me.nome : re); }
      const l = lista().filter(a => a.id !== reg.id); l.push(reg);
      if (!db.set('atividades', l)) return erro('Não foi possível salvar: o espaço do navegador está cheio. Use imagens menores ou remova atividades antigas.');
      S.msg = reg.status === 'publicada' ? 'Atividade salva e publicada no site.' : 'Atividade salva como rascunho.'; S.edit = ''; S.erro = ''; S.foto = S.banner = S.bannerM = null; draw();
      if (window.PR_EVENTO_FOTOS) window.PR_EVENTO_FOTOS.garantir(reg); // cria a pasta de fotos do evento no Drive (silencioso)
      // A equipe (responsável e co-responsáveis) também vai ao servidor, para valer na lista de inscritos. Sem inscrição configurada, não há o que atualizar.
      if ((admAtiv || minha(ed)) && root.querySelector && window.PR_SUPABASE && window.PR_SUPABASE.rpc) {
        window.PR_SUPABASE.rpc('pr_participacao_equipe_salvar', { p_id: reg.id, p_resp: reg.respEmail || '', p_co: reg.coResp || [] }).then(r => {
          if (r && r.status >= 400 && r.status !== 404) { S.msg += ' Atenção: a equipe da inscrição (co-responsáveis) não foi atualizada no servidor.'; draw(); }
        }).catch(() => { /* sem conexão: ao salvar de novo, a equipe é reenviada */ });
      }
    };
  };
  draw();
}

window.PR_ATIVIDADES = { CATS, CAT1, publicadas, slidesBanner, corpoHtml, abrir };
const pg = document.body && document.body.dataset.page;
if (pg === 'atividades') paginaLista(); else if (pg === 'atividade') paginaArtigo();
})();
