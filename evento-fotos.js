// Pasta de fotos por evento (Drive): cria a pasta ao salvar a atividade e mostra o link de envio para compartilhar no grupo de mestres.
window.PR_EVENTO_FOTOS = (function () {
  const D = () => (window.PR_CONFIG_DADOS || {}).drive || {};
  const chama = corpo => window.PR_SUPABASE ? window.PR_SUPABASE.funcao('drive', corpo) : Promise.resolve({ status: 0, corpo: { erro: 'Sem conexão com o servidor.' } });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const link = cod => location.origin + '/enviar-fotos.html?c=' + encodeURIComponent(cod);
  function garantir(a) { // silencioso: quem não tem permissão ou está sem conexão simplesmente não cria agora (o botão "Fotos do evento" cria depois)
    if (!D().ativo || !a || !a.id) return Promise.resolve(null);
    return chama({ acao: 'ev_pasta', evId: a.id, nome: a.titulo, dt: a.dataAtiv || '', pub: a.status === 'publicada' }).then(r => r.corpo && r.corpo.ok ? r.corpo : null).catch(() => null);
  }
  function abrir(a) {
    if (!D().ativo) return alert('A ligação com o Drive ainda não está ativa.');
    const v = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem';
    v.innerHTML = '<div class="tip-box" style="background:#fff;max-width:520px;width:100%;padding:1.2rem;border-radius:8px"><h3>Fotos do evento</h3><p id="evf-c">Preparando a pasta...</p></div>';
    document.body.appendChild(v); v.onclick = e => { if (e.target === v) v.remove(); };
    const c = v.querySelector('#evf-c');
    const mostra = r => {
      const l = link(r.codigo), txt = 'Fotos do evento "' + a.titulo + '": envie as suas por este link: ' + l;
      c.innerHTML = '<p>Pasta no Drive: <strong>' + esc(r.pasta) + '</strong><br>Envio pelo link: <strong>' + (r.ativo ? 'aberto' : 'encerrado') + '</strong></p>' +
        '<input readonly style="width:100%" value="' + esc(l) + '" onclick="this.select()">' +
        '<p><button class="btn-visit" id="evf-cp">Copiar link</button> <a class="btn-visit" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(txt) + '"><i class="fab fa-whatsapp"></i> Compartilhar</a> <button class="btn-visit" id="evf-t" style="background:#6c7a7b">' + (r.ativo ? 'Encerrar envio' : 'Reabrir envio') + '</button></p>' +
        '<p class="form-nota">As fotos enviadas ficam em “Aguardando curadoria” (Álbum › Curadoria).</p><p><button class="btn-visit" id="evf-x">Fechar</button></p>';
      c.querySelector('#evf-cp').onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => { c.querySelector('#evf-cp').textContent = 'Copiado!'; }, () => c.querySelector('input').select()); };
      c.querySelector('#evf-x').onclick = () => v.remove();
      c.querySelector('#evf-t').onclick = () => chama({ acao: 'ev_ativar', evId: a.id, nome: a.titulo, ativo: !r.ativo, dt: a.dataAtiv || '', pub: a.status === 'publicada' }).then(x => x.corpo && x.corpo.ok ? mostra(x.corpo) : (c.insertAdjacentHTML('afterbegin', '<p class="form-erro">' + esc((x.corpo || {}).erro || 'Não foi possível alterar.') + '</p>')));
    };
    garantir(a).then(r => r ? mostra(r) : (c.textContent = 'Não foi possível preparar a pasta agora (confira se você tem permissão e conexão).'));
  }
  return { garantir, abrir };
})();
