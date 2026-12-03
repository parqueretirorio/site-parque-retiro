// Função de servidor do Supabase: liga o Google Drive do Parque à plataforma CONecta Retiro.
//   - ÁLBUM (público): lista as fotos da pasta "Álbum Parque Retiro / Publicadas" para a página Fotos do site;
//   - ATAS (02/12/2026, só leitura): lista e baixa os arquivos da pasta "Atas Reuniões PR Provisória" para a aba Atas (qualquer pessoa aprovada; a subpasta restrita só para administrador);
//   - CAMPANHAS (equipe): cada projeto/campanha da Comunicação tem uma pasta com o nome dela dentro de "Campanhas";
//     a área restrita lista, mostra (miniatura/visualização), envia e apaga (vai para a lixeira do Drive) arquivos dessa pasta.
// Fala com um Google Apps Script que roda na conta parqueretirorio@gmail.com (sem Google Cloud) — ver supabase/apps-script/drive-parque.gs.
// As pastas de campanha ficam PRIVADAS; só a pasta do álbum é aberta ao público.
//
// Quem pode usar as ações da equipe: pessoa logada e aprovada, Administrador ou Responsável pela Comunicação.
// A ação "album" é pública (só devolve a lista de fotos já publicadas).
//
// Instalação pelo painel (Edge Functions › Deploy a new function › Via editor):
//   nome: drive   ·   desligar "Verify JWT" (a conferência do login é feita aqui dentro)
// Segredos (Edge Functions › Secrets): APPS_SCRIPT_URL (endereço /exec do script) e APPS_SCRIPT_TOKEN (o mesmo TOKEN do script).

const ORIGENS = ['https://parqueretirorio.github.io', 'https://parqueretiro.org.br', 'https://www.parqueretiro.org.br'];

function cors(req: Request): Record<string, string> {
  const o = req.headers.get('origin') || '';
  const ok = ORIGENS.includes(o) || /^https:\/\/[a-z0-9-]+\.netlify\.app$/.test(o);
  return {
    'Access-Control-Allow-Origin': ok ? o : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, accept, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}
const resp = (req: Request, status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

// Quem está chamando: Administrador ou pessoa com uma das funções informadas (aprovada).
async function quemPode(req: Request, funcoes: string[] = ['comunicacao']): Promise<string | null> {
  const url = Deno.env.get('SUPABASE_URL') || '';
  const apikey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!url || !apikey || !token) return null;
  const u = await fetch(url + '/auth/v1/user', { headers: { apikey, Authorization: 'Bearer ' + token } });
  if (!u.ok) return null;
  const user = await u.json();
  const p = await fetch(url + '/rest/v1/perfis?select=nivel,status,funcoes&id=eq.' + encodeURIComponent(user.id),
    { headers: { apikey, Authorization: 'Bearer ' + token, Accept: 'application/json' } });
  if (!p.ok) return null;
  const [perfil] = await p.json();
  if (!perfil || perfil.status !== 'aprovado') return null;
  if (perfil.nivel === 'administrador' || (perfil.funcoes || []).some((f: string) => funcoes.includes(f))) return String(user.email || '');
  return null;
}

// Pessoa logada e aprovada (qualquer nível): quem pode LER as atas, como a coleção "docs" do banco. Devolve e-mail e se é administrador.
async function leitorAprovado(req: Request): Promise<{ email: string; admin: boolean } | null> {
  const url = Deno.env.get('SUPABASE_URL') || '';
  const apikey = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!url || !apikey || !token) return null;
  const u = await fetch(url + '/auth/v1/user', { headers: { apikey, Authorization: 'Bearer ' + token } });
  if (!u.ok) return null;
  const user = await u.json();
  const p = await fetch(url + '/rest/v1/perfis?select=nivel,status&id=eq.' + encodeURIComponent(user.id), { headers: { apikey, Authorization: 'Bearer ' + token, Accept: 'application/json' } });
  if (!p.ok) return null;
  const [perfil] = await p.json();
  if (!perfil || perfil.status !== 'aprovado') return null;
  return { email: String(user.email || ''), admin: perfil.nivel === 'administrador' };
}

// ---------- Ponte para o Google Apps Script (roda na conta do Parque) ----------
async function apps(corpo: Record<string, unknown>): Promise<{ status: number; corpo: any }> {
  const url = (Deno.env.get('APPS_SCRIPT_URL') || '').trim(), token = (Deno.env.get('APPS_SCRIPT_TOKEN') || '').trim();
  if (!url || !token) return { status: 502, corpo: { erro: 'Faltam os segredos APPS_SCRIPT_URL e APPS_SCRIPT_TOKEN.' } };
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...corpo, token }), redirect: 'follow' });
  let j: any = null; try { j = await r.json(); } catch (_) { /* vazio */ }
  if (!j) return { status: 502, corpo: { erro: 'O Apps Script não respondeu como esperado (confira a implantação e o endereço /exec).' } };
  if (!j.ok) return { status: /grande demais/.test(j.erro || '') ? 413 : 502, corpo: { erro: j.erro || 'Erro no Drive.' } };
  return { status: 200, corpo: j };
}
const LIMITE_ENVIO_B64 = Math.ceil(8 * 1024 * 1024 * 4 / 3);

let cacheAlbum = { ate: 0, dados: [] as any[] };

// Limite simples por endereço (envio público de fotos): no máximo 60 fotos por 10 minutos por visitante.
const envios = new Map<string, { n: number; ate: number }>();
function limite(req: Request): boolean {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x', agora = Date.now();
  const e = envios.get(ip);
  if (!e || e.ate < agora) { envios.set(ip, { n: 1, ate: agora + 600000 }); if (envios.size > 5000) envios.clear(); return true; }
  e.n++; return e.n <= 60;
}
const LIMITE_FOTO_B64 = Math.ceil(3 * 1024 * 1024 * 4 / 3);

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== 'POST') return resp(req, 405, { erro: 'Método não permitido.' });
  let c: any = {}; try { c = await req.json(); } catch (_) { return resp(req, 400, { erro: 'Pedido inválido.' }); }
  const acao = String(c.acao || '');
  try {
    if (acao === 'album') { // pública: só devolve a lista de fotos já publicadas
      if (Date.now() < cacheAlbum.ate) return resp(req, 200, { ok: true, fotos: cacheAlbum.dados });
      const r = await apps({ acao: 'album' });
      if (r.status !== 200) return resp(req, r.status, r.corpo);
      cacheAlbum = { ate: Date.now() + 60000, dados: r.corpo.fotos || [] };
      return resp(req, 200, { ok: true, fotos: cacheAlbum.dados });
    }
    if (acao === 'foto_abertos') { const r = await apps({ acao }); return resp(req, r.status, r.corpo); } // pública: eventos com envio de fotos aberto
    if (acao === 'foto_info' || acao === 'foto_enviar') { // públicas: só funcionam com o código secreto do link de envio do evento
      const codigo = String(c.codigo || '');
      if (!/^[A-Za-z0-9]{10,40}$/.test(codigo)) return resp(req, 400, { erro: 'Link inválido.' });
      if (acao === 'foto_info') { const r = await apps({ acao, codigo }); return resp(req, r.status, r.corpo); }
      if (!limite(req)) return resp(req, 429, { erro: 'Muitos envios em pouco tempo. Aguarde alguns minutos.' });
      const a = c.arquivo || {};
      if (!/^image\/(jpeg|png|webp)$/.test(String(a.tipo || ''))) return resp(req, 400, { erro: 'Formato não aceito. Envie JPG, PNG ou WebP.' });
      if (String(a.base64 || '').length > LIMITE_FOTO_B64) return resp(req, 413, { erro: 'Foto grande demais (limite de 3 MB).' });
      const r = await apps({ acao, codigo, autor: String(c.autor || '').slice(0, 40), arquivo: { nome: String(a.nome || 'foto.jpg').slice(0, 80), tipo: a.tipo, base64: a.base64 } });
      return resp(req, r.status, r.corpo);
    }
    if (acao === 'ev_pasta' || acao === 'ev_ativar') { // equipe: cria/consulta a pasta do evento e abre/encerra o envio
      if (!await quemPode(req, ['album', 'comunicacao'])) return resp(req, 403, { erro: 'Sem permissão.' });
      const r = await apps({ acao, evId: String(c.evId || '').slice(0, 60), nome: String(c.nome || '').slice(0, 100), ativo: !!c.ativo, dt: String(c.dt || '').slice(0, 10), pub: c.pub === undefined || c.pub === null ? null : !!c.pub });
      return resp(req, r.status, r.corpo);
    }
    if (acao === 'atas_listar' || acao === 'atas_ver') { // atas de reunião (só leitura): pessoa aprovada; o que é restrito só para administrador
      const lei = await leitorAprovado(req);
      if (!lei) return resp(req, 403, { erro: 'Sem permissão. Entre com sua conta aprovada.' });
      if (acao === 'atas_listar') { const r = await apps({ acao, admin: lei.admin }); return resp(req, r.status, r.corpo); }
      const id = String(c.id || '').replace(/[^A-Za-z0-9_-]/g, '');
      if (!id) return resp(req, 400, { erro: 'Arquivo não informado.' });
      const r = await apps({ acao, id, admin: lei.admin }); return resp(req, r.status, r.corpo);
    }
    if (acao.startsWith('cur_')) { // curadoria das fotos (Álbum): Administrador, Responsável pelo Álbum ou pela Comunicação
      const quem = await quemPode(req, ['album', 'comunicacao']);
      if (!quem) return resp(req, 403, { erro: 'Sem permissão. Entre com a conta de Administrador ou Responsável pelo Álbum.' });
      if (!['cur_eventos', 'cur_fotos', 'cur_miniaturas', 'cur_mover'].includes(acao)) return resp(req, 400, { erro: 'Ação desconhecida.' });
      const ids = Array.isArray(c.ids) ? c.ids.map((x: unknown) => String(x).replace(/[^A-Za-z0-9_-]/g, '')).filter(Boolean) : [];
      const r = await apps({ acao, onde: c.onde === 'publicadas' ? 'publicadas' : 'fotos', evento: String(c.evento || '').slice(0, 100), de: c.de, n: c.n, ids, para: c.para === 'publicadas' ? 'publicadas' : 'fotos', quem });
      if (acao === 'cur_mover') cacheAlbum = { ate: 0, dados: [] }; // a página Fotos passa a mostrar a mudança já na próxima visita
      return resp(req, r.status, r.corpo);
    }
    const email = await quemPode(req);
    if (!email) return resp(req, 403, { erro: 'Sem permissão. Entre com a conta de Administrador ou Responsável pela Comunicação.' });
    if (!['status', 'listar', 'enviar', 'ver', 'apagar'].includes(acao)) return resp(req, 400, { erro: 'Ação desconhecida.' });
    if (acao === 'enviar' && String(c.arquivo && c.arquivo.base64 || '').length > LIMITE_ENVIO_B64) return resp(req, 413, { erro: 'Arquivo grande demais para enviar por aqui (limite de 8 MB). Coloque direto no Drive.' });
    const r = await apps({ acao, projetoId: c.projetoId, nome: c.nome, id: c.id, miniatura: !!c.miniatura, arquivo: c.arquivo });
    return resp(req, r.status, r.status === 200 ? r.corpo : r.corpo);
  } catch (e) {
    return resp(req, 502, { erro: String((e as Error).message || e).slice(0, 300) });
  }
});
