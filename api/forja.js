'use strict';
/* Função única do servidor MCP do MalhAí. As rotas chegam por rewrites (firebase.json no Firebase, vercel.json na Vercel):
     /mcp                                         endpoint MCP (Streamable HTTP)
     /.well-known/oauth-protected-resource[/mcp]  metadados do recurso (RFC 9728)
     /.well-known/oauth-authorization-server      metadados do servidor de autorização (RFC 8414)
     /oauth/register | /oauth/authorize | /oauth/token
   Variável obrigatória: MCP_SECRET (texto aleatório com 32 caracteres ou mais). No Firebase, a função fica em functions/index.js.
   Os metadados do OAuth saem com cache privado: um CDN compartilhado não pode servir a resposta de um domínio para outro. */
const H = require('./_lib/http');
const O = require('./_lib/oauth');
const M = require('./_lib/mcp');
const {ConfigError, keys} = require('./_lib/crypto');

/* a rota vem do rewrite (?r=); se a plataforma entregar o caminho original, ela é deduzida dele */
function routeOf(p){
  if (/^\/mcp\/?$/.test(p)) return 'mcp';
  if (p.startsWith('/.well-known/oauth-protected-resource')) return 'prm';
  if (p.startsWith('/.well-known/oauth-authorization-server') || p === '/.well-known/openid-configuration') return 'asm';
  const m = /^\/oauth\/(register|authorize|token)\/?$/.exec(p); return m ? m[1] : '';
}

module.exports = async function forja(req, res){
  const base = H.baseUrl(req);
  const route = H.query(req).r || routeOf(new URL(req.url, 'http://x').pathname);
  const page = route === 'authorize';
  if (!page) H.cors(res);
  if (req.method === 'OPTIONS'){ res.statusCode = 204; return res.end(); }
  try {
    if (route === 'prm') return H.json(res, 200, O.protectedResource(base), {'Cache-Control': 'private, max-age=3600'});
    if (route === 'asm') return H.json(res, 200, O.authServer(base), {'Cache-Control': 'private, max-age=3600'});
    keys();   // sem MCP_SECRET o resto não funciona: avisa com clareza em vez de falhar no meio
    if (route === 'register') return req.method === 'POST' ? await O.register(req, res) : H.json(res, 405, {error: 'invalid_request'}, {Allow: 'POST'});
    if (route === 'authorize') return req.method === 'POST' ? await O.authorizePost(req, res, base) : await O.authorizeGet(req, res, base);
    if (route === 'token') return req.method === 'POST' ? await O.token(req, res, base) : H.json(res, 405, {error: 'invalid_request'}, {Allow: 'POST'});
    if (route === 'mcp') return await M.endpoint(req, res, base);
    return H.json(res, 404, {error: 'not_found'});
  } catch (e) {
    if (e instanceof ConfigError){ console.error(e.message); return H.json(res, 503, {error: 'temporarily_unavailable', error_description: 'Servidor MCP do MalhAí ainda não configurado (MCP_SECRET).'}); }
    console.error('forja', e);
    if (!res.headersSent) return H.json(res, 500, {error: 'server_error', error_description: 'Erro interno.'});
  }
};
