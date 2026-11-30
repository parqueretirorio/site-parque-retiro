// Eventos com envio de fotos aberto (até 30 dias depois da data do evento): faixa "Envie suas fotos" na página Fotos e atalhos no menu Atividades.
// Só age se a ligação com o Drive estiver ativa; qualquer erro é ignorado e a página segue normal.
(function () {
  const C = window.PR_CONFIG_DADOS || {}, D = C.drive || {}, S = C.supabase || {};
  if (!D.ativo || !S.url) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const link = e => 'enviar-fotos.html?c=' + encodeURIComponent(e.codigo);
  const prazo = e => e.ate ? ' (até ' + e.ate.split('-').reverse().join('/') + ')' : '';
  function mostrar(lista) {
    if (!lista || !lista.length) return;
    const faixa = document.getElementById('envie-fotos');
    if (faixa) { faixa.hidden = false; faixa.innerHTML = '<div class="tip-box" style="border-left:5px solid #c9a227;padding:1rem"><h2 style="margin-top:0"><i class="fas fa-camera"></i> Envie suas fotos</h2><p>Tirou fotos de um destes eventos? Envie para a curadoria do Parque. As fotos só aparecem aqui depois de avaliadas.</p><ul>' + lista.map(e => '<li><a href="' + link(e) + '"><strong>' + esc(e.evento) + '</strong></a>' + prazo(e) + '</li>').join('') + '</ul></div>'; }
    document.querySelectorAll('.nav-sub2').forEach(m => {
      const alvo = Array.from(m.querySelectorAll('a')).find(a => /fotos\.html/.test(a.getAttribute('href') || '')); if (!alvo || m.querySelector('.nav-foto-aberta')) return;
      lista.slice(0, 3).forEach(e => { const a = document.createElement('a'); a.className = 'nav-foto-aberta'; a.href = link(e); a.textContent = '📷 Envie fotos: ' + e.evento; m.insertBefore(a, alvo); });
    });
  }
  let cache = null; try { cache = JSON.parse(sessionStorage.getItem('pr_fotos_abertas') || 'null'); } catch (x) { cache = null; }
  if (cache && Date.now() - cache.t < 120000) return mostrar(cache.l);
  fetch(S.url + '/functions/v1/drive', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.chavePublica, Authorization: 'Bearer ' + S.chavePublica }, body: JSON.stringify({ acao: 'foto_abertos' }) })
    .then(r => r.ok ? r.json() : null).then(j => { if (!j || !j.ok) return; try { sessionStorage.setItem('pr_fotos_abertas', JSON.stringify({ t: Date.now(), l: j.eventos || [] })); } catch (x) { /* sem cache */ } mostrar(j.eventos || []); }).catch(() => {});
})();
