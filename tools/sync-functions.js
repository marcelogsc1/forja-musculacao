/* Copia api/ (servidor MCP do MalhAí) para functions/api antes do deploy no Firebase.
   A fonte única continua em api/, que também atende a Vercel enquanto ela estiver no ar. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'api'), DST = path.join(ROOT, 'functions', 'api');
fs.rmSync(DST, {recursive: true, force: true});
fs.cpSync(SRC, DST, {recursive: true});
console.log('api/ copiado para functions/api');
