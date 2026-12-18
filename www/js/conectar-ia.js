/* Página de instruções do conector: mostra o endereço do servidor MCP deste site e copia com um toque. */
document.getElementById('u').textContent = location.origin.startsWith('http') && !/localhost|127\.0\.0\.1/.test(location.hostname) ? location.origin + '/mcp' : 'https://malhai-fit.com.br/mcp';
document.getElementById('cp').onclick = async e => { try { await navigator.clipboard.writeText(document.getElementById('u').textContent); e.target.textContent = 'Copiado'; } catch (x) { getSelection().selectAllChildren(document.getElementById('u')); } };
