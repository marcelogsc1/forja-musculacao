'use strict';
/* Tokens selados: o servidor não guarda nada em banco.
   Cada token (cliente registrado, tela de consentimento, código, acesso e renovação) é um JSON cifrado com AES-256-GCM,
   com a chave derivada de MCP_SECRET e o tipo do token como dado autenticado, então um tipo nunca passa por outro.
   Os prefixos (fjk_, fjc_, fja_, fjr_) ajudam ferramentas de varredura de segredos a reconhecer um token vazado. */
const crypto = require('crypto');

class ConfigError extends Error {}

let K = null;
function keys(){
  if (K) return K;
  const s = process.env.MCP_SECRET || '';
  if (s.length < 32) throw new ConfigError('MCP_SECRET ausente ou curto (mínimo 32 caracteres).');
  const d = info => Buffer.from(crypto.hkdfSync('sha256', Buffer.from(s, 'utf8'), Buffer.from('forja-mcp'), Buffer.from(info), 32));
  K = {enc: d('seal-v1'), mac: d('mac-v1')};
  return K;
}

const now = () => Math.floor(Date.now() / 1000);
const b64u = b => Buffer.from(b).toString('base64url');

function seal(kind, obj){
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keys().enc, iv);
  c.setAAD(Buffer.from('forja:' + kind));
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return b64u(Buffer.concat([iv, ct, c.getAuthTag()]));
}

/* devolve o objeto, ou null se o token foi alterado, é de outro tipo ou venceu */
function unseal(kind, tok){
  if (typeof tok !== 'string' || tok.length < 40 || tok.length > 8000 || !/^[A-Za-z0-9_-]+$/.test(tok)) return null;
  try {
    const b = Buffer.from(tok, 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', keys().enc, b.subarray(0, 12));
    d.setAAD(Buffer.from('forja:' + kind));
    d.setAuthTag(b.subarray(b.length - 16));
    const o = JSON.parse(Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]).toString('utf8'));
    if (o && o.exp && o.exp < now()) return null;
    return o;
  } catch (e) {
    if (e instanceof ConfigError) throw e;
    return null;
  }
}

const PREFIX = {client: 'fjk_', code: 'fjc_', access: 'fja_', refresh: 'fjr_'};
const mint = (kind, obj) => PREFIX[kind] + seal(kind, obj);
function read(kind, tok){
  const p = PREFIX[kind];
  return typeof tok === 'string' && tok.startsWith(p) ? unseal(kind, tok.slice(p.length)) : null;
}

const mac = s => b64u(crypto.createHmac('sha256', keys().mac).update(s).digest());
function safeEq(a, b){
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
const sha = s => crypto.createHash('sha256').update(s).digest('base64url');
/* PKCE (RFC 7636): só S256 */
const pkceOk = (verifier, challenge) => typeof verifier === 'string' && /^[A-Za-z0-9._~-]{43,128}$/.test(verifier) && safeEq(sha(verifier), challenge);

module.exports = {ConfigError, keys, seal, unseal, mint, read, mac, safeEq, sha, pkceOk, now, b64u};
