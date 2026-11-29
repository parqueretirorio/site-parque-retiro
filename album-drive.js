// Álbum do site alimentado pela pasta "Álbum Parque Retiro / Publicadas" do Google Drive.
// Desligado por padrão: só age quando PR_CONFIG_DADOS.drive.ativo for true. Se der erro, não mexe na página.
(function () {
  const C = window.PR_CONFIG_DADOS || {}, D = C.drive || {}, S = C.supabase || {};
  const alvo = document.getElementById('album-drive');
  if (!alvo || !D.ativo || !S.url) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  fetch(S.url + '/functions/v1/drive', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.chavePublica, Authorization: 'Bearer ' + S.chavePublica }, body: JSON.stringify({ acao: 'album' }) })
    .then(r => r.ok ? r.json() : null).then(j => {
      if (!j || !j.ok || !j.fotos || !j.fotos.length) return;
      const grupos = {}; j.fotos.forEach(f => { (grupos[f.evento || 'Fotos do Parque'] = grupos[f.evento || 'Fotos do Parque'] || []).push(f); });
      const PRIM = 24, foto = f => `<a href="https://lh3.googleusercontent.com/d/${esc(f.id)}=w1600" target="_blank" rel="noopener"><img loading="lazy" alt="${esc(f.nome.replace(/\.[a-z0-9]+$/i, ''))}" src="https://lh3.googleusercontent.com/d/${esc(f.id)}=w600"></a>`;
      alvo.innerHTML = Object.keys(grupos).map((ev, i) => { const l = grupos[ev];
        return `<h2 class="section-title"><i class="fas fa-images"></i> ${esc(ev)} <small>(${l.length} fotos)</small></h2><div class="galeria-drive" data-g="${i}">${l.slice(0, PRIM).map(foto).join('')}</div>${l.length > PRIM ? `<p><button type="button" class="btn-visit" data-mais="${i}">Ver todas as ${l.length} fotos</button></p>` : ''}`; }).join('');
      alvo.querySelectorAll('[data-mais]').forEach(b => b.onclick = () => { const i = b.dataset.mais, l = grupos[Object.keys(grupos)[i]]; alvo.querySelector('[data-g="' + i + '"]').innerHTML = l.map(foto).join(''); b.parentNode.remove(); });
    }).catch(() => {});
})();
