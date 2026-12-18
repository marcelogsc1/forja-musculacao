'use strict';
/* Telas do servidor: login e consentimento ("Conectar ChatGPT ao MalhAí") e página de erro.
   O login usa o mesmo Firebase do app, então quem já entrou no MalhAí neste navegador só confirma. */
const {esc} = require('./http');

const CSS = `
@font-face{font-family:Geist;src:url(/fonts/geist-latin-wght-normal.woff2) format('woff2');font-weight:100 900;font-display:swap}
:root{--bg:#F4F3F1;--card:#fff;--ink:#17181A;--ink2:#3C3E42;--muted:#6B6D72;--line:rgba(20,20,24,.09);--ember:#E8541A;--ember2:#F59E2A;--soft:rgba(232,84,26,.09);--err:#C2341B}
@media (prefers-color-scheme:dark){:root{--bg:#0E0F11;--card:#17181B;--ink:#F2F2F0;--ink2:#C9CACD;--muted:#8E9095;--line:rgba(255,255,255,.09);--ember:#FF6B2C;--ember2:#FFB443;--soft:rgba(255,107,44,.13);--err:#FF7A5C}}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 Geist,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:440px;margin:0 auto;padding:28px 20px 40px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:.06em;font-size:15px;margin-bottom:22px}.brand img{width:30px;height:30px;border-radius:9px}
.card{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:22px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 16px 40px -28px rgba(0,0,0,.35)}
h1{font-size:22px;line-height:1.25;margin:0 0 6px;letter-spacing:-.01em}
.sub{color:var(--muted);margin:0 0 18px;font-size:14px}
.pair{display:flex;align-items:center;gap:10px;margin-bottom:16px}
.pair .av{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;font-weight:700;background:var(--soft);color:var(--ember);font-size:17px}
.pair .ln{flex:1;height:2px;background:repeating-linear-gradient(90deg,var(--line) 0 6px,transparent 6px 10px)}
.pair img{width:42px;height:42px;border-radius:12px}
ul.scopes{list-style:none;margin:0 0 6px;padding:0}
ul.scopes li{display:flex;gap:10px;padding:9px 0;border-top:1px solid var(--line);font-size:14px;color:var(--ink2)}
ul.scopes li:first-child{border-top:0}
ul.scopes svg{flex:none;width:18px;height:18px;margin-top:2px;stroke:var(--ember);fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.ro{display:flex;gap:8px;align-items:center;background:var(--soft);color:var(--ink2);border-radius:12px;padding:10px 12px;font-size:13px;margin:12px 0 18px}
.ro b{color:var(--ink)}
.who{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--line);border-radius:14px;margin-bottom:14px}
.who .dot{width:34px;height:34px;border-radius:50%;background:var(--soft);color:var(--ember);display:grid;place-items:center;font-weight:700}
.who .t{flex:1;min-width:0}.who .t b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.who .t span{font-size:12px;color:var(--muted)}
button,.btn{appearance:none;border:0;border-radius:14px;font:inherit;font-weight:650;cursor:pointer;padding:13px 16px;width:100%;display:flex;align-items:center;justify-content:center;gap:10px}
.primary{background:linear-gradient(180deg,var(--ember),color-mix(in srgb,var(--ember) 85%,#000));color:#fff}
.ghost{background:transparent;color:var(--ink2);border:1px solid var(--line);margin-top:10px}
.link{background:none;color:var(--ember);padding:4px;width:auto;font-weight:600;font-size:13px;display:inline}
.g{background:var(--card);color:var(--ink);border:1px solid var(--line)}
.g svg{width:18px;height:18px}
.or{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12px;margin:14px 0}.or:before,.or:after{content:"";flex:1;height:1px;background:var(--line)}
label{display:block;font-size:12px;color:var(--muted);margin:10px 0 4px}
input{width:100%;font:inherit;padding:12px 13px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
input:focus{outline:2px solid color-mix(in srgb,var(--ember) 40%,transparent);border-color:transparent}
.err{color:var(--err);font-size:13px;margin:10px 0 0;min-height:1px}
.foot{color:var(--muted);font-size:12px;text-align:center;margin-top:18px}
.spin{width:22px;height:22px;border-radius:50%;border:2.5px solid var(--line);border-top-color:var(--ember);animation:s .8s linear infinite;margin:18px auto}
@keyframes s{to{transform:rotate(360deg)}}
[hidden]{display:none!important}
button[disabled]{opacity:.6;cursor:default}
`;

const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
const SCOPES = ['Perfil, objetivo e nível', 'Treinos feitos, com séries, cargas e repetições', 'Progressão e recordes de cada exercício', 'Rotinas e plano de treino', 'Peso e medidas corporais'];
const GOOGLE = '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

function shell(title, inner){
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><title>${esc(title)}</title><link rel="icon" href="/icons/favicon-48.png"><style>${CSS}</style></head>
<body><main><div class="brand"><img src="/icons/icon-192.png" alt="">MalhAí</div>${inner}</main></body></html>`;
}

function errorPage(title, text){
  return shell(title, `<div class="card"><h1>${esc(title)}</h1><p class="sub" style="margin:0">${esc(text)}</p></div><p class="foot">Volte para o app de onde você veio e tente conectar de novo.</p>`);
}

/* tela de consentimento. ticket: estado selado da autorização (o navegador só devolve, não lê) */
function consentPage({client, host, ticket, nonce}){
  const name = esc(client);
  const inner = `<div class="card">
  <div class="pair"><img src="/icons/icon-192.png" alt=""><span class="ln"></span><span class="av" aria-hidden="true">${esc((client || '?').trim().charAt(0).toUpperCase())}</span></div>
  <h1>Conectar ${name} ao MalhAí</h1>
  <p class="sub">${name} vai poder ler seus dados de treino para responder suas perguntas.${host ? ` Depois você volta para <b>${esc(host)}</b>.` : ''}</p>
  <ul class="scopes">${SCOPES.map(s => `<li>${CHECK}<span>${s}</span></li>`).join('')}</ul>
  <div class="ro"><b>Somente leitura.</b> Nada no seu MalhAí é alterado.</div>
  <div id="loading" class="spin" role="status" aria-label="Carregando"></div>
  <section id="signed" hidden>
    <div class="who"><span class="dot" id="ini"></span><span class="t"><b id="email"></b><span>Conta do MalhAí</span></span><button class="link" id="switch" type="button">Trocar</button></div>
    <div id="verify" hidden><p class="err" style="margin:0 0 12px">Confirme seu e-mail antes de conectar. Abra o link que enviamos e toque em "Já confirmei".</p>
      <button class="ghost" id="resend" type="button" style="margin:0 0 8px">Reenviar e-mail</button><button class="ghost" id="recheck" type="button" style="margin:0 0 14px">Já confirmei</button></div>
    <button class="primary" id="allow" type="button">Permitir acesso</button>
    <button class="ghost" id="deny" type="button">Cancelar</button>
  </section>
  <section id="login" hidden>
    <p class="sub" style="margin:4px 0 12px">Entre com a mesma conta que você usa no app.</p>
    <button class="g" id="google" type="button">${GOOGLE}Continuar com Google</button>
    <div class="or">ou</div>
    <form id="form" novalidate>
      <label for="em">E-mail</label><input id="em" type="email" autocomplete="username" required>
      <label for="pw">Senha</label><input id="pw" type="password" autocomplete="current-password" required>
      <button class="primary" type="submit" style="margin-top:14px">Entrar</button>
    </form>
    <button class="ghost" id="deny2" type="button">Cancelar</button>
  </section>
  <p class="err" id="msg" role="alert"></p>
</div>
<p class="foot">Para desconectar depois: no app, Ajustes, Conectar com IA.</p>
<script src="/config.js"></script>
<script type="module" nonce="${nonce}">
const T = ${JSON.stringify(ticket)};
const $ = id => document.getElementById(id);
const show = (id, on) => { $(id).hidden = !on; };
const msg = t => { $('msg').textContent = t || ''; };
const ERR = {'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'E-mail ou senha incorretos.', 'auth/invalid-email': 'E-mail inválido.', 'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.', 'auth/network-request-failed': 'Sem conexão.', 'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups e tente de novo.', 'auth/unauthorized-domain': 'Este endereço ainda não está autorizado no Firebase.'};
const fbMsg = e => ERR[e && e.code] || (e && /popup-closed|cancelled-popup/.test(e.code) ? '' : 'Não foi possível entrar. Tente de novo.');
async function decide(approve, rt){
  for (const b of document.querySelectorAll('button')) b.disabled = true; msg('');
  try {
    const r = await fetch('/oauth/authorize', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ticket: T, approve, refresh_token: rt || null})});
    const j = await r.json().catch(() => ({}));
    if (j.location){ location.replace(j.location); return; }
    msg(j.error_description || 'Não foi possível concluir. Tente de novo.');
  } catch (e) { msg('Sem conexão. Tente de novo.'); }
  for (const b of document.querySelectorAll('button')) b.disabled = false;
}
$('deny').onclick = $('deny2').onclick = () => decide(false);
try {
  const base = '/vendor/firebase-13.2.0/';
  const [A, F] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js')]);
  const app = A.initializeApp(window.FORJA_CONFIG.firebase);
  const auth = F.initializeAuth(app, {persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence], popupRedirectResolver: F.browserPopupRedirectResolver});
  auth.languageCode = 'pt-BR';
  try { await F.getRedirectResult(auth); } catch (e) { msg(fbMsg(e)); }
  const needsVerify = u => u.providerData.some(p => p.providerId === 'password') && !u.emailVerified && !u.providerData.some(p => p.providerId === 'google.com');
  function render(u){
    show('loading', false); show('signed', !!u); show('login', !u);
    if (!u) return;
    $('email').textContent = u.email || u.displayName || 'Conta do MalhAí';
    $('ini').textContent = (u.displayName || u.email || '?').trim().charAt(0).toUpperCase();
    const v = needsVerify(u); show('verify', v); $('allow').disabled = v;
  }
  F.onAuthStateChanged(auth, render);
  $('switch').onclick = async () => { msg(''); await F.signOut(auth); };
  $('google').onclick = async () => {
    msg(''); const p = new F.GoogleAuthProvider(); p.setCustomParameters({prompt: 'select_account'});
    try { await F.signInWithPopup(auth, p); }
    catch (e) { if (e && e.code === 'auth/popup-blocked'){ try { await F.signInWithRedirect(auth, p); } catch (x) { msg(fbMsg(x)); } } else msg(fbMsg(e)); }
  };
  $('form').onsubmit = async ev => {
    ev.preventDefault(); msg('');
    const em = $('em').value.trim(), pw = $('pw').value;
    if (!em || !pw){ msg('Preencha e-mail e senha.'); return; }
    try { await F.signInWithEmailAndPassword(auth, em, pw); } catch (e) { msg(fbMsg(e)); }
  };
  $('resend').onclick = async () => { try { await F.sendEmailVerification(auth.currentUser); msg('Enviamos um novo e-mail de confirmação.'); } catch (e) { msg(fbMsg(e)); } };
  $('recheck').onclick = async () => { try { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); render(auth.currentUser); } catch (e) { msg(fbMsg(e)); } };
  $('allow').onclick = async () => {
    const u = auth.currentUser; if (!u) return;
    try { await u.reload(); } catch (e) {}
    if (needsVerify(u)){ render(u); return; }
    decide(true, u.refreshToken);
  };
} catch (e) {
  show('loading', false); msg('Não foi possível carregar o login. Recarregue a página.');
}
</script>`;
  return shell(`Conectar ${client} ao MalhAí`, inner);
}

module.exports = {consentPage, errorPage};
