'use strict';
/* Acesso aos dados com a identidade da própria pessoa, sem chave de administrador.
   O servidor guarda (cifrado, dentro do token) o refresh token do login dela no Firebase. A cada uso troca por um
   ID token no Google e lê o Firestore pela API REST com esse ID token. Assim as regras do Firestore continuam valendo:
   só o dono lê, só com e-mail confirmado, e o servidor nunca consegue ler a conta de outra pessoa. */
const CFG = require('./config');
const {sha} = require('./crypto');

class AuthError extends Error { constructor(code, msg){ super(msg || code); this.code = code; } }
class UpstreamError extends Error {}

const FB = CFG.firebase;
/* tipos lidos: tudo menos fotos, foto do perfil e mídia, que são pesados e não interessam para análise */
const TYPES = ['profile', 'prefs', 'routine', 'exercise', 'measurement', 'session'];
const ALLOWED_PROVIDERS = ['password', 'google.com'];

async function call(url, opt, referer, ms = 9000){
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    /* a chave de API pode estar restrita por referenciador HTTP; o servidor se apresenta com o endereço do site */
    return await fetch(url, {...opt, signal: ac.signal, headers: {...opt.headers, Referer: referer + '/'}});
  } catch (e) {
    throw new UpstreamError('Sem resposta do Firebase: ' + (e.name === 'AbortError' ? 'tempo esgotado' : e.message));
  } finally { clearTimeout(t); }
}

function jwtPayload(t){
  try { return JSON.parse(Buffer.from(String(t).split('.')[1], 'base64url').toString('utf8')); } catch (e) { return {}; }
}

/* cache curto em memória (vale enquanto a instância da função estiver aquecida) */
const ID = new Map(), RECS = new Map();
const trim = m => { if (m.size > 500) m.delete(m.keys().next().value); };

/* refresh token do Firebase → sessão {idToken, uid, email, verified, provider, name} */
async function session(frt, referer){
  const k = sha(frt); const c = ID.get(k);
  if (c && c.exp > Date.now() + 60000) return c;
  const r = await call(`${FB.securetokenUrl}?key=${encodeURIComponent(FB.apiKey)}`, {
    method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({grant_type: 'refresh_token', refresh_token: frt}).toString()
  }, referer);
  const j = await r.json().catch(() => ({}));
  if (!r.ok){
    const m = (j.error && j.error.message) || '';
    if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_GRANT_TYPE|MISSING_REFRESH_TOKEN/.test(m)) throw new AuthError('login_revoked', 'O login no MalhAí não vale mais (' + (m || r.status) + ').');
    throw new UpstreamError('Firebase respondeu ' + r.status + (m ? ': ' + m : ''));
  }
  const p = jwtPayload(j.id_token);
  const o = {idToken: j.id_token, uid: j.user_id || p.user_id || p.sub, email: p.email || null, verified: p.email_verified === true,
    provider: (p.firebase && p.firebase.sign_in_provider) || null, name: p.name || null, key: k, exp: Date.now() + (+j.expires_in || 3600) * 1000};
  if (!o.uid) throw new UpstreamError('Resposta do Firebase sem usuário.');
  ID.set(k, o); trim(ID);
  return o;
}

/* a conta precisa ser como as que o app aceita: e-mail confirmado, login por e-mail ou Google */
function eligible(s){
  if (!ALLOWED_PROVIDERS.includes(s.provider)) return 'Use uma conta do MalhAí com e-mail ou Google.';
  if (!s.verified || !s.email) return 'Confirme seu e-mail no app do MalhAí antes de conectar.';
  return null;
}

/* valores tipados da API REST do Firestore → JSON comum */
function val(v){
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return fields(v.mapValue.fields);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
  if ('referenceValue' in v) return v.referenceValue;
  if ('geoPointValue' in v) return v.geoPointValue;
  if ('bytesValue' in v) return null;
  return null;
}
function fields(f){ const o = {}; for (const [k, v] of Object.entries(f || {})) o[k] = val(v); return o; }

/* registros da pessoa (sem os apagados), com cache de 20 s para várias ferramentas na mesma conversa */
async function records(s, referer){
  const c = RECS.get(s.uid);
  if (c && c.at > Date.now() - 20000) return c.list;
  const url = `${FB.firestoreUrl}/v1/projects/${encodeURIComponent(FB.projectId)}/databases/(default)/documents/users/${encodeURIComponent(s.uid)}:runQuery`;
  const q = {structuredQuery: {from: [{collectionId: 'records'}], where: {fieldFilter: {field: {fieldPath: 'type'}, op: 'IN', value: {arrayValue: {values: TYPES.map(t => ({stringValue: t}))}}}}}};
  const r = await call(url, {method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + s.idToken}, body: JSON.stringify(q)}, referer, 15000);
  const j = await r.json().catch(() => null);
  if (r.status === 401) { ID.delete(s.key); throw new AuthError('login_revoked', 'O Firebase recusou o login.'); }
  if (r.status === 403) throw new AuthError('forbidden', 'O Firestore recusou a leitura. Confirme o e-mail da conta no app.');
  if (!r.ok || !Array.isArray(j)) throw new UpstreamError('Firestore respondeu ' + r.status);
  const list = [];
  for (const it of j){
    if (!it || !it.document) continue;
    const d = fields(it.document.fields);
    if (!d || d.deleted || !d.data || !TYPES.includes(d.type)) continue;
    list.push({type: d.type, id: d.id, data: d.data});
  }
  RECS.set(s.uid, {at: Date.now(), list}); trim(RECS);
  return list;
}

module.exports = {AuthError, UpstreamError, session, eligible, records, jwtPayload, _reset: () => { ID.clear(); RECS.clear(); }};
