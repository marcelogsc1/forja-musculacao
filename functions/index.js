'use strict';
/* Cloud Function do MalhAí no Firebase. Roda o mesmo servidor MCP de api/forja.js (conector com IA: /mcp, OAuth e metadados).
   O código-fonte continua em api/; tools/sync-functions.js copia para functions/api antes de cada deploy (predeploy em firebase.json).
   O Firebase Hosting manda para cá só as rotas do conector (rewrites em firebase.json); o resto do site é estático.
   Variáveis: MCP_PUBLIC_URL em functions/.env (endereço público fixo) e MCP_SECRET, gravado pelo GitHub Actions a partir do segredo do repositório. */
const {onRequest} = require('firebase-functions/v2/https');
const handler = require('./api/forja.js');

exports.api = onRequest({region: 'us-central1', memory: '256MiB', timeoutSeconds: 30, maxInstances: 3, invoker: 'public'}, (req, res) => {
  /* o Firebase já interpreta o corpo; o servidor lê o texto original, para validar JSON e formulários do mesmo jeito em qualquer plataforma.
     Diferença conhecida: JSON malformado é recusado pelo próprio Firebase com 400 antes de chegar aqui (na Vercel, o servidor responde o erro). */
  if (req.rawBody) req.body = req.rawBody;
  return handler(req, res);
});
