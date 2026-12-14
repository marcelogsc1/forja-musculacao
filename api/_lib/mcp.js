'use strict';
/* Endpoint MCP (transporte Streamable HTTP, sem estado): POST com JSON-RPC, resposta em JSON.
   Não abre fluxo SSE (GET responde 405, como a especificação permite) e não cria sessão.
   Toda chamada exige o token de acesso; as ferramentas leem os dados com o login da própria pessoa. */
const CFG = require('./config');
const H = require('./http');
const FB = require('./firebase');
const O = require('./oauth');
const {Model} = require('./data');
const {BY_NAME, listed, ToolError} = require('./tools');

const INSTRUCTIONS = `MalhAí é um app de musculação. Este servidor dá acesso de leitura aos dados de treino da pessoa conectada.
- Comece por get_profile para ter o contexto (objetivo, nível, rotina ativa, datas).
- Visão geral de um período: get_training_summary. Treinos: list_workouts e get_workout. Um exercício: get_exercise_progress (aceita o nome em português).
- Pesos em kg, medidas em cm, descanso em segundos. Séries de aquecimento não entram nas contas. Força estimada (est_1rm_kg) usa a fórmula de Epley.
- Os nomes de exercícios estão em português do Brasil. Responda no idioma da pessoa.
- Se um nome de exercício for ambíguo, mostre as opções em vez de escolher sozinho.`;

const rpcErr = (id, code, message, data) => ({jsonrpc: '2.0', id: id ?? null, error: {code, message, ...(data ? {data} : {})}});
const rpcOk = (id, result) => ({jsonrpc: '2.0', id, result});

class Unauthorized extends Error {}

async function loadModel(ctx){
  if (ctx.model) return ctx.model;
  const t = ctx.token;
  let s;
  try {
    s = await FB.session(t.f, ctx.base);
    if (s.uid !== t.u || FB.eligible(s)) throw new Unauthorized();
    const m = new Model(await FB.records(s, ctx.base), CFG.timeZone);
    if (m.gen !== t.g) throw new Unauthorized();   // a pessoa desconectou os apps de IA no MalhAí
    return (ctx.model = m);
  } catch (e) {
    if (e instanceof FB.AuthError || e instanceof Unauthorized) throw new Unauthorized();
    throw e;
  }
}

async function handle(msg, ctx){
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string'){
    return msg && msg.id !== undefined ? rpcErr(msg.id, -32600, 'Invalid Request') : rpcErr(null, -32600, 'Invalid Request');
  }
  const isNote = !('id' in msg);
  const {id, method} = msg; const p = msg.params || {};
  if (isNote) return null;   // notifications/initialized, notifications/cancelled etc.: só confirma com 202
  switch (method){
    case 'initialize': {
      const asked = p.protocolVersion; const v = CFG.protocolVersions.includes(asked) ? asked : CFG.protocolVersions[0];
      return rpcOk(id, {protocolVersion: v, capabilities: {tools: {listChanged: false}},
        serverInfo: {name: 'forja', title: 'MalhAí', version: CFG.version, websiteUrl: ctx.base, icons: [{src: ctx.base + '/icons/icon-192.png', mimeType: 'image/png', sizes: ['192x192']}]},
        instructions: INSTRUCTIONS});
    }
    case 'ping': return rpcOk(id, {});
    case 'tools/list': return rpcOk(id, {tools: listed});
    case 'resources/list': return rpcOk(id, {resources: []});
    case 'resources/templates/list': return rpcOk(id, {resourceTemplates: []});
    case 'prompts/list': return rpcOk(id, {prompts: []});
    case 'tools/call': {
      const tool = BY_NAME.get(p.name);
      if (!tool) return rpcErr(id, -32602, `Unknown tool: ${p.name}`);
      const args = p.arguments && typeof p.arguments === 'object' && !Array.isArray(p.arguments) ? p.arguments : {};
      const m = await loadModel(ctx);   // Unauthorized sobe e vira 401
      try {
        const out = tool.run(m, args, ctx);
        return rpcOk(id, {content: [{type: 'text', text: JSON.stringify(out)}], structuredContent: out, isError: false});
      } catch (e) {
        if (!(e instanceof ToolError)) console.error('tool', p.name, e);
        return rpcOk(id, {content: [{type: 'text', text: e instanceof ToolError ? e.message : 'Erro ao ler os dados. Tente de novo.'}], isError: true});
      }
    }
    default: return rpcErr(id, -32601, `Method not found: ${method}`);
  }
}

async function endpoint(req, res, base){
  if (req.method === 'GET' || req.method === 'DELETE') return H.json(res, 405, rpcErr(null, -32000, 'Method not allowed. Use POST.'), {Allow: 'POST'});
  if (req.method !== 'POST') return H.json(res, 405, rpcErr(null, -32000, 'Method not allowed'), {Allow: 'POST'});
  const pv = req.headers['mcp-protocol-version'];
  if (pv && !CFG.protocolVersions.includes(pv)) return H.json(res, 400, rpcErr(null, -32600, `Unsupported MCP-Protocol-Version: ${pv}`));

  const auth = O.bearer(req, base);
  if (auth.status !== 'ok') return H.json(res, 401, rpcErr(null, -32001, 'Unauthorized'), {'WWW-Authenticate': O.challenge(base, auth.status === 'invalid' ? 'invalid_token' : null)});

  let body;
  try { body = await H.body(req); } catch (e) { return H.json(res, 400, rpcErr(null, -32700, 'Parse error')); }
  const ctx = {base, token: auth.t, model: null};
  const batch = Array.isArray(body); const msgs = batch ? body : [body];
  if (!msgs.length) return H.json(res, 400, rpcErr(null, -32600, 'Invalid Request'));
  const out = [];
  try {
    for (const msg of msgs){ const r = await handle(msg, ctx); if (r) out.push(r); }
  } catch (e) {
    if (e instanceof Unauthorized) return H.json(res, 401, rpcErr(null, -32001, 'Unauthorized'), {'WWW-Authenticate': O.challenge(base, 'invalid_token')});
    console.error('mcp', e);
    const id = msgs.length === 1 ? msgs[0].id : null;
    return H.json(res, 503, rpcErr(id, -32603, 'O MalhAí não respondeu agora. Tente de novo em instantes.'));
  }
  if (!out.length) { res.statusCode = 202; return res.end(); }
  return H.json(res, 200, batch ? out : out[0]);
}

module.exports = {endpoint, handle};
