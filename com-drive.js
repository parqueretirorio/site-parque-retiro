// Arquivos da campanha no Google Drive, DENTRO da área restrita (Comunicação > "Arquivos do Drive").
// Cada projeto/campanha tem uma pasta com o nome dela dentro de "Campanhas" no Drive. Aqui a equipe lista, vê,
// envia, baixa e apaga arquivos sem abrir o Drive. Tudo passa pela função de servidor "drive" (supabase/functions/drive).
// Só funciona depois que PR_CONFIG_DADOS.drive.ativo for true (ligado após criar a conta de serviço e os segredos).
(function () {
const MAX = 8 * 1024 * 1024;
const kb = n => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const cfg = () => (window.PR_CONFIG_DADOS && window.PR_CONFIG_DADOS.drive) || {};
const chama = (corpo) => window.PR_SUPABASE ? window.PR_SUPABASE.funcao('drive', corpo) : Promise.resolve({ status: 0, corpo: { erro: 'Sem conexão com o servidor.' } });
const lerBase64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });
const icone = t => /^image\//.test(t) ? 'fa-file-image' : /^video\//.test(t) ? 'fa-file-video' : /pdf/.test(t) ? 'fa-file-pdf' : /folder/.test(t) ? 'fa-folder' : /audio/.test(t) ? 'fa-file-audio' : 'fa-file-alt';

function abrir(el, ctx) {
  const { esc, projs } = ctx;
  let projId = '', msg = '', ocupado = false, dados = null;
  const lista = () => projs().filter(p => p.ativa !== false);
  const proj = () => lista().find(p => p.id === projId);
  const base = () => ({ projetoId: projId, nome: (proj() || {}).nome || '' });

  async function carregar() {
    if (!proj()) { dados = null; return desenhar(); }
    ocupado = true; msg = ''; desenhar();
    const r = await chama({ acao: 'listar', ...base() });
    ocupado = false;
    if (r.status === 200 && r.corpo && r.corpo.ok) dados = r.corpo; else { dados = null; msg = (r.corpo && r.corpo.erro) || 'Não foi possível consultar o Drive agora.'; }
    desenhar(); miniaturas();
  }
  async function miniaturas() {
    for (const a of (dados && dados.arquivos) || []) {
      if (!/^(image|video)\//.test(a.tipo) && !/pdf/.test(a.tipo)) continue;
      const alvo = el.querySelector('[data-mini="' + a.id + '"]'); if (!alvo) continue;
      const r = await chama({ acao: 'ver', ...base(), id: a.id, miniatura: true });
      if (r.status === 200 && r.corpo && r.corpo.base64) alvo.innerHTML = '<img alt="" src="data:' + esc(r.corpo.tipo) + ';base64,' + r.corpo.base64 + '">';
    }
  }
  function desenhar() {
    if (!cfg().ativo) { el.innerHTML = '<div class="aviso-pend"><p><strong>Arquivos do Drive ainda não estão ligados.</strong> Depois que o Google Drive for conectado à plataforma (conta de serviço e segredos no Supabase), as pastas das campanhas aparecerão aqui.</p></div>'; return; }
    const ps = lista();
    el.innerHTML = `<p class="ajuda-txt">Cada campanha tem uma pasta com o nome dela no Drive do Parque. Escolha a campanha para ver, enviar, baixar ou apagar arquivos (textos, fotos e vídeos) sem sair do CONecta Retiro.</p>
    <div class="form-row"><label for="dv-proj">Campanha ou projeto</label><select id="dv-proj"><option value="">Escolha…</option>${ps.map(p => `<option value="${esc(p.id)}"${p.id === projId ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></div>
    ${msg ? `<p class="form-erro" role="alert">${esc(msg)}</p>` : ''}
    ${ocupado ? '<p class="vazio">Consultando o Drive…</p>' : ''}
    ${dados && !ocupado ? `<div class="no-print" style="margin:10px 0"><label class="btn-visit" style="cursor:pointer"><i class="fas fa-upload"></i> Enviar arquivo<input id="dv-up" type="file" multiple hidden></label>
      <a class="btn-visit" href="${esc(dados.pasta.link)}" target="_blank" rel="noopener"><i class="fab fa-google-drive"></i> Abrir pasta no Drive</a>
      <small>Até 8 MB por arquivo aqui; vídeos grandes podem ser colocados direto na pasta do Drive e aparecerão nesta lista.</small></div>
      ${dados.arquivos.length ? `<div class="dv-grade">${dados.arquivos.map(a => `<div class="dv-item"><div class="dv-mini" data-mini="${esc(a.id)}"><i class="fas ${icone(a.tipo)}"></i></div>
        <div class="dv-nome" title="${esc(a.nome)}">${esc(a.nome)}</div><small>${a.pasta ? 'pasta' : kb(a.tamanho)}</small>
        <div class="dv-acoes">${a.pasta ? '' : `<button type="button" class="btn-mini" data-baixar="${esc(a.id)}"><i class="fas fa-download"></i> Baixar</button>`}<a class="btn-mini" href="${esc(a.link || '#')}" target="_blank" rel="noopener">Drive</a><button type="button" class="btn-mini" data-apagar="${esc(a.id)}" aria-label="Apagar ${esc(a.nome)}"><i class="fas fa-trash"></i></button></div></div>`).join('')}</div>` : '<p class="vazio">Esta pasta ainda não tem arquivos.</p>'}` : ''}`;
    const s = el.querySelector('#dv-proj'); if (s) s.onchange = () => { projId = s.value; dados = null; carregar(); };
    const up = el.querySelector('#dv-up'); if (up) up.onchange = async () => {
      for (const f of up.files) {
        if (f.size > MAX) { msg = '"' + f.name + '" passa de 8 MB: coloque direto na pasta do Drive.'; continue; }
        ocupado = true; desenhar();
        const r = await chama({ acao: 'enviar', ...base(), arquivo: { nome: f.name, tipo: f.type, base64: await lerBase64(f) } });
        if (!(r.status === 200 && r.corpo && r.corpo.ok)) msg = (r.corpo && r.corpo.erro) || 'Não foi possível enviar "' + f.name + '".';
      }
      carregar();
    };
    el.querySelectorAll('[data-baixar]').forEach(b => b.onclick = async () => {
      const r = await chama({ acao: 'ver', ...base(), id: b.dataset.baixar });
      if (r.status === 200 && r.corpo && r.corpo.base64) {
        const bin = atob(r.corpo.base64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: r.corpo.tipo })); a.download = r.corpo.nome; document.body.appendChild(a); a.click(); a.remove();
      } else { msg = (r.corpo && r.corpo.erro) || 'Não foi possível baixar.'; desenhar(); }
    });
    el.querySelectorAll('[data-apagar]').forEach(b => b.onclick = async () => {
      if (!confirm('Apagar este arquivo? Ele vai para a lixeira do Drive (dá para recuperar por 30 dias).')) return;
      const r = await chama({ acao: 'apagar', ...base(), id: b.dataset.apagar });
      if (!(r.status === 200 && r.corpo && r.corpo.ok)) msg = (r.corpo && r.corpo.erro) || 'Não foi possível apagar.';
      carregar();
    });
  }
  desenhar();
}
window.PR_COM_DRIVE = { abrir };
})();
