'use strict';
/* Utilitários HTTP comuns (funciona com o req/res do Node e com os auxiliares da Vercel). */
const CFG = require('./config');

/* endereço público do servidor: MCP_PUBLIC_URL ou o host da requisição */
function baseUrl(req){
  if (CFG.publicUrl) return CFG.publicUrl;
  const h = req.headers;
  const host = String(h['x-forwarded-host'] || h.host || 'localhost').split(',')[0].trim();
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const proto = String(h['x-forwarded-proto'] || (local ? 'http' : 'https')).split(',')[0].trim();
  return `${proto}://${host}`;
}

async function rawBody(req, limit = 1 << 20){
  if (req.body != null){
    if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
    if (typeof req.body === 'string') return req.body;
    return req.body;   // já interpretado pela Vercel
  }
  return new Promise((ok, fail) => {
    let n = 0; const parts = [];
    req.on('data', c => { n += c.length; if (n > limit){ fail(Object.assign(new Error('corpo grande demais'), {status: 413})); req.destroy(); } else parts.push(c); });
    req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
    req.on('error', fail);
  });
}

/* corpo como objeto, seja JSON ou formulário */
async function body(req){
  const b = await rawBody(req);
  if (b && typeof b === 'object') return b;
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (!b) return {};
  if (ct.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(b));
  try { return JSON.parse(b); } catch (e) { throw Object.assign(new Error('JSON inválido'), {status: 400, parse: true}); }
}

function query(req){
  const u = new URL(req.url, 'http://x');
  return Object.fromEntries(u.searchParams);
}

const SEC = {'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'};

function send(res, status, data, headers = {}){
  const isStr = typeof data === 'string';
  const h = {...SEC, 'Content-Type': isStr ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', ...headers};
  res.statusCode = status;
  for (const [k, v] of Object.entries(h)) res.setHeader(k, v);
  res.end(data == null ? '' : isStr ? data : JSON.stringify(data));
}
const json = (res, status, obj, headers) => send(res, status, obj, headers);
/* Política de segurança (CSP) das páginas da função: só roda script do próprio site, do login do Google e, na tela de
   consentimento, o script da página marcado com um nonce novo a cada resposta. Script injetado não roda.
   As origens do Google são as mesmas do cabeçalho Content-Security-Policy do site (firebase.json): mude os dois juntos;
   tests/mcp.test.js confere se estão iguais. */
const CSP_GOOGLE = {
  script: ['https://apis.google.com', 'https://www.gstatic.com'],
  img: ['https://www.google.com', 'https://www.gstatic.com'],
  connect: ['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', 'https://www.googleapis.com', 'https://firestore.googleapis.com', 'https://firebaseinstallations.googleapis.com', 'https://content-firebaseappcheck.googleapis.com'],
  frame: ['https://malhai-fit.com.br', 'https://haltera-50d53.firebaseapp.com', 'https://apis.google.com', 'https://accounts.google.com'],
};
function pageCsp(nonce){
  const g = CSP_GOOGLE;
  return [
    "default-src 'self'",
    `script-src 'self'${nonce ? ` 'nonce-${nonce}'` : ''} ${g.script.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: ${g.img.join(' ')}`,
    "font-src 'self' data:",
    `connect-src 'self' ${g.connect.join(' ')}`,
    `frame-src 'self' ${g.frame.join(' ')}`,
    "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
}
function html(res, status, page, headers = {}, nonce = ''){
  send(res, status, page, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': pageCsp(nonce), ...headers});
}
function redirect(res, location){ res.statusCode = 302; res.setHeader('Location', location); res.setHeader('Cache-Control', 'no-store'); res.end(); }

/* CORS aberto para as rotas de metadados, token, registro e /mcp (clientes de navegador, como o MCP Inspector).
   A tela de login e consentimento não usa CORS. */
function cors(res){
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID');
  res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, Mcp-Session-Id, Mcp-Protocol-Version');
  res.setHeader('Access-Control-Max-Age', '86400');
}

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

module.exports = {baseUrl, body, query, send, json, html, redirect, cors, esc, CSP_GOOGLE};
