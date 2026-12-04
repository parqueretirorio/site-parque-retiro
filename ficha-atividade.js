// Ficha da atividade (CONecta Retiro) — E1, 04/12/2026. Decisão do Leonidas: a Atividade é o ponto de partida; o percurso vale para TODAS
// as atividades, é um guia (nunca obrigatório nem impeditivo) e o essencial é SINALIZAR: calendário, banner da Início (computador e
// celular) e redes sociais do Parque.
//
// E1 = só leitura + atalhos: nada é gravado aqui e nenhuma ferramenta existente muda. Lê as coleções que já existem (atividades,
// com_posts, com_quadros). A ligação por id entre quadro/ata e atividade é a E2/E3; por enquanto o quadro aparece como atalho.
//   - Calendário: toda atividade com data entra sozinha no Calendário de Comunicação (documentos.js › eventos, chave 't:<id>').
//   - Banner da Início: aparece quando a atividade está PUBLICADA, em destaque e com banner; a imagem de celular é opcional (sem ela,
//     o celular usa a do computador).
//   - Redes sociais: publicações de com_posts cujo evento.ref é 't:<id>'.
(function () {
'use strict';
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const imgOk = s => typeof s === 'string' && /^data:image\//.test(s);
const fmtData = d => d ? String(d).split('-').reverse().join('/') : '';

// Estado de cada sinal. Função pura (testada sem tela). posts = lista de com_posts.
function estado(a, posts) {
  const ref = 't:' + a.id, meus = (posts || []).filter(p => p && p.evento && p.evento.ref === ref);
  const pub = meus.filter(p => p.status === 'Publicada').length, prog = meus.filter(p => p.status === 'Agendada' || p.status === 'Aprovada').length;
  const calendario = a.dataAtiv && a.titulo ? { ok: true, txt: 'No Calendário de Comunicação em ' + fmtData(a.dataAtiv) + (a.status === 'publicada' ? '.' : ' (como rascunho).') } : { ok: false, txt: 'Sem data: informe a data da atividade para ela entrar no calendário.' };
  const noAr = a.status === 'publicada' && a.destaque && imgOk(a.banner);
  let banner;
  if (noAr) banner = imgOk(a.bannerM) ? { ok: true, nivel: 'completo', txt: 'No banner da Início, no computador e no celular.' } : { ok: true, nivel: 'parcial', txt: 'No banner da Início. No celular usa a imagem do computador (você pode enviar uma própria para celular).' };
  else if (!imgOk(a.banner)) banner = { ok: false, nivel: 'sem', txt: 'Sem banner. Envie um banner 1800 × 600 (e, se quiser, um de celular 1200 × 900) na edição da atividade.' };
  else if (a.status !== 'publicada') banner = { ok: false, nivel: 'sem', txt: 'Tem banner, mas a atividade ainda é rascunho: publique para ele aparecer.' };
  else banner = { ok: false, nivel: 'sem', txt: 'Tem banner, mas falta marcar “Destacar no banner do Início”.' };
  const redes = meus.length ? { ok: true, total: meus.length, pub, prog, txt: meus.length + (meus.length === 1 ? ' publicação planejada' : ' publicações planejadas') + ' nas redes (' + pub + ' publicada' + (pub === 1 ? '' : 's') + (prog ? ', ' + prog + ' aprovada(s) ou agendada(s)' : '') + ').' } : { ok: false, total: 0, pub: 0, prog: 0, txt: 'Nenhuma publicação planejada nas redes sociais.' };
  return { calendario, banner, redes };
}

function abrir(me, root, H, a, voltar) {
  const db = H.db;
  const est = estado(a, db.get('com_posts', []));
  const quadros = (db.get('com_quadros', []) || []).filter(q => q && !q.arquivado).length;
  const sel = ok => ok ? '<span class="fa-sel fa-ok"><i class="fas fa-check-circle" aria-hidden="true"></i> Sinalizado</span>' : '<span class="fa-sel fa-falta"><i class="far fa-circle" aria-hidden="true"></i> A sinalizar</span>';
  const card = (id, ico, tit, e, extra) => `<div class="fa-card"><h5><i class="fas ${ico}" aria-hidden="true"></i> ${esc(tit)}</h5>${sel(e.ok)}<p>${esc(e.txt)}</p>${extra || ''}</div>`;
  const bt = (acao, rot, ico) => H.permite && !H.permite(acao) ? '' : `<button type="button" class="btn-visit fa-bt" data-fa="${acao}"><i class="fas ${ico}" aria-hidden="true"></i> ${esc(rot)}</button>`;
  const passo = (n, tit, txt, bts) => `<li class="fa-passo"><span class="fa-n" aria-hidden="true">${n}</span><div><h5>${esc(tit)}</h5><p>${txt}</p><div class="fa-bts">${bts}</div></div></li>`;
  root.innerHTML = `<p><button type="button" class="btn-visit fa-bt" data-fa="voltar" style="background:#6c7a7b"><i class="fas fa-arrow-left" aria-hidden="true"></i> Voltar às atividades</button></p>
  <h3><i class="fas fa-route" aria-hidden="true"></i> Ficha da atividade</h3>
  <h4 class="fa-tit">${esc(a.titulo)} <small>${esc(fmtData(a.dataAtiv))}${a.local ? ' · ' + esc(a.local) : ''}</small></h4>
  <p class="tip-box" role="note">Este é um <strong>guia</strong>, não uma obrigação: nada aqui impede você de usar as ferramentas do jeito que preferir. O mais importante é <strong>sinalizar a atividade</strong>: no calendário, no banner da página inicial (computador e celular) e nas redes sociais do Parque Retiro.</p>
  <h4>Sinalizar</h4>
  <div class="fa-grade">
    ${card('cal', 'fa-calendar-alt', 'Calendário', est.calendario, bt('calendario', 'Abrir o calendário', 'fa-calendar-alt'))}
    ${card('ban', 'fa-image', 'Banner da Início (computador e celular)', est.banner, bt('editar', 'Editar banner e destaque', 'fa-edit'))}
    ${card('red', 'fa-share-alt', 'Redes sociais do Parque', est.redes, bt('criar', 'Criar publicações para as redes', 'fa-plus') + ' ' + bt('planejar', 'Ver o planejamento', 'fa-list'))}
  </div>
  <h4>Percurso da atividade</h4>
  <ol class="fa-lista">
    ${passo(1, 'Preparar', 'Dados, texto e foto da atividade; página pública (' + (a.status === 'publicada' ? 'publicada' : 'rascunho') + ').', bt('editar', 'Editar a atividade', 'fa-edit'))}
    ${passo(2, 'Comunicar', 'Organize a campanha em um Quadro de projetos (modelo “Campanha de evento”) e as peças de divulgação.' + (quadros ? ' Há ' + quadros + (quadros === 1 ? ' quadro' : ' quadros') + ' em andamento.' : ''), bt('quadros', 'Abrir Quadros de projetos', 'fa-columns'))}
    ${passo(3, 'Inscrever', 'Abra as inscrições, acompanhe quem vem, exporte a lista e envie lembretes.', bt('participacao', 'Participação e inscrições', 'fa-user-check'))}
    ${passo(4, 'Realizar', 'Reunião no Zoom (quando houver) e fotos do evento.', bt('zoom', 'Abrir o Zoom', 'fa-video') + ' ' + bt('fotos', 'Fotos do evento', 'fa-camera'))}
    ${passo(5, 'Encerrar', 'Ata e documentos, álbum de fotos, agradecimento e prestação de contas.', bt('documentos', 'Documentos e Calendários', 'fa-folder-open') + ' ' + bt('contas', 'Prestação de Contas', 'fa-calculator'))}
  </ol>
  <p class="vazio">Nesta primeira versão a ficha apenas lê o que já existe e leva você às ferramentas. A ligação automática de quadros e atas a cada atividade vem nas próximas etapas.</p>`;
  const vai = (tab, sub) => { if (H.irPara) { H.irPara(tab); if (sub) { const b = document.querySelector('#tab [data-s="' + sub + '"]'); if (b) b.click(); } } };
  root.querySelectorAll('[data-fa]').forEach(b => b.onclick = () => {
    const k = b.dataset.fa;
    if (k === 'voltar') return voltar && voltar();
    if (k === 'editar') return H.editar && H.editar(a.id);
    if (k === 'participacao') return H.participacao && H.participacao(a.id);
    if (k === 'fotos') return H.fotos && H.fotos(a.id);
    if (k === 'calendario') return vai('comunicacao', 'cal');
    if (k === 'criar') return vai('comunicacao', 'gerar');
    if (k === 'planejar') return vai('comunicacao', 'cal');
    if (k === 'quadros') return vai('comunicacao', 'quadros');
    vai(k);
  });
}

window.PR_FICHA_ATIVIDADE = { abrir, estado };
})();
