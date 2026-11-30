/* Imitação dos dois serviços do Google que o servidor MCP usa, com o mesmo formato das APIs reais:
   - securetoken.googleapis.com/v1/token (troca refresh token por ID token)
   - firestore.googleapis.com/v1/.../documents/users/{uid}:runQuery (com a regra "só o dono, com e-mail confirmado")
   Também confere se a chave de API e o Referer chegam, como a restrição de chave exige. */
const http = require('http');

const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = p => b64({alg: 'RS256', kid: 'x'}) + '.' + b64(p) + '.assinatura';

function enc(v){
  if (v === null || v === undefined) return {nullValue: null};
  if (typeof v === 'string') return {stringValue: v};
  if (typeof v === 'boolean') return {booleanValue: v};
  if (typeof v === 'number') return Number.isInteger(v) ? {integerValue: String(v)} : {doubleValue: v};
  if (Array.isArray(v)) return {arrayValue: v.length ? {values: v.map(enc)} : {}};
  return {mapValue: {fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)]))}};
}

function create({apiKey, projectId, users}){
  /* users: { refreshToken: {uid, email, verified, provider, name, revoked} }, db: { uid: [ {type,id,data,deleted} ] } */
  const db = {}; const log = [];
  const srv = http.createServer((req, res) => {
    let body = ''; req.on('data', c => body += c); req.on('end', () => {
      const u = new URL(req.url, 'http://x'); log.push({path: u.pathname, referer: req.headers.referer || null});
      const send = (st, o) => { res.writeHead(st, {'Content-Type': 'application/json'}); res.end(JSON.stringify(o)); };
      if (u.pathname === '/v1/token'){
        if (u.searchParams.get('key') !== apiKey) return send(400, {error: {code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT'}});
        if (!req.headers.referer) return send(403, {error: {code: 403, message: 'Requests from referer <empty> are blocked.', status: 'PERMISSION_DENIED'}});
        const f = new URLSearchParams(body); const usr = users[f.get('refresh_token')];
        if (f.get('grant_type') !== 'refresh_token') return send(400, {error: {code: 400, message: 'INVALID_GRANT_TYPE'}});
        if (!usr || usr.revoked) return send(400, {error: {code: 400, message: 'INVALID_REFRESH_TOKEN', status: 'INVALID_ARGUMENT'}});
        const now = Math.floor(Date.now() / 1000);
        const id = jwt({iss: 'https://securetoken.google.com/' + projectId, aud: projectId, sub: usr.uid, user_id: usr.uid, email: usr.email, email_verified: usr.verified, name: usr.name, iat: now, exp: now + 3600, firebase: {sign_in_provider: usr.provider}});
        return send(200, {access_token: id, expires_in: '3600', token_type: 'Bearer', refresh_token: f.get('refresh_token'), id_token: id, user_id: usr.uid, project_id: projectId});
      }
      const m = /^\/v1\/projects\/([^/]+)\/databases\/\(default\)\/documents\/users\/([^/:]+):runQuery$/.exec(decodeURIComponent(u.pathname));
      if (m && req.method === 'POST'){
        if (m[1] !== projectId) return send(404, {error: {code: 404, status: 'NOT_FOUND'}});
        const a = /^Bearer (.+)$/.exec(req.headers.authorization || ''); if (!a) return send(403, {error: {code: 403, status: 'PERMISSION_DENIED', message: 'Missing or insufficient permissions.'}});
        let p; try { p = JSON.parse(Buffer.from(a[1].split('.')[1], 'base64url').toString()); } catch (e) { return send(401, {error: {code: 401, status: 'UNAUTHENTICATED'}}); }
        if (p.exp < Date.now() / 1000) return send(401, {error: {code: 401, status: 'UNAUTHENTICATED'}});
        const okRule = p.sub === m[2] && p.email_verified === true && ['password', 'google.com'].includes(p.firebase && p.firebase.sign_in_provider);
        if (!okRule) return send(403, {error: {code: 403, status: 'PERMISSION_DENIED', message: 'Missing or insufficient permissions.'}});
        const q = JSON.parse(body || '{}'); const ff = q.structuredQuery && q.structuredQuery.where && q.structuredQuery.where.fieldFilter;
        const allowed = ff && ff.op === 'IN' ? ff.value.arrayValue.values.map(v => v.stringValue) : null;
        const docs = (db[m[2]] || []).filter(r => !allowed || allowed.includes(r.type));
        const now = new Date().toISOString();
        if (!docs.length) return send(200, [{readTime: now}]);
        return send(200, docs.map(r => ({document: {name: `projects/${projectId}/databases/(default)/documents/users/${m[2]}/records/${r.type}__${r.id}`,
          fields: {type: enc(r.type), id: enc(r.id), data: enc(r.deleted ? null : r.data), deleted: enc(!!r.deleted), updatedAt: {timestampValue: now}, serverAt: {timestampValue: now}}, createTime: now, updateTime: now}, readTime: now})));
      }
      send(404, {error: {code: 404, message: 'not found ' + u.pathname}});
    });
  });
  return {srv, db, users, log};
}

module.exports = {create, enc};
