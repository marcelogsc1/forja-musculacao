/* Testes do servidor MCP do MalhAí, de ponta a ponta: OAuth (registro, consentimento, token, renovação),
   protocolo MCP, cada ferramenta, isolamento entre contas e desconexão. O Google é imitado (fake-google.js)
   com o mesmo formato das APIs reais. A tela de consentimento roda no Chromium com o SDK do Firebase simulado.
   Uso: node tests/mcp.test.js */
process.env.MCP_SECRET = 'teste-segredo-com-mais-de-32-caracteres-0123456789';
process.env.FORJA_FIREBASE_API_KEY = 'CHAVE-TESTE';
process.env.FORJA_FIREBASE_PROJECT_ID = 'forja-teste';
const crypto = require('crypto');
const FG = require('./mcp/fake-google');

let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c){ pass++; console.log('ok -', m); } else { fail++; console.log('FALHOU -', m, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } };

const users = {
  'rt-ana': {uid: 'ana', email: 'ana@x.com', verified: true, provider: 'password', name: 'Ana Souza'},
  'rt-bia': {uid: 'bia', email: 'bia@gmail.com', verified: true, provider: 'google.com', name: 'Bia'},
  'rt-carla': {uid: 'carla', email: 'carla@x.com', verified: false, provider: 'password'},
  'rt-anon': {uid: 'anon', email: null, verified: false, provider: 'anonymous'}
};
const google = FG.create({apiKey: 'CHAVE-TESTE', projectId: 'forja-teste', users});

/* datas relativas a hoje (no fuso do servidor) */
const today = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
const dAgo = n => { const d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const S = (kg, reps, extra = {}) => ({kg, reps, ok: true, t: 'n', ...extra});
const sess = (id, date, wname, items, extra = {}) => ({type: 'session', id, data: {id, status: 'done', date, wname, routine: 'r1', workout: wname === 'Treino A' ? 'wa' : 'wb', startedAt: date + 'T10:00:00.000Z', finishedAt: date + 'T11:05:00.000Z', dur: 65, items, ...extra}});
google.db.ana = [
  {type: 'profile', id: 'me', data: {name: 'Ana Souza', sex: 'Feminino', birth: '1994-03-10', height: '165', goal: 'Hipertrofia', level: 'Intermediário'}},
  {type: 'prefs', id: 'me', data: {prefs: {rest: 90, mcpGen: 0}, active: 'r1', v: 4}},
  {type: 'routine', id: 'r1', data: {id: 'r1', nome: 'ABC Ana', ord: 0, dias: {1: 'wa', 3: 'wb'}, workouts: [
    {id: 'wa', nome: 'Treino A', items: [{uid: 'i1', ex: 'supino-reto-barra', sets: 3, rmin: 8, rmax: 12, rest: 120, nota: 'banco no 3º furo'}, {uid: 'i2', ex: 'puxada-neutra', sets: 3, rmin: 10, rmax: 12, rest: 90}]},
    {id: 'wb', nome: 'Treino B', items: [{uid: 'i3', ex: 'agachamento', sets: 4, rmin: 6, rmax: 8, rest: 180}, {uid: 'i4', ex: 'c_parque', sets: 3, rmin: 12, rmax: 12, rest: 60}]}]}},
  {type: 'routine', id: 'r0', data: {id: 'r0', nome: 'Antiga', ord: 1, workouts: [{id: 'x', nome: 'Full', items: []}]}},
  {type: 'exercise', id: 'c_parque', data: {n: 'Remada no banco do parque', m: 'costas', e: 'outros'}},
  {type: 'measurement', id: dAgo(60), data: {date: dAgo(60), kg: 62.4, cintura: 74}},
  {type: 'measurement', id: dAgo(2), data: {date: dAgo(2), kg: 63.1, cintura: 72.5, gordura: 24}},
  sess('s1', dAgo(40), 'Treino A', [{ex: 'supino-reto-barra', sets: [S(20, 15, {t: 'w'}), S(40, 10), S(40, 10), S(40, 9)]}, {ex: 'puxada-neutra', sets: [S(35, 12), S(35, 12)]}]),
  sess('s2', dAgo(20), 'Treino A', [{ex: 'supino-reto-barra', sets: [S(42.5, 8), S(42.5, 8), {kg: 50, reps: 5, ok: false, t: 'n'}]}, {ex: 'puxada-neutra', sets: [S(37.5, 10)]}]),
  sess('s3', dAgo(10), 'Treino B', [{ex: 'agachamento', sets: [S(60, 8), S(60, 8)]}, {ex: 'c_parque', sets: [S(0, 15), S(0, 12)]}], {note: 'joelho ok'}),
  sess('s4', dAgo(3), 'Treino A', [{ex: 'supino-reto-barra', sets: [S(45, 8), S(45, 7), S(42.5, 8, {t: 'd'})]}, {ex: 'puxada-neutra', planned: 'puxada-neutra', sets: [S(37.5, 12)]}]),
  sess('s5', dAgo(1), 'Treino B', [{ex: 'agachamento', sets: [S(62.5, 8)]}, {ex: 'c_parque', sets: [S(0, 18)]}]),
  {type: 'session', id: 's6', data: {id: 's6', status: 'open', date: today, wname: 'Treino A', items: [{ex: 'supino-reto-barra', sets: [S(100, 10)]}]}},
  {type: 'session', id: 's7', deleted: true, data: null},
  {type: 'photo', id: 'p1', data: {date: today, img: 'data:image/jpeg;base64,AAAA'}}
];
google.db.bia = [
  {type: 'profile', id: 'me', data: {name: 'Bia'}}, {type: 'prefs', id: 'me', data: {prefs: {}, active: null}},
  {type: 'session', id: 'b1', data: {id: 'b1', status: 'done', date: dAgo(5), wname: 'Treino da Bia', items: [{ex: 'leg-press', sets: [S(120, 10)]}]}}
];

const b64u = b => Buffer.from(b).toString('base64url');
const pkce = () => { const v = b64u(crypto.randomBytes(48)); return {v, c: b64u(crypto.createHash('sha256').update(v).digest())}; };

(async () => {
  await new Promise(r => google.srv.listen(0, '127.0.0.1', r));
  const G = 'http://127.0.0.1:' + google.srv.address().port;
  process.env.FORJA_SECURETOKEN_URL = G + '/v1/token';
  process.env.FORJA_FIRESTORE_URL = G;
  const dev = require('../tools/mcp-dev.js').create();
  await new Promise(r => dev.listen(0, '127.0.0.1', r));
  const B = 'http://localhost:' + dev.address().port;
  const fb = require('../api/_lib/firebase'); const reset = () => fb._reset();

  const req = async (path, opt = {}) => { const r = await fetch(B + path, {redirect: 'manual', ...opt}); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return {s: r.status, h: r.headers, t, j}; };
  const form = o => ({method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: new URLSearchParams(o).toString()});
  const jpost = (o, h = {}) => ({method: 'POST', headers: {'Content-Type': 'application/json', ...h}, body: JSON.stringify(o)});

  // ---------- descoberta ----------
  const prm = await req('/.well-known/oauth-protected-resource/mcp');
  ok(prm.s === 200 && prm.j.resource === B + '/mcp' && prm.j.authorization_servers[0] === B, 'metadados do recurso (RFC 9728)', prm.j);
  ok((await req('/.well-known/oauth-protected-resource')).j.resource === B + '/mcp', 'metadados do recurso também sem o sufixo /mcp');
  const asm = await req('/.well-known/oauth-authorization-server');
  ok(asm.s === 200 && asm.j.issuer === B && asm.j.code_challenge_methods_supported.includes('S256') && asm.j.registration_endpoint === B + '/oauth/register' && asm.j.client_id_metadata_document_supported === true, 'metadados do servidor de autorização (RFC 8414)', asm.j);
  const no = await req('/mcp', jpost({jsonrpc: '2.0', id: 1, method: 'initialize', params: {protocolVersion: '2025-06-18'}}));
  ok(no.s === 401 && /resource_metadata="http:\/\/localhost:\d+\/\.well-known\/oauth-protected-resource\/mcp"/.test(no.h.get('www-authenticate')), 'sem token: 401 com WWW-Authenticate apontando os metadados', no.h.get('www-authenticate'));
  ok(no.h.get('access-control-expose-headers').includes('WWW-Authenticate'), 'CORS expõe WWW-Authenticate para clientes de navegador');

  // ---------- registro dinâmico ----------
  const CB = 'https://claude.ai/api/mcp/auth_callback';
  const reg = await req('/oauth/register', jpost({client_name: 'Claude', redirect_uris: [CB], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token']}));
  ok(reg.s === 201 && /^fjk_/.test(reg.j.client_id) && !reg.j.client_secret, 'registro dinâmico de cliente público (RFC 7591)', reg.j);
  const CID = reg.j.client_id;
  ok((await req('/oauth/register', jpost({redirect_uris: ['javascript:alert(1)']}))).s === 400, 'registro recusa redirect_uri perigoso');
  ok((await req('/oauth/register', jpost({redirect_uris: ['http://evil.com/cb']}))).s === 400, 'registro recusa http fora de localhost');

  // ---------- autorização ----------
  const P = pkce(); const state = 'st-' + Date.now();
  const aq = new URLSearchParams({response_type: 'code', client_id: CID, redirect_uri: CB, state, code_challenge: P.c, code_challenge_method: 'S256', scope: 'forja.read', resource: B + '/mcp'});
  const page = await req('/oauth/authorize?' + aq);
  ok(page.s === 200 && page.t.includes('Conectar Claude ao MalhAí') && page.t.includes('claude.ai') && page.h.get('x-frame-options') === 'DENY' && page.h.get('cache-control') === 'no-store', 'tela de consentimento com nome do app, destino e proteção contra iframe');
  const ticket = /const T = "([^"]+)"/.exec(page.t)[1];
  ok(!!ticket, 'tela traz o estado selado da autorização');
  const badc = await req('/oauth/authorize?' + new URLSearchParams({...Object.fromEntries(aq), client_id: 'fjk_falso'}));
  ok(badc.s === 400 && badc.t.includes('App não reconhecido'), 'cliente desconhecido: página de erro, sem redirecionar');
  const badr = await req('/oauth/authorize?' + new URLSearchParams({...Object.fromEntries(aq), redirect_uri: 'https://evil.com/cb'}));
  ok(badr.s === 400 && !badr.h.get('location'), 'redirect_uri diferente do registrado: não redireciona');
  const nopk = await req('/oauth/authorize?' + new URLSearchParams({...Object.fromEntries(aq), code_challenge_method: 'plain'}));
  ok(nopk.s === 302 && /error=invalid_request/.test(nopk.h.get('location')) && nopk.h.get('location').includes('state=' + state), 'PKCE plain recusado com erro no redirect');

  const deny = await req('/oauth/authorize', jpost({ticket, approve: false}, {Origin: B}));
  ok(deny.j && /error=access_denied/.test(deny.j.location) && deny.j.location.includes('state=' + state), 'Cancelar devolve access_denied ao app');
  ok((await req('/oauth/authorize', jpost({ticket, approve: true, refresh_token: 'rt-ana'}, {Origin: 'https://evil.com'}))).s === 403, 'POST de outra origem recusado');
  const carla = await req('/oauth/authorize', jpost({ticket, approve: true, refresh_token: 'rt-carla'}, {Origin: B}));
  ok(carla.s === 403 && /Confirme seu e-mail/.test(carla.j.error_description), 'conta sem e-mail confirmado não conecta');
  ok((await req('/oauth/authorize', jpost({ticket, approve: true, refresh_token: 'rt-anon'}, {Origin: B}))).s === 403, 'conta anônima não conecta');
  ok((await req('/oauth/authorize', jpost({ticket: ticket.slice(0, -4) + 'AAAA', approve: true, refresh_token: 'rt-ana'}, {Origin: B}))).s === 400, 'ticket adulterado recusado');
  const allow = await req('/oauth/authorize', jpost({ticket, approve: true, refresh_token: 'rt-ana'}, {Origin: B}));
  const loc = allow.j && new URL(allow.j.location);
  ok(loc && loc.origin + loc.pathname === CB && loc.searchParams.get('state') === state && loc.searchParams.get('iss') === B && /^fjc_/.test(loc.searchParams.get('code')), 'Permitir devolve code, state e iss (RFC 9207)', allow.j);
  const code = loc.searchParams.get('code');
  ok(google.log.every(l => l.referer === B + '/'), 'chamadas ao Google levam o Referer do site (chave de API restrita)');

  // ---------- token ----------
  ok((await req('/oauth/token', form({grant_type: 'authorization_code', code, code_verifier: pkce().v, client_id: CID, redirect_uri: CB}))).j.error === 'invalid_grant', 'code_verifier errado: invalid_grant');
  const reg2 = await req('/oauth/register', jpost({client_name: 'Outro', redirect_uris: [CB]}));
  ok((await req('/oauth/token', form({grant_type: 'authorization_code', code, code_verifier: P.v, client_id: reg2.j.client_id, redirect_uri: CB}))).j.error === 'invalid_grant', 'código de outro cliente: invalid_grant');
  const tok = await req('/oauth/token', form({grant_type: 'authorization_code', code, code_verifier: P.v, client_id: CID, redirect_uri: CB, resource: B + '/mcp'}));
  ok(tok.s === 200 && /^fja_/.test(tok.j.access_token) && /^fjr_/.test(tok.j.refresh_token) && tok.j.token_type === 'Bearer' && tok.j.expires_in === 3600 && tok.h.get('cache-control') === 'no-store', 'troca do código por tokens', tok.j);
  ok((await req('/oauth/token', form({grant_type: 'authorization_code', code, code_verifier: P.v, client_id: CID, redirect_uri: CB}))).j.error === 'invalid_grant', 'código não pode ser usado duas vezes');
  ok(!tok.t.includes('rt-ana'), 'o refresh token do Firebase não aparece em texto nos tokens');
  let AT = tok.j.access_token; const RT = tok.j.refresh_token;

  // ---------- MCP ----------
  const mcp = (body, tkn = AT, h = {}) => req('/mcp', jpost(body, {Authorization: 'Bearer ' + tkn, Accept: 'application/json, text/event-stream', ...h}));
  const call = async (name, args = {}, tkn) => { const r = await mcp({jsonrpc: '2.0', id: 9, method: 'tools/call', params: {name, arguments: args}}, tkn); return {r, out: r.j && r.j.result && r.j.result.structuredContent, res: r.j && r.j.result}; };
  const init = await mcp({jsonrpc: '2.0', id: 1, method: 'initialize', params: {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 't', version: '1'}}});
  ok(init.s === 200 && init.j.result.protocolVersion === '2025-06-18' && init.j.result.capabilities.tools && init.j.result.serverInfo.name === 'forja' && /get_profile/.test(init.j.result.instructions), 'initialize negocia a versão e traz instruções', init.j);
  ok((await mcp({jsonrpc: '2.0', id: 1, method: 'initialize', params: {protocolVersion: '1999-01-01'}})).j.result.protocolVersion === '2025-11-25', 'versão desconhecida: responde com a mais recente');
  const note = await mcp({jsonrpc: '2.0', method: 'notifications/initialized'});
  ok(note.s === 202 && note.t === '', 'notificação recebe 202 sem corpo');
  ok((await req('/mcp', {method: 'GET', headers: {Authorization: 'Bearer ' + AT}})).s === 405, 'GET /mcp: 405 (sem fluxo SSE)');
  ok((await mcp({jsonrpc: '2.0', id: 2, method: 'ping'})).j.result !== undefined, 'ping');
  const tl = await mcp({jsonrpc: '2.0', id: 3, method: 'tools/list'});
  const names = tl.j.result.tools.map(t => t.name);
  ok(['get_profile', 'get_training_summary', 'list_workouts', 'get_workout', 'list_exercises', 'get_exercise_progress', 'get_personal_records', 'get_routines', 'get_body_measurements', 'search', 'fetch'].every(n => names.includes(n)), 'tools/list com as 11 ferramentas', names);
  ok(tl.j.result.tools.every(t => t.annotations.readOnlyHint === true && t.inputSchema.type === 'object' && t.title), 'todas marcadas como somente leitura, com título e esquema');
  ok((await mcp({jsonrpc: '2.0', id: 4, method: 'nada'})).j.error.code === -32601, 'método desconhecido: -32601');
  ok((await mcp({jsonrpc: '2.0', id: 4, method: 'tools/call', params: {name: 'apagar_tudo'}})).j.error.code === -32602, 'ferramenta desconhecida: -32602');
  ok((await mcp({jsonrpc: '2.0', id: 1, method: 'ping'}, AT, {'MCP-Protocol-Version': '1999-01-01'})).s === 400, 'cabeçalho MCP-Protocol-Version inválido: 400');

  let x = await call('get_profile');
  ok(x.out && x.out.name === 'Ana Souza' && x.out.age >= 31 && x.out.height_cm === 165 && x.out.body_weight_kg === 63.1 && x.out.active_routine.name === 'ABC Ana' && x.out.totals.workouts === 5 && x.out.totals.last_workout === dAgo(1), 'get_profile: perfil, peso atual, rotina e totais (só treinos concluídos)', x.out);
  ok(x.res.content[0].type === 'text' && JSON.parse(x.res.content[0].text).name === 'Ana Souza', 'resposta também em texto JSON (clientes antigos)');

  x = await call('list_workouts', {limit: 2});
  ok(x.out.total === 5 && x.out.workouts.length === 2 && x.out.workouts[0].id === 's5' && x.out.next_cursor === '2', 'list_workouts: mais recente primeiro, com paginação', x.out);
  const sup = (await call('list_workouts', {exercise: 'supino reto', limit: 10})).out;
  ok(sup.total === 3 && sup.exercise.name === 'Supino reto com barra', 'list_workouts filtrado por exercício pelo nome', sup);
  const s4 = (await call('list_workouts', {from: dAgo(5), to: dAgo(2)})).out.workouts[0];
  ok(s4.id === 's4' && s4.work_sets === 4 && s4.volume_kg === 45 * 8 + 45 * 7 + 42.5 * 8 + 37.5 * 12 && s4.records.includes('Supino reto com barra'), 's4: séries válidas, volume e recorde', s4);

  x = await call('get_workout', {id: 's1'});
  const w1 = x.out.workouts[0]; const ex1 = w1.exercises[0];
  ok(w1.work_sets === 5 && ex1.sets.length === 4 && ex1.sets[0].type === 'aquecimento' && ex1.best_set === '40 kg × 10' && ex1.est_1rm_kg === 53.3, 'get_workout: todas as séries, aquecimento fora das contas, força estimada', w1);
  x = await call('get_workout', {date: dAgo(10)});
  ok(x.out.workouts[0].note === 'joelho ok' && x.out.workouts[0].exercises[1].name === 'Remada no banco do parque', 'get_workout por data, com exercício personalizado e nota');
  ok((await call('get_workout', {id: 's6'})).res.isError === true, 'treino em andamento não aparece');
  ok((await call('get_workout', {date: '2026-13-45'})).res.isError === true, 'data inválida: erro da ferramenta, não do protocolo');

  x = await call('list_exercises');
  ok(x.out.total === 4 && x.out.exercises[0].last_date === dAgo(1), 'list_exercises: só os registrados, mais recentes primeiro', x.out);
  ok((await call('list_exercises', {muscle: 'costas'})).out.total === 2, 'list_exercises filtra por músculo');

  x = await call('get_exercise_progress', {exercise: 'supino reto'});
  const pr = x.out;
  ok(pr.found && pr.exercise.id === 'supino-reto-barra' && pr.workouts_total === 3 && pr.records.heaviest.kg === 45 && pr.records.best_est_1rm.kg === 57 && pr.history.length === 3 && pr.history[2].top_set === '45 kg × 8', 'get_exercise_progress: histórico e recordes', pr);
  ok(pr.change && pr.change.from === 53.3 && pr.change.to === 57 && pr.change.change === 3.7, 'variação da força estimada no período', pr.change);
  ok(pr.prescription[0].reps === '8-12' && pr.prescription[0].rest_s === 120 && pr.prescription[0].note === 'banco no 3º furo', 'prescrição do plano ativo', pr.prescription);
  x = await call('get_exercise_progress', {exercise: 'supino'});
  ok(x.out.found === true && x.out.exercise.id === 'supino-reto-barra', '"supino" escolhe o único supino que a pessoa treina', x.out.exercise);
  x = await call('get_exercise_progress', {exercise: 'remada parque'});
  ok(x.out.found && x.out.exercise.custom && x.out.records.most_reps.reps === 18 && x.out.change.metric === 'max_reps', 'exercício personalizado sem carga: progresso por repetições', x.out);
  x = await call('get_exercise_progress', {exercise: 'xyzw'});
  ok(x.out.found === false, 'exercício inexistente: found false');

  x = await call('get_training_summary', {period_days: 30});
  const ts = x.out;
  ok(ts.current.workouts === 4 && ts.previous.workouts === 1 && ts.change.workouts === 3 && ts.current.total_minutes === 260, 'resumo: período atual × anterior', ts.current);
  ok(ts.sets_by_muscle.find(m => m.muscle === 'Peito').sets === 5 && ts.records.length >= 3 && ts.biggest_gains.some(g => g.exercise === 'Supino reto com barra'), 'resumo: séries por músculo, recordes e maiores ganhos', ts);

  x = await call('get_personal_records');
  ok(x.out.exercises[0].exercise === 'Agachamento livre com barra' || x.out.exercises[0].best_est_1rm_kg >= x.out.exercises[1].best_est_1rm_kg, 'recordes ordenados pela força estimada');
  ok(x.out.recent_records.length >= 3, 'recordes quebrados recentemente', x.out.recent_records);

  x = await call('get_routines');
  const r1 = x.out.routines.find(r => r.id === 'r1');
  ok(r1.active && r1.schedule.segunda === 'Treino A' && r1.schedule.quarta === 'Treino B' && r1.next_workout === 'Treino A' && r1.workouts[1].exercises[1].name === 'Remada no banco do parque', 'get_routines: ativa, agenda, próximo treino', r1);

  x = await call('get_body_measurements');
  ok(x.out.latest.weight_kg.value === 63.1 && x.out.change.weight_kg.change === 0.7 && x.out.change.waist_cm.change === -1.5 && x.out.entries.length === 2, 'get_body_measurements: atual e variação', x.out);

  x = await call('search', {query: 'puxada'});
  ok(x.out.results.some(r => r.id === 'exercise:puxada-neutra') && x.out.results.every(r => r.url && r.title), 'search acha exercício', x.out);
  x = await call('search', {query: dAgo(3)});
  ok(x.out.results.some(r => r.id === 'workout:s4'), 'search por data');
  x = await call('fetch', {id: 'workout:s4'});
  ok(x.out.title.startsWith('Treino A') && JSON.parse(x.out.text).id === 's4', 'fetch devolve o conteúdo completo');

  // ---------- isolamento entre contas ----------
  const P2 = pkce(); const pg2 = await req('/oauth/authorize?' + new URLSearchParams({response_type: 'code', client_id: CID, redirect_uri: CB, state: 'b', code_challenge: P2.c, code_challenge_method: 'S256'}));
  const t2 = /const T = "([^"]+)"/.exec(pg2.t)[1];
  const c2 = new URL((await req('/oauth/authorize', jpost({ticket: t2, approve: true, refresh_token: 'rt-bia'}, {Origin: B}))).j.location).searchParams.get('code');
  const BT = (await req('/oauth/token', form({grant_type: 'authorization_code', code: c2, code_verifier: P2.v, client_id: CID}))).j.access_token;
  x = await call('list_workouts', {}, BT);
  ok(x.out.total === 1 && x.out.workouts[0].name === 'Treino da Bia', 'cada conta só vê os próprios treinos');
  ok((await call('get_workout', {id: 's1'}, BT)).res.isError === true, 'Bia não acessa treino da Ana pelo id');

  // ---------- tokens inválidos ----------
  const bad = await mcp({jsonrpc: '2.0', id: 1, method: 'tools/list'}, AT.slice(0, -3) + 'abc');
  ok(bad.s === 401 && /error="invalid_token"/.test(bad.h.get('www-authenticate')), 'token adulterado: 401 invalid_token');
  ok((await mcp({jsonrpc: '2.0', id: 1, method: 'tools/list'}, RT)).s === 401, 'refresh token não serve como token de acesso');
  ok((await mcp({jsonrpc: '2.0', id: 1, method: 'tools/list'}, code)).s === 401, 'código não serve como token de acesso');

  // ---------- renovação ----------
  const rf = await req('/oauth/token', form({grant_type: 'refresh_token', refresh_token: RT, client_id: CID}));
  ok(rf.s === 200 && rf.j.access_token && rf.j.refresh_token !== RT, 'renovação emite novos tokens (rotação)', rf.j);
  AT = rf.j.access_token;
  ok((await call('get_profile')).out.name === 'Ana Souza', 'token renovado funciona');

  // ---------- desconectar no app (geração) ----------
  google.db.ana.find(r => r.type === 'prefs').data.prefs.mcpGen = 1; reset();
  x = await call('get_profile');
  ok(x.r.s === 401 && /invalid_token/.test(x.r.h.get('www-authenticate')), '"Desconectar apps de IA" derruba o token na hora');
  ok((await req('/oauth/token', form({grant_type: 'refresh_token', refresh_token: rf.j.refresh_token, client_id: CID}))).j.error === 'invalid_grant', '... e a renovação também');
  google.db.ana.find(r => r.type === 'prefs').data.prefs.mcpGen = 0; reset();

  // ---------- login revogado no Firebase ----------
  users['rt-ana'].revoked = true; reset();
  x = await call('get_profile');
  ok(x.r.s === 401, 'senha trocada ou sessão revogada no Firebase: 401');
  users['rt-ana'].revoked = false; reset();

  // ---------- cliente confidencial ----------
  const rc = await req('/oauth/register', jpost({client_name: 'Servidor', redirect_uris: ['https://app.exemplo.com/cb'], token_endpoint_auth_method: 'client_secret_basic'}));
  ok(rc.s === 201 && rc.j.client_secret, 'cliente confidencial recebe segredo');
  const P3 = pkce(); const pg3 = await req('/oauth/authorize?' + new URLSearchParams({response_type: 'code', client_id: rc.j.client_id, redirect_uri: 'https://app.exemplo.com/cb', code_challenge: P3.c, code_challenge_method: 'S256'}));
  const c3 = new URL((await req('/oauth/authorize', jpost({ticket: /const T = "([^"]+)"/.exec(pg3.t)[1], approve: true, refresh_token: 'rt-ana'}, {Origin: B}))).j.location).searchParams.get('code');
  ok((await req('/oauth/token', form({grant_type: 'authorization_code', code: c3, code_verifier: P3.v, client_id: rc.j.client_id}))).s === 401, 'sem o segredo: invalid_client');
  const basic = 'Basic ' + Buffer.from(encodeURIComponent(rc.j.client_id) + ':' + encodeURIComponent(rc.j.client_secret)).toString('base64');
  ok((await req('/oauth/token', {...form({grant_type: 'authorization_code', code: c3, code_verifier: P3.v}), headers: {'Content-Type': 'application/x-www-form-urlencoded', Authorization: basic}})).s === 200, 'com client_secret_basic: tokens emitidos');

  // ---------- Client ID Metadata Document (cliente identificado por URL) ----------
  const O = require('../api/_lib/oauth'); const realFetch = global.fetch;
  const CURL = 'https://claude.ai/oauth/mcp-oauth-client-metadata';
  global.fetch = async (u, o) => String(u) === CURL ? new Response(JSON.stringify({client_id: CURL, client_name: 'Claude', redirect_uris: [CB], token_endpoint_auth_method: 'none'}), {status: 200}) : realFetch(u, o);
  const P4 = pkce();
  const pg4 = await req('/oauth/authorize?' + new URLSearchParams({response_type: 'code', client_id: CURL, redirect_uri: CB, state: 'm', code_challenge: P4.c, code_challenge_method: 'S256'}));
  ok(pg4.s === 200 && pg4.t.includes('Conectar Claude ao MalhAí'), 'cliente por URL (CIMD): metadados lidos e tela exibida');
  const c4 = new URL((await req('/oauth/authorize', jpost({ticket: /const T = "([^"]+)"/.exec(pg4.t)[1], approve: true, refresh_token: 'rt-ana'}, {Origin: B}))).j.location).searchParams.get('code');
  ok((await req('/oauth/token', form({grant_type: 'authorization_code', code: c4, code_verifier: P4.v, client_id: CURL}))).s === 200, 'cliente por URL troca o código');
  global.fetch = realFetch;
  ok(O._test.redirectMatch(['http://127.0.0.1:3000/cb'], 'http://127.0.0.1:51234/cb') && !O._test.redirectMatch(['https://a.com/cb'], 'https://a.com/cb2'), 'endereço local aceita outra porta (RFC 8252), https exige igualdade');

  // ---------- sem MCP_SECRET ----------
  const sec = process.env.MCP_SECRET; delete process.env.MCP_SECRET; delete require.cache[require.resolve('../api/_lib/crypto')];
  // a chave já foi derivada nesta instância; a checagem é feita na primeira derivação, então testamos o módulo isolado
  const Cx = require('../api/_lib/crypto'); let threw = false; try { Cx.keys(); } catch (e) { threw = e instanceof Cx.ConfigError; }
  ok(threw, 'sem MCP_SECRET o servidor recusa com erro de configuração');
  process.env.MCP_SECRET = sec;

  // ---------- tela de consentimento no navegador (SDK do Firebase simulado) ----------
  try {
    const {chromium} = require('playwright');
    const br = await chromium.launch();
    const fake = signed => `export function initializeApp(c){ return {c}; }`;
    const authMod = signed => `
      let cur = ${signed ? `{email: 'ana@x.com', displayName: 'Ana Souza', emailVerified: true, refreshToken: 'rt-ana', providerData: [{providerId: 'password'}], reload: async () => {}, getIdToken: async () => 'x'}` : 'null'};
      const subs = [];
      export const indexedDBLocalPersistence = {}, browserLocalPersistence = {}, browserPopupRedirectResolver = {};
      export function initializeAuth(){ return {get currentUser(){ return cur; }}; }
      export async function getRedirectResult(){ return null; }
      export function onAuthStateChanged(a, f){ subs.push(f); setTimeout(() => f(cur), 10); return () => {}; }
      export async function signOut(){ cur = null; subs.forEach(f => f(null)); }
      export class GoogleAuthProvider { setCustomParameters(){} }
      export async function signInWithPopup(){ cur = {email: 'bia@gmail.com', displayName: 'Bia', emailVerified: true, refreshToken: 'rt-bia', providerData: [{providerId: 'google.com'}], reload: async () => {}}; subs.forEach(f => f(cur)); }
      export async function signInWithRedirect(){}
      export async function signInWithEmailAndPassword(a, e, p){ if (p !== 'certa') throw Object.assign(new Error('x'), {code: 'auth/invalid-credential'}); cur = {email: e, emailVerified: true, refreshToken: 'rt-ana', providerData: [{providerId: 'password'}], reload: async () => {}}; subs.forEach(f => f(cur)); }
      export async function sendEmailVerification(){}`;
    for (const signed of [true, false]){
      const ctx = await br.newContext(); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.route('**/vendor/firebase-13.2.0/firebase-app.js', r => r.fulfill({contentType: 'text/javascript', body: fake(signed)}));
      await p.route('**/vendor/firebase-13.2.0/firebase-auth.js', r => r.fulfill({contentType: 'text/javascript', body: authMod(signed)}));
      let landed = null; await p.route('https://claude.ai/**', r => { landed = r.request().url(); r.fulfill({body: 'ok'}); });
      const P5 = pkce();
      await p.goto(B + '/oauth/authorize?' + new URLSearchParams({response_type: 'code', client_id: CID, redirect_uri: CB, state: 'ui', code_challenge: P5.c, code_challenge_method: 'S256'}));
      if (signed){
        await p.waitForSelector('#signed:not([hidden])');
        ok((await p.textContent('#email')) === 'ana@x.com', 'tela: quem já entrou no MalhAí só confirma');
        await p.screenshot({path: '/tmp/consent_signed.png', fullPage: true});
        await p.click('#allow');
      } else {
        await p.waitForSelector('#login:not([hidden])');
        await p.fill('#em', 'ana@x.com'); await p.fill('#pw', 'errada'); await p.click('#form button[type=submit]');
        await p.waitForFunction(() => document.getElementById('msg').textContent.includes('incorretos'));
        ok(true, 'tela: senha errada mostra o erro');
        await p.screenshot({path: '/tmp/consent_login.png', fullPage: true});
        await p.fill('#pw', 'certa'); await p.click('#form button[type=submit]');
        await p.waitForSelector('#signed:not([hidden])'); await p.click('#allow');
      }
      await p.waitForFunction(() => location.href.startsWith('https://claude.ai'), null, {timeout: 8000}).catch(() => {});
      const lu = landed && new URL(landed);
      ok(lu && lu.searchParams.get('state') === 'ui' && /^fjc_/.test(lu.searchParams.get('code')), `tela (${signed ? 'logado' : 'login por e-mail'}): Permitir volta para o app com o código`, landed);
      const tk = lu && await req('/oauth/token', form({grant_type: 'authorization_code', code: lu.searchParams.get('code'), code_verifier: P5.v, client_id: CID}));
      ok(tk && tk.s === 200, 'código vindo da tela vira token');
      ok(!errs.length, 'tela sem erros de JavaScript', errs);
      await ctx.close();
    }
    await br.close();
  } catch (e) { ok(false, 'teste da tela no navegador: ' + e.message); }

  /* CSP: as origens do Google liberadas na tela de consentimento são as mesmas do site (firebase.json) */
  try {
    const {CSP_GOOGLE} = require('../api/_lib/http');
    const fb = require('../firebase.json');
    const siteCsp = (fb.hosting.headers.find(h => h.source === '**/*.*').headers.find(x => x.key === 'Content-Security-Policy') || {}).value || '';
    const dir = name => (siteCsp.split(';').map(x => x.trim()).find(x => x.startsWith(name + ' ')) || '').split(/\s+/);
    const faltam = [['script-src', CSP_GOOGLE.script], ['img-src', CSP_GOOGLE.img], ['connect-src', CSP_GOOGLE.connect], ['frame-src', CSP_GOOGLE.frame]]
      .flatMap(([d, list]) => list.filter(o => !dir(d).includes(o)).map(o => d + ' ' + o));
    ok(!faltam.length && !/unsafe-inline'[^;]*;/.test(siteCsp.split(';').find(x => x.includes('script-src')) + ';'), 'CSP do site e da tela de consentimento com as mesmas origens, sem script inline liberado', faltam);
    const reg2 = await req('/oauth/register', jpost({redirect_uris: ['https://claude.ai/api/mcp/auth_callback'], client_name: 'CSP'}));
    const pg = await fetch(B + '/oauth/authorize?' + new URLSearchParams({response_type: 'code', client_id: reg2.j.client_id, redirect_uri: 'https://claude.ai/api/mcp/auth_callback', code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', code_challenge_method: 'S256', state: 'x'}));
    const csp = pg.headers.get('content-security-policy') || '', body = await pg.text();
    const n = (csp.match(/'nonce-([^']+)'/) || [])[1];
    ok(n && body.includes(`<script type="module" nonce="${n}">`) && !/<script(?![^>]*\b(src|nonce)=)/.test(body), 'tela de consentimento: só o script com o nonce da resposta roda');
  } catch (e) { ok(false, 'checagem da CSP: ' + e.message); }

  console.log(`\n${pass} ok, ${fail} falhas`);
  dev.close(); google.srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
