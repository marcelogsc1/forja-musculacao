/* Abertura animada: começa quando as imagens estão prontas (sem piscar vazio), dura no mínimo uma rosca completa
   e some quando o app carrega (splashDone); 6 s de segurança. Precisa vir logo depois do bloco #splash no index.html.
   v4.57: saiu do index.html para um arquivo próprio, por causa da política de segurança (CSP). */
(function(){var s=document.getElementById('splash');if(!s)return;var MIN=1250,t0=0,ok=false,gone=false,rm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function go(){if(t0)return;t0=performance.now();s.classList.add('go');}
function out(){if(gone)return;gone=true;s.classList.add('out');setTimeout(function(){s.remove();},380);}
Promise.all([].map.call(s.querySelectorAll('img'),function(i){return i.decode?i.decode().catch(function(){}):0;})).then(go);setTimeout(go,700);
window.splashDone=function(){if(ok)return;ok=true;var min=rm?250:MIN;(function wait(){if(!t0)return setTimeout(wait,50);setTimeout(out,Math.max(0,min-(performance.now()-t0)));})();};
setTimeout(out,6000);})();
