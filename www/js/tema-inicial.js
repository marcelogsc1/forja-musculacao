/* Pinta o tema antes do primeiro desenho, para não piscar. O padrão é o escuro; o app guarda a escolha em forja.theme.
   v4.57: saiu do index.html para um arquivo próprio; a política de segurança (CSP) não aceita script escrito dentro da página. */
(function(){var t='dark';try{t=localStorage.getItem('forja.theme')||'dark';}catch(e){}if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);})();
