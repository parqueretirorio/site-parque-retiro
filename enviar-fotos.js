// Envio de fotos de um evento, dentro da página Fotos (abre pelo nome do evento ou pelo link ?c=CÓDIGO). As fotos vão para a pasta do evento no Drive e aguardam a curadoria.
(function () {
  const C = window.PR_CONFIG_DADOS || {}, S = C.supabase || {}, $ = id => document.getElementById(id);
  let cod = '';
  const chama = corpo => fetch(S.url + '/functions/v1/drive', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.chavePublica, Authorization: 'Bearer ' + S.chavePublica }, body: JSON.stringify(corpo) })
    .then(r => r.json().catch(() => ({})).then(j => ({ status: r.status, corpo: j })));
  if (!$('ef-form')) return;
  const estado = t => { $('ef-estado').textContent = t; };
  const painel = $('envio-fotos');
  function abrir(codigo) { // abre o painel de envio, dentro da página Fotos, para o evento do código
    cod = String(codigo || '').replace(/[^A-Za-z0-9]/g, '');
    if (painel) { painel.hidden = false; painel.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    $('ef-form').hidden = true; $('ef-titulo').textContent = 'Enviar fotos do evento'; estado('Verificando o link...');
    if (!S.url || !cod) return estado('Link inválido. Peça um novo link a quem organiza o evento.');
    chama({ acao: 'foto_info', codigo: cod }).then(r => {
      if (!r.corpo.ok) return estado(r.corpo.erro || 'Link inválido.');
      $('ef-titulo').textContent = 'Enviar fotos: ' + r.corpo.evento;
      if (!r.corpo.ativo) return estado('O envio de fotos deste evento foi encerrado. Obrigado!');
      estado('Envie aqui as fotos que você tirou. Elas serão avaliadas pela equipe antes de aparecerem no site.'); $('ef-form').hidden = false;
    }).catch(() => estado('Não foi possível verificar o link agora. Tente de novo.'));
  }
  window.PR_ENVIAR_FOTOS = { abrir };
  const doLink = new URLSearchParams(location.search).get('c'); if (doLink) abrir(doLink);
  const base64 = blob => new Promise((ok, no) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(',')[1]); l.onerror = () => no(new Error('leitura')); l.readAsDataURL(blob); });
  const decodifica = f => (window.createImageBitmap ? createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => null) : Promise.resolve(null)).then(bm => bm ? { img: bm, w: bm.width, h: bm.height } : new Promise((ok, no) => {
    const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok({ img: im, w: im.width, h: im.height }); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('decodificar')); }; im.src = u; }));
  const reduz = f => decodifica(f).then(d => { // reduz para no máximo 1600 px: envio mais rápido e leve, bom o bastante para o site
    const k = Math.min(1, 1600 / Math.max(d.w, d.h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(d.w * k)); c.height = Math.max(1, Math.round(d.h * k));
    c.getContext('2d').drawImage(d.img, 0, 0, c.width, c.height);
    return new Promise((ok, no) => c.toBlob(b => b ? base64(b).then(ok, no) : no(new Error('converter')), 'image/jpeg', 0.82)); });
  // Se não der para reduzir (formato estranho), envia o arquivo original quando ele já é pequeno e aceito.
  const preparar = f => reduz(f).then(b64 => ({ b64, tipo: 'image/jpeg' }), e => {
    if (/^image\/(jpeg|png|webp)$/.test(f.type) && f.size <= 2.2 * 1024 * 1024) return base64(f).then(b64 => ({ b64, tipo: f.type })); throw e; });
  $('ef-form').onsubmit = async e => {
    e.preventDefault(); const er = $('ef-erro'), fs = Array.from($('ef-arq').files); er.hidden = true;
    if (!fs.length) { er.textContent = 'Escolha ao menos uma foto.'; er.hidden = false; return; }
    if (!$('ef-ok').checked) { er.textContent = 'Marque a declaração de autoria e autorização.'; er.hidden = false; return; }
    const btn = $('ef-btn'), pg = $('ef-prog'); btn.disabled = true; pg.hidden = false; pg.max = fs.length; pg.value = 0;
    let certas = 0, falhas = 0; const motivos = [];
    for (const f of fs) {
      try { const p = await preparar(f), r = await chama({ acao: 'foto_enviar', codigo: cod, autor: $('ef-nome').value, arquivo: { nome: f.name.replace(/\.[^.]+$/, '') + (p.tipo === 'image/jpeg' ? '.jpg' : ''), tipo: p.tipo, base64: p.b64 } });
        if (r.corpo.ok) certas++; else { falhas++; motivos.push(r.corpo.erro || ('erro ' + r.status)); if (r.status === 429 || /encerrado/.test(r.corpo.erro || '')) { er.textContent = r.corpo.erro; er.hidden = false; break; } } }
      catch (x) { falhas++; motivos.push(x && x.message === 'decodificar' ? 'não foi possível abrir a foto (formato não aceito ou arquivo ainda não baixado no celular)' : 'falha de conexão ou de leitura da foto'); }
      pg.value = certas + falhas; $('ef-msg').textContent = certas + ' de ' + fs.length + ' enviadas...';
    }
    $('ef-msg').textContent = certas + ' foto(s) enviada(s)' + (falhas ? ', ' + falhas + ' não enviada(s). Motivo: ' + Array.from(new Set(motivos)).slice(0, 2).join('; ') + '. Tente novamente com elas.' : '. Muito obrigado!');
    btn.disabled = false; if (!falhas) $('ef-arq').value = '';
  };
})();
