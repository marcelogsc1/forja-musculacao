/* Conformidade com um cliente MCP de verdade: o SDK oficial (@modelcontextprotocol/sdk) descobre a autorização sozinho
   (401 → metadados → registro dinâmico → PKCE → token), conecta pelo transporte Streamable HTTP e chama as ferramentas.
   A pessoa "aprova" na tela do MalhAí pelo mesmo POST que a página faz. O Google é imitado (fake-google.js).
   Uso: npm i --no-save @modelcontextprotocol/sdk && node tests/mcp-sdk.test.js  (ou SDK_DIR=/caminho/node_modules) */
process.env.MCP_SECRET = 'teste-segredo-com-mais-de-32-caracteres-0123456789';
process.env.FORJA_FIREBASE_API_KEY = 'K'; process.env.FORJA_FIREBASE_PROJECT_ID = 'p';
const path = require('path');
const SDK = process.env.SDK_DIR ? path.join(process.env.SDK_DIR, '@modelcontextprotocol/sdk/dist/cjs') : '@modelcontextprotocol/sdk/dist/cjs';
const {Client} = require(SDK + '/client/index.js');
const {StreamableHTTPClientTransport} = require(SDK + '/client/streamableHttp.js');
const {auth} = require(SDK + '/client/auth.js');
const FG = require('./mcp/fake-google');

let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c){ pass++; console.log('ok -', m); } else { fail++; console.log('FALHOU -', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

(async () => {
  const today = new Date().toISOString().slice(0, 10);
  const google = FG.create({apiKey: 'K', projectId: 'p', users: {'rt-ana': {uid: 'ana', email: 'ana@x.com', verified: true, provider: 'password'}}});
  google.db.ana = [{type: 'profile', id: 'me', data: {name: 'Ana'}}, {type: 'prefs', id: 'me', data: {prefs: {}, active: null}},
    {type: 'session', id: 's1', data: {id: 's1', status: 'done', date: today, wname: 'Treino A', items: [{ex: 'supino-reto-barra', sets: [{kg: 40, reps: 10, ok: true, t: 'n'}]}]}}];
  await new Promise(r => google.srv.listen(0, '127.0.0.1', r));
  const G = 'http://127.0.0.1:' + google.srv.address().port; process.env.FORJA_SECURETOKEN_URL = G + '/v1/token'; process.env.FORJA_FIRESTORE_URL = G;
  const dev = require('../tools/mcp-dev.js').create(); await new Promise(r => dev.listen(0, '127.0.0.1', r));
  const B = 'http://localhost:' + dev.address().port;

  /* provedor OAuth do cliente: guarda tudo em memória e "abre o navegador" fazendo o que a pessoa faria na tela */
  const st = {}; let landed = null;
  const provider = {
    get redirectUrl(){ return 'http://127.0.0.1:33418/callback'; },
    get clientMetadata(){ return {client_name: 'Cliente SDK', redirect_uris: ['http://127.0.0.1:33418/callback'], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none'}; },
    clientInformation: () => st.client, saveClientInformation: c => { st.client = c; },
    tokens: () => st.tokens, saveTokens: t => { st.tokens = t; },
    saveCodeVerifier: v => { st.v = v; }, codeVerifier: () => st.v,
    async redirectToAuthorization(url){
      const page = await (await fetch(url)).text();
      const ticket = /const T = "([^"]+)"/.exec(page)[1];
      const r = await (await fetch(B + '/oauth/authorize', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: B}, body: JSON.stringify({ticket, approve: true, refresh_token: 'rt-ana'})})).json();
      landed = new URL(r.location);
    }
  };

  const transport = () => new StreamableHTTPClientTransport(new URL(B + '/mcp'), {authProvider: provider});
  const client = new Client({name: 'teste', version: '1.0.0'});
  let needAuth = false;
  try { await client.connect(transport()); } catch (e) { needAuth = /Unauthorized|401/i.test(e.message) || e.constructor.name === 'UnauthorizedError'; }
  ok(needAuth && landed && landed.searchParams.get('code'), 'SDK: 401 → descobre metadados → registra cliente → abre a tela de autorização', {needAuth, landed: landed && landed.toString()});
  ok(st.client && /^fjk_/.test(st.client.client_id), 'SDK: registro dinâmico aceito');
  const res = await auth(provider, {serverUrl: B + '/mcp', authorizationCode: landed.searchParams.get('code')});
  ok(res === 'AUTHORIZED' && st.tokens && st.tokens.access_token, 'SDK: troca do código com PKCE', res);

  const c2 = new Client({name: 'teste', version: '1.0.0'});
  await c2.connect(transport());
  ok(c2.getServerVersion().name === 'forja' && /get_profile/.test(c2.getInstructions() || ''), 'SDK: conectado, com instruções do servidor');
  const tl = await c2.listTools();
  ok(tl.tools.length === 11 && tl.tools.every(t => t.annotations && t.annotations.readOnlyHint), 'SDK: 11 ferramentas somente leitura');
  const r = await c2.callTool({name: 'get_profile', arguments: {}});
  ok(r.structuredContent && r.structuredContent.name === 'Ana' && r.structuredContent.totals.workouts === 1, 'SDK: chama ferramenta e recebe structuredContent', r.structuredContent);
  const r2 = await c2.callTool({name: 'get_exercise_progress', arguments: {exercise: 'supino'}});
  ok(r2.structuredContent.found && r2.structuredContent.records.heaviest.kg === 40, 'SDK: progressão por nome');

  /* token vencido no meio do caminho: o SDK renova sozinho */
  st.tokens = {...st.tokens, access_token: 'fja_invalido'};
  const c3 = new Client({name: 'teste', version: '1.0.0'});
  let renewed = false; try { await c3.connect(transport()); renewed = (await c3.callTool({name: 'get_profile', arguments: {}})).structuredContent.name === 'Ana'; } catch (e) { renewed = 'erro: ' + e.message; }
  ok(renewed === true, 'SDK: token inválido → renova com refresh token e continua', renewed);
  await c2.close(); await c3.close().catch(() => {});

  console.log(`\n${pass} ok, ${fail} falhas`); dev.close(); google.srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
