// Página pública de envio de fotos de um evento (link secreto ?c=CÓDIGO). As fotos vão para a pasta do evento no Drive e aguardam a curadoria.
(function () {
  const C = window.PR_CONFIG_DADOS || {}, S = C.supabase || {}, $ = id => document.getElementById(id);
  const cod = (new URLSearchParams(location.search).get('c') || '').replace(/[^A-Za-z0-9]/g, '');
  const chama = corpo => fetch(S.url + '/functions/v1/drive', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.chavePublica, Authorization: 'Bearer ' + S.chavePublica }, body: JSON.stringify(corpo) })
    .then(r => r.json().catch(() => ({})).then(j => ({ status: r.status, corpo: j })));
  const estado = t => { $('ef-estado').textContent = t; };
  if (!S.url || !cod) return estado('Link inválido. Peça um novo link a quem organiza o evento.');
  chama({ acao: 'foto_info', codigo: cod }).then(r => {
    if (!r.corpo.ok) return estado(r.corpo.erro || 'Link inválido.');
    $('ef-titulo').textContent = 'Fotos: ' + r.corpo.evento;
    if (!r.corpo.ativo) return estado('O envio de fotos deste evento foi encerrado. Obrigado!');
    estado('Envie aqui as fotos que você tirou. Elas serão avaliadas pela equipe antes de aparecerem no site.'); $('ef-form').hidden = false;
  }).catch(() => estado('Não foi possível verificar o link agora. Tente de novo.'));
  const reduz = f => new Promise((ok, no) => { // reduz para no máximo 2000 px: envio mais rápido, bom o bastante para o site
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => { const k = Math.min(1, 2000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(b => { if (!b) return no(); const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1]); l.readAsDataURL(b); }, 'image/jpeg', 0.85); };
    im.onerror = () => no(); im.src = u; });
  $('ef-form').onsubmit = async e => {
    e.preventDefault(); const er = $('ef-erro'), fs = Array.from($('ef-arq').files); er.hidden = true;
    if (!fs.length) { er.textContent = 'Escolha ao menos uma foto.'; er.hidden = false; return; }
    if (!$('ef-ok').checked) { er.textContent = 'Marque a declaração de autoria e autorização.'; er.hidden = false; return; }
    const btn = $('ef-btn'), pg = $('ef-prog'); btn.disabled = true; pg.hidden = false; pg.max = fs.length; pg.value = 0;
    let certas = 0, falhas = 0;
    for (const f of fs) {
      try { const b64 = await reduz(f), r = await chama({ acao: 'foto_enviar', codigo: cod, autor: $('ef-nome').value, arquivo: { nome: f.name.replace(/\.[^.]+$/, '') + '.jpg', tipo: 'image/jpeg', base64: b64 } });
        if (r.corpo.ok) certas++; else { falhas++; if (r.status === 429 || /encerrado/.test(r.corpo.erro || '')) { er.textContent = r.corpo.erro; er.hidden = false; break; } } } catch (x) { falhas++; }
      pg.value = certas + falhas; $('ef-msg').textContent = certas + ' de ' + fs.length + ' enviadas...';
    }
    $('ef-msg').textContent = certas + ' foto(s) enviada(s)' + (falhas ? ', ' + falhas + ' não enviada(s). Tente novamente com elas.' : '. Muito obrigado!');
    btn.disabled = false; if (!falhas) $('ef-arq').value = '';
  };
})();
