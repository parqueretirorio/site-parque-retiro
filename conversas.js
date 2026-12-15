// ZAP (antes "Conversas"; o id interno continua `conversas`) — área restrita e app CONecta Retiro: conversa privada entre membros, com mensagens que se juntam entre pessoas.
// Diferente das "Rodas de Conversa" (grupos.js, dados no navegador), aqui TUDO fica no servidor (Supabase, migração 0033):
//  - só os membros leem e escrevem (a regra está no banco, não só na tela);
//  - entrada por link de convite: o link passa pelo cadastro/login e, depois de aprovado, abre direto na conversa;
//  - responder com citação, reações, apagar, "não lidas" e atualização automática a cada poucos segundos.
// Avisos no celular (v1.7.1): Web Push pelo Supabase (migração 0034 + função push-conversas); o aviso não leva o texto.
// Limites desta versão: sem anexos e sem áudio. Não é criptografia ponta a ponta.
(function () {
const REACOES = ['👍', '❤️', '🙏', '👏'];
const POLL_MSG = 4000, POLL_LISTA = 20000, CHAVE_CONVITE = 'pr_convite_pend';

// Convite guardado no navegador (sobrevive ao fechar a página enquanto o cadastro aguarda aprovação).
const guardaConvite = c => { try { if (c) localStorage.setItem(CHAVE_CONVITE, c); else localStorage.removeItem(CHAVE_CONVITE); } catch (e) { /* ignora */ } };
const lerConviteGuardado = () => { try { return localStorage.getItem(CHAVE_CONVITE) || ''; } catch (e) { return ''; } };
const codigoValido = c => /^[a-f0-9]{16,32}$/i.test(String(c || ''));

window.PR_CONVERSAS = {
  REACOES, CHAVE_CONVITE, guardaConvite, lerConviteGuardado, codigoValido,
  abrir(me, root, H) {
    const { esc } = H;
    const SB = window.PR_SUPABASE;
    if (!SB || !SB.ligado || !SB.ligado()) {
      root.innerHTML = '<p class="tip-box" role="status">O ZAP guarda as mensagens no servidor do Parque e só funciona com o servidor ligado. Neste modo de teste (sem servidor) ele não fica disponível.</p>';
      return;
    }
    let lista = [], sel = null, det = null, msgs = [], mats = [], aba = 'conversa', ate = 0, cita = null, painel = false, aviso = '', erro = '', criando = false, busy = false;
    let tick = null, tickLista = null, assin = '';
    const CHAVE_BOAS = 'pr_conv_boas';
    const boasVisto = () => { try { return !!localStorage.getItem(CHAVE_BOAS); } catch (e) { return false; } };
    let boasAberto = !boasVisto();
    const mencSel = new Map(); let formAberto = null, membrosEm = 0;
    const p2 = x => String(x).padStart(2, '0');
    const hora = s => { const d = new Date(s); return isNaN(d) ? '' : p2(d.getHours()) + ':' + p2(d.getMinutes()); };
    const horaCurta = s => { const d = new Date(s); if (isNaN(d)) return ''; return d.toDateString() === new Date().toDateString() ? hora(s) : p2(d.getDate()) + '/' + p2(d.getMonth() + 1); };
    const diaTxt = s => { const d = new Date(s), h = new Date(), o = new Date(h.getTime() - 86400000); return d.toDateString() === h.toDateString() ? 'Hoje' : d.toDateString() === o.toDateString() ? 'Ontem' : p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear(); };
    const iniciais = n => String(n || '?').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
    const linkConvite = c => location.origin + '/area-restrita.html#t=conversas&convite=' + c;
    const ehAdminGeral = me.nivel === 'administrador';

    // Chamada ao servidor: devolve { ok, d } ou { ok: false, erro } (mensagem em português vinda do banco quando houver).
    async function chama(fn, corpo) {
      const r = await SB.rpc(fn, corpo || {});
      if (r.status === 200) return { ok: true, d: r.corpo };
      if (r.status === 0) return { ok: false, erro: 'Sem conexão com o servidor. Tente de novo em instantes.' };
      if (r.status === 401) return { ok: false, erro: 'Sua sessão terminou. Entre de novo.' };
      const m = r.corpo && (r.corpo.message || r.corpo.msg);
      return { ok: false, erro: m && !/^(function|permission|new row|duplicate|null value)/i.test(m) ? m : 'Não foi possível concluir. Tente de novo.' };
    }

    // ---------- estrutura fixa ----------
    // No app (modo-app) a conversa ocupa a tela toda, como um aplicativo de mensagens: barra do app em cima, campo de escrever embaixo.
    // No navegador do celular (tela estreita) é igual: a conversa ocupa a altura da tela e o campo de escrever fica na base.
    const noApp = document.body.classList.contains('modo-app');
    const estreito = !!(window.matchMedia && window.matchMedia('(max-width: 720px)').matches);
    const cheio = noApp || estreito;
    if (cheio) document.body.classList.add('tela-chat');
    root.innerHTML = '<div class="rc' + (cheio ? ' rc-cheio' : '') + '" id="cv-rc"><aside class="rc-esq" id="cv-esq" aria-label="Suas conversas"></aside><section class="rc-dir" id="cv-dir"></section></div>';
    const $ = s => root.querySelector(s);
    const solta = () => { if (!noApp) document.body.classList.remove('tela-chat'); window.removeEventListener('resize', ajustaAltura); window.removeEventListener('orientationchange', ajustaAltura); };
    function ajustaAltura(rola) {
      const r = $('#cv-rc'); if (!r || !cheio) return;
      if (!root.isConnected) { solta(); return; }
      if (noApp) r.style.height = Math.max(320, window.innerHeight - (r.getBoundingClientRect().top + window.scrollY)) + 'px';
      else { r.style.height = Math.max(320, window.innerHeight) + 'px'; if (rola === true) window.scrollTo(0, r.getBoundingClientRect().top + window.scrollY); }
    }
    if (cheio) { ajustaAltura(true); window.addEventListener('resize', ajustaAltura); window.addEventListener('orientationchange', ajustaAltura); }


    // ---------- avisos no celular (Web Push; migração 0034 + função de servidor push-conversas) ----------
    // O aviso diz só "Nova mensagem" e o nome da conversa. Cada aparelho liga o seu; o navegador pede a permissão.
    let pushEst = 'checando', pushMsg = '';
    const pushSuporte = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    const b64Bytes = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
    async function pushReg(criar) {
      let r = await navigator.serviceWorker.getRegistration('/app/');
      if (!r && criar) r = await navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' });
      if (r && !r.active) await new Promise(ok => { const w = r.installing || r.waiting; if (!w) return setTimeout(ok, 1500); w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); }); setTimeout(ok, 6000); });
      return r;
    }
    function desenhaPush() {
      const el = root.querySelector('#cv-push'); if (!el) return;
      const txt = { sem: 'Avisos no celular indisponíveis neste navegador. No iPhone, instale o app na Tela de Início (Compartilhar › Adicionar à Tela de Início) e abra por lá.', negado: 'Os avisos estão bloqueados neste aparelho. Libere as notificações nas configurações do navegador ou do app.' };
      el.innerHTML = (pushEst === 'desligado' ? '<button type="button" class="btn-visit" id="cv-push-on"><i class="fas fa-bell" aria-hidden="true"></i> Ativar avisos neste aparelho</button>'
        : pushEst === 'ligado' ? '<small><i class="fas fa-bell" aria-hidden="true"></i> Avisos ligados neste aparelho. <button type="button" class="btn-link" id="cv-push-off">Desligar</button></small>'
        : txt[pushEst] ? '<small>' + esc(txt[pushEst]) + '</small>' : '') + (pushMsg ? '<small role="status"> ' + esc(pushMsg) + '</small>' : '');
      const on = el.querySelector('#cv-push-on'), off = el.querySelector('#cv-push-off');
      if (on) on.onclick = pushLiga; if (off) off.onclick = pushDesliga;
    }
    async function pushAtualiza() {
      if (!pushSuporte()) pushEst = 'sem';
      else if (Notification.permission === 'denied') pushEst = 'negado';
      else { try { const r = await pushReg(false); const s = r && await r.pushManager.getSubscription(); pushEst = s && Notification.permission === 'granted' ? 'ligado' : 'desligado'; } catch (e) { pushEst = 'desligado'; } }
      desenhaPush();
    }
    async function pushLiga() {
      pushMsg = '';
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') { pushEst = perm === 'denied' ? 'negado' : 'desligado'; return desenhaPush(); }
        const ch = await chama('push_chave');
        if (!ch.ok || !ch.d) { pushMsg = ch.ok ? 'Os avisos ainda não foram preparados no servidor. Fale com o administrador.' : ch.erro; return desenhaPush(); }
        const r = await pushReg(true); if (!r) throw new Error('sem registro');
        const chave = b64Bytes(ch.d);
        let s = await r.pushManager.getSubscription();
        if (s) { const a = s.options && s.options.applicationServerKey ? new Uint8Array(s.options.applicationServerKey) : null; if (!a || a.length !== chave.length || a.some((v, i) => v !== chave[i])) { await s.unsubscribe(); s = null; } }
        if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
        const j = s.toJSON();
        const rg = await chama('push_registrar', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_agente: String(navigator.userAgent || '').slice(0, 200) });
        if (!rg.ok) { pushMsg = rg.erro; return desenhaPush(); }
        pushEst = 'ligado'; pushMsg = '';
        try { await r.showNotification('Avisos ligados', { body: 'Você será avisado quando chegar mensagem nova no ZAP.', tag: 'conv-teste' }); } catch (e) { /* o aviso de teste é opcional */ }
      } catch (e) { pushMsg = 'Não foi possível ligar os avisos neste aparelho.'; }
      desenhaPush();
    }
    async function pushDesliga() {
      try { const r = await pushReg(false); const s = r && await r.pushManager.getSubscription(); if (s) { const ep = s.endpoint; await s.unsubscribe(); await chama('push_remover', { p_endpoint: ep }); } pushEst = 'desligado'; pushMsg = ''; } catch (e) { pushMsg = 'Não foi possível desligar agora.'; }
      desenhaPush();
    }

    // ---------- lista (esquerda) ----------
    function desenhaLista() {
      const nova = ehAdminGeral ? `<button type="button" class="btn-visit" id="cv-novo"><i class="fas fa-plus-circle" aria-hidden="true"></i> ${criando ? 'Fechar' : 'Nova conversa'}</button>` : '';
      $('#cv-esq').innerHTML = `<div class="rc-esq-cab"><h3><i class="fas fa-comment-dots" aria-hidden="true"></i> ZAP</h3>${nova}</div><div class="cv-push" id="cv-push"></div>`
        + (lista.length ? `<ul class="rc-lista">${lista.map(c => `<li><button type="button" class="rc-item${c.id === sel ? ' on' : ''}" data-abre="${c.id}"${c.id === sel ? ' aria-current="true"' : ''}><span class="rc-av" aria-hidden="true">${esc(iniciais(c.nome))}</span><span class="rc-meio"><strong>${esc(c.nome)}</strong><small>${c.ultima ? esc((c.ultima.eu ? 'Você: ' : String(c.ultima.nome || '').split(' ')[0] + ': ') + String(c.ultima.texto || '').replace(/\s+/g, ' ')) : esc(c.descricao || 'Ainda sem mensagens')}</small></span><span class="rc-lado">${c.ultima ? `<small>${esc(horaCurta(c.ultima.em))}</small>` : ''}${c.nao_lidas ? `<span class="rc-n" aria-label="${c.nao_lidas} mensagem(ns) nova(s)">${c.nao_lidas}</span>` : ''}</span></button></li>`).join('')}</ul>`
          : '<p class="vazio" style="padding:12px">Você ainda não participa de nenhuma conversa. Abra um link de convite para entrar.</p>');
      const bn = $('#cv-novo'); if (bn) bn.onclick = () => { criando = !criando; sel = null; painel = false; desenhaDir(); desenhaLista(); marca(); };
      root.querySelectorAll('[data-abre]').forEach(b => b.onclick = () => abre(b.dataset.abre));
      desenhaPush();
    }
    const marca = () => { $('#cv-rc').classList.toggle('rc-sel', !!sel || criando); };

    // ---------- direita ----------
    function desenhaDir() {
      const dir = $('#cv-dir');
      const topo = `${aviso ? `<p class="tip-box" role="status">${esc(aviso)}</p>` : ''}${erro ? `<p class="form-erro" role="alert">${esc(erro)}</p>` : ''}`;
      if (criando) {
        dir.innerHTML = `<p style="margin:12px"><button type="button" class="btn-visit rc-voltar" id="cv-volta"><i class="fas fa-arrow-left" aria-hidden="true"></i> ZAP</button></p>${topo}
          <form id="cv-f" class="form-reserva" style="margin:0 12px 12px" novalidate><h4>Nova conversa</h4>
          <div class="form-row"><label for="cv-n">Nome *</label><input id="cv-n" maxlength="80" placeholder="Ex.: 2027 - Abertura de Escola"></div>
          <div class="form-row"><label for="cv-d">Sobre o que é</label><input id="cv-d" maxlength="300"></div>
          <p class="tip-box">Depois de criar, você recebe o <strong>link de convite</strong>. Quem abrir o link entra por cadastro e login e, com a conta aprovada, cai direto na conversa.</p>
          <button class="btn-visit btn-large"><i class="fas fa-check" aria-hidden="true"></i> Criar conversa</button></form>`;
        $('#cv-volta').onclick = () => { criando = false; aviso = erro = ''; desenhaDir(); desenhaLista(); marca(); };
        $('#cv-f').onsubmit = async e => {
          e.preventDefault(); if (busy) return; const nome = $('#cv-n').value.trim(); if (!nome) { erro = 'Dê um nome para a conversa.'; desenhaDir(); return; }
          busy = true; const r = await chama('conv_criar', { p_nome: nome, p_descricao: $('#cv-d').value.trim() }); busy = false;
          if (!r.ok) { erro = r.erro; desenhaDir(); return; }
          criando = false; aviso = 'Conversa criada. Use "Convite e pessoas" para copiar o link de convite.'; erro = '';
          await carregaLista(); await abre(r.d.id, true);
        };
        return;
      }
      if (!sel || !det) {
        dir.innerHTML = `${topo}<div class="rc-vazio"><i class="fas fa-comments" aria-hidden="true"></i><h3>ZAP</h3><p>Escolha uma conversa ao lado. Só participam as pessoas convidadas: mensagens, respostas e reações ficam guardadas no servidor do Parque.</p></div>`;
        return;
      }
      dir.innerHTML = `<header class="rc-cab"><button type="button" class="btn-visit rc-voltar" id="cv-volta" aria-label="Voltar para a lista de conversas"><i class="fas fa-arrow-left" aria-hidden="true"></i></button><span class="rc-av" aria-hidden="true">${esc(iniciais(det.nome))}</span><div class="rc-cab-t"><h3>${esc(det.nome)}</h3><small>${det.membros.length} pessoa(s)${det.descricao ? ' · ' + esc(det.descricao) : ''}</small></div>
        <button type="button" class="btn-visit cv-aj" id="cv-ajuda" style="margin-left:auto" aria-label="Como usar o ZAP" aria-expanded="${boasAberto}" title="Como usar"><strong aria-hidden="true">?</strong></button>
        <button type="button" class="btn-visit" id="cv-pessoas" aria-expanded="${painel}"><i class="fas fa-user-friends" aria-hidden="true"></i> <span class="cv-lg">Convite e pessoas</span><span class="cv-sm">Pessoas</span></button></header>
        ${topo}
        <div id="cv-boas-slot"></div>
        <div id="cv-painel"${painel ? '' : ' hidden'}></div>
        <div class="tabs sub rc-abas" role="tablist" aria-label="Partes da conversa"><button type="button" class="tab-btn${aba === 'conversa' ? ' active' : ''}" role="tab" aria-selected="${aba === 'conversa'}" id="cv-ab-c"><i class="fas fa-comments" aria-hidden="true"></i> Conversa</button><button type="button" class="tab-btn${aba === 'materiais' ? ' active' : ''}" role="tab" aria-selected="${aba === 'materiais'}" id="cv-ab-m"><i class="fas fa-folder-open" aria-hidden="true"></i> Materiais</button></div>
        <div id="cv-conv" class="cv-conv"${aba === 'conversa' ? '' : ' hidden'}>
        <div class="rc-msgs" id="cv-msgs" tabindex="0" aria-label="Mensagens da conversa" aria-live="polite"></div>
        <div id="cv-form-slot"></div>
        <form id="cv-comp" class="rc-comp" novalidate><div id="cv-cita"></div><div id="cv-sug" class="cv-sug" role="listbox" aria-label="Pessoas para citar" hidden></div>
          <div class="rc-comp-lin"><span class="cv-plus-w"><button type="button" class="btn-visit cv-plus" id="cv-plus" aria-label="Criar enquete ou confirmação de presença" aria-expanded="false"><strong aria-hidden="true">+</strong></button>
            <span class="cv-menu" id="cv-menu" hidden><button type="button" class="btn-visit" data-novo="enquete">Enquete</button><button type="button" class="btn-visit" data-novo="presenca">Confirmar presença</button></span></span>
          <textarea id="cv-t" rows="1" maxlength="4000" placeholder="Escreva uma mensagem… (@ para citar)" aria-label="Mensagem"></textarea>
          <button class="rc-env" aria-label="Enviar mensagem"><i class="fas fa-paper-plane" aria-hidden="true"></i></button></div>
          <p class="form-erro" id="cv-er" role="alert" hidden></p></form></div>
        <div id="cv-mat" class="cv-mat"${aba === 'materiais' ? '' : ' hidden'}></div>`;
      $('#cv-volta').onclick = () => { sel = null; det = null; stop(); desenhaDir(); desenhaLista(); marca(); };
      $('#cv-ajuda').onclick = () => { boasAberto = !boasAberto; $('#cv-ajuda').setAttribute('aria-expanded', boasAberto); desenhaBoas(); };
      desenhaBoas();
      $('#cv-pessoas').onclick = () => { painel = !painel; $('#cv-painel').hidden = !painel; $('#cv-pessoas').setAttribute('aria-expanded', painel); if (painel) desenhaPainel(); };
      $('#cv-ab-c').onclick = () => trocaAba('conversa'); $('#cv-ab-m').onclick = () => trocaAba('materiais');
      const t = $('#cv-t');
      t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#cv-comp').requestSubmit ? $('#cv-comp').requestSubmit() : envia(); } });
      t.addEventListener('input', () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; sugere(); });
      t.addEventListener('keyup', e => { if (e.key !== 'Enter') sugere(); }); t.addEventListener('blur', () => setTimeout(() => { const b = $('#cv-sug'); if (b) b.hidden = true; }, 200));
      $('#cv-plus').onclick = () => { const mn = $('#cv-menu'); mn.hidden = !mn.hidden; $('#cv-plus').setAttribute('aria-expanded', !mn.hidden); };
      root.querySelectorAll('[data-novo]').forEach(b => b.onclick = () => { $('#cv-menu').hidden = true; $('#cv-plus').setAttribute('aria-expanded', 'false'); formAberto = b.dataset.novo; desenhaForm(); });
      desenhaForm();
      $('#cv-comp').onsubmit = e => { e.preventDefault(); envia(); };
      if (painel) desenhaPainel();
      desenhaCita(); desenhaMsgs(true); if (aba === 'materiais') carregaMats();
    }


    // ---------- @menção: lista de pessoas da conversa ao digitar @ ----------
    const semAcento = x => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    function sugere() {
      const t = $('#cv-t'), box = $('#cv-sug'); if (!t || !box || !det) return;
      const m = /(^|\s)@([^\s@]*)$/.exec(t.value.slice(0, t.selectionStart));
      if (!m) { box.hidden = true; return; }
      if (Date.now() - membrosEm > 20000) { membrosEm = Date.now(); recarregaDet().then(() => sugere()); }
      const q = semAcento(m[2]);
      const l = (det.membros || []).filter(x => !x.eu && x.nome && semAcento(x.nome).includes(q)).slice(0, 6);
      if (!l.length) { box.hidden = true; return; }
      box.innerHTML = l.map(x => `<button type="button" role="option" data-men="${esc(x.id)}">${esc(x.nome)}</button>`).join(''); box.hidden = false;
      box.querySelectorAll('[data-men]').forEach(b => b.onmousedown = ev => { ev.preventDefault(); const x = l.find(y => y.id === b.dataset.men); if (!x) return;
        const pos = t.selectionStart, antes = t.value.slice(0, pos).replace(/@[^\s@]*$/, '@' + x.nome + ' ');
        t.value = antes + t.value.slice(pos); mencSel.set(x.id, x.nome); box.hidden = true; t.focus(); t.selectionStart = t.selectionEnd = antes.length; });
    }

    // ---------- enquete e confirmação de presença (formulário acima do campo de escrever) ----------
    function desenhaForm() {
      const el = $('#cv-form-slot'); if (!el) return;
      if (!formAberto) { el.innerHTML = ''; return; }
      const pres = formAberto === 'presenca';
      el.innerHTML = `<form class="tip-box cv-form" id="cv-nf" novalidate><strong>${pres ? 'Confirmar presença' : 'Nova enquete'}</strong>
        <div class="form-row"><label for="cv-nf-p">${pres ? 'Qual é o compromisso? *' : 'Pergunta *'}</label><input id="cv-nf-p" maxlength="200" placeholder="${pres ? 'Ex.: Encontro de 20/12' : 'Ex.: Qual horário é melhor?'}"></div>
        ${pres ? '<div class="form-row"><label for="cv-nf-q">Quando (opcional)</label><input id="cv-nf-q" maxlength="120" placeholder="Ex.: sábado, 9h"></div><p><small>As respostas serão: Presencial, Virtual, Ainda não sei e Não vou.</small></p>'
        : `<div id="cv-nf-ops">${[1, 2].map(i => `<div class="form-row"><label for="cv-nf-o${i}">Opção ${i} *</label><input id="cv-nf-o${i}" class="cv-nf-o" maxlength="80"></div>`).join('')}</div><p><button type="button" class="btn-visit" id="cv-nf-mais">Adicionar opção</button></p>`}
        <p class="form-erro" id="cv-nf-er" role="alert" hidden></p>
        <p class="rc-acoes" style="justify-content:flex-start"><button class="btn-visit" id="cv-nf-ok">Enviar</button><button type="button" class="btn-visit" id="cv-nf-x">Cancelar</button></p></form>`;
      $('#cv-nf-x').onclick = () => { formAberto = null; desenhaForm(); };
      const mais = $('#cv-nf-mais'); if (mais) mais.onclick = () => { const n = root.querySelectorAll('.cv-nf-o').length; if (n >= 6) return; $('#cv-nf-ops').insertAdjacentHTML('beforeend', `<div class="form-row"><label for="cv-nf-o${n + 1}">Opção ${n + 1}</label><input id="cv-nf-o${n + 1}" class="cv-nf-o" maxlength="80"></div>`); if (n + 1 >= 6) mais.hidden = true; };
      $('#cv-nf').onsubmit = async ev => {
        ev.preventDefault(); if (busy) return; const er = $('#cv-nf-er');
        const perg = $('#cv-nf-p').value.trim(), ops = [...root.querySelectorAll('.cv-nf-o')].map(i => i.value.trim()).filter(Boolean);
        if (!perg) { er.textContent = 'Escreva ' + (pres ? 'o compromisso.' : 'a pergunta.'); er.hidden = false; return; }
        if (!pres && ops.length < 2) { er.textContent = 'Escreva pelo menos 2 opções.'; er.hidden = false; return; }
        busy = true; const r = await chama('conv_enquete', { p_id: sel, p_pergunta: perg, p_opcoes: pres ? [] : ops, p_tipo: formAberto, p_quando: pres ? ($('#cv-nf-q').value.trim()) : '' }); busy = false;
        if (!r.ok) { er.textContent = r.erro; er.hidden = false; return; }
        formAberto = null; desenhaForm(); await buscaNovas(true);
      };
      const f = $('#cv-nf-p'); if (f) f.focus();
    }
    async function vota(id, o, jaVotou) { const r = await chama('conv_votar', { p_msg: id, p_opcao: jaVotou ? null : o }); if (r.ok) await buscaNovas(false); else { erro = r.erro; desenhaDir(); } }

    function desenhaCita() {
      const c = $('#cv-cita'); if (!c) return;
      const m = cita && msgs.find(x => x.id === cita);
      c.innerHTML = m ? `<p class="tip-box rc-resp">Respondendo a ${esc(m.nome)}: ${esc(String(m.texto).slice(0, 100))} <button type="button" class="btn-visit" id="cv-x">Cancelar resposta</button></p>` : '';
      const x = $('#cv-x'); if (x) x.onclick = () => { cita = null; desenhaCita(); };
    }


    // texto com as pessoas citadas em destaque (só as que o servidor registrou como citadas)
    function textoHtml(m) {
      let h = esc(m.texto);
      (m.citados || []).map(id => (det && det.membros || []).find(x => x.id === id)).filter(x => x && x.nome).forEach(x => { h = h.split('@' + esc(x.nome)).join('<span class="cv-men">@' + esc(x.nome) + '</span>'); });
      return h;
    }
    // "visto por": só quem escreveu vê
    function vistoHtml(m) {
      const l = m.lidos || [];
      const t = !l.length ? 'Enviada' : 'Visto por ' + (l.length <= 2 ? l.map(n => String(n).split(' ')[0]).join(', ') : l.slice(0, 2).map(n => String(n).split(' ')[0]).join(', ') + ' e mais ' + (l.length - 2));
      return `<span class="rc-visto" title="${esc(l.join(', '))}"> · ${esc(t)}</span>`;
    }
    function enqueteHtml(m) {
      const q = m.enquete, pres = m.tipo === 'presenca', tot = q.total || 0;
      return `<div class="cv-enq"><strong>${pres ? 'Confirmação de presença' : 'Enquete'}</strong><p class="rc-txt">${esc(q.pergunta)}</p>${q.quando ? `<small>${esc(q.quando)}</small>` : ''}
        ${(q.opcoes || []).map((o, i) => `<button type="button" class="cv-op${o.eu ? ' on' : ''}" data-voto="${m.id}" data-o="${i}" data-eu="${o.eu ? 1 : 0}" aria-pressed="${o.eu}" aria-label="${esc(o.t)}: ${o.n} voto(s)${o.eu ? ', seu voto' : ''}"><span class="cv-op-b" style="width:${tot ? Math.round(o.n * 100 / tot) : 0}%"></span><span class="cv-op-t">${esc(o.t)}</span><span class="cv-op-n">${o.n}</span></button>${o.quem && o.quem.length ? `<small class="cv-quem">${esc(o.quem.join(', '))}</small>` : ''}`).join('')}
        <small>${tot} ${tot === 1 ? 'resposta' : 'respostas'}. Toque na opção para votar; toque de novo para tirar o voto.</small></div>`;
    }

    function bolha(m, ant) {
      const d = new Date(m.em), novoDia = !ant || new Date(ant.em).toDateString() !== d.toDateString();
      const dia = novoDia ? `<div class="rc-dia"><span>${esc(diaTxt(m.em))}</span></div>` : '';
      const rs = m.reacoes || {};
      const chips = REACOES.filter(r => rs[r]).map(r => `<button type="button" class="rc-chip${rs[r].eu ? ' on' : ''}" data-re="${m.id}" data-r="${r}" aria-label="Reação ${r}, ${rs[r].n}">${r} ${rs[r].n}</button>`).join('');
      const podeApagar = !m.apagada && (m.eu || (det && det.eu_admin));
      const mais = m.apagada ? '' : `<details class="rc-mais"><summary aria-label="Mais ações" title="Reagir, responder ou apagar"><span aria-hidden="true">⋯</span></summary><span class="rc-acoes">${REACOES.map(r => `<button type="button" class="rc-chip" data-re="${m.id}" data-r="${r}" aria-label="Reagir ${r}">${r}</button>`).join('')}<button type="button" class="btn-visit" data-resp="${m.id}">Responder</button>${podeApagar ? `<button type="button" class="btn-visit" data-ap="${m.id}">Apagar</button>` : ''}</span></details>`;
      return `${dia}<div class="rc-linha${m.eu ? ' rc-eu' : ''}${m.eu_citado ? ' rc-citado' : ''}"><div class="rc-b">
        ${m.eu ? '' : `<strong class="rc-nome">${esc(m.nome || 'Pessoa')}</strong>`}
        ${m.resposta ? `<blockquote class="rc-cit"><small>${esc(m.resposta.nome || '')}: ${esc(m.resposta.texto || 'mensagem apagada')}</small></blockquote>` : ''}
        ${m.apagada ? '<p class="rc-txt"><em>Mensagem apagada.</em></p>' : m.enquete ? enqueteHtml(m) : `<p class="rc-txt">${textoHtml(m)}</p>`}
        <span class="rc-hora">${esc(hora(m.em))}</span>${m.eu && !m.apagada ? vistoHtml(m) : ''}
        ${chips ? `<span class="rc-chips">${chips}</span>` : ''}${mais}</div></div>`;
    }

    function desenhaMsgs(forca) {
      const el = $('#cv-msgs'); if (!el) return;
      const a = JSON.stringify(msgs.map(m => [m.id, m.seq, m.lidos ? m.lidos.length : -1]));
      if (!forca && a === assin) return; assin = a;
      const perto = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
      el.innerHTML = msgs.length ? msgs.map((m, i) => bolha(m, msgs[i - 1])).join('') : '<p class="vazio">Nenhuma mensagem ainda. Comece a conversa.</p>';
      el.querySelectorAll('[data-re]').forEach(b => b.onclick = () => reage(b.dataset.re, b.dataset.r));
      el.querySelectorAll('[data-resp]').forEach(b => b.onclick = () => { cita = b.dataset.resp; desenhaCita(); const t = $('#cv-t'); if (t) t.focus(); });
      el.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => apaga(b.dataset.ap));
      el.querySelectorAll('[data-voto]').forEach(b => b.onclick = () => vota(b.dataset.voto, Number(b.dataset.o), b.dataset.eu === '1'));
      if (forca || perto) el.scrollTop = el.scrollHeight;
    }

// ---------- materiais (links) ----------
    const ICO = { arquivo: 'fa-file-alt', foto: 'fa-image', video: 'fa-video', link: 'fa-link' }, NOMET = { arquivo: 'Arquivo', foto: 'Foto', video: 'Vídeo', link: 'Link' };
    const urlOk = u => /^https?:\/\/\S+$/i.test(String(u || ''));
    function trocaAba(a) {
      aba = a; const c = $('#cv-conv'), m = $('#cv-mat'); if (!c || !m) return;
      c.hidden = a !== 'conversa'; m.hidden = a !== 'materiais';
      $('#cv-ab-c').classList.toggle('active', a === 'conversa'); $('#cv-ab-m').classList.toggle('active', a === 'materiais');
      $('#cv-ab-c').setAttribute('aria-selected', a === 'conversa'); $('#cv-ab-m').setAttribute('aria-selected', a === 'materiais');
      if (a === 'materiais') carregaMats(); else { const el = $('#cv-msgs'); if (el) el.scrollTop = el.scrollHeight; }
    }
    async function carregaMats() { const r = await chama('conv_materiais', { p_id: sel }); if (r.ok) { mats = r.d || []; } else { erro = r.erro; } desenhaMat(); }
    function desenhaMat(msgM) {
      const el = $('#cv-mat'); if (!el || !det) return;
      el.innerHTML = `<div class="tip-box" style="margin:8px 12px">
        ${urlOk(det.pasta_url) ? `<p><strong>Pasta do grupo:</strong> <a href="${esc(det.pasta_url)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-folder-open" aria-hidden="true"></i> Abrir a pasta</a></p>` : '<p>Ainda não há uma pasta fixa para este grupo.</p>'}
        ${det.eu_admin ? `<p class="rc-acoes" style="justify-content:flex-start"><input id="cv-pasta" type="url" value="${esc(det.pasta_url || '')}" placeholder="Link da pasta (Drive, por exemplo)" style="flex:1;min-width:200px" aria-label="Link da pasta do grupo"><button type="button" class="btn-visit" id="cv-pasta-b">Salvar pasta</button></p>` : ''}
        <small>Os arquivos ficam no Drive ou no YouTube; aqui ficam só os links. Quem tiver o link aberto pode repassá-lo: para material reservado, compartilhe a pasta só com os e-mails dos participantes.</small></div>
        <form id="cv-mf" class="form-reserva" style="margin:8px 12px" novalidate><h4>Adicionar material</h4>
          <div class="form-row"><label for="cv-mt">Título *</label><input id="cv-mt" maxlength="120" placeholder="Ex.: Fotos da reunião"></div>
          <div class="form-row"><label for="cv-mp">Tipo *</label><select id="cv-mp"><option value="link">Link</option><option value="arquivo">Arquivo</option><option value="foto">Foto</option><option value="video">Vídeo</option></select></div>
          <div class="form-row"><label for="cv-mu">Endereço (link) *</label><input id="cv-mu" type="url" maxlength="600" placeholder="https://…"></div>
          <div class="form-row"><label for="cv-mn">Nota</label><input id="cv-mn" maxlength="300" placeholder="Opcional"></div>
          <p class="form-erro" id="cv-mer" role="alert"${msgM ? '' : ' hidden'}>${esc(msgM || '')}</p><button class="btn-visit"><i class="fas fa-plus" aria-hidden="true"></i> Adicionar</button></form>
        ${mats.length ? `<ul class="rc-lista" style="margin:0 12px 16px">${mats.map(m => `<li style="display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid #eef1f2"><i class="fas ${ICO[m.tipo] || 'fa-link'}" aria-hidden="true" style="margin-top:4px;color:var(--accent-color)"></i><span style="flex:1;min-width:0"><a href="${urlOk(m.url) ? esc(m.url) : '#'}" target="_blank" rel="noopener noreferrer"><strong>${esc(m.titulo)}</strong></a> <small>(${esc(NOMET[m.tipo] || 'Link')})</small>${m.nota ? `<br><small>${esc(m.nota)}</small>` : ''}<br><small>${esc(m.nome || 'Pessoa')} · ${esc(diaTxt(m.em))}</small></span>${m.pode_apagar ? `<button type="button" class="btn-visit" data-mat-ap="${m.id}">Remover</button>` : ''}</li>`).join('')}</ul>` : '<p class="vazio" style="margin:0 12px 16px">Nenhum material ainda. Adicione o primeiro link acima.</p>'}`;
      const pb = $('#cv-pasta-b'); if (pb) pb.onclick = async () => { const r = await chama('conv_pasta', { p_id: sel, p_url: $('#cv-pasta').value.trim() }); if (r.ok) { det = r.d; desenhaMat(); } else desenhaMat(r.erro); };
      $('#cv-mf').onsubmit = async e => {
        e.preventDefault(); if (busy) return; busy = true;
        const r = await chama('conv_material_add', { p_id: sel, p_titulo: $('#cv-mt').value.trim(), p_tipo: $('#cv-mp').value, p_url: $('#cv-mu').value.trim(), p_nota: $('#cv-mn').value.trim() }); busy = false;
        if (!r.ok) { const er = $('#cv-mer'); er.textContent = r.erro; er.hidden = false; return; }
        await carregaMats();
      };
      el.querySelectorAll('[data-mat-ap]').forEach(b => b.onclick = async () => { if (!confirm('Remover este material da lista? O arquivo original não é apagado.')) return; const r = await chama('conv_material_apagar', { p_material: b.dataset.matAp }); if (r.ok) await carregaMats(); else desenhaMat(r.erro); });
    }


    // ---------- como usar (cartão de boas-vindas; o botão ? reabre quando quiser) ----------
    function desenhaBoas() {
      const el = $('#cv-boas-slot'); if (!el) return;
      if (!boasAberto) { el.innerHTML = ''; return; }
      el.innerHTML = `<div class="tip-box cv-boas" id="cv-boas" role="region" aria-label="Como usar esta conversa"><strong>Como usar esta conversa</strong>
        <ul>
          <li>Escreva na caixa de baixo e toque no avião para enviar.</li>
          <li>Toque no <strong>⋯</strong> de uma mensagem para responder, reagir ou apagar a sua.</li>
          <li>Na aba <strong>Materiais</strong> ficam os links de arquivos, fotos e vídeos do grupo.</li>
          <li>Para ser avisado no celular, volte à lista de conversas e toque em <strong>Ativar avisos neste aparelho</strong>.</li>
          <li>Só quem foi convidado lê esta conversa. Ela não tem a criptografia do WhatsApp: não escreva senhas nem dados sensíveis.</li>
        </ul>
        <p class="rc-acoes" style="justify-content:flex-start"><button type="button" class="btn-visit" id="cv-boas-ok">Entendi</button>
        <a href="${location.origin}/ajuda-area-restrita.html?a=conversas" target="_blank" rel="noopener">Ajuda completa</a></p></div>`;
      $('#cv-boas-ok').onclick = () => { try { localStorage.setItem(CHAVE_BOAS, '1'); } catch (e) { /* ignora */ } boasAberto = false; const b = $('#cv-ajuda'); if (b) b.setAttribute('aria-expanded', 'false'); desenhaBoas(); };
    }

    // ---------- convite e pessoas ----------
    function desenhaPainel() {
      const p = $('#cv-painel'); if (!p || !det) return;
      const admin = det.eu_admin, url = det.codigo ? linkConvite(det.codigo) : '';
      p.innerHTML = `<div class="tip-box" style="margin:8px 12px">
        ${admin ? `<h4 style="margin-top:0">Link de convite</h4>
          <p>${det.convite_ativo ? 'Quem abrir este link entra por cadastro e login. A conta precisa ser <strong>aprovada</strong> em Gestão de Responsáveis; depois disso a pessoa já cai nesta conversa.' : '<strong>O convite está desativado.</strong> Ninguém entra por link até você reativar.'}</p>
          <p><input id="cv-link" readonly value="${esc(url)}" style="width:100%" aria-label="Link de convite"></p>
          <p class="rc-acoes" style="justify-content:flex-start"><button type="button" class="btn-visit" id="cv-copia"><i class="fas fa-copy" aria-hidden="true"></i> Copiar convite com instruções</button>
          <button type="button" class="btn-visit" id="cv-ativo">${det.convite_ativo ? 'Desativar convite' : 'Reativar convite'}</button>
          <button type="button" class="btn-visit" id="cv-renova">Gerar novo link (o antigo deixa de valer)</button></p>
          <small id="cv-copia-ok" role="status"></small>
          <h4>Adicionar quem já tem conta</h4>
          <p class="rc-acoes" style="justify-content:flex-start"><input id="cv-email" type="email" placeholder="e-mail da pessoa" style="flex:1;min-width:200px" aria-label="E-mail da pessoa"><button type="button" class="btn-visit" id="cv-add">Adicionar</button></p>` : ''}
        <h4>Pessoas (${det.membros.length})</h4>
        <ul class="rc-lista">${det.membros.map(m => `<li style="display:flex;align-items:center;gap:8px;padding:4px 0"><span class="rc-av" style="width:30px;height:30px;font-size:.75rem" aria-hidden="true">${esc(iniciais(m.nome))}</span><span style="flex:1">${esc(m.nome || 'Pessoa')}${m.papel === 'admin' ? ' <small>(administra)</small>' : ''}${m.eu ? ' <small>(você)</small>' : ''}</span>${(admin && !m.eu) || m.eu ? `<button type="button" class="btn-visit" data-sai="${m.id}">${m.eu ? 'Sair da conversa' : 'Remover'}</button>` : ''}</li>`).join('')}</ul></div>`;
      const ok = $('#cv-copia-ok');
      const cp = $('#cv-copia'); if (cp) cp.onclick = async () => {
        const txt = `Convite para a conversa "${det.nome}" no ZAP do CONecta Retiro (Parque de Estudo e Reflexão Retiro).\n\nComo entrar:\n1. Toque no link abaixo.\n2. Crie a sua conta (ou entre, se já tem) e confirme o e-mail que chegar.\n3. Aguarde o administrador aprovar o cadastro. Depois de aprovado, abra o link de novo: a conversa abre sozinha.\n4. No celular, instale o app (Android: Chrome > Instalar app; iPhone: Safari > Compartilhar > Adicionar à Tela de Início) e, no ZAP, ative os avisos.\n\nLink: ${url}\n\nA conversa é privada, mas não tem a criptografia do WhatsApp. Dúvidas: Central de Ajuda, artigo "ZAP".`;
        try { await navigator.clipboard.writeText(txt); ok.textContent = 'Convite copiado.'; } catch (e) { const l = $('#cv-link'); l.select(); ok.textContent = 'Copie o link do campo acima (Ctrl+C).'; }
      };
      const at = $('#cv-ativo'); if (at) at.onclick = async () => { const r = await chama('conv_convite', { p_id: sel, p_ativo: !det.convite_ativo }); if (r.ok) { det = r.d; desenhaPainel(); } else ok.textContent = r.erro; };
      const rn = $('#cv-renova'); if (rn) rn.onclick = async () => { if (!confirm('O link antigo deixará de valer. Gerar um novo?')) return; const r = await chama('conv_convite', { p_id: sel, p_renovar: true }); if (r.ok) { det = r.d; desenhaPainel(); ok.textContent = 'Novo link gerado.'; } else ok.textContent = r.erro; };
      const ad = $('#cv-add'); if (ad) ad.onclick = async () => { const r = await chama('conv_adicionar', { p_id: sel, p_email: $('#cv-email').value }); if (r.ok) { det = r.d; desenhaDir(); } else { ok.textContent = r.erro; } };
      p.querySelectorAll('[data-sai]').forEach(b => b.onclick = async () => {
        const euMesmo = b.textContent.startsWith('Sair'); if (!confirm(euMesmo ? 'Sair desta conversa?' : 'Remover esta pessoa da conversa?')) return;
        const r = await chama('conv_remover', { p_id: sel, p_user: b.dataset.sai });
        if (!r.ok) { ok.textContent = r.erro; return; }
        if (euMesmo) { sel = null; det = null; stop(); aviso = 'Você saiu da conversa.'; await carregaLista(); desenhaDir(); marca(); } else { await recarregaDet(); desenhaDir(); }
      });
    }

    // ---------- ações ----------
    async function envia() {
      if (busy || !sel) return; const t = $('#cv-t'), er = $('#cv-er'); const texto = t.value.trim(); if (!texto) return;
      const cit = [...mencSel].filter(([id, nome]) => texto.includes('@' + nome)).map(([id]) => id);
      busy = true; const r = await chama('conv_enviar', { p_id: sel, p_texto: texto, p_resposta: cita || null, p_mencoes: cit }); busy = false;
      if (!r.ok) { er.textContent = r.erro; er.hidden = false; return; }
      er.hidden = true; t.value = ''; t.style.height = 'auto'; cita = null; mencSel.clear(); desenhaCita(); await buscaNovas(true);
    }
    async function reage(id, emoji) { const r = await chama('conv_reagir', { p_msg: id, p_emoji: emoji }); if (r.ok) await buscaNovas(false); else { erro = r.erro; } }
    async function apaga(id) { if (!confirm('Apagar esta mensagem para todos?')) return; const r = await chama('conv_apagar', { p_msg: id }); if (r.ok) await buscaNovas(false); else { erro = r.erro; } }

    async function carregaLista() { const r = await chama('conv_listar'); if (r.ok) { lista = r.d || []; desenhaLista(); } return r; }
    async function recarregaDet() { const r = await chama('conv_detalhes', { p_id: sel }); if (r.ok) det = r.d; return r; }

    async function buscaNovas(forca) {
      if (!sel) return; const id = sel;
      const r = await chama('conv_mensagens', { p_id: id, p_apos: Math.max(0, ate - 30), p_limite: ate ? 500 : 200 });
      if (!r.ok || id !== sel) return;
      const mapa = new Map(msgs.map(m => [m.id, m])); (r.d.mensagens || []).forEach(m => mapa.set(m.id, m));
      msgs = [...mapa.values()].sort((a, b) => a.seq - b.seq); ate = Math.max(ate, r.d.ate || 0);
      desenhaMsgs(!!forca);
      const c = lista.find(x => x.id === id); if (c && c.nao_lidas) { c.nao_lidas = 0; desenhaLista(); }
    }

    function stop() { if (tick) { clearInterval(tick); tick = null; } }
    async function abre(id, jaAviso) {
      sel = id; criando = false; det = null; msgs = []; mats = []; aba = 'conversa'; ate = 0; cita = null; painel = false; assin = ''; if (!jaAviso) { aviso = ''; } erro = '';
      stop(); const r = await recarregaDet();
      if (!r.ok) { erro = r.erro; sel = null; desenhaDir(); desenhaLista(); marca(); return; }
      desenhaLista(); desenhaDir(); marca(); ajustaAltura(true); await buscaNovas(true);
      tick = setInterval(() => { if (!root.isConnected) { stop(); clearInterval(tickLista); solta(); return; } if (!document.hidden) buscaNovas(false); }, POLL_MSG);
    }

    // ---------- convite pelo link ----------
    async function usaConvite() {
      let c = ''; try { c = (window.PR_LINK && window.PR_LINK.param('convite')) || ''; } catch (e) { /* ignora */ }
      if (!c) c = lerConviteGuardado();
      if (!c) return null;
      if (!codigoValido(c)) { guardaConvite(''); erro = 'Este link de convite não é válido.'; return null; }
      const r = await chama('conv_entrar', { p_codigo: c.toLowerCase() });
      guardaConvite('');
      try { if (/convite=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#t=conversas'); } catch (e) { /* ignora */ }
      if (!r.ok) { erro = r.erro; return null; }
      aviso = r.d.entrou_agora ? `Você entrou na conversa "${r.d.nome}".` : `Você já participa da conversa "${r.d.nome}".`;
      return r.d.id;
    }

    // ---------- início ----------
    (async () => {
      desenhaLista(); desenhaDir(); marca(); pushAtualiza();
      const entrou = await usaConvite();
      await carregaLista();
      if (entrou) await abre(entrou, true);
      else if (lista.length === 1 && !erro) await abre(lista[0].id);
      else desenhaDir();
      tickLista = setInterval(() => { if (!root.isConnected) { clearInterval(tickLista); stop(); solta(); return; } if (!document.hidden) carregaLista(); }, POLL_LISTA);
    })();
  }
};
})();
