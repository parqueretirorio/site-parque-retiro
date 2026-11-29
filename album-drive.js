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
      alvo.innerHTML = Object.keys(grupos).map(ev => `<h2 class="section-title"><i class="fas fa-images"></i> ${esc(ev)}</h2><div class="galeria-drive">${grupos[ev].map(f =>
        `<a href="https://lh3.googleusercontent.com/d/${esc(f.id)}=w1600" target="_blank" rel="noopener"><img loading="lazy" alt="${esc(f.nome.replace(/\.[a-z0-9]+$/i, ''))}" src="https://lh3.googleusercontent.com/d/${esc(f.id)}=w600"></a>`).join('')}</div>`).join('');
    }).catch(() => {});
})();
