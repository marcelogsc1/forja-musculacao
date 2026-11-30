/* Gera api/_lib/catalog.json (usado pelo servidor MCP) a partir do catálogo do app.
   Rode sempre que mudar www/js/catalog.js, templates.js ou os apelidos em instructions.js:
     node tools/gen_mcp_catalog.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const W = path.join(__dirname, '..', 'www', 'js');
const ctx = vm.createContext({console});
const run = (f, tail) => vm.runInContext(fs.readFileSync(path.join(W, f), 'utf8') + '\n' + tail, ctx, {filename: f});
const CAT = run('catalog.js', ';CAT');
const T = run('templates.js', ';({MUSC, EQUIP})');
let ALIAS = {};
try { ALIAS = run('instructions.js', ';typeof EX_ALIAS !== "undefined" ? EX_ALIAS : {}'); } catch (e) { console.warn('apelidos não lidos:', e.message); }
const ex = {};
for (const [id, e] of Object.entries(CAT)) ex[id] = [e.n, e.m, e.e, e.p || '', (e.pri || []).join(' '), (e.sec || []).join(' '), ALIAS[id] || ''];
const out = {v: 1, fields: ['name', 'muscle', 'equipment', 'pattern', 'primary', 'secondary', 'alias'], muscles: T.MUSC, equipment: T.EQUIP, ex};
fs.writeFileSync(path.join(__dirname, '..', 'api', '_lib', 'catalog.json'), JSON.stringify(out));
console.log('catalog.json:', Object.keys(ex).length, 'exercícios,', Object.keys(ALIAS).length, 'apelidos');
