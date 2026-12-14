/* Servidor local que imita a Vercel: serve www/ e manda as rotas do MCP para api/forja.js (mesmos rewrites de vercel.json).
   Uso: MCP_SECRET=... node tools/mcp-dev.js [porta]   (padrão 8787) */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const handler = require(path.join(ROOT, 'api', 'forja.js'));
const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'};

function rewrite(p){
  for (const r of V.rewrites || []){
    const re = new RegExp('^' + r.source.replace(/[.]/g, '\\.').replace(/\/:path\*/, '(?:/.*)?') + '$');
    if (re.test(p)) return r.destination;
  }
  return null;
}

function create(){
  return http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const dest = rewrite(u.pathname) || (u.pathname.startsWith('/api/forja') ? u.pathname + u.search : null);
    if (dest){
      const d = new URL(dest, 'http://x'); for (const [k, v] of u.searchParams) if (!d.searchParams.has(k)) d.searchParams.set(k, v);
      req.url = d.pathname + d.search; return handler(req, res);
    }
    let f = path.join(ROOT, 'www', decodeURIComponent(u.pathname));
    if (!f.startsWith(path.join(ROOT, 'www'))) { res.statusCode = 403; return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    fs.readFile(f, (e, b) => { if (e){ res.statusCode = 404; return res.end('404'); } res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); res.end(b); });
  });
}

if (require.main === module){
  const port = +process.argv[2] || 8787;
  create().listen(port, () => console.log('MalhAí MCP local em http://localhost:' + port + '/mcp'));
}
module.exports = {create, rewrite};
