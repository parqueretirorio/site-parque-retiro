// Função de servidor do Supabase: avisa no celular (Web Push) quando chega mensagem nova no ZAP.
// Instalação: nome `push-conversas`, com "Verify JWT" DESLIGADO (quem chama é o gatilho do banco, migração 0034).
// Segurança:
//  - só avisa por `mensagem_id` existente e ainda não avisada (a marca `avisado_em` é gravada antes de enviar: no máximo 1 aviso por mensagem);
//  - o aviso NUNCA leva o texto da mensagem: só o nome da conversa e "Nova mensagem" (ou "Você foi citado", "Nova enquete", "Confirmação de presença");
//  - quem escreveu não é avisado; só os membros da conversa são;
//  - as chaves VAPID são criadas aqui, no primeiro uso, e ficam na tabela `push_config` (sem acesso do navegador).
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const b64u = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const json = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

async function chaves(): Promise<{ publica: string; privada: string }> {
  const le = () => sb.from('push_config').select('publica,privada').eq('id', 1).maybeSingle();
  const a = await le();
  if (a.data) return a.data;
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publica = b64u(await crypto.subtle.exportKey('raw', par.publicKey));
  const privada = (await crypto.subtle.exportKey('jwk', par.privateKey)).d!;
  await sb.from('push_config').upsert({ id: 1, publica, privada }, { onConflict: 'id', ignoreDuplicates: true });
  const b = await le();
  if (!b.data) throw new Error('chaves não gravadas');
  return b.data;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { erro: 'use POST' });
  let corpo: any = {};
  try { corpo = await req.json(); } catch { /* corpo vazio */ }
  try {
    const k = await chaves();
    if (corpo.init) return json(200, { ok: true, chaves: 'prontas' });
    const id = String(corpo.mensagem_id || '');
    if (!UUID.test(id)) return json(400, { erro: 'mensagem inválida' });

    // reserva a mensagem: só quem a reservar envia (evita aviso repetido)
    const rv = await sb.from('conversa_mensagens').update({ avisado_em: new Date().toISOString() })
      .eq('id', id).is('avisado_em', null).is('excluido_em', null).select('conversa_id,autor,tipo,mencoes').maybeSingle();
    if (!rv.data) return json(200, { ok: true, enviados: 0, motivo: 'já avisada ou inexistente' });
    const { conversa_id, autor, tipo, mencoes } = rv.data as { conversa_id: string; autor: string; tipo: string; mencoes: string[] };
    const citados = new Set<string>(mencoes || []);

    const cv = await sb.from('conversas').select('nome').eq('id', conversa_id).maybeSingle();
    const mem = await sb.from('conversa_membros').select('user_id').eq('conversa_id', conversa_id).neq('user_id', autor);
    const ids = (mem.data || []).map((m: any) => m.user_id);
    if (!ids.length) return json(200, { ok: true, enviados: 0, motivo: 'sem outros membros' });
    const sub = await sb.from('push_inscricoes').select('id,user_id,endpoint,p256dh,auth').in('user_id', ids).limit(200);
    const alvos = sub.data || [];

    webpush.setVapidDetails('mailto:parqueretirorio@gmail.com', k.publica, k.privada);
    // o aviso nunca leva o conteúdo: só o tipo (citado, enquete, presença ou mensagem)
    const rotulo = (uid: string) => citados.has(uid) ? 'Você foi citado' : tipo === 'enquete' ? 'Nova enquete' : tipo === 'presenca' ? 'Confirmação de presença' : 'Nova mensagem';
    const cargaDe = (uid: string) => JSON.stringify({ titulo: (cv.data?.nome as string) || 'ZAP', texto: rotulo(uid), tag: 'conv-' + conversa_id, conversa: conversa_id });
    let enviados = 0, removidos = 0, falhas = 0;
    await Promise.all(alvos.map(async (s: any) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, cargaDe(s.user_id), { TTL: 86400, urgency: 'normal' });
        enviados++;
      } catch (e: any) {
        if (e && (e.statusCode === 404 || e.statusCode === 410)) { await sb.from('push_inscricoes').delete().eq('id', s.id); removidos++; }
        else { falhas++; console.error('push falhou', e && e.statusCode, String(e && e.body || e && e.message || e).slice(0, 120)); }
      }
    }));
    return json(200, { ok: true, enviados, removidos, falhas });
  } catch (e: any) {
    console.error('push-conversas', String(e && e.message || e));
    return json(500, { erro: 'falha ao avisar' });
  }
});
