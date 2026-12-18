/* Exclusão de conta pela web (excluir-conta.html). v4.57: saiu da página para um arquivo próprio, por causa da política de segurança (CSP).
   Os módulos do Firebase são resolvidos a partir da página, não deste arquivo (que fica em js/). */
/* Exclusão pela web com Firebase: entra, confirma, apaga todos os registros e depois o usuário. */
const DIR = 'vendor/firebase-13.2.0/';
const m = document.getElementById('msg'), b = document.getElementById('go');
const say = (t, cls = '') => { m.className = 'msg ' + cls; m.textContent = t; };
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault(); b.disabled = true; say('Verificando...');
  const email = document.getElementById('email').value.trim(), password = document.getElementById('pass').value;
  try {
    const cfg = (window.FORJA_CONFIG || {}).firebase;
    if (!cfg || !cfg.apiKey || /COLE/.test(cfg.apiKey)) throw new Error('Serviço ainda não configurado. Use o e-mail de contato acima.');
    const [A, Au, F] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => import(new URL(DIR + f, document.baseURI).href)));
    const app = A.initializeApp(cfg, 'exclusao');
    const auth = Au.initializeAuth(app, {persistence: Au.inMemoryPersistence});
    const db = F.getFirestore(app);
    let cred;
    try { cred = await Au.signInWithEmailAndPassword(auth, email, password); }
    catch (err) { throw new Error(err.code === 'auth/too-many-requests' ? 'Muitas tentativas. Aguarde alguns minutos.' : err.code === 'auth/network-request-failed' ? 'Sem conexão. Tente de novo.' : 'E-mail ou senha incorretos.'); }
    if (!confirm('Excluir a conta ' + email + ' e todos os dados? Não dá para desfazer.')){ await Au.signOut(auth); say('Cancelado.'); b.disabled = false; return; }
    say('Apagando seus dados...');
    const col = F.collection(db, 'users', cred.user.uid, 'records');
    for (;;){ const snap = await F.getDocs(F.query(col, F.limit(400))); if (!snap.docs.length) break; const batch = F.writeBatch(db); snap.docs.forEach(d => batch.delete(d.ref)); await batch.commit(); }
    await Au.deleteUser(cred.user);
    say('Conta e dados excluídos.', 'ok'); document.getElementById('f').reset();
  } catch (err) { say(err.message || 'Não foi possível excluir agora. Tente de novo.', 'err'); b.disabled = false; }
});
