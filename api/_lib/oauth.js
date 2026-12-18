'use strict';
/* Servidor de autorização OAuth 2.1 do MalhAí, no padrão que o MCP pede (spec 2025-06-18 e 2025-11-25):
   - Metadados do recurso protegido (RFC 9728) e do servidor de autorização (RFC 8414)
   - Registro dinâmico de cliente (RFC 7591) e Client ID Metadata Documents (cliente identificado por uma URL)
   - Código de autorização com PKCE S256 obrigatório (RFC 7636), indicador de recurso (RFC 8707) e iss na resposta (RFC 9207)
   - Tokens de acesso de 1 hora e de renovação de 90 dias, com rotação
   Nada fica em banco: clientes, códigos e tokens são selados (crypto.js). */
const CFG = require('./config');
const C = require('./crypto');
const H = require('./http');
const FB = require('./firebase');
const {Model} = require('./data');
const {consentPage, errorPage} = require('./page');

const resourceOf = base => base + '/mcp';
const sameResource = (a, b) => String(a || '').replace(/\/+$/, '') === String(b || '').replace(/\/+$/, '');

/* ---------- metadados ---------- */
function protectedResource(base){
  return {resource: resourceOf(base), authorization_servers: [base], scopes_supported: [CFG.scope], bearer_methods_supported: ['header'],
    resource_name: 'MalhAí', resource_documentation: base + '/conectar-ia.html'};
}
function authServer(base){
  return {
    issuer: base, authorization_endpoint: base + '/oauth/authorize', token_endpoint: base + '/oauth/token', registration_endpoint: base + '/oauth/register',
    response_types_supported: ['code'], response_modes_supported: ['query'], grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
    scopes_supported: [CFG.scope], client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true,
    service_documentation: base + '/conectar-ia.html', ui_locales_supported: ['pt-BR']
  };
}

/* ---------- clientes ---------- */
function redirectOk(u){
  let x; try { x = new URL(u); } catch (e) { return false; }
  if (x.hash) return false;
  if (x.protocol === 'https:') return true;
  if (x.protocol === 'http:') return ['localhost', '127.0.0.1', '[::1]'].includes(x.hostname);
  return /^[a-z][a-z0-9+.-]*:$/.test(x.protocol) && !['javascript:', 'data:', 'file:', 'vbscript:', 'blob:', 'about:'].includes(x.protocol);   // apps nativos (ex.: cursor://)
}
/* RFC 8252: em endereço local, a porta pode mudar a cada login */
function redirectMatch(registered, given){
  if (registered.includes(given)) return true;
  let g; try { g = new URL(given); } catch (e) { return false; }
  if (g.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(g.hostname)) return false;
  return registered.some(r => { try { const x = new URL(r); return x.protocol === 'http:' && x.hostname === g.hostname && x.pathname === g.pathname && x.search === g.search; } catch (e) { return false; } });
}

const CIMD = new Map();
async function metadataClient(url){
  const c = CIMD.get(url); if (c && c.at > Date.now() - 3600e3) return c.v;
  let u; try { u = new URL(url); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.pathname === '/' || u.hash || /^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(u.hostname)) return null;
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 5000);
  try {
    const r = await fetch(url, {headers: {Accept: 'application/json'}, redirect: 'error', signal: ac.signal});
    if (!r.ok) return null;
    const txt = await r.text(); if (txt.length > 20000) return null;
    const d = JSON.parse(txt);
    if (d.client_id !== url || !Array.isArray(d.redirect_uris) || !d.redirect_uris.length || !d.redirect_uris.every(redirectOk)) return null;
    const v = {id: url, name: String(d.client_name || u.hostname).slice(0, 80), redirect_uris: d.redirect_uris, auth: 'none'};
    CIMD.set(url, {at: Date.now(), v}); if (CIMD.size > 200) CIMD.delete(CIMD.keys().next().value);
    return v;
  } catch (e) { return null; } finally { clearTimeout(t); }
}
async function getClient(id){
  if (typeof id !== 'string' || !id) return null;
  if (id.startsWith('fjk_')){ const c = C.read('client', id); return c ? {id, name: c.n, redirect_uris: c.r, auth: c.a} : null; }
  if (id.startsWith('https://')) return metadataClient(id);
  return null;
}

async function register(req, res){
  let b; try { b = await H.body(req); } catch (e) { return H.json(res, 400, {error: 'invalid_client_metadata', error_description: 'Corpo inválido.'}); }
  const ru = b.redirect_uris;
  if (!Array.isArray(ru) || !ru.length || ru.length > 10 || !ru.every(u => typeof u === 'string' && u.length <= 500 && redirectOk(u)))
    return H.json(res, 400, {error: 'invalid_redirect_uri', error_description: 'redirect_uris precisa ter de 1 a 10 endereços https (ou locais).'});
  const auth = ['client_secret_post', 'client_secret_basic'].includes(b.token_endpoint_auth_method) ? b.token_endpoint_auth_method : 'none';
  const gt = Array.isArray(b.grant_types) ? b.grant_types.filter(g => ['authorization_code', 'refresh_token'].includes(g)) : ['authorization_code', 'refresh_token'];
  if (Array.isArray(b.response_types) && b.response_types.some(r => r !== 'code')) return H.json(res, 400, {error: 'invalid_client_metadata', error_description: 'Só response_type "code".'});
  const name = String(b.client_name || 'App de IA').replace(/[\u0000-\u001f]/g, '').slice(0, 80);
  const iat = C.now();
  const id = C.mint('client', {n: name, r: ru, a: auth, t: iat});
  const out = {client_id: id, client_id_issued_at: iat, client_name: name, redirect_uris: ru, grant_types: gt.length ? gt : ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: auth, scope: CFG.scope};
  if (auth !== 'none'){ out.client_secret = C.mac('secret:' + id); out.client_secret_expires_at = 0; }
  return H.json(res, 201, out, {'Cache-Control': 'no-store'});
}

/* ---------- autorização ---------- */
function withParams(uri, params){
  const u = new URL(uri); for (const [k, v] of Object.entries(params)) if (v != null) u.searchParams.set(k, v); return u.toString();
}

async function authorizeGet(req, res, base){
  const q = H.query(req);
  const client = await getClient(q.client_id);
  if (!client) return H.html(res, 400, errorPage('App não reconhecido', 'O app que pediu a conexão não está registrado ou o link está incompleto.'));
  const ru = q.redirect_uri || (client.redirect_uris.length === 1 ? client.redirect_uris[0] : null);
  if (!ru || !redirectMatch(client.redirect_uris, ru)) return H.html(res, 400, errorPage('Endereço de retorno inválido', 'O endereço para onde o app quer voltar não confere com o registro dele.'));
  const fail = (error, d) => H.redirect(res, withParams(ru, {error, error_description: d, state: q.state, iss: base}));
  if (q.response_type !== 'code') return fail('unsupported_response_type', 'Só response_type=code.');
  if (!q.code_challenge || q.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(q.code_challenge)) return fail('invalid_request', 'PKCE com S256 é obrigatório.');
  if (q.resource && !sameResource(q.resource, resourceOf(base))) return fail('invalid_target', 'Recurso desconhecido.');
  const ticket = C.seal('ticket', {c: client.id, n: client.name, ru, st: q.state || null, cc: q.code_challenge, exp: C.now() + CFG.ttl.ticket});
  let host = ''; try { host = new URL(ru).host; } catch (e) {}
  /* nonce: só o script desta resposta roda na página (CSP em http.js) */
  const nonce = require('crypto').randomBytes(16).toString('base64');
  return H.html(res, 200, consentPage({client: client.name, host, ticket, nonce}), {}, nonce);
}

async function authorizePost(req, res, base){
  const origin = req.headers.origin;
  if (origin && origin !== new URL(base).origin) return H.json(res, 403, {error: 'access_denied', error_description: 'Origem inválida.'});
  let b; try { b = await H.body(req); } catch (e) { return H.json(res, 400, {error: 'invalid_request', error_description: 'Pedido inválido.'}); }
  const t = C.unseal('ticket', b.ticket);
  if (!t) return H.json(res, 400, {error: 'invalid_request', error_description: 'A tela expirou. Volte ao app e comece a conexão de novo.'});
  if (b.approve !== true) return H.json(res, 200, {location: withParams(t.ru, {error: 'access_denied', error_description: 'A pessoa cancelou.', state: t.st, iss: base})});
  const frt = typeof b.refresh_token === 'string' && b.refresh_token.length < 4000 ? b.refresh_token : null;
  if (!frt) return H.json(res, 400, {error: 'invalid_request', error_description: 'Entre na sua conta para continuar.'});
  let s, m;
  try {
    s = await FB.session(frt, base);
    const why = FB.eligible(s); if (why) return H.json(res, 403, {error: 'access_denied', error_description: why});
    m = new Model(await FB.records(s, base), CFG.timeZone);
  } catch (e) {
    if (e instanceof FB.AuthError) return H.json(res, 401, {error: 'access_denied', error_description: e.code === 'forbidden' ? 'Confirme seu e-mail no app do MalhAí antes de conectar.' : 'Sua sessão expirou. Entre de novo.'});
    console.error('authorize', e); return H.json(res, 503, {error: 'temporarily_unavailable', error_description: 'O MalhAí não respondeu. Tente de novo em instantes.'});
  }
  const code = C.mint('code', {c: t.c, ru: t.ru, cc: t.cc, u: s.uid, f: frt, g: m.gen, exp: C.now() + CFG.ttl.code});
  return H.json(res, 200, {location: withParams(t.ru, {code, state: t.st, iss: base})}, {'Cache-Control': 'no-store'});
}

/* ---------- token ---------- */
const USED = new Map();   // códigos já trocados (melhor esforço por instância; o código vale só 5 minutos e exige PKCE)
function tokenError(res, status, error, d){ return H.json(res, status, {error, error_description: d}, {'Cache-Control': 'no-store', Pragma: 'no-cache'}); }

function clientAuth(req, b){
  let id = b.client_id, secret = b.client_secret, basic = false;
  const a = String(req.headers.authorization || '');
  if (/^basic /i.test(a)){
    try { const [u, p] = Buffer.from(a.slice(6), 'base64').toString('utf8').split(':'); id = decodeURIComponent(u); secret = decodeURIComponent(p || ''); basic = true; } catch (e) { return {err: 'invalid_client'}; }
  }
  return {id, secret, basic};
}

function issue(base, g){
  const now = C.now();
  const at = C.mint('access', {u: g.u, f: g.f, c: g.c, g: g.g, a: resourceOf(base), s: CFG.scope, iat: now, exp: now + CFG.ttl.accessToken});
  const rt = C.mint('refresh', {u: g.u, f: g.f, c: g.c, g: g.g, a: resourceOf(base), iat: now, exp: now + CFG.ttl.refreshToken});
  return {access_token: at, token_type: 'Bearer', expires_in: CFG.ttl.accessToken, refresh_token: rt, scope: CFG.scope};
}

async function token(req, res, base){
  let b; try { b = await H.body(req); } catch (e) { return tokenError(res, 400, 'invalid_request', 'Corpo inválido.'); }
  const ca = clientAuth(req, b); if (ca.err) return tokenError(res, 401, 'invalid_client', 'Credenciais do cliente inválidas.');
  const client = ca.id ? await getClient(ca.id) : null;
  if (ca.id && !client) return tokenError(res, 401, 'invalid_client', 'Cliente desconhecido.');
  if (client && client.auth !== 'none' && !(ca.secret && C.safeEq(ca.secret, C.mac('secret:' + client.id)))) return tokenError(res, 401, 'invalid_client', 'Segredo do cliente inválido.');
  if (b.resource && !sameResource(b.resource, resourceOf(base))) return tokenError(res, 400, 'invalid_target', 'Recurso desconhecido.');

  if (b.grant_type === 'authorization_code'){
    const g = C.read('code', b.code);
    if (!g) return tokenError(res, 400, 'invalid_grant', 'Código inválido ou vencido.');
    if (!client || client.id !== g.c) return tokenError(res, 400, 'invalid_grant', 'O código é de outro cliente.');
    if (b.redirect_uri && b.redirect_uri !== g.ru) return tokenError(res, 400, 'invalid_grant', 'redirect_uri diferente do pedido.');
    if (!C.pkceOk(b.code_verifier, g.cc)) return tokenError(res, 400, 'invalid_grant', 'code_verifier inválido.');
    const k = C.sha(b.code); if (USED.has(k)) return tokenError(res, 400, 'invalid_grant', 'Código já usado.');
    USED.set(k, Date.now()); for (const [x, t] of USED) if (t < Date.now() - 600e3) USED.delete(x);
    return H.json(res, 200, issue(base, g), {'Cache-Control': 'no-store', Pragma: 'no-cache'});
  }

  if (b.grant_type === 'refresh_token'){
    const g = C.read('refresh', b.refresh_token);
    if (!g || !sameResource(g.a, resourceOf(base))) return tokenError(res, 400, 'invalid_grant', 'Token de renovação inválido ou vencido.');
    if (client && client.id !== g.c) return tokenError(res, 400, 'invalid_grant', 'O token é de outro cliente.');
    /* a cada renovação confere se o login no MalhAí ainda vale e se a pessoa não desconectou os apps */
    try {
      const s = await FB.session(g.f, base);
      if (s.uid !== g.u || FB.eligible(s)) return tokenError(res, 400, 'invalid_grant', 'Conta indisponível.');
      const m = new Model(await FB.records(s, base), CFG.timeZone);
      if (m.gen !== g.g) return tokenError(res, 400, 'invalid_grant', 'A conexão foi desfeita no app.');
    } catch (e) {
      if (e instanceof FB.AuthError) return tokenError(res, 400, 'invalid_grant', 'O login no MalhAí não vale mais. Conecte de novo.');
      console.error('refresh', e); return tokenError(res, 503, 'temporarily_unavailable', 'O MalhAí não respondeu. Tente de novo.');
    }
    return H.json(res, 200, issue(base, g), {'Cache-Control': 'no-store', Pragma: 'no-cache'});
  }
  return tokenError(res, 400, 'unsupported_grant_type', 'Use authorization_code ou refresh_token.');
}

/* ---------- validação do token de acesso nas chamadas ao /mcp ---------- */
function bearer(req, base){
  const a = String(req.headers.authorization || ''); const m = /^bearer\s+(.+)$/i.exec(a);
  if (!m) return {status: 'missing'};
  const t = C.read('access', m[1].trim());
  if (!t || !sameResource(t.a, resourceOf(base))) return {status: 'invalid'};
  return {status: 'ok', t};
}
function challenge(base, err){
  return `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource/mcp", scope="${CFG.scope}"${err ? `, error="${err}", error_description="O token não vale mais. Conecte de novo."` : ''}`;
}

module.exports = {protectedResource, authServer, register, authorizeGet, authorizePost, token, bearer, challenge, resourceOf, _test: {redirectOk, redirectMatch}};
