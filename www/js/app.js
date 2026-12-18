// ================= estado =================
const APP_VERSION = '4.56.0';
const DEFAULT_PREFS = {theme: 'dark', themeV: 1, inc: 2.5, bar: 20, sound: true, rest: 90, goal: 0, awake: true, pics: 'anim', picsV: 1, lightbg: 'nitido', lbgV: 2, loginbg: 'fotos'};
let ST = freshState();
let SESS = [];
const UI = { tab: 'inicio', stack: [], scroll: {}, libQ: '', libM: '', libE: '', progTab: 'geral', progEx: null, progMetric: 'kg', calMonth: null, calSel: today(), bwMetric: 'kg', exTab: 'sobre', expand: {}, rtab: 'minhas', xf: {}, tplOpt: {}, bld: null };
const PAGES = {};
/* Conta nova começa vazia: nenhuma rotina pré-carregada (o usuário escolhe um programa ou monta o seu). */
function freshState(){ return { v: 4, routines: [], active: null, custom: {}, media: {}, bw: [], prefs: {...DEFAULT_PREFS}, profile: {createdAt: new Date().toISOString()} }; }
/* nomes antigos gerados pelo app, com tradução entre parênteses; nomes escritos pelo usuário não são tocados */
const OLD_WNAMES = {'Push (empurrar)': 'Push', 'Pull (puxar)': 'Pull', 'Legs (pernas)': 'Legs', 'Pull (Terra)': 'Pull A', 'Push (Supino)': 'Push A', 'Pull (Remada)': 'Pull B', 'Push (Desenvolvimento)': 'Push B'};
function fixState(){ (ST.routines || []).forEach(r => (r.workouts || []).forEach(w => { if (OLD_WNAMES[w.nome]) w.nome = OLD_WNAMES[w.nome]; })); ST.routines = ST.routines || []; ST.custom = ST.custom || {}; ST.media = ST.media || {}; ST.bw = ST.bw || []; const oldPv = (ST.prefs || {}).picsV; const oldLv = (ST.prefs || {}).lbgV; const oldTv = (ST.prefs || {}).themeV; ST.prefs = Object.assign({...DEFAULT_PREFS}, ST.prefs || {}); if (ST.prefs.pics === 'fig') ST.prefs.pics = 'anim'; if (!oldPv) ST.prefs.picsV = 1; if ((oldLv || 0) < 2){ ST.prefs.lightbg = 'nitido'; ST.prefs.lbgV = 2; } themeMigrate(oldTv); ST.profile = ST.profile || {}; if (!routineById(ST.active)) ST.active = ST.routines[0]?.id || null; }
function getEx(id){ return CAT[id] || ST.custom[id] || {n: 'Exercício removido', m: 'peito', p: 'custom', e: 'outros', pri: [], sec: [], d: []}; }
const exName = id => getEx(id).n;
const routineById = id => ST.routines.find(r => r.id === id);
const activeRoutine = () => routineById(ST.active) || ST.routines[0];
function findWorkout(rid, wid){ const r = routineById(rid); return r && r.workouts.find(w => w.id === wid); }
/* v4.43: o tema padrão passou a ser o escuro. Quem estava em "Igual ao sistema" sem nunca ter escolhido
   (sem carimbo de alteração em prefs._t) vai para o escuro uma única vez; quem escolheu algo mantém. */
function themeMigrate(oldTv){ if (oldTv) return; const P = ST.prefs; if (P.theme === 'system' && !(P._t && P._t.theme)) P.theme = 'dark'; P.themeV = 1; }
function isDark(){ const t = ST.prefs?.theme || 'dark'; return t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches); }
function applyTheme(){ const t = ST.prefs?.theme || 'dark'; const root = document.documentElement; if (t === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
  /* guarda a escolha para o script do <head> pintar o tema certo antes do primeiro desenho (sem piscar) */
  try { localStorage.setItem('forja.theme', t); } catch (e) {} Platform.themeColor(isDark(), LBG_TOP[ST.prefs?.lightbg] || LBG_TOP.nitido); applyLbg(); }
/* v4.26: fundo do tema claro. v4.35: só o Branco (os fundos Brasa, gradiente e tinta saíram). A cor do treino do dia entra como --day. */
const LBG = ['nitido']; const LBG_TOP = {nitido: '#F2F3F5'};
function applyLbg(){
  const root = document.documentElement; const v = LBG.includes(ST.prefs?.lightbg) ? ST.prefs.lightbg : 'nitido';
  if (isDark()) root.removeAttribute('data-lbg'); else root.setAttribute('data-lbg', v);
  if (!document.getElementById('lbg') && document.body){ const d = document.createElement('div'); d.id = 'lbg'; d.setAttribute('aria-hidden', 'true'); document.body.prepend(d); }
  const val = 'var(--ember)'; /* v4.37.1: o fundo do tema claro fica sempre laranja; as cores dos treinos continuam nas anilhas */ if (root.style.getPropertyValue('--day') !== val) root.style.setProperty('--day', val);
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (ST.prefs?.theme === 'system') applyTheme(); }); } catch (e) {}
function normSession(s){
  if (s.routine === undefined) s.routine = 'r-hip5';
  if (!s.workout && s.day) s.workout = s.day;
  if (!s.wname) s.wname = s.dayName || 'Treino';
  if (OLD_WNAMES[s.wname]) s.wname = OLD_WNAMES[s.wname];
  if (s.cor == null){ const w = findWorkout(s.routine, s.workout); s.cor = w ? w.cor : 0; }
  s.items = s.items || [];
  s.items.forEach(e => { if (!e.sets) e.sets = []; e.sets.forEach(x => { if (x.w && !x.t) x.t = 'w'; if (!x.t) x.t = 'n'; }); });
  return s;
}
function migrateOld(plano){ const r = routineFromTemplate(TEMPLATES[0], 'r-hip5', true); if (plano && Array.isArray(plano.days)) r.workouts = plano.days.map((d, i) => ({id: d.id, nome: d.nome, cor: i, items: d.items})); return r; }
let booted = false;
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
/* v4.40: marcas da conta (não do aparelho) ficam em prefs.flags e sincronizam; o localStorage antigo vale como reserva */
const FLAG_LS = {onb: 'forja.onb', planHide: 'forja.planHide', aiHide: 'forja.aiHide', lv: 'forja.lv'};
function flagGet(k){ const f = typeof ST !== 'undefined' && ST.prefs && ST.prefs.flags; return f && f[k] != null ? f[k] : lsGet(FLAG_LS[k]); }
function flagSet(k, v){ lsSet(FLAG_LS[k], String(v)); ST.prefs.flags = {...(ST.prefs.flags || {}), [k]: v}; saveState(); }
/* Tela de entrada na primeira abertura: só com Firebase configurado, sem conta e sem nenhum dado no aparelho. */
const shouldWelcome = () => Auth.kind === 'firebase' && !lsGet('forja.welcome') && !(Store.hasAccount && Store.hasAccount()) && !Auth.user && !SESS.length && !ST.routines.length && !ST.profile.name;
function onDataLoaded(){ applyTheme(); if (booted) return; booted = true; setTimeout(() => { try { alSync(); } catch (e) {} }, 1500); sessResume(30000); const o = openSession(); if (o && (!location.hash.slice(1) || location.hash === '#treinar')) UI.stack = [{type: 'session', sid: o.id}]; else if (location.hash === '#treinar') setTimeout(() => A.fab(), 50); else if (shouldWelcome()) UI.stack = [{type: 'auth', first: true}]; else maybeOnb(location.hash === '#primeiros-passos'); render(); if (window.splashDone) splashDone(); }
function isTyping(){ const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT'); }
function canRerender(){ return !isTyping() && !KP.open && $('#sheet').hidden && !DRAG; }

// ================= consultas =================
/* Lista de treinos concluídos (mais recente primeiro) e índice de recordes.
   Guardados só até o fim da tarefa atual (microtask) e zerados em render e ao salvar ou apagar,
   então nunca ficam velhos, mas uma tela não refaz a mesma ordenação dezenas de vezes. */
let _doneC = null, _prC = null;
const doneReset = () => { _doneC = null; _prC = null; };
const sKey = s => s.date + (s.finishedAt || '');
const done = () => { if (!_doneC){ _doneC = SESS.filter(s => s.status === 'done').sort((a, b) => sKey(b).localeCompare(sKey(a))); queueMicrotask(doneReset); } return _doneC.slice(); };
const openSession = () => SESS.find(s => s.status === 'open');
function nextWorkout(r){
  if (!r || !r.workouts.length) return null;
  const last = done().find(s => s.routine === r.id && r.workouts.some(w => w.id === s.workout));
  if (!last) return r.workouts[0];
  const i = r.workouts.findIndex(w => w.id === last.workout);
  return r.workouts[(i + 1) % r.workouts.length];
}
/* ---- agenda da semana ----
   routine.dias = {"1": wid, ...} com a chave = dia da semana do JS (0 domingo ... 6 sábado).
   Sem agenda, vale a sequência (próximo treino depois do último feito). */
const WEEK = [0, 1, 2, 3, 4, 5, 6]; // domingo a sábado
const DIA3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const hasSchedule = r => !!(r && r.dias && Object.values(r.dias).some(id => r.workouts.some(w => w.id === id)));
const scheduledOn = (r, d) => hasSchedule(r) ? r.workouts.find(w => w.id === r.dias[d.getDay()]) || null : null;
function defaultDays(n){ return n <= 1 ? [1] : n === 2 ? [1, 4] : n === 3 ? [1, 3, 5] : n === 4 ? [1, 2, 4, 5] : n === 5 ? [1, 2, 3, 4, 5] : n === 6 ? [1, 2, 3, 4, 5, 6] : WEEK.slice(); }
function setDays(r, days){ const m = recDays(r, days); if (Object.keys(m).length) r.dias = m; else delete r.dias; }
/* próximo dia (a partir de amanhã) com treino marcado */
function nextScheduled(r, from = new Date()){ for (let k = 1; k <= 7; k++){ const d = addDays(from, k); const w = scheduledOn(r, d); if (w) return {d, w, k}; } return null; }
/* O que o Início deve mostrar hoje */
function todayPlan(r){
  const td = today(); const doneToday = done().filter(s => s.date === td);
  if (doneToday.length) return {kind: 'done', s: doneToday[0], after: r ? (hasSchedule(r) ? nextScheduled(r) : {w: nextWorkout(r)}) : null};
  if (!r || !r.workouts.length) return {kind: 'none'};
  if (hasSchedule(r)){ const w = scheduledOn(r, new Date()); return w ? {kind: 'today', w} : {kind: 'rest', after: nextScheduled(r)}; }
  return {kind: 'next', w: nextWorkout(r)};
}
/* treino sugerido ao tocar em Treinar: o de hoje pela agenda, senão o próximo da sequência */
function suggested(r){ if (!r || !r.workouts.length) return null; if (hasSchedule(r)) return scheduledOn(r, new Date()) || nextScheduled(r)?.w || r.workouts[0]; return nextWorkout(r); }
const whenLabel = k => k === 1 ? 'amanhã' : k === 2 ? 'depois de amanhã' : '';
const isWork = x => x.ok && x.t !== 'w';
const workSets = e => (e.sets || []).filter(isWork);
function lastItem(ex, excludeId){
  for (const s of done()){ if (s.id === excludeId) continue; for (const e of (s.items || [])){ if (e.ex === ex && e.sets.some(x => x.ok && x.reps != null)) return {date: s.date, e}; } }
  return null;
}
function lastPerf(ex, excludeId){ const l = lastItem(ex, excludeId); if (!l) return null; const sets = workSets(l.e).filter(x => x.reps != null); return sets.length ? {date: l.date, sets} : null; }
const e1rm = (kg, reps) => kg * (1 + reps / 30);
/* melhor 1RM estimado de cada exercício, acumulado em ordem cronológica: bestBefore vira uma busca binária */
function prIndex(){
  if (_prC) return _prC; const idx = {}; done().reverse().forEach(s => { const k = sKey(s); (s.items || []).forEach(e => { let b = 0; workSets(e).forEach(x => { if (x.kg && x.reps) b = Math.max(b, e1rm(x.kg, x.reps)); }); if (!b) return; const l = idx[e.ex] || (idx[e.ex] = []); const prev = l.length ? l[l.length - 1].m : 0; l.push({k, m: Math.max(prev, b)}); }); });
  _prC = idx; return idx;
}
function bestBefore(ex, beforeKey){
  const l = prIndex()[ex]; if (!l) return 0; let lo = 0, hi = l.length; while (lo < hi){ const mid = (lo + hi) >> 1; if (l[mid].k < beforeKey) lo = mid + 1; else hi = mid; }
  return lo ? l[lo - 1].m : 0;
}
function sessionPRs(s){
  const out = []; const key = s.date + (s.finishedAt || '9');
  (s.items || []).forEach(e => {
    const prev = bestBefore(e.ex, key); if (!prev) return;
    let tp = null; workSets(e).forEach(x => { if (x.kg && x.reps){ const v = e1rm(x.kg, x.reps); if (!tp || v > tp.v) tp = {v, kg: x.kg, reps: x.reps}; } });
    if (tp && tp.v > prev + 0.01) out.push({ex: e.ex, ...tp});
  });
  return out;
}
const perfStr = p => { const kgs = [...new Set(p.sets.map(x => fmtN(x.kg)))]; return kgs.length === 1 ? `${kgs[0]} kg × ${p.sets.map(x => x.reps).join(' · ')}` : p.sets.map(x => `${fmtN(x.kg)}×${x.reps}`).join(' · '); };
const stats = s => { let sets = 0, vol = 0; (s.items || []).forEach(e => workSets(e).forEach(x => { sets++; vol += (x.kg || 0) * (x.reps || 0); })); return {sets, vol}; };
const wSets = w => w.items.reduce((a, x) => a + x.sets, 0);
const wMins = w => Math.round((w.items.reduce((a, x) => a + x.sets * (45 + (x.rest || 0)), 0) + (w.restEx != null && w.items.length > 1 ? w.items.slice(0, -1).reduce((a, x) => a + (w.restEx - (x.rest || 0)), 0) : 0)) / 60 + 6);
function musclesOf(items){ const pri = new Set(), sec = new Set(); items.forEach(x => { const e = getEx(x.ex); e.pri.forEach(m => pri.add(m)); e.sec.forEach(m => sec.add(m)); }); pri.forEach(m => sec.delete(m)); return {pri: [...pri], sec: [...sec]}; }
function groupsOf(items){ const g = []; items.forEach(x => { const m = getEx(x.ex).m; if (!g.includes(m)) g.push(m); }); return g.map(m => MUSC[m] || m).join(' · '); }
function equipOf(items){ const g = []; items.forEach(x => { const m = getEx(x.ex).e; if (!g.includes(m)) g.push(m); }); return g.map(m => EQUIP[m]).join(', '); }
function regionLevels(sessions){
  const v = {}; sessions.forEach(s => (s.items || []).forEach(e => { const n = workSets(e).length; if (!n) return; const ex = getEx(e.ex); ex.pri.forEach(r => v[r] = (v[r] || 0) + n); ex.sec.forEach(r => v[r] = (v[r] || 0) + n / 2); }));
  const lv = {}; Object.entries(v).forEach(([r, n]) => { lv[r] = n >= 10 ? 3 : n >= 5 ? 2 : 1; }); return lv;
}

// ================= peças visuais =================
/* Ilustrações: Open Exercise Illustrations (CC0). Cada arquivo é um sprite [início | fim], ou de 5 quadros
   [início | 1/4 | meio | 3/4 | fim] quando há quadros intermediários (FIGN, gerado por tools/frames.py).
   window.FORJA_FIG (versão arquivo único) traz os arquivos embutidos. */
const figSrc = f => (window.FORJA_FIG && window.FORJA_FIG[f]) || `fig/${f}.webp`;
/* Animações 3D (ANIM, gerado por tools/anim.py): anim/<m|f>/<exercício>.mp4 e as miniaturas num atlas só
   (anim/<m|f>/thumbs.webp). Usa a versão do sexo do perfil quando existe e cai para a outra. Fora da versão arquivo único. */
const ANIM_SET = (() => { const A = typeof ANIM !== 'undefined' ? ANIM : {}; const o = {}; for (const g of ['m', 'f']){ o[g] = new Map(); (A[g] || []).forEach((k, i) => o[g].set(k, i)); } o.cols = A.cols || 16; o.at = A.at || {}; return o; })();
/* atlas com o hash no nome: cada versão das miniaturas tem endereço próprio, então nenhum cache serve a grade antiga */
const atlasUrl = g => `anim/${g}/${ANIM_SET.at[g] || 'thumbs.webp'}`;
/* figura disponível? No artefato só vão as figuras que ainda fazem falta (limite de arquivos): FORJA_FIGS lista quais. */
const figOk = c => !!(c && c.f && (!window.FORJA_FIGS || window.FORJA_FIGS.includes(c.f)));
/* Animações disponíveis neste endereço? O site público (Vercel, publicado do GitHub) não leva os vídeos, que têm licença
   comprada: lá o app volta às ilustrações. Guarda a última resposta para não piscar na próxima abertura. */
let animAvail = (() => { try { return localStorage.getItem('forja-anim') !== '0'; } catch (e) { return true; } })();
function probeAnim(){
  const g = ANIM_SET.m.size ? 'm' : ANIM_SET.f.size ? 'f' : null;
  if (window.FORJA_FIG || !g || typeof fetch !== 'function') return Promise.resolve(animAvail);
  return fetch(atlasUrl(g), {method: 'HEAD', cache: 'no-store'}).then(r => {
    const ok = r.ok && /image/.test(r.headers.get('content-type') || 'image');
    if (ok !== animAvail){ animAvail = ok; try { localStorage.setItem('forja-anim', ok ? '1' : '0'); } catch (e) {} if (canRerender()) render(); }
    return ok;
  }).catch(() => animAvail);   /* sem internet: mantém o que já sabia */
}
function animOf(ex, force){
  if (window.FORJA_FIG || !animAvail || (ST.prefs.pics !== 'anim' && !force)) return null;
  const fem = ST.profile && (ST.profile.sex === 'Feminino' || ST.profile.sex === 'F');
  const g = (fem ? ['f', 'm'] : ['m', 'f']).find(g => ANIM_SET[g].has(ex));
  return g ? {src: `anim/${g}/${ex}`, g, ex, i: ANIM_SET[g].get(ex)} : null;
}
function animThumb(a){
  const C = ANIM_SET.cols, rows = Math.ceil(ANIM_SET[a.g].size / C);
  const x = C > 1 ? (a.i % C) / (C - 1) * 100 : 0, y = rows > 1 ? Math.floor(a.i / C) / (rows - 1) * 100 : 0;
  return `<i class="at" style="background-image:url(${atlasUrl(a.g)});background-size:${C * 100}% auto;background-position:${+x.toFixed(4)}% ${+y.toFixed(4)}%"></i>`;
}
const reduceMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
/* No artefato do Claude (limite de 512 arquivos), os vídeos de um sexo podem vir juntos em poucos pacotes:
   window.FORJA_APACK = {f: {ex: {id: [pacote, início, tamanho]}}}. Cada pacote é baixado uma vez e
   o trecho do exercício vira um endereço blob. Fora do artefato, cada vídeo é um arquivo .mp4. */
const APK = {packs: {}, urls: {}};
function animVideoSrc(an){
  const P = window.FORJA_APACK && FORJA_APACK[an.g]; const e = P && P.ex[an.ex];
  if (!e) return an.src + '.mp4';
  const key = an.g + '/' + an.ex; if (APK.urls[key]) return APK.urls[key];
  const pk = an.g + e[0];
  (APK.packs[pk] || (APK.packs[pk] = fetch(`anim/${an.g}/${P.names ? P.names[e[0]] : 'pack' + e[0] + '.mp4'}`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })))
    .then(buf => { APK.urls[key] = APK.urls[key] || URL.createObjectURL(new Blob([buf.slice(e[1], e[1] + e[2])], {type: 'video/mp4'}));
      document.querySelectorAll(`video[data-apk="${key}"]`).forEach(v => { v.src = APK.urls[key]; v.removeAttribute('data-apk'); if (v.autoplay) v.play().catch(() => {}); }); })
    .catch(() => { delete APK.packs[pk]; });
  return null;
}
function thumb(ex, cls = ''){
  const media = ST.media[ex];
  if (media) return `<span class="demo own ${cls}" aria-hidden="true"><img src="/_blob/${esc(media)}" alt="" loading="lazy"></span>`;
  const c = CAT[ex]; const photo = c && c.ph && !window.FORJA_FIG && !window.FORJA_NOPHOTO;
  /* v4.25: exercícios só com animação 3D ou foto real; as figuras brancas ficaram só nas capas */
  const an = animOf(ex) || (!(photo && ST.prefs.pics === 'foto') ? animOf(ex, true) : null);
  if (an && cls.includes('wide')){ const vs = animVideoSrc(an); return `<span class="demo an ${cls}">${animThumb(an)}<video ${vs ? `src="${vs}"` : `data-apk="${an.g}/${an.ex}"`} ${reduceMotion() ? 'controls' : 'autoplay loop'} muted playsinline preload="auto" aria-label="Animação de ${esc(c ? c.n : '')}"></video></span>`; }
  if (an) return `<span class="demo an ${cls}" aria-hidden="true">${animThumb(an)}</span>`;
  if (photo){ const src = `img/${ex}.jpg`; return `<span class="demo ${cls}" aria-hidden="true"><img class="f0" src="${src}" alt="" loading="lazy" decoding="async"><img class="f1" src="${src}" alt="" loading="lazy" decoding="async"></span>`; }
  if (c && c.pri && typeof bodyThumb === 'function'){ const back = ['costas', 'posteriores', 'gluteos', 'triceps', 'panturrilha'].includes(c.m); return `<span class="demo mus ${cls}" aria-hidden="true">${bodyThumb(c.pri, back)}</span>`; }
  return `<span class="demo custom ${cls}" aria-hidden="true">${esc((getEx(ex).n || '?').slice(0, 2).toUpperCase())}</span>`;
}
/* Opções de imagem que este exercício tem, e qual está aparecendo */
function picOpts(ex){
  const o = []; const c = CAT[ex]; if (!c || window.FORJA_FIG) return o;
  if (animAvail && (ANIM_SET.m.has(ex) || ANIM_SET.f.has(ex))) o.push(['anim', 'Animação']);
  if (c.ph && !window.FORJA_NOPHOTO) o.push(['foto', 'Foto real']);
  return o;
}
function picCur(ex){ const o = picOpts(ex).map(x => x[0]); return o.includes(ST.prefs.pics) ? ST.prefs.pics : o[0]; }
function muscleBlock(pri, sec, list = true){
  return `${BODY(pri, sec)}<div class="legend"><span style="--pc:var(--m-pri)"><i></i>Principal</span><span style="--pc:var(--m-sec)"><i></i>Secundário</span></div>
    ${list ? `<div class="mlist">${pri.map(m => `<span class="pri">${REG[m]}</span>`).join('')}${sec.map(m => `<span class="sec">${REG[m]}</span>`).join('')}</div>` : ''}`;
}
function heatBlock(lv){ return `${BODY([], [], {levels: lv})}<div class="legend"><span style="--pc:var(--m-l1)"><i></i>Pouco</span><span style="--pc:var(--m-l2)"><i></i>Moderado</span><span style="--pc:var(--m-l3)"><i></i>Bastante</span></div>`; }
const target = x => `${x.sets} × ${x.rmin}–${x.rmax}${x.rest != null ? ' · ' + fmtRest(x.rest) : ''}`;
function ring(v, max, size = 96, stroke = 10, color = 'var(--ember)'){
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = max ? Math.min(1, v / max) : 0;
  return `<svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--s2)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/></svg>`;
}

// ================= navegação =================
/* v4.43: Progresso virou sub-aba de Treinos e a Nutrição ganhou aba própria (saiu de Corpo). */
const TABS = ['inicio', 'rotinas', 'nutricao', 'metas', 'corpo'];
/* endereços antigos e atalhos: cada um aponta para a aba e a sub-aba onde o conteúdo mora hoje */
const HASH_ALIAS = {exercicios: ['rotinas', {rtab: 'biblioteca'}], progresso: ['rotinas', {rtab: 'progresso'}], treinos: ['rotinas', {}], treinar: ['inicio', {}]};
const routeFromHash = h => HASH_ALIAS[h] || (TABS.includes(h) ? [h, {}] : null);
/* v4.37: histórico de navegação. Antes de trocar de tela, aba ou sub-aba, o app guarda onde a pessoa estava
   (aba, páginas abertas, sub-abas, filtros e a rolagem). O voltar devolve exatamente para o último lugar,
   em vez de cair no Início. Lugares que deixaram de existir (rotina apagada, treino já encerrado) são pulados. */
const NAV_KEYS = ['tab', 'rtab', 'progTab', 'bodyTab', 'exTab'];
UI.hist = [];
const navCopy = o => JSON.parse(JSON.stringify(o || null));
function navSnap(){ const o = {stack: navCopy(UI.stack) || [], xf: navCopy(UI.xf) || {}, y: window.scrollY}; NAV_KEYS.forEach(k => { o[k] = UI[k]; }); return o; }
const navKey = s => JSON.stringify([s.stack, s.xf, NAV_KEYS.map(k => s[k])]);
function navMark(){ const s = navSnap(), t = UI.hist[UI.hist.length - 1]; if (t && navKey(t) === navKey(s)){ t.y = s.y; return; } UI.hist.push(s); if (UI.hist.length > 40) UI.hist.shift(); }
function navPageOk(p){
  if (!p || !p.type) return false;
  if (p.rid && !routineById(p.rid)) return false;
  if (p.wid && !findWorkout(p.rid, p.wid)) return false;
  if (p.tid && typeof tplById === 'function' && !tplById(p.tid)) return false;
  if (p.sid){ const s = SESS.find(x => x.id === p.sid); if (!s) return false; if (p.type === 'session' && s.status !== 'open' && s.status !== 'draft') return false; }
  if (p.fresh) return false;
  return true;
}
function setHash(t){ if (!Platform.isArtifact && location.hash !== '#' + t) try { history.replaceState(history.state, '', '#' + t); } catch (e) {} }
function navScroll(y){ window.scrollTo({top: y}); requestAnimationFrame(() => window.scrollTo({top: y})); setTimeout(() => { if (Math.abs(window.scrollY - y) > 4) window.scrollTo({top: y}); }, 160); }
function navBack(){
  const curK = navKey(navSnap());
  while (UI.hist.length){
    const s = UI.hist.pop();
    if (!s.stack.every(navPageOk) || navKey(s) === curK) continue;
    closeKP(); closeSheet(); NAV_KEYS.forEach(k => { UI[k] = s[k]; }); UI.xf = s.xf; UI.stack = s.stack;
    setHash(UI.tab); render(); navScroll(s.y || 0); return true;
  }
  return false;
}
function push(page){ closeKP(); navMark(); UI.scroll[UI.stack.length] = window.scrollY; UI.stack.push(page); closeSheet(); render(); window.scrollTo({top: 0}); }
function pop(){ if (navBack()) return; closeKP(); UI.stack.pop(); closeSheet(); render(); navScroll(UI.scroll[UI.stack.length] || 0); }
function goTab(t){ closeKP(); if (t !== UI.tab || UI.stack.length) navMark(); UI.tab = t; UI.stack = []; closeSheet(); setHash(t); render(); window.scrollTo({top: 0}); }
/* abre uma aba já numa sub-aba (ex.: Treinos > Progresso > Músculos). Guarda o lugar atual ANTES de mudar,
   para o voltar devolver exatamente para onde a pessoa estava. */
function goTabSub(t, sub = {}){ closeKP(); navMark(); Object.assign(UI, sub); UI.tab = t; UI.stack = []; closeSheet(); setHash(t); render(); window.scrollTo({top: 0}); }
const goProgress = pt => goTabSub('rotinas', pt ? {rtab: 'progresso', progTab: pt} : {rtab: 'progresso'});
const curPage = () => UI.stack[UI.stack.length - 1];
/* foto do perfil (sincronizada) ou as iniciais */
const hasPic = () => !!(ST.avatar && typeof ST.avatar.img === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(ST.avatar.img));
const avatarIn = () => hasPic() ? `<img src="${esc(ST.avatar.img)}" alt="">` : (initials() || I.user);
/* cor do treino em destaque no cartão do Início: o botão Treinar usa a mesma, para as duas sempre baterem */
function homeAccent(o){
  try {
    if (o) return [col(o.cor), colInk(o.cor)];
    const r = activeRoutine(); if (!r) return [];
    const picked = UI.homeSel ? r.workouts.find(x => x.id === UI.homeSel) : null; if (picked) return [col(picked.cor), colInk(picked.cor)];
    const pl = todayPlan(r);
    if (pl.kind === 'done') return ['#3FCB82', '#0B1A12'];
    if (pl.kind === 'rest') return ['#C9CCD1', '#17181A'];
    if (pl.w) return [col(pl.w.cor), colInk(pl.w.cor)];
  } catch (e) {}
  return [];
}
function initials(){ const n = (ST.profile.name || '').trim(); return n ? n.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() : ''; }
function render(){
  doneReset();
  const a = document.activeElement; const fid = a && a.id; const sel = a && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
  const p = curPage(); const inSess = p && p.type === 'session';
  document.body.classList.toggle('in-session', !!inSess);
  document.body.classList.toggle('onb-mode', !!(p && p.type === 'onb'));
  { const am = !!(p && p.type === 'auth'); if (document.body.classList.contains('auth-mode') !== am){ document.body.classList.toggle('auth-mode', am); Platform.themeColor(am || isDark()); } }
  if (p && p.type === 'auth' && p.first && (Store.mode === 'cloud' || Store.mode === 'api')){ UI.stack.pop(); return render(); }
  document.querySelectorAll('nav.tabs a').forEach(x => x.setAttribute('aria-current', !p && x.dataset.tab === UI.tab ? 'page' : 'false'));
  /* v4.39: o botão Treinar (antigo Início) ganhou destaque; com treino em andamento ele pulsa */
  { const tm = document.querySelector('nav.tabs .tab-main'); if (tm) tm.classList.toggle('live', !!openSession()); }
  /* relatório novo: ponto na aba Treinos (o Progresso mora lá) */
  { const tb = document.querySelector('nav.tabs a[data-tab="rotinas"]'); if (tb) try { tb.classList.toggle('has-new', typeof rpUnseen === 'function' && rpUnseen().length > 0); } catch (e) {} }
  liveBar(p);
  const syncLbl = {cloud: 'Salvo na nuvem', pending: 'Sincronizando', local: 'Salvo só neste aparelho'}[syncClass()] || 'Conectando';
  const sync = `<span class="sync ${syncClass()}" title="${syncLbl}" role="img" aria-label="${syncLbl}"></span>`;
  let head, body;
  if (p && p.type === 'auth'){ head = ''; body = vAuth(p); }
  else if (p && p.type === 'onb'){ head = ''; body = vOnb(p); }
  else if (!p){
    head = `<span class="brand">${I.brand}MalhAí</span><span class="sp"></span>${sync}<button class="avatar${hasPic() ? ' pic' : ''}" data-act="profile" aria-label="Perfil e ajustes">${avatarIn()}</button>`;
    body = UI.tab === 'rotinas' ? vRoutines() : UI.tab === 'nutricao' ? vNutri() : UI.tab === 'metas' ? vMetas() : UI.tab === 'corpo' ? vBody() : vHome();
  } else if (inSess){
    const s = curSess(); const live = s && s.status === 'open';
    head = live ? `<button class="hbtn" data-act="minimize" aria-label="Minimizar treino">${I.down}</button><span class="ttl"><span class="clockpill" id="clock">${fmtClock(sessElapsed(s) / 1000)}</span></span>${R.tick ? '<span class="restmini num" id="restmini"></span>' : ''}<button class="btn primary sm" data-act="finish">Finalizar</button>`
      : `<button class="hbtn" data-act="back" aria-label="Voltar">${I.back}</button><span class="ttl">${s && s.status === 'draft' ? 'Registrar treino' : 'Editar treino'}</span><button class="btn primary sm" data-act="${s && s.status === 'draft' ? 'save-draft' : 'back'}">${s && s.status === 'draft' ? 'Salvar' : 'Concluir'}</button>`;
    body = vSession();
  } else {
    const titles = {routine: () => routineById(p.rid)?.nome, template: () => tplById(p.tid)?.nome, workout: () => findWorkout(p.rid, p.wid)?.nome, exercise: () => exName(p.ex), past: () => 'Resumo', profile: () => 'Perfil'};
    head = `<button class="hbtn" data-act="back" aria-label="Voltar">${I.back}</button><span class="ttl">${esc((PAGES[p.type] ? PAGES[p.type].title(p) : (titles[p.type] || (() => ''))()) || '')}</span>${sync}<span style="width:12px"></span>`;
    body = PAGES[p.type] ? PAGES[p.type].view(p) : p.type === 'routine' ? vRoutine(p) : p.type === 'template' ? vTemplate(p) : p.type === 'workout' ? vWorkout(p) : p.type === 'exercise' ? vExercise(p) : p.type === 'past' ? vPast(p) : p.type === 'profile' ? vProfile() : '';
  }
  applyLbg();
  morph($('#top'), head);
  morph($('#view'), body || `<div class="empty" style="margin-top:24px"><b>Este item não existe mais.</b></div>`);
  fitNames();
  if (R.tick) drawRest();
  if (KP.open) drawKP();
  if (fid){ const el = document.getElementById(fid); if (el){ el.focus({preventScroll: true}); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
}
/* Atualiza o DOM no lugar em vez de trocar tudo: o que não mudou fica parado (sem piscar, sem reiniciar
   animações, sem recarregar imagens, rolagens horizontais preservadas). */
function morph(el, html){ const t = document.createElement('template'); t.innerHTML = html; morphKids(el, t.content); }
function morphKids(a, b){
  const an = [...a.childNodes], bn = [...b.childNodes];
  bn.forEach((n, i) => { const o = an[i];
    if (!o){ a.appendChild(n); return; }
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.nodeType === 1 && (o.id !== n.id || o.getAttribute('data-mk') !== n.getAttribute('data-mk')))){ a.replaceChild(n, o); return; }
    if (o.nodeType !== 1){ if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    morphEl(o, n); });
  for (let i = an.length - 1; i >= bn.length; i--) if (an[i].parentNode === a) a.removeChild(an[i]);
}
function morphEl(o, n){
  for (const at of [...o.attributes]) if (!n.hasAttribute(at.name) && !(o.tagName === 'DETAILS' && at.name === 'open')) o.removeAttribute(at.name);
  for (const at of [...n.attributes]) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
  const tag = o.tagName; const focused = document.activeElement === o;
  if (tag === 'TEXTAREA'){ if (!focused && o.value !== n.value) o.value = n.value; return; }
  if (tag === 'INPUT'){ if (!focused){ const v = n.getAttribute('value') || ''; if (o.value !== v && o.type !== 'file') o.value = v; if (o.type === 'checkbox' || o.type === 'radio') o.checked = n.hasAttribute('checked'); } return; }
  morphKids(o, n);
  if (tag === 'SELECT' && !focused){ const opt = n.querySelector('option[selected]'); if (opt) o.value = opt.value; }
}
/* Quantas camadas o voltar ainda tem para fechar (usado pelo histórico do navegador). */
function backDepth(){ return (!$('#sheet').hidden ? 1 : 0) + (KP.open ? 1 : 0) + Math.max(UI.hist.length, UI.stack.length + (UI.tab !== 'inicio' ? 1 : 0)); }
/* Botão voltar (Android/gesto). Devolve false quando já está na raiz. */
function handleBack(){
  if (!$('#sheet').hidden){ closeSheet(); return true; }
  if (KP.open){ closeKP(); render(); return true; }
  const p = curPage();
  if (p && p.type === 'session' && curSess()?.status === 'open'){ A.minimize(); return true; }
  if (UI.stack.length){ A.back(); return true; }
  if (navBack()) return true;
  if (UI.tab !== 'inicio'){ goTab('inicio'); UI.hist = []; return true; }
  return false;
}

// ================= Início =================
function greet(){ const h = new Date().getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
/* número da semana no ano com semanas de domingo a sábado: a semana do 1º de janeiro é a 1 */
function isoWeek(d){ const y0 = new Date(d.getFullYear(), 0, 1); const doy = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - y0) / 864e5); return Math.floor((doy + y0.getDay()) / 7) + 1; }
const pad2 = n => String(n).padStart(2, '0');
const LEGS = ['quadriceps', 'posteriores', 'gluteos', 'adutores', 'panturrilha'];
/* Frase curta do dia, a partir do foco do próximo treino (séries por grupo). */
function focusLine(w){
  if (!w || !w.items.length) return '';
  const by = {}; let tot = 0; w.items.forEach(x => { const m = getEx(x.ex).m; by[m] = (by[m] || 0) + x.sets; tot += x.sets; });
  const legs = LEGS.reduce((a, m) => a + (by[m] || 0), 0);
  if (legs / tot >= 0.6) return 'perna';
  const main = Object.entries(by).filter(([m]) => !['abdomen', 'antebraco', 'cardio'].includes(m)).sort((a, b) => b[1] - a[1]);
  if (!main.length) return (MUSC[Object.keys(by)[0]] || '').toLowerCase();
  if (legs / tot >= 0.25) return 'corpo inteiro';
  const top = main.slice(0, 2); const share = top.reduce((a, x) => a + x[1], 0) / tot;
  if (main.length >= 4 && share < 0.55) return 'superior';
  return top.map(([m]) => (MUSC[m] || m).toLowerCase()).join(' e ');
}
function relDay(iso){ const n = Math.round((new Date(today() + 'T12:00') - new Date(iso + 'T12:00')) / 864e5); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : n < 7 ? `há ${n} dias` : fmtD(iso); }
/* Tempo de treino: do início até agora, sem os períodos em que o app ficou fechado */
const sessElapsed = (s, now = Date.now()) => s.startedAt ? Math.max(0, now - new Date(s.startedAt) - (s.pausedMs || 0)) : 0;
/* Pausa automática. Enquanto há treino aberto, o app deixa um "batimento" neste aparelho.
   Ao reabrir (app recarregado), o intervalo desde o último batimento vira pausa: o tempo continua de onde parou.
   Se a tela só ficou bloqueada ou em segundo plano, o descanso conta normalmente; acima de 10 minutos, vira pausa. */
const BEAT_K = 'forja.beat';
function sessBeat(){ const s = openSession(); try { if (s) localStorage.setItem(BEAT_K, JSON.stringify({id: s.id, t: Date.now()})); else localStorage.removeItem(BEAT_K); } catch (e) {} }
function sessResume(minGap){
  const s = openSession(); if (!s){ sessBeat(); return; } let b = null; try { b = JSON.parse(localStorage.getItem(BEAT_K) || 'null'); } catch (e) {}
  if (b && b.id === s.id && b.t){ const gap = Date.now() - b.t;
    if (gap > minGap){ s.pausedMs = (s.pausedMs || 0) + gap; saveSession(s); const m = Math.round(gap / 60000);
      setTimeout(() => toast(`Treino pausado enquanto o app ficou fechado${m >= 1 ? ` (${m} min)` : ''}. O tempo continua de onde parou.`), 400); } }
  sessBeat();
}
const sessMins = s => s.dur != null ? s.dur : s.startedAt && s.finishedAt ? Math.round((new Date(s.finishedAt) - new Date(s.startedAt)) / 60000) : null;
/* nome em destaque: o tamanho acompanha a palavra mais longa para nunca estourar o cartão */
function heroName(name, tag = 'h2', key = ''){
  const s = String(name).trim(); const ws = s.split(/\s+/); const k = Math.max(4, ...ws.map(x => x.length), Math.ceil(s.length / 2.3));
  const anim = key && KIN[key] !== s && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); if (key) KIN[key] = s;
  let n = 0; const inner = ws.map(w => `<span class="w">${[...w].map(ch => `<span class="ch" style="--i:${n++}">${esc(ch)}</span>`).join('')}</span>`).join(' ');
  return `<${tag} class="cond hero-name${anim ? ' kin' : ''}" style="--k:${k}" aria-label="${esc(s)}" data-mk="${esc(s)}"><span aria-hidden="true">${inner}</span></${tag}>`;
}
/* rede de segurança: se uma palavra ainda for larga demais para o cartão (fonte não carregada, nome incomum), reduz até caber */
function fitNames(){ document.querySelectorAll('.hero-name').forEach(el => { let fs = parseFloat(getComputedStyle(el).fontSize); let n = 0; while (el.scrollWidth > el.clientWidth + 1 && fs > 28 && n++ < 30){ fs -= 4; el.style.fontSize = fs + 'px'; } }); }
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => typeof render === 'function' && booted && canRerender() && render());
const glow = () => '<i class="glow g1" aria-hidden="true"></i><i class="glow g2" aria-hidden="true"></i><i class="grain" aria-hidden="true"></i>';
/* v4.37.2: fogo escolhido (opção B, "chama detalhada"): uma chama em três camadas que tremula, com halo e faíscas.
   Aparece na meta da semana batida, no carimbo "Tá pago" e na frase do Início. */
const flameSvg = () => '<svg class="flame" viewBox="0 0 64 64" aria-hidden="true"><path class="fo" d="M32 2C36 14 50 22 50 40C50 54 42 62 32 62C22 62 14 54 14 42C14 32 20 27 23 20C24 28 28 32 30 32C27 22 29 11 32 2Z"/><path class="fm" d="M32 22C35 30 42 35 42 45C42 54 37 58 32 58C27 58 22 54 22 47C22 41 26 38 28 34C29 39 31 41 33 41C31 35 31 28 32 22Z"/><path class="fc" d="M32 40C35 45 37 47 37 51C37 55 35 57 32 57C29 57 27 55 27 51C27 48 30 45 32 40Z"/></svg>';
const flameBig = () => `<span class="flame-big" aria-hidden="true"><i class="fl-halo"></i><i class="fl-sp" style="--x:30%;--dx:-8px"></i><i class="fl-sp" style="--x:60%;--dx:10px;animation-delay:-.9s"></i><i class="fl-sp" style="--x:48%;--dx:2px;animation-delay:-1.6s"></i>${flameSvg()}</span>`;
function vHome(){
  const r = activeRoutine(); const open = openSession(); const plan = todayPlan(r);
  const now = new Date(); const mon = mondayOf(now); const D = done(); const td = today();
  const byDate = {}; D.forEach(s => (byDate[s.date] = byDate[s.date] || []).push(s));
  const days = [...Array(7)].map((_, i) => addDays(mon, i));
  const weekSess = D.filter(s => s.date >= isoDate(mon));
  const sched = hasSchedule(r);
  const goal = goalAt(isoDate(mon));
  const monthCount = D.filter(s => s.date.startsWith(td.slice(0, 7))).length;
  const streak = game().seq; /* v4.39: sequência de semanas batendo a meta (nivel.js) */
  const weekVol = weekSess.reduce((a, s) => a + stats(s).vol, 0);
  const picked = r && !open && UI.homeSel ? r.workouts.find(x => x.id === UI.homeSel) : null;
  const trainedToday = plan.kind === 'done';
  const f = plan.w ? focusLine(plan.w) : '';
  const line = open ? 'Treino em andamento.' : trainedToday ? `<span class="paid-fire">${flameSvg()}Tá pago.</span>` : plan.kind === 'rest' ? 'Hoje é descanso.' : f ? `Hoje é ${f}.` : r ? 'Monte o primeiro treino.' : 'Vamos montar seu treino.';
  const first = ST.profile.name ? `, ${esc(ST.profile.name.split(' ')[0])}` : '';
  let h = `<section class="greet"><div class="eyebrow">${DIAS[now.getDay()]} · semana ${isoWeek(now)}</div><h1>${greet()}${first}.</h1><p class="${trainedToday ? 'paid' : ''}">${line}</p></section>`;
  const workoutCard = (w, lbl) => { const ty = wkType(w.items, w.nome); return `<section class="hero home-hero" style="${pcs(w.cor)}">${glow()}<div class="hero-top"><span class="hero-lbl">${lbl}</span><span class="hero-rt">${esc(r.nome)}</span></div>
      ${heroTitle(w.nome, ty, {key: 'home', words: badgeWords(ty, w.items), week: {done: weekSess.length, total: Math.max(goal, weekSess.length), today: true}})}
      <p class="hero-tag">${tagline(ty)}</p>
      ${w.items.length ? `<p class="hero-focus">${esc(groupsOf(w.items))}</p>` : ''}
      <div class="hero-stats"><div><b>${pad2(w.items.length)}</b><span>exercícios</span></div><div><b>${pad2(wSets(w))}</b><span>séries</span></div><div><b>${w.items.length ? wMins(w) : 0}′</b><span>estimados</span></div></div>
      <div class="hero-act"><button class="btn primary" data-act="start" data-rid="${r.id}" data-wid="${w.id}" ${w.items.length ? '' : 'disabled'}>${I.play}Começar</button><button class="btn ghost" data-act="open-workout" data-rid="${r.id}" data-wid="${w.id}">Ver treino</button></div></section>`; };
  const afterTxt = a => a && a.w ? (a.d ? `Próximo: ${a.k <= 2 ? whenLabel(a.k) : DIAS[a.d.getDay()]}, ${esc(a.w.nome)}` : `Próximo da sequência: ${esc(a.w.nome)}`) : '';
  if (open){
    const st = stats(open); const total = open.items.reduce((a, e) => a + e.sets.length, 0); const exDone = open.items.filter(e => e.sets.length && e.sets.every(x => x.ok)).length;
    h += `<section class="hero home-hero" style="${pcs(open.cor)}">${glow()}<div class="hero-top"><span class="hero-lbl live">Em andamento</span><span class="hero-rt mono">${fmtClock(sessElapsed(open) / 1000)}</span></div>
      ${heroTitle(open.wname, wkType(open.items, open.wname), {key: 'home', words: badgeWords(wkType(open.items, open.wname), open.items), week: {done: weekSess.length, total: Math.max(goal, weekSess.length + 1), today: true}})}
      <div class="hero-stats"><div><b>${pad2(st.sets)}<small class="muted">/${pad2(total)}</small></b><span>séries feitas</span></div><div><b>${pad2(exDone)}<small class="muted">/${pad2(open.items.length)}</small></b><span>exercícios</span></div><div><b>${st.vol >= 10000 ? fmtN(Math.round(st.vol / 100) / 10) : fmtInt(st.vol)}<small class="muted">${st.vol >= 10000 ? 't' : 'kg'}</small></b><span>volume</span></div></div>
      <div class="hero-act"><button class="btn primary" data-act="open-session">${I.play}Continuar treino</button></div></section>`;
  } else if (picked){
    h += workoutCard(picked, `Treino · ${pad2(r.workouts.indexOf(picked) + 1)}/${pad2(r.workouts.length)}`);
  } else if (plan.kind === 'done'){
    const s = plan.s; const st = stats(s); const m = sessMins(s); const prs = sessionPRs(s);
    h += `<section class="hero home-hero is-done" style="--pc:var(--good)">${glow()}<div class="hero-top"><span class="hero-lbl">${I.check}Concluído hoje</span>${prs.length ? `<span class="pill good" style="margin-left:auto">${I.trophy}${prs.length} ${prs.length === 1 ? 'PR' : 'PRs'}</span>` : ''}</div>
      ${heroTitle(s.wname, 'done', {key: 'home', words: ['TÁ PAGO', s.wname, fmtD(s.date)], week: {done: weekSess.length, total: Math.max(goal, weekSess.length)}})}
      <p class="hero-tag">${tagline('done')}</p><p class="hero-focus">${afterTxt(plan.after) || 'Bom descanso.'}</p>
      <div class="hero-stats"><div><b>${m != null ? m : '–'}′</b><span>duração</span></div><div><b>${pad2(st.sets)}</b><span>séries</span></div><div><b>${st.vol >= 10000 ? fmtN(Math.round(st.vol / 100) / 10) : fmtInt(st.vol)}<small class="muted">${st.vol >= 10000 ? 't' : 'kg'}</small></b><span>volume</span></div></div>
      <div class="hero-act"><button class="btn ghost" style="flex:1" data-act="open-past" data-sid="${s.id}">Ver resumo do treino</button></div></section>`;
  } else if (plan.kind === 'rest'){
    const a = plan.after;
    h += `<section class="hero home-hero is-rest" style="--pc:#C9CCD1;--pci:#17181A">${glow()}<div class="hero-top"><span class="hero-lbl">Descanso · ${DIA3[now.getDay()]}</span><span class="hero-rt">${esc(r.nome)}</span></div>
      ${heroTitle('Descanso', 'rest', {key: 'home', words: ['REST DAY', 'SONO', 'ÁGUA', 'PROTEÍNA'], week: {done: weekSess.length, total: Math.max(goal, weekSess.length)}})}
      <p class="hero-tag">${tagline('rest')}</p>${a ? `<p class="hero-focus">${afterTxt(a)}.</p>` : ''}
      <div class="hero-act"><button class="btn ghost" style="flex:1" data-act="fab">Treinar mesmo assim</button>${a ? `<button class="btn ghost" data-act="open-workout" data-rid="${r.id}" data-wid="${a.w.id}">Ver ${esc(a.w.nome)}</button>` : ''}</div></section>`;
  } else if (plan.kind === 'today'){
    h += workoutCard(plan.w, `Hoje · ${DIA3[now.getDay()]}`);
  } else if (plan.kind === 'next'){
    h += workoutCard(plan.w, `Próximo · ${pad2(r.workouts.indexOf(plan.w) + 1)}/${pad2(r.workouts.length)}`);
  } else if (!r){
    h += `<section class="hero home-hero" style="--pc:var(--ember)">${glow()}<div class="hero-top"><span class="hero-lbl">Primeiro passo</span></div>
      ${heroName('Comece aqui', 'h2', 'home')}
      <p class="hero-focus">Escolha um dos programas prontos ou monte um sob medida para seus dias, seu local e seu objetivo. Leva um minuto.</p>
      <div class="hero-act two"><button class="btn primary" data-act="go-explore">Ver programas</button><button class="btn ai-btn" data-act="open-builder"><span>Montar o meu</span></button></div></section>`;
  } else {
    h += `<section class="empty"><b>Rotina sem treinos</b>Adicione um treino à rotina ${esc(r.nome)}.<div style="margin-top:14px"><button class="btn primary sm" data-act="open-routine" data-rid="${r.id}">Abrir rotina</button></div></section>`;
  }
  if (r && !open && r.workouts.length > 1){
    const doneW = new Set(weekSess.filter(s => s.routine === r.id).map(s => s.workout)); const n = r.workouts.length;
    const shown = picked || plan.w || (plan.kind === 'done' ? r.workouts.find(w => w.id === plan.s.workout) : null) || null;
    const days4 = w => sched ? WEEK.filter(d => r.dias[d] === w.id).map(d => DIA3[d]).join(' ') : '';
    h += `<div class="track ${n <= 5 ? 'fit' : ''}" style="--n:${n}" role="group" aria-label="Treinos da rotina">${r.workouts.map((x, j) => `<button class="tk" style="${pcs(x.cor)}" data-act="home-sel" data-wid="${x.id}" aria-pressed="${x === shown}"><span class="n"><em>${sched ? (days4(x) || '—') : pad2(j + 1)}</em><i class="${doneW.has(x.id) ? 'on' : ''}" title="${doneW.has(x.id) ? 'Feito nesta semana' : ''}"></i></span><b>${esc(x.nome)}</b></button>`).join('')}</div>`;
    if (sched) h += `<div class="sched-row"><button class="link" data-act="days" data-rid="${r.id}">${I.cal || ''}Redistribuir dias</button></div>`;
    if (!sched) h += `<button class="sched-hint" data-act="days" data-rid="${r.id}">${I.cal || ''}<span>Defina os dias da semana de cada treino e o app mostra o certo para hoje.</span>${I.chev}</button>`;
  }
  /* Nutrição: antes do plano, o convite fica no Início; depois, o cartão mora só na aba Nutrição.
     A única exceção é o check-in semanal pronto, que aparece como um lembrete curto. */
  /* v4.43.0: aviso de relatório novo, discreto, sempre abaixo do treino do dia */
  if (!open && typeof rpArrival === 'function') h += rpArrival();
  if (r){ const pl = ST.prefs.plan;
    if (!pl){ const pc = planSummaryRow('home'); if (pc) h += `<section>${pc}</section>`; }
    else { const res = planCalc(planInput(pl)); const ck = res.ok ? planCheck(pl, res) : null;
      if (ck && ck.state === 'adjust' && ck.due) h += `<section><button class="lastrow" data-act="plan-weigh-go"><span class="plan-ic">${I.target}</span><div class="grow"><div class="eyebrow">Nutrição</div><b>Check-in semanal pronto</b></div><span class="pill warn">Ver</span></button></section>`; } }
  if (Platform.canInstall() && !installHidden()) h += installCard(true);
  if (!ST.profile.name) h += `<section><button class="lastrow" data-act="profile"><span class="avatar">${I.user}</span><div class="grow"><div class="eyebrow">Perfil</div><b>Complete seu perfil</b><div class="small muted" style="margin-top:2px">Nome, objetivo e meta semanal personalizam o app.</div></div>${I.chev}</button></section>`;
  const left = Math.max(0, goal - weekSess.length); const daysLeft = 7 - now.getDay() - (trainedToday ? 1 : 0);
  const hint = left === 0 ? `Meta cumprida.<span>${weekSess.length > goal ? `${weekSess.length - goal} além da meta` : 'Semana fechada'}</span>` : `Faltam ${left} ${left === 1 ? 'treino' : 'treinos'}<span>${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'} até domingo</span>`;
  const hot = goal > 0 && weekSess.length >= goal;
  h += `<section class="card wk${hot ? ' hot' : ''}"><div class="wk-top"><div><div class="eyebrow">Meta da semana</div>${hot ? `<div class="wk-fire">${flameBig()}<div><div class="wk-n"><b>${weekSess.length}</b><span>/${goal}</span></div><div class="wk-fl">semana em chamas</div></div></div>` : `<div class="wk-n"><b>${weekSess.length}</b><span>/${goal}</span></div>`}</div><p class="wk-hint">${hint}</p></div>
    <div class="wk-bars">${days.map(d => { const k = isoDate(d); const l = byDate[k] || []; const pw = !l.length && k >= td ? scheduledOn(r, d) : null; const cls = [k === td ? 'today' : '', l.length ? 'on' : '', l.length > 1 ? 'two' : '', k > td ? 'fut' : '', pw ? 'plan' : ''].join(' '); return `<div class="wb ${cls}" style="--pc:${l.length ? col(l[0].cor) : pw ? col(pw.cor) : 'transparent'};--pc2:${l[1] ? col(l[1].cor) : 'transparent'}" title="${l.length ? l.map(s => esc(s.wname)).join(', ') : pw ? 'Planejado: ' + esc(pw.nome) : ''}"><i></i>${'STQQSSD'[(d.getDay() + 6) % 7]}</div>`; }).join('')}</div></section>
  <section class="strip"><div class="ac"><b>${streak}</b><span>${streak === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div><div><b>${monthCount}</b><span>${monthCount === 1 ? 'treino' : 'treinos'} em ${MESL[now.getMonth()].toLowerCase()}</span></div><div><b>${weekVol >= 10000 ? fmtN(Math.round(weekVol / 100) / 10) : fmtInt(weekVol)}<small>${weekVol >= 10000 ? 't' : 'kg'}</small></b><span>volume na semana</span></div></section>`;
  const last = D[0];
  if (last){
    const prs = sessionPRs(last); const m = sessMins(last);
    h += `<section><button class="lastrow" style="${pcs(last.cor)}" data-act="open-past" data-sid="${last.id}"><span class="bar"></span><div class="grow"><div class="eyebrow">Último treino</div><b>${esc(last.wname)} <em>· ${relDay(last.date)}${m ? `, ${m} min` : ''}</em></b></div>${prs.length ? `<span class="pill good">${I.trophy}${prs.length} ${prs.length === 1 ? 'PR' : 'PRs'}</span>` : ''}${I.chev}</button></section>`;
  }
  h += `<section class="card"><div class="sec-head"><span class="eyebrow">Músculos da semana</span><button class="link" data-act="go-progress" data-t="mus">Detalhes</button></div>${weekSess.length ? heatBlock(regionLevels(weekSess)) : `<div style="opacity:.55">${heatBlock({})}</div><p class="small muted" style="text-align:center;margin:8px 0 0">O mapa acende conforme você treina.</p>`}</section>`;
  const prs = []; D.slice(0, 12).forEach(s => sessionPRs(s).forEach(p => prs.push({...p, date: s.date})));
  if (prs.length) h += `<section><div class="sec-head"><span class="eyebrow">Recordes recentes</span></div><div class="list">${prs.slice(0, 4).map(p => `<button class="li" data-act="open-ex" data-ex="${p.ex}">${thumb(p.ex)}<div class="grow"><b>${esc(exName(p.ex))}</b><span class="sub mono">${fmtN(p.kg)} kg × ${p.reps} · ${fmtD(p.date)}</span></div><span class="pill warn">PR</span></button>`).join('')}</div></section>`;
  h += progressCta(D);
  return h;
}
/* v4.43: atalho claro para o progresso, no fim do Início (onde ficava o Histórico; a lista completa
   e o calendário continuam em Treinos > Progresso). Mostra um resumo que muda com o uso. */
function progressCta(D){
  let sub = 'Cargas, recordes e relatórios aparecem aqui conforme você treina', dot = false;
  if (D.length){
    const G = typeof game === 'function' ? game() : null; const lim = isoDate(addDays(new Date(), -29)); const n30 = D.filter(s => s.date >= lim).length;
    sub = [G ? `Nível ${G.level} · ${G.title}` : '', G && G.seq >= 2 ? `${G.seq} semanas seguidas` : '', `${n30} ${n30 === 1 ? 'treino' : 'treinos'} em 30 dias`].filter(Boolean).join(' · ');
    dot = typeof rpUnseen === 'function' && rpUnseen().length > 0;
  }
  return `<section><button class="pg-cta" data-act="go-progress"><span class="pg-cta-ic">${svg('M4 19.5h16M6.5 16V11M11 16V6.5M15.5 16v-6M20 16V8.5')}${dot ? '<i aria-label="relatório novo"></i>' : ''}</span><span class="grow"><b>Ver meu progresso</b><small>${sub}</small></span>${I.chev}</button></section>`;
}

// ================= Rotinas =================
function workoutRows(r, opts = {}){
  return `<div class="list" data-drag-kind="workouts" data-drag-id="${r.id}">${r.workouts.map((w, i) => `<div class="li noimg" data-drag-row>
    ${opts.drag && r.workouts.length > 1 ? `<button class="handle" aria-label="Arrastar para reordenar">${I.grip}</button>` : ''}
    <span class="plate" style="${pcs(w.cor)}">${i + 1}</span>
    <button class="grow" style="background:none;border:0;padding:0;text-align:left;color:inherit" data-act="open-workout" data-rid="${r.id}" data-wid="${w.id}"><b>${esc(w.nome)}</b><span class="sub">${w.items.length} exercícios · ${wSets(w)} séries · ~${wMins(w)} min</span></button>
    <button class="icon sm" data-act="edit-workout" data-rid="${r.id}" data-wid="${w.id}" aria-label="Editar ${esc(w.nome)}">${I.edit}</button></div>`).join('')}</div>`;
}
function vRoutines(){
  const rt = ['minhas', 'progresso', 'explorar', 'biblioteca'].includes(UI.rtab) ? UI.rtab : 'minhas';
  const nNew = typeof rpUnseen === 'function' ? rpUnseen().length : 0;
  const tabs = `<section class="seg" style="margin-top:14px">${[['minhas', 'Rotinas'], ['progresso', 'Progresso'], ['explorar', 'Explorar'], ['biblioteca', 'Biblioteca']].map(([k, l]) => `<button data-act="rtab" data-t="${k}" aria-pressed="${rt === k}">${l}${k === 'progresso' && nNew ? '<i class="seg-dot" aria-label="relatório novo"></i>' : ''}</button>`).join('')}</section>`;
  const plus = rt === 'biblioteca' ? `<button class="icon" data-act="new-ex" aria-label="Criar exercício" title="Criar exercício">${I.plus}</button>` : rt === 'progresso' ? '' : `<button class="icon" data-act="new-routine" aria-label="Nova rotina" title="Nova rotina">${I.plus}</button>`;
  const head = `<section class="row between" style="margin-top:20px"><h1 class="display h1">Treinos</h1>${plus}</section>${tabs}`;
  if (rt === 'progresso') return head + vProgress();
  if (rt === 'explorar') return head + vExplore();
  if (rt === 'biblioteca') return head + vLibrary(true);
  const r = activeRoutine(); const others = ST.routines.filter(x => x !== r);
  if (!r && !others.length) return `${head}<section class="rt-empty"><p class="ink2" style="margin:0 4px 12px">Você ainda não tem uma rotina. Monte uma sob medida, escolha um programa pronto ou crie do zero.</p>${builderCta()}
    <div class="row wrap" style="gap:8px;margin-top:12px"><button class="btn ghost sm grow" data-act="rtab" data-t="explorar">Ver programas prontos</button><button class="btn ghost sm grow" data-act="new-routine">${I.plus}Criar do zero</button></div></section>`;
  return `${head}
  ${r ? `<section><div class="sec-head"><span class="eyebrow">Rotina ativa</span></div>
    <div class="card" style="padding:16px 4px 4px"><div class="rt-head"><button class="rt-open" data-act="open-routine" data-rid="${r.id}" aria-label="Abrir ${esc(r.nome)}"><h2 class="display h2">${esc(r.nome)}</h2>${r.desc ? `<p class="small muted" style="margin:6px 0 0">${esc(r.desc)}</p>` : ''}</button>
      <button class="btn sm rt-edit" data-act="open-routine" data-rid="${r.id}">${I.edit}Editar</button></div>${workoutRows(r, {drag: true}).replace('class="list"', 'class="list" style="border:0;border-radius:18px;background:transparent"')}</div>
    <p class="tiny muted" style="margin:8px 4px 0">Editar abre a rotina: nome, dias da semana, treinos e excluir. O lápis de cada treino edita os exercícios.</p></section>` : ''}
  ${others.length ? `<section><div class="sec-head"><span class="eyebrow">Outras rotinas</span></div><div class="list">${others.map(o => `<div class="li noimg rt-row"><button class="rt-open row" data-act="open-routine" data-rid="${o.id}"><span class="row" style="gap:3px">${o.workouts.slice(0, 4).map(w => `<span class="plate sm" style="${pcs(w.cor)}"></span>`).join('')}</span><span class="grow"><b>${esc(o.nome)}</b><span class="sub">${o.workouts.length} treinos · ${o.workouts.reduce((a, w) => a + wSets(w), 0)} séries por ciclo</span></span></button><button class="icon sm" data-act="routine-quick" data-rid="${o.id}" aria-label="Opções de ${esc(o.nome)}">${I.more}</button></div>`).join('')}</div></section>` : ''}
`;
}
function vRoutine(p){
  const r = routineById(p.rid); if (!r) return '';
  const ed = UI.renameRoutine === r.id; const m = musclesOf(r.workouts.flatMap(w => w.items));
  return `<section>${ed ? `<div class="stack"><input id="rname" class="field" value="${esc(r.nome)}" maxlength="40" aria-label="Nome da rotina"><textarea id="rdesc" class="field" maxlength="240" aria-label="Descrição" placeholder="Descrição (opcional)">${esc(r.desc || '')}</textarea><div class="row"><button class="btn primary sm" data-act="routine-save" data-rid="${r.id}">Salvar</button><button class="btn ghost sm" data-act="routine-cancel">Cancelar</button></div></div>`
    : `<div class="row between" style="align-items:flex-start;gap:12px"><h1 class="display h1">${esc(r.nome)}</h1><button class="icon" data-act="routine-rename" data-rid="${r.id}" aria-label="Renomear rotina" title="Renomear">${I.edit}</button></div>${r.desc ? `<p class="ink2" style="margin:10px 0 0">${esc(r.desc)}</p>` : ''}`}
    <div class="row wrap" style="margin-top:14px">${r.id === ST.active ? '<span class="tag good">Rotina ativa</span>' : `<button class="btn primary sm" data-act="set-active" data-rid="${r.id}">Usar como rotina ativa</button>`}</div></section>
  ${r.workouts.length ? `<section><div class="sec-head"><span class="eyebrow">Dias da semana</span><button class="link" data-act="days" data-rid="${r.id}">${hasSchedule(r) ? 'Alterar' : 'Definir'}</button></div>${hasSchedule(r) ? `<div class="agenda">${WEEK.map(d => { const w = r.workouts.find(x => x.id === r.dias[d]); const isT = d === new Date().getDay(); return `<label class="ag-row ${isT ? 'today' : ''}" style="--pc:${w ? col(w.cor) : 'transparent'}"><span class="ag-d">${DIA3[d]}</span><i></i><select data-act="day-w" data-rid="${r.id}" data-d="${d}" aria-label="Treino de ${DIAS[d]}"><option value="">Descanso</option>${r.workouts.map(x => `<option value="${x.id}" ${w === x ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>${isT ? '<span class="ag-t">hoje</span>' : ''}</label>`; }).join('')}</div>` : `<button class="sched-hint" style="margin-top:0" data-act="days" data-rid="${r.id}">${I.cal}<span>Sem dias fixos: o app sugere o próximo treino da sequência. Defina os dias para ele mostrar o treino certo de cada dia.</span>${I.chev}</button>`}</section>` : ''}
  <section><div class="sec-head"><span class="eyebrow">Sequência de treinos</span><button class="link" data-act="new-workout" data-rid="${r.id}">+ Treino</button></div>${r.workouts.length ? workoutRows(r, {drag: true}) : '<div class="empty"><b>Nenhum treino</b>Toque em + Treino para criar.</div>'}</section>
  <section class="card"><div class="eyebrow" style="margin-bottom:10px">Músculos do ciclo</div>${muscleBlock(m.pri, m.sec, false)}</section>
  <section class="rt-zone"><button class="btn ghost block" data-act="routine-dup" data-rid="${r.id}">${I.plus}Duplicar rotina</button><button class="btn ghost block danger" data-act="routine-del" data-rid="${r.id}">${I.trash}Excluir rotina</button></section>`;
}
function vWorkout(p){
  const r = routineById(p.rid); const w = r && r.workouts.find(x => x.id === p.wid); if (!w) return '';
  const i = r.workouts.indexOf(w); const m = musclesOf(w.items); const ed = !!p.edit; const open = openSession();
  let h = `<section class="hero" style="${pcs(w.cor)};margin-top:14px">${glow()}<div class="hero-top"><span class="hero-lbl">Treino · ${pad2(i + 1)}/${pad2(r.workouts.length)}</span><span class="hero-rt">${esc(r.nome)}</span></div>
    ${ed ? `<input id="wname" class="field" style="margin-top:18px;font-size:20px;font-weight:600" value="${esc(w.nome)}" maxlength="30" aria-label="Nome do treino" data-act="wname" data-rid="${r.id}" data-wid="${w.id}">` : heroTitle(w.nome, wkType(w.items, w.nome), {tag: 'h1', key: 'wk-' + w.id, words: badgeWords(wkType(w.items, w.nome), w.items)})}
    ${w.items.length ? `<p class="hero-focus">${esc(groupsOf(w.items))}</p>` : ''}
    <div class="hero-stats"><div><b>${pad2(w.items.length)}</b><span>exercícios</span></div><div><b>${pad2(wSets(w))}</b><span>séries</span></div><div><b>${w.items.length ? wMins(w) : 0}′</b><span>estimados</span></div></div>
    ${w.items.length ? `<p class="tiny muted" style="margin:14px 0 0">Equipamentos: ${esc(equipOf(w.items))}</p>` : ''}</section>`;
  if (!ed && w.items.length) h += adjBar(`data-rid="${r.id}" data-wid="${w.id}"`);
  if (ed && w.items.length) h += obsCard(r, w, true);
  if (ed && w.items.length) h += restCard(r, w);
  if (ed) h += `<section class="card"><div class="eyebrow" style="margin-bottom:12px">Cor do treino</div><div class="swatches">${[...Array(COLORS)].map((_, k) => `<button style="${pcs(k)}" data-act="wcolor" data-rid="${r.id}" data-wid="${w.id}" data-c="${k}" aria-pressed="${w.cor === k}" aria-label="Cor ${k + 1}"></button>`).join('')}</div></section>`;
  h += `<section><div class="sec-head"><span class="eyebrow">${ed ? 'Arraste para reordenar' : 'Ordem dos exercícios'}</span><button class="btn sm ${ed ? 'primary' : ''}" data-act="toggle-edit">${ed ? 'Concluir edição' : I.edit + 'Editar'}</button></div>
    ${w.items.length ? `<div class="list" data-drag-kind="items" data-drag-id="${r.id}|${w.id}">${w.items.map((x, j) => { const pp = lastPerf(x.ex); return `<div class="li" data-drag-row>
      ${ed ? `<button class="handle" aria-label="Arrastar">${I.grip}</button>` : `<span class="ord">${j + 1}</span>`}
      <button style="background:none;border:0;padding:0;flex:none" data-act="open-ex" data-ex="${x.ex}" aria-label="Ver ${esc(exName(x.ex))}">${thumb(x.ex)}</button>
      <div class="grow"><b>${esc(exName(x.ex))}</b>${ed ? `<span class="istep"><button data-act="w-sets" data-j="${j}" data-d="-1" ${x.sets > 1 ? '' : 'disabled'} aria-label="Uma série a menos">−</button><output class="num">${x.sets} ${x.sets === 1 ? 'série' : 'séries'}</output><button data-act="w-sets" data-j="${j}" data-d="1" ${x.sets < 10 ? '' : 'disabled'} aria-label="Uma série a mais">+</button><em class="num">${x.rmin}–${x.rmax} reps</em></span>` : `<span class="sub num">${target(x)}</span>`}${!ed && pp ? `<span class="sub num">Última: ${perfStr(pp)}</span>` : ''}${x.nota && !ed ? `<span class="sub" style="color:var(--ink2)">${esc(x.nota)}</span>` : ''}</div>
      ${ed ? `<button class="icon sm" data-act="i-edit" data-j="${j}" aria-label="Editar exercício">${I.more}</button>` : ''}</div>`; }).join('')}</div>` : '<div class="empty"><b>Treino vazio</b>Adicione exercícios da biblioteca.</div>'}
    ${ed || !w.items.length ? `<button class="btn ghost block" style="margin-top:12px" data-act="i-add">${I.plus}Adicionar exercícios</button>` : ''}</section>`;
  if (ed) h += `<section class="row wrap"><button class="btn ghost sm" data-act="dup-workout" data-rid="${r.id}" data-wid="${w.id}">Duplicar treino</button><button class="btn danger sm" data-act="ask-del-workout" data-rid="${r.id}" data-wid="${w.id}">Excluir treino</button></section>`;
  if (!ed && w.items.length && w.restEx != null) h += `<p class="tiny muted" style="margin:10px 4px 0">Entre exercícios: ${w.restEx ? fmtRest(w.restEx) : 'sem pausa extra'}.</p>`;
  if (!ed && w.items.length && w.obs) h += obsCard(r, w);
  h += `<section class="card"><div class="eyebrow" style="margin-bottom:10px">Músculos deste treino</div>${muscleBlock(m.pri, m.sec)}</section>`;
  if (!ed) h += `<div style="position:sticky;bottom:calc(84px + env(safe-area-inset-bottom,0px));margin-top:18px;z-index:5"><button class="btn primary block" data-act="start" data-rid="${r.id}" data-wid="${w.id}" ${open || !w.items.length ? 'disabled' : ''}>${I.play}${open ? 'Há um treino em andamento' : 'Começar treino'}</button></div>`;
  return h;
}

/* Descanso do treino: um tempo para todas as séries e um tempo próprio para a troca de exercício */
const REST_SET = [45, 60, 90, 120, 180]; const REST_EX = [60, 90, 120, 180, 0];
function restCard(r, w){
  const rs = [...new Set(w.items.map(x => x.rest || 0))]; const same = rs.length === 1 ? rs[0] : null;
  const lo = Math.min(...rs), hi = Math.max(...rs); const d = `data-rid="${r.id}" data-wid="${w.id}"`;
  return `<section class="card rest-card"><div class="eyebrow">Descanso</div>
    <div class="rc-row"><div class="rc-h"><b>Entre séries</b><span>${same != null ? `${fmtRest(same)} em todos os exercícios` : `Varia por exercício (${fmtRest(lo)} a ${fmtRest(hi)}). Escolha um para padronizar.`}</span></div>
      <div class="pw-chips">${REST_SET.map(v => `<button data-act="w-rest" ${d} data-v="${v}" aria-pressed="${same === v}">${fmtRest(v)}</button>`).join('')}</div></div>
    <div class="rc-row"><div class="rc-h"><b>Entre exercícios</b><span>${w.restEx == null ? 'Igual ao descanso das séries.' : w.restEx ? `Ao terminar um exercício, ${fmtRest(w.restEx)} antes do próximo.` : 'Ao terminar um exercício, segue direto para o próximo.'}</span></div>
      <div class="pw-chips"><button data-act="w-restex" ${d} data-v="" aria-pressed="${w.restEx == null}">Igual</button>${REST_EX.map(v => `<button data-act="w-restex" ${d} data-v="${v}" aria-pressed="${w.restEx === v}">${v ? fmtRest(v) : 'Sem pausa'}</button>`).join('')}</div></div></section>`;
}


// ================= Biblioteca =================
/* v4.32: busca por palavras, no nome, no músculo, no equipamento e nos apelidos de academia (pulley, peck deck, graviton...) */
function exHit(k, q){ if (!q) return true; const e = getEx(k); const hay = norm(`${e.n} ${MUSC[e.m] || ''} ${EQUIP[e.e] || ''} ${(typeof EX_ALIAS !== 'undefined' && EX_ALIAS[k]) || ''}`); return q.split(/\s+/).filter(Boolean).every(w => hay.includes(w)); }
function libList(){ const q = norm(UI.libQ.trim()); return [...Object.keys(CAT), ...Object.keys(ST.custom)].filter(k => { const e = getEx(k); if (e.hid) return false; return (!UI.libM || e.m === UI.libM) && (!UI.libE || e.e === UI.libE) && exHit(k, q); }).sort((a, b) => q ? (norm(getEx(b).n).startsWith(q) - norm(getEx(a).n).startsWith(q)) : 0); }
function vLibrary(embed){
  return `${embed ? '' : `<section class="row between" style="margin-top:20px"><h1 class="display h1">Exercícios</h1><button class="icon" data-act="new-ex" aria-label="Criar exercício" title="Criar exercício">${I.plus}</button></section>`}
  <section class="stack" style="gap:12px${embed ? ';margin-top:14px' : ''}"><div class="search">${svg('M11 17.5a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13zM20 20l-4.2-4.2')}<input id="lib-q" class="field" type="search" placeholder="Buscar por nome ou músculo" value="${esc(UI.libQ)}" data-act="libq" autocomplete="off"></div>
    <div class="chips" role="group" aria-label="Músculo"><button class="chip" data-act="libm" data-m="" aria-pressed="${!UI.libM}">Todos</button>${Object.keys(MUSC).map(m => `<button class="chip" data-act="libm" data-m="${m}" aria-pressed="${UI.libM === m}">${MUSC[m]}</button>`).join('')}</div>
    <div class="chips" role="group" aria-label="Equipamento"><button class="chip" data-act="libe" data-e="" aria-pressed="${!UI.libE}">Todo equipamento</button>${Object.keys(EQUIP).map(k => `<button class="chip" data-act="libe" data-e="${k}" aria-pressed="${UI.libE === k}">${EQUIP[k]}</button>`).join('')}</div></section>
  <section id="lib-list" style="margin-top:14px">${libRows(libList())}</section>`;
}
function libRows(list){ return `<div class="tiny muted" style="margin:0 4px 10px">${list.length} exercícios</div>${list.length ? `<div class="list lib-list">${list.map(k => { const e = getEx(k); return `<button class="li" data-act="open-ex" data-ex="${k}">${thumb(k)}<div class="grow"><b>${esc(e.n)}</b><span class="sub">${MUSC[e.m] || ''} · ${EQUIP[e.e] || ''}${ST.custom[k] ? ' · seu' : ''}</span></div>${I.chev}</button>`; }).join('')}</div>` : '<div class="empty"><b>Nada encontrado</b>Tente outro nome ou limpe os filtros.</div>'}`; }
/* Instrução completa: preparação, execução passo a passo, erros comuns e dica. Exercícios criados pelo usuário usam o texto dele. */
function instBlock(id, e){
  const x = typeof INS !== 'undefined' && INS[id];
  if (!x) return e.d && e.d.length ? `<section class="card inst"><div class="eyebrow">Execução</div><ol class="steps">${e.d.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>` : '<section class="empty"><b>Sem instrução</b>Edite o exercício para escrever como executá-lo.</section>';
  const [prep, steps, errs, tip] = x;
  return `<section class="card inst"><div class="inst-h"><span class="inst-n mono">01</span><span class="eyebrow">Preparação</span></div><p>${esc(prep)}</p></section>
  <section class="card inst"><div class="inst-h"><span class="inst-n mono">02</span><span class="eyebrow">Execução</span></div><ol class="steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>
  <section class="card inst"><div class="inst-h"><span class="inst-n mono">03</span><span class="eyebrow">Erros comuns</span></div><ul class="errs">${errs.map(s => `<li>${esc(s)}</li>`).join('')}</ul></section>
  ${tip ? `<section class="inst-tip"><div class="eyebrow">Dica</div><p>${esc(tip)}</p></section>` : ''}
  <p class="tiny muted" style="margin:14px 4px 0">Orientação geral de técnica. Ajuste carga e amplitude ao seu nível e, se sentir dor, pare e procure um profissional.</p>`;
}
function exHistory(ex){ return done().slice().reverse().map(s => { const e = (s.items || []).find(e => e.ex === ex); if (!e) return null; const sets = workSets(e).filter(x => x.reps != null && x.kg != null); if (!sets.length) return null; return {date: s.date, sets, kg: Math.max(...sets.map(x => x.kg)), rm: Math.max(...sets.map(x => e1rm(x.kg, x.reps))), vol: sets.reduce((a, x) => a + x.kg * x.reps, 0)}; }).filter(Boolean); }
function vExercise(p){
  const e = getEx(p.ex); const hist = exHistory(p.ex); const t = UI.exTab;
  let h = `<section><div class="eyebrow">${MUSC[e.m] || ''} · ${EQUIP[e.e] || ''}</div><h1 class="display h1" style="margin-top:6px">${esc(e.n)}</h1></section>
  <section>${ST.media[p.ex] ? `<span class="demo own wide"><img src="/_blob/${esc(ST.media[p.ex])}" alt="Demonstração de ${esc(e.n)}"></span>` : CAT[p.ex] ? thumb(p.ex, 'wide') : ''}
    ${picOpts(p.ex).length > 1 && !ST.media[p.ex] ? `<div class="seg" style="margin-top:10px">${picOpts(p.ex).map(([k, l]) => `<button data-act="pics" data-v="${k}" aria-pressed="${picCur(p.ex) === k}">${l}</button>`).join('')}</div>` : ''}
    ${Store.adapter?.assets ? `<div class="row wrap" style="margin-top:10px"><label class="btn sm" for="media-in" style="cursor:pointer">${ST.media[p.ex] ? 'Trocar minha imagem' : 'Usar minha imagem ou GIF'}</label><input id="media-in" type="file" accept="image/*" hidden data-act="media" data-ex="${p.ex}">${ST.media[p.ex] ? `<button class="link muted" data-act="media-del" data-ex="${p.ex}">Voltar à foto padrão</button>` : ''}</div>` : ''}</section>
  <section class="seg">${[['sobre', 'Sobre'], ['hist', 'Histórico'], ['inst', 'Instrução']].map(([k, l]) => `<button data-act="extab" data-t="${k}" aria-pressed="${t === k}">${l}</button>`).join('')}</section>`;
  if (t === 'hist'){
    h += progExBody(p.ex);
  } else if (t === 'inst'){
    h += instBlock(p.ex, e);
  } else {
    h += `<section class="card"><div class="eyebrow" style="margin-bottom:10px">Músculos trabalhados</div>${typeof FOCO !== 'undefined' && FOCO[p.ex] ? `<p class="ex-foco"><b>${esc(FOCO[p.ex][0])}.</b> ${esc(FOCO[p.ex][1])}</p>` : ''}${muscleBlock(e.pri, e.sec)}</section>
    ${e.d && e.d.length ? `<section class="card"><div class="sec-head" style="margin-bottom:12px"><span class="eyebrow">Pontos-chave</span><button class="link" data-act="extab" data-t="inst">Instrução completa</button></div><ol class="cues">${e.d.map(c => `<li>${esc(c)}</li>`).join('')}</ol></section>` : ''}`;
    const sim = Object.keys(CAT).filter(k => k !== p.ex && CAT[k].p === e.p && !CAT[k].hid).slice(0, 8);
    if (sim.length) h += `<section><div class="sec-head"><span class="eyebrow">Variações do mesmo movimento</span></div><div class="list">${sim.map(k => `<button class="li" data-act="open-ex" data-ex="${k}">${thumb(k)}<div class="grow"><b>${esc(CAT[k].n)}</b><span class="sub">${typeof FOCO !== 'undefined' && FOCO[k] ? esc(FOCO[k][0]) : EQUIP[CAT[k].e]}</span></div>${I.chev}</button>`).join('')}</div></section>`;
  }
  h += `<section class="row wrap"><button class="btn primary grow" data-act="add-to-workout" data-ex="${p.ex}">${I.plus}Adicionar a um treino</button>${ST.custom[p.ex] ? `<button class="btn danger" data-act="ask-del-custom" data-ex="${p.ex}">Excluir</button>` : ''}</section>`;
  return h;
}

// ================= Sessão (ao vivo, registro retroativo e edição) =================
/* Uma sessão tem status:
   open  → treino acontecendo agora (cronômetro, descanso, tela ligada)
   draft → registro de um treino de outro dia, ainda não salvo
   done  → treino concluído (pode ser editado depois) */
function curSess(){ const p = curPage(); if (p && p.type === 'session' && p.sid) return SESS.find(s => s.id === p.sid) || null; return openSession(); }
function prefillSets(ex, n, excludeId){
  const l = lastItem(ex, excludeId); const prev = l ? l.e.sets.filter(x => x.ok) : [];
  return Array.from({length: n}, (_, k) => { const p = prev[k] || prev[prev.length - 1]; return {kg: p ? p.kg ?? null : null, reps: p ? p.reps ?? null : null, ok: false, t: prev[k] && prev[k].t === 'w' ? 'w' : 'n', km: false, rm: false}; });
}
function buildSession(rid, wid, extra = {}){
  if (rid === 'free') return {id: uid('s'), date: today(), routine: null, workout: null, wname: 'Treino livre', cor: 5, items: [], free: true, ...extra};
  const w = findWorkout(rid, wid); if (!w) return null;
  return {id: uid('s'), date: today(), routine: rid, workout: wid, wname: w.nome, cor: w.cor, items: w.items.map(x => ({uid: x.uid, planned: x.ex, ex: x.ex, sets: typeof rpAlvoSets === 'function' ? rpAlvoSets(x, prefillSets(x.ex, x.sets)) : prefillSets(x.ex, x.sets)})), ...extra};
}
function startSession(rid, wid){
  UI.homeSel = null;
  const o = openSession(); if (o){ toast('Já existe um treino em andamento.'); openSess(o.id); return; }
  const s = buildSession(rid, wid, {status: 'open', startedAt: new Date().toISOString()}); if (!s) return;
  SESS.push(s); saveSession(s); if (ST.prefs.awake) Platform.keepAwake(true); closeSheet(); UI.expand = {};
  openSess(s.id); Platform.haptic('medium');
}
function startRetro(rid, wid, date){
  const s = buildSession(rid, wid, {status: 'draft', date, startedAt: null, dur: 60}); if (!s) return;
  SESS.push(s); saveSession(s); closeSheet(); UI.expand = {}; UI.scroll[UI.stack.length] = window.scrollY; UI.stack.push({type: 'session', sid: s.id}); render(); window.scrollTo({top: 0});
}
function repeatSession(src){
  if (openSession()){ toast('Finalize o treino em andamento antes.'); return; }
  if (src.routine && findWorkout(src.routine, src.workout)) return startSession(src.routine, src.workout);
  const s = {id: uid('s'), date: today(), routine: null, workout: null, wname: src.wname, cor: src.cor, free: true, status: 'open', startedAt: new Date().toISOString(), items: src.items.filter(e => e.sets.some(x => x.ok)).map(e => ({uid: uid('x'), planned: e.ex, ex: e.ex, sets: prefillSets(e.ex, Math.max(1, e.sets.length))}))};
  SESS.push(s); saveSession(s); if (ST.prefs.awake) Platform.keepAwake(true); openSess(s.id);
}
function openSess(id){ closeKP(); closeSheet(); UI.stack = [{type: 'session', sid: id}]; render(); window.scrollTo({top: 0}); }
function planItem(s, e){ const w = findWorkout(s.routine, s.workout); return w && w.items.find(x => x.uid === e.uid); }
/* v4.38.1: bi-set. Um exercício com descanso zero forma par com o seguinte (o descanso vem depois do par). Cardio fica de fora. */
function biNext(s, k){ const e = s.items[k], nx = s.items[k + 1]; if (!e || !nx) return null; const t = itemTarget(s, e); if (t.rest !== 0) return null; const g = getEx(e.ex); if (g && g.m === 'cardio') return null; return nx; }
const biRest = (s, nx) => itemTarget(s, nx).rest || ST.prefs.rest || 90;
function itemTarget(s, e){ const p = planItem(s, e); const t = p ? {...p} : {sets: e.sets.length, rmin: 8, rmax: 12, rest: ST.prefs.rest, nota: ''}; if (e.rest != null) t.rest = e.rest; if (e.rmin != null){ t.rmin = e.rmin; t.rmax = e.rmax; } if (p && p.ex !== e.ex && e.ex !== e.planned) t.nota = ''; const n = e.sets.filter(x => x.t !== 'w').length; if (n) t.sets = n; return t; }
/* Progressão dupla: bateu o topo da faixa em todas as séries, a carga sobe um passo e as repetições voltam ao início da faixa.
   O app diz quanto subir e aplica com um toque. */
function nextLoad(p){ const top = Math.max(0, ...p.sets.map(x => +x.kg || 0)); if (!top) return 0; const step = ST.prefs.inc || 2.5; return Math.round((top + step) / step) * step; }
function hintFor(t, p, e, k){
  if (!p) return '';
  const hit = p.sets.length >= t.sets && p.sets.every(x => x.reps >= t.rmax);
  if (!hit) return `<span class="hint keep">${I.arrow}Meta: 1 repetição a mais que da última vez</span>`;
  const nk = nextLoad(p); const open = e ? (e.sets || []).filter(x => !x.ok && x.t !== 'w') : [];
  if (!nk) return `<span class="hint up">${I.up}Meta batida da última vez: suba a carga</span>`;
  if (!open.length || open.every(x => +x.kg >= nk)) return `<span class="hint up">${I.up}Carga nova: ${fmtN(nk)} kg. Mire em ${t.rmin} repetições</span>`;
  return `<button class="hint up" data-act="hint-up" data-k="${k}" data-kg="${nk}" data-r="${t.rmin}">${I.up}Meta batida: suba para ${fmtN(nk)} kg<em>Aplicar</em></button>`;
}
function cellCls(x, f){ const v = x[f]; if (v == null) return 'blank'; return (x.ok || x[f === 'kg' ? 'km' : 'rm']) ? '' : 'auto'; }
function vSession(){
  const s = curSess();
  if (!s) return `<div class="empty" style="margin-top:24px"><b>Nenhum treino aberto</b><div style="margin-top:12px"><button class="btn primary sm" data-act="tab" data-tab="inicio">Ir para o início</button></div></div>`;
  const live = s.status === 'open';
  const st = stats(s); const total = s.items.reduce((a, e) => a + e.sets.filter(x => x.t !== 'w').length, 0);
  const cur = s.items.findIndex(e => e.sets.some(x => !x.ok));
  let h = `<section style="margin-top:16px"><div class="hero-lbl ${live ? 'live' : ''}" style="${pcs(s.cor)}">${live ? `${fmtD(s.date)} · em andamento` : s.status === 'draft' ? 'Registro de treino passado' : 'Editando treino salvo'}</div><h1 class="display h1" style="margin-top:10px">${esc(s.wname)}</h1>
    ${live ? obsReminder(s) : ''}${live ? '' : `<div class="formgrid" style="margin-top:14px"><label class="flabel"><span class="tiny muted">Data</span><input id="ss-date" class="field" type="date" max="${today()}" value="${s.date}" data-act="ss-date"></label><label class="flabel"><span class="tiny muted">Duração (min)</span><input id="ss-dur" class="field num" inputmode="numeric" value="${s.dur ?? (s.startedAt && s.finishedAt ? Math.round((new Date(s.finishedAt) - new Date(s.startedAt)) / 60000) : '')}" data-act="ss-dur" placeholder="opcional"></label></div>`}
    <div class="meta mono" style="margin-top:12px;font-size:12.5px"><span><b>${pad2(st.sets)}</b>/${pad2(total)} séries</span><span><b>${fmtVol(st.vol)}</b> de volume</span></div><div class="progress" style="margin-top:12px;${pcs(s.cor)}"><i style="width:${total ? st.sets / total * 100 : 0}%;background:var(--pc)"></i></div>${live && s.items.length ? adjBar(`data-sid="${s.id}"`, true) : ''}
    ${live ? '' : '<p class="tiny muted" style="margin:10px 0 0">Toque nos campos de kg e reps para anotar e no ✓ para confirmar cada série. Só séries confirmadas entram no histórico.</p>'}</section><section class="stack sess" style="${pcs(s.cor)}">`;
  s.items.forEach((e, k) => {
    const t = itemTarget(s, e); const l = lastItem(e.ex, s.id); const prevSets = l ? l.e.sets.filter(x => x.ok) : [];
    const p = lastPerf(e.ex, s.id); const allDone = e.sets.length && e.sets.every(x => x.ok);
    if (allDone && !UI.expand[k] && !(KP.open && KP.k === k)){
      const ws = workSets(e);
      h += `<article class="ex complete" id="card-${k}"><button class="ex-collapsed" data-act="expand" data-k="${k}">${thumb(e.ex)}<div class="grow"><h3 style="font-size:16px;font-weight:800">${esc(exName(e.ex))}</h3><div class="small muted num">${ws.map(x => `${fmtN(x.kg)}×${x.reps}`).join(' · ') || 'concluído'}</div></div><span class="donebadge">${I.check}</span></button></article>`;
      return;
    }
    let n = 0;
    h += `<article class="ex ${allDone ? 'complete' : k === cur && live ? 'current' : ''}" id="card-${k}">
      <div class="ex-head"><button class="thumbbtn" data-act="open-ex" data-ex="${e.ex}" aria-label="Ver como fazer">${thumb(e.ex)}</button>${allDone && UI.expand[k] ? `<button class="grow ex-fold" data-act="collapse" data-k="${k}" aria-label="Minimizar ${esc(exName(e.ex))}">` : '<div class="grow">'}<h3>${esc(exName(e.ex))}</h3><div class="tgt num">${t.sets} × ${t.rmin}–${t.rmax} · ${t.rest ? 'descanso ' + fmtRest(t.rest) : biNext(s, k) ? 'bi-set' : 'sem descanso'}</div>${allDone && UI.expand[k] ? '</button>' : '</div>'}${allDone && UI.expand[k] ? `<button class="icon sm" data-act="collapse" data-k="${k}" aria-label="Minimizar exercício" title="Minimizar">${I.up}</button>` : ''}<button class="icon sm" data-act="ex-menu" data-k="${k}" aria-label="Opções do exercício">${I.more}</button></div>
      ${live ? hintFor(t, p, e, k) : ''}
      ${e.planned && e.ex !== e.planned ? `<div class="flag"><span>Troca só deste treino · no plano: ${esc(exName(e.planned))}</span><button data-act="unswap" data-k="${k}">Desfazer</button></div>` : ''}
      ${!e.planned ? '<div class="flag"><span>Adicionado só neste treino</span></div>' : ''}
      ${(() => { const pi = live && !allDone ? planItem(s, e) : null; if (!pi || !pi.alvo || pi.ex !== e.ex) return ''; const top = prevSets.length ? Math.max(...prevSets.map(z => +z.kg || 0)) : 0; return top >= pi.alvo ? '' : `<div class="flag rp">${svg('M4 19.5h16M6.5 16V11M11 16V6.5M15.5 16v-6M20 16V8.5')}<span>Meta do relatório: <b>${fmtN(pi.alvo)} kg</b> nas séries de trabalho.</span></div>`; })()}
      ${biNext(s, k) && !allDone ? `<div class="flag bi">${I.timer}<span>Bi-set com <b>${esc(exName(biNext(s, k).ex))}</b>: uma série de cada, sem pausa entre os dois. O descanso vem depois.</span></div>` : ''}
      ${e.note ? `<div class="note">${esc(e.note)}</div>` : t.nota ? `<div class="note">${esc(t.nota)}</div>` : ''}
      <div class="sets" role="group" aria-label="Séries"><div class="hrow" aria-hidden="true"><span class="h">Série</span><span class="h">Anterior</span><span class="h">kg</span><span class="h">Reps</span><span class="h" aria-label="Feita">${I.check.replace('<svg', '<svg style="width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:3"')}</span></div>
      ${e.sets.map((x, j) => { if (x.t !== 'w') n++; const pv = prevSets[j]; const act = KP.open && KP.sid === s.id && KP.k === k && KP.j === j;
        return `<div class="srow ${x.ok ? 'done' : ''}"><button class="setn ${x.t !== 'n' ? x.t : ''}" data-act="set-menu" data-k="${k}" data-j="${j}" aria-label="Série ${j + 1}: tipo e opções">${x.t === 'w' ? 'A' : x.t === 'f' ? 'F' : x.t === 'd' ? 'D' : n}</button>
        <button class="prev ${pv ? 'has' : ''}" data-act="copy-prev" data-k="${k}" data-j="${j}" ${pv ? '' : 'disabled'} aria-label="Repetir valores da última vez">${pv ? `${fmtN(pv.kg)} × ${pv.reps}` : '—'}</button>
        <button class="cell ${cellCls(x, 'kg')} ${act && KP.f === 'kg' ? 'active' : ''}" id="c-${k}-${j}-kg" data-act="cell" data-k="${k}" data-j="${j}" data-f="kg" aria-label="Carga da série ${j + 1}">${act && KP.f === 'kg' && KP.buf.endsWith(',') ? KP.buf : x.kg != null ? fmtN(x.kg) : 'kg'}</button>
        <button class="cell ${cellCls(x, 'reps')} ${act && KP.f === 'reps' ? 'active' : ''}" id="c-${k}-${j}-reps" data-act="cell" data-k="${k}" data-j="${j}" data-f="reps" aria-label="Repetições da série ${j + 1}">${x.reps != null ? x.reps : `${t.rmin}–${t.rmax}`}</button>
        <button class="check ${UI.popped === `${k}-${j}` ? 'pop' : ''}" data-act="done" data-k="${k}" data-j="${j}" aria-pressed="${!!x.ok}" aria-label="Confirmar série ${j + 1}">${I.check}</button></div>`; }).join('')}</div>
      <div class="setbtns"><button class="addset rm" data-act="rmset" data-k="${k}" ${e.sets.length > 1 ? '' : 'disabled'} aria-label="Remover a última série">− Remover série</button><button class="addset" data-act="addset" data-k="${k}">+ Adicionar série</button></div></article>`;
  });
  UI.popped = null;
  h += `</section><section class="stack"><button class="btn ghost block" data-act="add-extra">${I.plus}Adicionar exercício</button>`;
  if (live) h += `<button class="btn primary block" data-act="finish">Finalizar treino</button><button class="link muted" style="align-self:center" data-act="ask-discard">Descartar treino</button>`;
  else if (s.status === 'draft') h += `<button class="btn primary block" data-act="save-draft">Salvar no histórico</button><button class="link muted" style="align-self:center" data-act="ask-discard">Descartar registro</button>`;
  else h += `<button class="btn primary block" data-act="back">Concluir edição</button>`;
  return h + '</section>';
}
function propagate(e, j, f){
  const v = e.sets[j][f]; const mk = f === 'kg' ? 'km' : 'rm';
  for (let i = j + 1; i < e.sets.length; i++){ const y = e.sets[i]; if (y.ok || y[mk]) continue; if (e.sets[j].t !== 'w' && y.t === 'w') continue; y[f] = v; }
}
function checkSet(k, j){
  const s = curSess(); if (!s) return; const e = s.items[k]; if (!e) return; const x = e.sets[j]; if (!x) return;
  Platform.unlockAudio();
  if (x.ok){ x.ok = false; saveSession(s); render(); return; }
  if (x.reps == null){ openKP(k, j, 'reps'); toast('Anote as repetições da série.'); return; }
  x.ok = true; x.km = x.km || x.kg != null; x.rm = true;
  const others = s.items.flatMap(it => it.ex === e.ex ? workSets(it).filter(y => y !== x) : []);
  let pr = false;
  if (x.t !== 'w' && x.kg && x.reps){ const v = e1rm(x.kg, x.reps); const prev = bestBefore(e.ex, s.date + (s.finishedAt || '9')); const inS = Math.max(0, ...others.filter(y => y.kg && y.reps).map(y => e1rm(y.kg, y.reps))); if (prev && v > prev + 0.01 && v > inS + 0.01) pr = true; }
  UI.popped = `${k}-${j}`; Platform.haptic(pr ? 'success' : 'medium');
  const t = itemTarget(s, e); const allDone = e.sets.every(y => y.ok);
  saveSession(s);
  if (KP.open){ const nj = e.sets.findIndex((y, i) => i > j && !y.ok); if (nj >= 0) Object.assign(KP, {j: nj, f: 'kg', fresh: true, buf: ''}); else closeKP(); }
  render();
  /* última série do exercício: se o treino tem descanso próprio entre exercícios, ele vale aqui */
  const wk = s.routine ? findWorkout(s.routine, s.workout) : null; const nextEx = allDone ? s.items.slice(k + 1).find(it => !it.sets.every(y => y.ok)) : null;
  const rx = s.restEx != null ? s.restEx : wk ? wk.restEx : null;
  const bi = biNext(s, k); const straight = R.lastK === k; if (x.t !== 'w') R.lastK = k;
  if (s.status === 'open' && x.t !== 'w' && allDone && nextEx && rx != null){ if (rx > 0) startRest(rx, `Próximo: ${exName(nextEx.ex)}`); else stopRest(); }
  else if (s.status === 'open' && x.t !== 'w' && t.rest) startRest(t.rest, `${exName(e.ex)} · série ${j + 1}`);
  /* v4.38.1: exercício sem descanso em bi-set. Alternando, o app mostra qual é o próximo; fazendo as séries
     seguidas do mesmo exercício, conta o descanso do par (ou o padrão), para o temporizador nunca sumir. */
  else if (s.status === 'open' && x.t !== 'w' && bi){ const fb = biRest(s, bi); if (straight) startRest(fb, `${exName(e.ex)} · série ${j + 1}`); else biPrompt(s, k, bi, fb); }
  if (pr) toast(`Novo recorde: ${exName(e.ex)}, ${fmtN(x.kg)} kg × ${x.reps}`);
  if (allDone){ const nx = document.getElementById(`card-${k + 1}`); if (nx) setTimeout(() => nx.scrollIntoView({behavior: reduced() ? 'auto' : 'smooth', block: 'start'}), 150); }
  else if (KP.open) scrollCellIntoView();
}
function warmups(e){
  const first = e.sets.find(x => x.t !== 'w' && x.kg); if (!first) return null;
  const inc = ST.prefs.inc || 2.5; const r = v => Math.max(0, Math.round(v / inc) * inc);
  return [[0.5, 10], [0.7, 5], [0.85, 3]].map(([p, reps]) => ({kg: r(first.kg * p), reps, ok: false, t: 'w', km: true, rm: true})).filter(x => x.kg > 0);
}
function vPast(p){
  const s = SESS.find(x => x.id === p.sid); if (!s) return '';
  const st = stats(s); const prs = sessionPRs(s); const mins = s.dur != null ? s.dur : s.startedAt && s.finishedAt ? Math.round((new Date(s.finishedAt) - new Date(s.startedAt)) / 60000) : null;
  let h = tapagoCard(s, st, prs, mins, !!p.fresh);
  if (typeof xpCard === 'function' && s.status === 'done'){ h += xpCard(s); if (p.fresh) lvCheck(); }
  h += kcalCard(s);
  h += `<section class="card"><label class="flabel"><span class="eyebrow">Como foi o treino?</span><div class="seg" style="margin-top:4px">${[['1', 'Pesado'], ['2', 'Ok'], ['3', 'Muito bom']].map(([k, l]) => `<button data-act="feel" data-sid="${s.id}" data-v="${k}" aria-pressed="${s.feel === k}">${l}</button>`).join('')}</div><textarea id="s-note" class="field" style="margin-top:10px;min-height:64px" maxlength="400" placeholder="Anotação (sono, energia, dor, ajustes)" data-act="s-note" data-sid="${s.id}">${esc(s.note || '')}</textarea></label></section>`;
  if (!s.quick && st.sets) h += `<section class="card"><div class="eyebrow" style="margin-bottom:10px">Músculos trabalhados</div>${heatBlock(regionLevels([s]))}</section>`;
  h += s.quick ? '<section class="empty"><b>Marcado como feito</b>Sem séries registradas. Toque em “Editar séries” para anotar cargas e repetições.</section>' : `<section><div class="sec-head"><span class="eyebrow">Exercícios</span></div><div class="list">${s.items.filter(e => workSets(e).length).map(e => `<button class="li" data-act="open-ex" data-ex="${e.ex}">${thumb(e.ex)}<div class="grow"><b>${esc(exName(e.ex))}</b><span class="sub num">${workSets(e).map(x => `${fmtN(x.kg)}×${x.reps}`).join(' · ')}</span></div></button>`).join('') || '<div class="li muted">Nenhuma série confirmada.</div>'}</div></section>`;
  h += `<section class="stack">${p.fresh ? '<button class="btn primary block" data-act="back">Concluir</button>' : ''}
    <div class="row"><button class="btn ghost grow" data-act="edit-session" data-sid="${s.id}">${I.edit}Editar séries</button><button class="btn ghost grow" data-act="repeat-session" data-sid="${s.id}">${I.play}Repetir</button></div>
    ${s.free && s.items.length ? `<button class="btn ghost block" data-act="save-free" data-sid="${s.id}">Salvar como treino na rotina ativa</button>` : ''}
    <button class="link muted" style="align-self:center" data-act="ask-del-session" data-sid="${s.id}">Apagar registro</button></section>`;
  return h;
}
/* Cartão "Tá pago": resumo pronto para print. Grafite nos dois temas, anilha no canto com a maior carga do dia. */
function tapagoCard(s, st, prs, mins, fresh){
  const ws = s.items.flatMap(e => workSets(e)); const top = Math.max(0, ...ws.map(x => x.kg || 0));
  const name = String(s.wname || 'Treino').trim(); const k = Math.max(4, ...name.split(/\s+/).map(x => x.length), Math.ceil(name.length / 2.3));
  const kc = sessKcal(s); const kcal = kc && !kc.need ? kc.kcal : null;
  const vol = st.vol >= 10000 ? `${fmtN(Math.round(st.vol / 100) / 10)}<small> t</small>` : `${fmtInt(st.vol)}<small> kg</small>`;
  const stat = (b, l) => `<div><b class="num">${b}</b><span>${l}</span></div>`;
  const groups = s.items.length ? groupsOf(s.items) : '';
  return `<section class="tp" style="${pcs(s.cor)}" aria-label="Resumo do treino ${esc(name)}">
    <svg class="tp-plate" viewBox="0 0 236 236" ${top ? `role="img" aria-label="Maior carga do treino: ${fmtN(top)} kg"` : 'aria-hidden="true"'}>${cornerPlate(top ? `${fmtN(top)} KG` : 'MALHAÍ')}</svg>
    <div class="tp-in"><span class="brand sm">${I.brand}MalhAí</span>
    <div class="tp-date mono">${DIA3[new Date(s.date + 'T12:00').getDay()]} · ${fmtD(s.date)}</div>
    <h1 class="cond hero-name tp-name" style="--k:${k}">${esc(name)}</h1>
    <div class="tp-row"><span class="tp-mus">${esc(groups)}</span><span class="tp-stamp tp-fire cond${fresh ? ' stamp' : ''}">${flameSvg()}<span>Tá pago</span></span></div>
    ${s.quick ? '<p class="tp-quick">Marcado como feito, sem séries registradas.</p>' : `<div class="tp-stats">${stat(mins != null ? `${mins}<small> min</small>` : '–', 'duração')}${stat(vol, 'volume')}${stat(st.sets, st.sets === 1 ? 'série' : 'séries')}${kcal ? stat('~' + fmtK(kcal), 'kcal estimadas') : stat(s.items.filter(e => workSets(e).length).length, 'exercícios')}</div>`}
    ${prs.length ? `<div class="tp-prs">${prs.slice(0, 3).map(x => `<div>${I.trophy}<span class="grow">${esc(exName(x.ex))}</span><b class="num">${fmtN(x.kg)} kg × ${x.reps}</b></div>`).join('')}${prs.length > 3 ? `<p>+${prs.length - 3} ${prs.length - 3 === 1 ? 'recorde' : 'recordes'}</p>` : ''}</div>` : ''}</div></section>
  ${st.sets ? barbellCard(st.sets, fresh) : ''}
  <div class="row" style="margin-top:10px"><button class="btn ghost grow" data-act="share-session" data-sid="${s.id}">${I.share || ''}Compartilhar</button></div>`;
}
function cornerPlate(label){
  const c = 118, R = 116, f = n => n.toFixed(1); const bolts = [0, 60, 120, 180, 240, 300].map(a => `<circle cx="${f(c + R * .2 * Math.cos(a * Math.PI / 180))}" cy="${f(c + R * .2 * Math.sin(a * Math.PI / 180))}" r="2.1" fill="#7D8187"/>`).join('');
  return `<defs><radialGradient id="tphub" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#F1F2F4"/><stop offset=".6" stop-color="#C9CCD1"/><stop offset="1" stop-color="#8E9298"/></radialGradient><path id="tplbl" d="M${c} ${c}m-${f(R * .62)} 0a${f(R * .62)} ${f(R * .62)} 0 1 0 ${f(R * 1.24)} 0a${f(R * .62)} ${f(R * .62)} 0 1 0 -${f(R * 1.24)} 0"/></defs>
    <circle cx="${c}" cy="${c}" r="${R}" class="tp-rub"/><circle cx="${c}" cy="${c}" r="${R - 4}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="8"/>
    <circle cx="${c}" cy="${c}" r="${f(R * .84)}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.5"/><circle cx="${c}" cy="${c}" r="${f(R * .76)}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2"/><circle cx="${c}" cy="${c}" r="${f(R * .48)}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2"/>
    <text class="tp-lbl"><textPath href="#tplbl" startOffset="5%">${esc(label)}</textPath></text>
    <circle cx="${c}" cy="${c}" r="${f(R * .3)}" fill="url(#tphub)"/><circle cx="${c}" cy="${c}" r="${f(R * .3)}" fill="none" stroke="#7D8187" stroke-width="1.2"/>${bolts}<circle cx="${c}" cy="${c}" r="${f(R * .12)}" fill="#0E0F11"/>`;
}
/* Barra carregada: uma anilha por série feita, das maiores (dentro) para as menores (fora). */
function barbellCard(n, fresh){
  const per = Math.min(8, Math.ceil(n / 2)); const P = [['#D7262E', 12, 86], ['#D7262E', 12, 86], ['#1F5BD8', 10, 86], ['#1F5BD8', 10, 86], ['#F2C300', 8, 86], ['#F2C300', 8, 86], ['#1E9E5A', 7, 86], ['#F2F2F0', 5, 48]];
  let x = 92, side = '';
  for (let i = 0; i < per; i++){ const [c, w, h] = P[i]; x -= w + 1; const y = 49 - h / 2; side += `<g class="${fresh ? 'bb-load' : ''}" style="animation-delay:${(.05 + i * .07).toFixed(2)}s"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w > 6 ? 3 : 2}" fill="${c}"${c === '#F2F2F0' ? ' stroke="#B9B6B0" stroke-width=".8"' : ''}/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w > 6 ? 3 : 2}" fill="url(#bbsheen)"/></g>`; }
  const clamp = x - 8;
  return `<section class="card bb" aria-label="Barra carregada com ${n} ${n === 1 ? 'série' : 'séries'}"><svg viewBox="0 0 358 98" aria-hidden="true">
    <defs><linearGradient id="bbsheen" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".28" stop-color="#fff" stop-opacity=".32"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>
    <linearGradient id="bbsteel" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8E9298"/><stop offset=".35" stop-color="#F1F2F4"/><stop offset=".7" stop-color="#B9BDC3"/><stop offset="1" stop-color="#6F737A"/></linearGradient>
    <pattern id="bbknurl" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4L4 0M0 0L4 4" stroke="#6F737A" stroke-width=".7"/></pattern>
    <g id="bbside"><rect x="6" y="44" width="96" height="10" rx="2" fill="url(#bbsteel)"/><rect x="94" y="34" width="7" height="30" rx="1.5" fill="url(#bbsteel)"/>${side}<rect x="${clamp}" y="37" width="7" height="24" rx="2" fill="#2A2C30"/></g></defs>
    <rect x="100" y="46" width="158" height="6" fill="url(#bbsteel)"/><rect x="112" y="46" width="52" height="6" fill="url(#bbknurl)"/><rect x="194" y="46" width="52" height="6" fill="url(#bbknurl)"/>
    <use href="#bbside"/><use href="#bbside" transform="translate(358 0) scale(-1 1)"/></svg>
    <div class="bb-cap"><span><b>${n} ${n === 1 ? 'série' : 'séries'}</b> na barra${n > 16 ? ' (ela mostra até 16)' : ''}</span><span>uma anilha por série</span></div></section>`;
}
function finishSession(s){
  s.status = 'done'; s.dur = Math.max(1, Math.round(sessElapsed(s) / 60000)); s.finishedAt = new Date().toISOString(); delete s.pausedAt;
  saveSession(s); stopRest(); closeKP(); closeSheet(); Platform.keepAwake(false);
  UI.stack = [{type: 'past', sid: s.id, fresh: true}]; render(); window.scrollTo({top: 0}); Platform.haptic('success');
}
function saveDraft(s){
  if (!stats(s).sets && !s.items.some(e => e.sets.some(x => x.reps != null))) return confirmSheet({title: 'Nenhuma série confirmada', text: 'Confirme as séries com o ✓, ou salve como “feito sem séries”.', ok: 'Salvar sem séries', cancel: 'Voltar e anotar', onOk: () => { s.quick = true; s.items = []; commitDraft(s); }});
  const pending = s.items.reduce((a, e) => a + e.sets.filter(x => !x.ok && x.reps != null).length, 0);
  if (pending) return confirmSheet({sub: 'Salvar registro', title: `${pending} ${pending === 1 ? 'série anotada sem ✓' : 'séries anotadas sem ✓'}`, text: 'Quer confirmar todas as séries que têm repetições anotadas?', ok: 'Confirmar e salvar', cancel: 'Salvar só as confirmadas', onOk: () => { s.items.forEach(e => e.sets.forEach(x => { if (x.reps != null) x.ok = true; })); commitDraft(s); }, onCancel: () => commitDraft(s)});
  commitDraft(s);
}
function commitDraft(s){
  const dur = s.dur || 60; const start = new Date(`${s.date}T18:00:00`); s.startedAt = start.toISOString(); s.finishedAt = new Date(start.getTime() + dur * 60000).toISOString();
  s.status = 'done'; saveSession(s); closeKP(); UI.stack = [{type: 'past', sid: s.id}]; UI.tab = 'rotinas'; UI.rtab = 'progresso'; render(); window.scrollTo({top: 0}); toast(`Treino de ${fmtD(s.date)} salvo`);
}
function quickMark(rid, wid, date){
  const w = findWorkout(rid, wid); if (!w) return;
  const s = {id: uid('q'), date, routine: rid, workout: wid, wname: w.nome, cor: w.cor, status: 'done', quick: true, startedAt: null, finishedAt: new Date(`${date}T19:00:00`).toISOString(), items: []};
  SESS.push(s); saveSession(s); closeSheet(); render(); toast(`${w.nome} marcado em ${fmtD(date)}`, () => { deleteSession(s.id); render(); });
}

// ================= teclado numérico =================
const KP = {open: false, sid: null, k: 0, j: 0, f: 'kg', fresh: true, buf: ''};
const kpSess = () => SESS.find(s => s.id === KP.sid);
function openKP(k, j, f){
  const s = curSess(); if (!s) return;
  Object.assign(KP, {open: true, sid: s.id, k, j, f, fresh: true, buf: ''}); document.body.classList.add('kp-open'); render(); scrollCellIntoView();
}
function closeKP(){ if (!KP.open) return; KP.open = false; document.body.classList.remove('kp-open'); $('#kp').hidden = true; const s = kpSess(); if (s) saveSession(s); }
function scrollCellIntoView(){ requestAnimationFrame(() => { const el = document.getElementById(`c-${KP.k}-${KP.j}-${KP.f}`); if (!el) return; const r = el.getBoundingClientRect(); const kpH = $('#kp').offsetHeight || 330; if (r.bottom > innerHeight - kpH - 12 || r.top < 70) window.scrollBy({top: r.top - (innerHeight - kpH) / 2 + 20, behavior: reduced() ? 'auto' : 'smooth'}); }); }
function plates(kg){
  const bar = DEFAULT_PREFS.bar;   /* v4.35: barra padrão de 20 kg (a opção saiu das configurações) */ if (kg == null || kg < bar) return '';
  let side = (kg - bar) / 2; const out = []; for (const pl of [25, 20, 15, 10, 5, 2.5, 1.25]){ while (side >= pl - 1e-9){ out.push(pl); side -= pl; } }
  return out.length ? `Anilhas por lado: <b>${out.map(fmtN).join(' + ')}</b> (barra de ${bar} kg${side > 0.01 ? `, sobra ${fmtN(side * 2)} kg` : ''})` : `Só a barra (${bar} kg)`;
}
function drawKP(){
  const s = kpSess(); const e = s && s.items[KP.k]; const x = e && e.sets[KP.j];
  if (!x){ closeKP(); return; }
  const ex = getEx(e.ex); const inc = KP.f === 'kg' ? ST.prefs.inc : 1;
  const el = $('#kp'); el.hidden = false;
  el.innerHTML = `<div class="in"><div class="kp-top"><button class="icon sm kp-x" data-act="kp-close" aria-label="Fechar teclado e tirar a seleção" title="Fechar">${I.hide}</button><div class="what"><b>${esc(ex.n)}</b><span>${x.t === 'w' ? 'Aquecimento' : `Série ${e.sets.slice(0, KP.j + 1).filter(y => y.t !== 'w').length}`} · ${KP.f === 'kg' ? 'carga (kg)' : 'repetições'}${R.tick ? ' · descanso <span id="kprest" class="num"></span>' : ''}</span></div><button class="btn sm okbtn" data-act="kp-done">${I.check}${x.ok ? 'Confirmada' : 'Série feita'}</button></div>
    ${KP.f === 'kg' && ex.e === 'barra' && x.kg ? `<div class="kp-plates">${plates(x.kg)}</div>` : ''}
    <div class="kp-grid">${['1', '2', '3'].map(d => `<button data-act="kp" data-k="${d}">${d}</button>`).join('')}<button class="fn" data-act="kp" data-k="bk" aria-label="Apagar">${I.bksp}</button>
    ${['4', '5', '6'].map(d => `<button data-act="kp" data-k="${d}">${d}</button>`).join('')}<button class="fn" data-act="kp" data-k="minus" aria-label="Diminuir ${fmtN(inc)}">−${fmtN(inc)}</button>
    ${['7', '8', '9'].map(d => `<button data-act="kp" data-k="${d}">${d}</button>`).join('')}<button class="fn" data-act="kp" data-k="plus" aria-label="Aumentar ${fmtN(inc)}">+${fmtN(inc)}</button>
    <button data-act="kp" data-k="," ${KP.f === 'reps' ? 'disabled' : ''} aria-label="Vírgula">,</button><button data-act="kp" data-k="0">0</button><button class="fn" data-act="kp-close" aria-label="Fechar teclado">${I.hide}</button><button class="go" data-act="kp" data-k="next">${KP.f === 'kg' ? 'Reps' : 'Próxima'} ${I.arrow}</button></div></div>`;
  updRestLabels();
}
function kpKey(key){
  const s = kpSess(); const e = s && s.items[KP.k]; const x = e && e.sets[KP.j]; if (!x) return;
  const f = KP.f; const mk = f === 'kg' ? 'km' : 'rm';
  if (key === 'next'){
    if (f === 'kg') KP.f = 'reps';
    else { const nj = e.sets.findIndex((y, i) => i > KP.j && !y.ok); if (nj >= 0){ KP.j = nj; KP.f = 'kg'; } else { closeKP(); render(); return; } }
    KP.fresh = true; KP.buf = ''; render(); scrollCellIntoView(); return;
  }
  if (x.ok){ x.ok = false; }
  if (key === 'plus' || key === 'minus'){ const inc = f === 'kg' ? ST.prefs.inc : 1; const base = x[f] ?? 0; const v = Math.max(0, Math.round((base + (key === 'plus' ? inc : -inc)) * 100) / 100); x[f] = f === 'reps' ? Math.round(v) : v; KP.buf = fmtN(x[f]); }
  else if (key === 'bk'){ if (KP.fresh) KP.buf = x[f] != null ? fmtN(x[f]) : ''; KP.buf = KP.buf.slice(0, -1); x[f] = parseNum(KP.buf.endsWith(',') ? KP.buf.slice(0, -1) : KP.buf); }
  else {
    if (KP.fresh) KP.buf = '';
    if (key === ',' && (f === 'reps' || KP.buf.includes(','))) return;
    let nb = KP.buf + key; if (nb === ',') nb = '0,'; nb = nb.replace(/^0(\d)/, '$1');
    if (nb.replace(',', '').length > 6) return;
    KP.buf = nb; x[f] = parseNum(nb.endsWith(',') ? nb.slice(0, -1) : nb); if (f === 'reps' && x[f] != null) x[f] = Math.round(x[f]);
  }
  KP.fresh = false; x[mk] = x[f] != null; propagate(e, KP.j, f); saveSessionSoon(s); render();
}
let saveT = null; function saveSessionSoon(s){ clearTimeout(saveT); saveT = setTimeout(() => saveSession(s), 600); }

/* v4.37: treino minimizado. Fora da tela do treino, um cartão fixo acima da barra mostra o treino em andamento
   (tempo, séries feitas e o descanso, se estiver correndo). Um toque volta para o treino. */
function liveBar(p){
  let el = $('#livebar'); const o = openSession();
  const show = !!o && !(p && ['session', 'auth', 'onb'].includes(p.type)) && !(!p && UI.tab === 'inicio');
  document.body.classList.toggle('has-live', show);
  if (!show){ if (el) el.hidden = true; return; }
  if (!el){ el = document.createElement('button'); el.id = 'livebar'; el.className = 'livebar'; el.dataset.act = 'open-session'; document.body.appendChild(el); }
  const st = stats(o), total = o.items.reduce((a, e) => a + e.sets.length, 0);
  el.hidden = false; el.setAttribute('style', pcs(o.cor)); el.setAttribute('aria-label', `Treino em andamento: ${o.wname}. Toque para continuar.`);
  el.innerHTML = `<span class="lb-dot" aria-hidden="true"></span><span class="grow"><span class="lb-k">Treino em andamento</span><b>${esc(o.wname)}</b><span class="lb-sub num"><span id="lb-clock">${fmtClock(sessElapsed(o) / 1000)}</span> · ${st.sets}/${total} séries${R.tick ? ' · descanso <span id="lb-rest"></span>' : ''}</span></span><span class="lb-go">${I.play}</span>`;
  if (R.tick) updRestLabels();
}
setInterval(() => { if (!document.body.classList.contains('has-live') || document.visibilityState !== 'visible') return; const o = openSession(), c = $('#lb-clock'); if (o && c) c.textContent = fmtClock(sessElapsed(o) / 1000); }, 1000);

// ================= descanso =================
const R = {end: 0, total: 0, tick: null, label: ''};
/* aviso do bi-set no lugar do temporizador: diz qual é o próximo e deixa descansar com um toque */
function biPrompt(s, k, nx, fb){
  const el = $('#rest'); if (!el || R.tick) return; const p = curPage(); if (!p || p.type !== 'session') return;
  el.hidden = false; el.className = 'rest bi';
  el.innerHTML = `<div class="rring bi-ic">${I.timer}</div><div class="grow"><div class="lbl">Bi-set · sem pausa</div><div class="bi-next">Agora: ${esc(exName(nx.ex))}</div></div><button data-act="bi-go" data-k="${k + 1}">Ir</button><button data-act="bi-rest" data-s="${fb}">Descansar</button>`;
  clearTimeout(biPrompt.t); biPrompt.t = setTimeout(() => { if (!R.tick && el.classList.contains('bi')) el.hidden = true; }, 20000);
}
function startRest(sec, label){ if (!sec) return; restAskOnce(); R.end = Date.now() + sec * 1000; R.total = sec; R.label = label || ''; R.buzzed = false; R.pre = Platform.alarmAt(sec); clearInterval(R.tick); R.tick = setInterval(drawRest, 250); Platform.scheduleRestEnd(new Date(R.end), label); drawRest(); const h = $('#top'); if (h && !$('#restmini') && curPage()?.type === 'session') render(); }
/* v4.32: pede uma vez para avisar do fim do descanso com o app fechado (Android e navegador). */
function restAskOnce(){
  if (UI.restAsked || lsGet('forja.restask')) return; UI.restAsked = true; const st = Platform.restNotify();
  if (st === 'none' || st === 'granted' || st === 'denied') return;
  if (st === 'native'){ Platform.askNotify().then(ok => { lsSet('forja.restask', '1'); if (ok) Platform.exactAlarmOk().then(ex => { if (!ex) setTimeout(restExactSheet, 600); }); }); return; }
  setTimeout(() => { if (UI.sheet || curPage()?.type !== 'session') return; UI.sheet = {kind: 'restask'}; openSheet(`${sheetHead('Aviso do descanso', 'Avisar mesmo com o app fechado?')}<p class="small ink2" style="margin:10px 0 18px">Quando você sair do app no descanso, o celular toca e vibra no fim do tempo.</p><button class="btn primary block" data-act="rest-notify-on">Ativar aviso</button><button class="btn ghost block" style="margin-top:10px" data-act="rest-notify-no">Agora não</button>`); }, 700);
}
function restExactSheet(){ UI.sheet = {kind: 'restexact'}; openSheet(`${sheetHead('Aviso do descanso', 'Falta uma permissão')}<p class="small ink2" style="margin:10px 0 18px">Para o aviso tocar na hora certa, permita "Alarmes e lembretes" para o MalhAí.</p><button class="btn primary block" data-act="rest-exact">Abrir configuração</button><button class="btn ghost block" style="margin-top:10px" data-act="close">Agora não</button>`); }
function stopRest(){ Platform.alarmCancel(); R.pre = false; clearInterval(R.tick); R.tick = null; $('#rest').hidden = true; const m = $('#restmini'); if (m) m.remove(); Platform.cancelRestEnd(); if ($('#lb-rest')) liveBar(curPage()); }
function updRestLabels(){ const left = Math.round((R.end - Date.now()) / 1000); const txt = left > 0 ? fmtClock(left) : 'pronto'; const a = $('#restmini'); if (a) a.textContent = txt; const b = $('#kprest'); if (b) b.textContent = txt; const c = $('#lb-rest'); if (c) c.textContent = txt; }
function drawRest(){
  if (!R.tick) return;
  const el = $('#rest'); const left = Math.round((R.end - Date.now()) / 1000); const over = left <= 0;
  /* fim do descanso: com bipes agendados, só vibra; se a tela voltou bem depois do fim, não toca atrasado */
  if (over && !R.buzzed){ R.buzzed = true; if (Date.now() - R.end < 4000){ if (R.pre) Platform.buzz(); else Platform.alarm(); } }
  if (left < -90){ stopRest(); return; }
  updRestLabels();
  const p = curPage(); if (!p || p.type !== 'session' || curSess()?.status !== 'open'){ el.hidden = true; return; }
  el.hidden = false; el.className = 'rest' + (over ? ' over' : '');
  el.innerHTML = `<div class="rring">${ring(over ? R.total : R.total - Math.max(0, left), R.total, 52, 6, over ? 'var(--good)' : 'var(--ember)')}</div><div class="grow"><div class="clock num">${over ? '+' + fmtClock(-left) : fmtClock(left)}</div><div class="lbl">${over ? 'Descanso concluído · próxima série' : esc(R.label || 'Descanso')}</div></div><button data-act="rest-sub" aria-label="Menos 15 segundos">−15</button><button data-act="rest-add" aria-label="Mais 15 segundos">+15</button><button data-act="rest-stop">${over ? 'Ok' : 'Pular'}</button>`;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible'){ if (booted){ sessResume(10 * 60000); render(); try { alSync(); } catch (e) {} } if (openSession() && ST.prefs.awake) Platform.keepAwake(true); } else sessBeat(); });
window.addEventListener('pagehide', () => sessBeat());
setInterval(() => { if (booted && document.visibilityState === 'visible') sessBeat(); }, 10000);

// ================= Progresso =================
function progCalendar(){
  const now = new Date(); if (!UI.calMonth) UI.calMonth = [now.getFullYear(), now.getMonth()];
  const [y, m] = UI.calMonth; const D = done(); const byDate = {}; D.forEach(s => (byDate[s.date] = byDate[s.date] || []).push(s));
  const first = new Date(y, m, 1); const lead = first.getDay(); const dim = new Date(y, m + 1, 0).getDate();
  let cells = ''; for (let k = 0; k < lead; k++) cells += '<button class="out" tabindex="-1" aria-hidden="true"></button>';
  for (let d = 1; d <= dim; d++){ const ds = `${y}-${pad(m + 1)}-${pad(d)}`; const l = byDate[ds] || []; cells += `<button class="${l.length ? 'has' : ''} ${ds === today() ? 'today' : ''} ${ds === UI.calSel ? 'sel' : ''}" style="--pc:${l.length ? col(l[0].cor) : 'transparent'};--pci:${l.length ? colInk(l[0].cor) : 'inherit'}" data-act="calsel" data-date="${ds}" aria-label="${d} de ${MESL[m]}${l.length ? ', ' + esc(l.map(s => s.wname).join(' e ')) : ''}"><span>${d}</span><span class="dots">${l.slice(0, 3).map(s => `<i style="${pcs(s.cor)}"></i>`).join('')}</span></button>`; }
  const sel = byDate[UI.calSel] || []; const [, sm, sd] = UI.calSel.split('-'); const future = UI.calSel > today(); const r = activeRoutine();
  return `<section class="card pg-card"><div class="eyebrow" style="margin-bottom:10px">Calendário</div><div class="row between"><button class="icon sm" data-act="calnav" data-d="-1" aria-label="Mês anterior">${I.back}</button><h2 class="display h3">${MESL[m]} ${y}</h2><button class="icon sm" data-act="calnav" data-d="1" aria-label="Próximo mês">${svg('M9 5l7 7-7 7')}</button></div>
    <div class="cal">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(w => `<span class="wd">${w}</span>`).join('')}${cells}</div>
    <div style="border-top:1px solid var(--line);margin-top:14px;padding-top:12px"><div class="eyebrow">${+sd} de ${MESL[+sm - 1].toLowerCase()}</div>
    ${sel.length ? `<div style="margin:8px -14px 0">${sel.map(s => { const st = stats(s); return `<button class="li noimg" data-act="open-past" data-sid="${s.id}"><span class="plate" style="${pcs(s.cor)}">${esc((s.wname || '?').slice(0, 1))}</span><div class="grow"><b>${esc(s.wname)}</b><span class="sub num">${s.quick ? 'marcado sem séries' : `${st.sets} séries · ${fmtVol(st.vol)}`}</span></div>${I.chev}</button>`; }).join('')}</div>` : `<p class="small muted" style="margin:8px 0 0">${future ? 'Esse dia ainda não chegou.' : 'Nenhum treino neste dia.'}</p>`}
    ${!future ? `<div style="margin-top:14px" class="stack"><button class="btn ${sel.length ? 'ghost' : 'primary'} block" data-act="retro-sheet" data-date="${UI.calSel}">${I.plus}Registrar treino ${UI.calSel === today() ? 'de hoje' : 'neste dia'}</button>${r ? `<div><div class="tiny muted" style="margin-bottom:8px">Ou só marcar como feito, sem séries:</div><div class="row wrap" style="gap:6px">${r.workouts.map(w => `<button class="chip" data-act="quick" data-rid="${r.id}" data-wid="${w.id}"><span class="plate sm" style="${pcs(w.cor)}"></span>${esc(w.nome)}</button>`).join('')}</div></div>` : ''}</div>` : ''}</div></section>`;
}
function lineChart(pts, unit, o = {}){
  const W = 360, H = 210, L = 38, Rr = 12, T = 24, B = 28; const goal = o.goal > 0 ? o.goal : null;
  const vals = pts.map(p => p.v).concat(goal ? [goal] : []); let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi === lo){ hi += 1; lo = Math.max(0, lo - 1); }
  const sp = hi - lo; lo = Math.max(0, lo - sp * .2); hi += sp * .2;
  const raw = (hi - lo) / 4; const p10 = Math.pow(10, Math.floor(Math.log10(raw))); const nn = raw / p10; const step = (nn < 1.5 ? 1 : nn < 3.5 ? 2 : nn < 7.5 ? 5 : 10) * p10;
  const ticks = []; for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(t);
  const x = i => pts.length === 1 ? L + (W - L - Rr) / 2 : L + i * (W - L - Rr) / (pts.length - 1);
  const yv = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${yv(p.v).toFixed(1)}`).join('');
  const area = pts.length > 1 ? `${path}L${x(pts.length - 1).toFixed(1)},${H - B}L${x(0).toFixed(1)},${H - B}Z` : '';
  const li = pts.length - 1; const every = Math.ceil(pts.length / 5);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução em ${unit}"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ember)" stop-opacity=".35"/><stop offset="1" stop-color="var(--ember)" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map(t => `<line x1="${L}" x2="${W - Rr}" y1="${yv(t)}" y2="${yv(t)}" stroke="var(--line)"/><text x="${L - 8}" y="${yv(t) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${fmtN(Math.round(t * 10) / 10)}</text>`).join('')}
    ${goal ? `<line x1="${L}" x2="${W - Rr}" y1="${yv(goal).toFixed(1)}" y2="${yv(goal).toFixed(1)}" stroke="var(--good)" stroke-width="1.6" stroke-dasharray="5 5"/><text x="${L + 6}" y="${(yv(goal) - 6).toFixed(1)}" font-size="11" font-weight="700" fill="var(--good)">meta ${fmtN(goal)} ${unit}</text>` : ''}
    ${area ? `<path d="${area}" fill="url(#ag)"/>` : ''}<path d="${path}" fill="none" stroke="var(--ember)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${yv(p.v)}" r="${i === li ? 6 : 3.5}" fill="${i === li ? 'var(--ember)' : 'var(--s1)'}" stroke="var(--ember)" stroke-width="2"><title>${fmtD(p.date)}: ${fmtN(Math.round(p.v * 10) / 10)} ${unit}</title></circle>`).join('')}
    ${pts.map((p, i) => (i === li || (i % every === 0 && x(li) - x(i) >= 46)) ? `<text x="${x(i)}" y="${H - 8}" text-anchor="${pts.length > 1 && i === li ? 'end' : pts.length > 1 && i === 0 ? 'start' : 'middle'}" font-size="10.5" fill="var(--muted)">${fmtD(p.date)}</text>` : '').join('')}
    <text x="${Math.min(x(li), W - Rr - 4)}" y="${yv(pts[li].v) - 13}" text-anchor="${pts.length > 1 ? 'end' : 'middle'}" font-size="13" font-weight="800" fill="var(--ink)">${fmtN(Math.round(pts[li].v * 10) / 10)} ${unit}</text></svg>`;
}
function chartBlock(hist, mt){
  const pts = hist.map(h => ({date: h.date, v: mt === 'rm' ? h.rm : mt === 'vol' ? h.vol : h.kg})); const d = pts.length > 1 ? pts[pts.length - 1].v - pts[0].v : 0;
  return `<div class="seg" role="group" aria-label="Medida">${[['kg', 'Carga máx.'], ['rm', '1RM est.'], ['vol', 'Volume']].map(([k, l]) => `<button data-act="metric" data-m="${k}" aria-pressed="${mt === k}">${l}</button>`).join('')}</div>
    <div style="margin:16px 0 4px"><div class="display h1 num" style="color:${d >= 0 ? 'var(--ink)' : 'var(--bad)'}">${pts.length > 1 ? `${d >= 0 ? '+' : '−'}${fmtN(Math.abs(Math.round(d * 10) / 10))}` : fmtN(Math.round(pts[0].v * 10) / 10)}<span style="font-size:20px"> kg</span></div>
    <div class="small muted">${pts.length > 1 ? `desde ${fmtD(pts[0].date)} · ${pts.length} treinos` : 'primeiro registro; a linha aparece no próximo treino'}${mt === 'rm' ? ' · estimativa (Epley), não um teste real' : mt === 'vol' ? ' · kg × repetições somados' : ''}</div></div>${lineChart(pts, 'kg')}`;
}
function progEx(){
  const exs = []; done().forEach(s => (s.items || []).forEach(e => { if (!exs.includes(e.ex) && workSets(e).some(x => x.kg != null && x.reps != null)) exs.push(e.ex); }));
  if (!exs.length) return `<section class="empty"><b>Seus gráficos de carga aparecem aqui</b>Registre kg e repetições num treino. A partir do segundo registro do mesmo exercício a linha começa a subir.</section>`;
  if (!UI.progEx || !exs.includes(UI.progEx)) UI.progEx = exs[0];
  const hist = exHistory(UI.progEx); const groups = {}; exs.forEach(k => { const g = getEx(k).m; (groups[g] = groups[g] || []).push(k); });
  return `<section class="card stack"><label class="flabel"><span class="eyebrow">Exercício</span><select id="prog-ex" class="field" data-act="progex">${Object.keys(MUSC).filter(g => groups[g]).map(g => `<optgroup label="${MUSC[g]}">${groups[g].map(k => `<option value="${k}" ${k === UI.progEx ? 'selected' : ''}>${esc(exName(k))}</option>`).join('')}</optgroup>`).join('')}</select></label>${chartBlock(hist, UI.progMetric)}
    <div class="tablewrap"><table class="hist"><thead><tr><th>Data</th><th>Séries</th><th>Máx.</th></tr></thead><tbody>${hist.slice().reverse().map(h => `<tr><td>${fmtD(h.date)}</td><td>${h.sets.map(x => `${fmtN(x.kg)}×${x.reps}`).join(' · ')}</td><td>${fmtN(h.kg)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
const BWF = {kg: 'Peso (kg)', cintura: 'Cintura (cm)', pescoco: 'Pescoço (cm)', quadril: 'Quadril (cm)', braco: 'Braço (cm)', peito: 'Peito (cm)', coxa: 'Coxa (cm)'};
const BWN = k => BWF[k].split(' ')[0]; const BWU = k => k === 'kg' ? 'kg' : 'cm';
/* série de uma medida, em ordem de data */
const bwSeries = k => (ST.bw || []).filter(x => x[k] != null).sort((a, b) => a.date.localeCompare(b.date)).map(x => ({date: x.date, v: x[k]}));
const r1 = v => Math.round(v * 10) / 10;
function bwDelta(pts){ if (pts.length < 2) return null; const a = pts[0], b = pts[pts.length - 1]; return {d: r1(b.v - a.v), from: a.date}; }
const deltaTxt = (dl, unit) => dl ? `<span class="bm-d ${dl.d > 0 ? 'up' : dl.d < 0 ? 'down' : ''}">${dl.d > 0 ? I.up : dl.d < 0 ? I.down : ''}${dl.d ? (dl.d > 0 ? '+' : '−') + fmtN(Math.abs(dl.d)) + ' ' + unit : 'sem mudança'}</span><span class="bm-since">desde ${fmtD(dl.from)}</span>` : '<span class="bm-since">primeira medição</span>';
function sparkline(pts){
  if (pts.length < 2) return `<svg class="bm-sp" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><circle cx="50" cy="14" r="2.6"/></svg>`;
  const vs = pts.map(p => p.v); let lo = Math.min(...vs), hi = Math.max(...vs); if (hi === lo){ hi += 1; lo -= 1; }
  const t0 = +new Date(pts[0].date), t1 = +new Date(pts[pts.length - 1].date) || t0 + 1; const span = Math.max(1, t1 - t0);
  const xy = pts.map(p => [((+new Date(p.date) - t0) / span) * 96 + 2, 25 - ((p.v - lo) / (hi - lo)) * 22]);
  const d = xy.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
  const L = xy[xy.length - 1];
  return `<svg class="bm-sp" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg><i class="bm-dot" style="left:${L[0]}%;top:${(L[1] / 28 * 100).toFixed(1)}%"></i>`;
}
/* indicadores calculados a partir das medidas */
function bwDerived(){
  const pf = ST.profile || {}; const h = parseNum(pf.height); const out = [];
  const w = bwSeries('cintura'); const sex = typeof sexOf === 'function' ? sexOf(pf) : null;
  if (h && w.length){ const v = w[w.length - 1].v / h; out.push({k: 'rcest', t: 'Relação cintura/altura', v: fmtN(Math.round(v * 100) / 100), sub: v < .5 ? 'Abaixo de 0,5: faixa recomendada' : 'Acima de 0,5: vale reduzir a cintura', ok: v < .5}); }
  const nb = typeof navyBF === 'function' && sex && h ? navyBF(sex, h) : null;
  if (nb) out.push({k: 'bf', t: 'Gordura estimada', v: fmtN(nb.v) + '%', sub: 'Fórmula da Marinha dos EUA, com cintura, pescoço' + (sex === 'F' ? ', quadril' : '') + ' e altura'});
  return out;
}
function progBody(inTab){
  const planRow = inTab ? '' : `<section>${planSummaryRow('body')}</section>`;
  const keys = Object.keys(BWF).filter(k => !inTab || k !== 'kg'); const has = keys.filter(k => bwSeries(k).length);
  const list = (ST.bw || []).filter(x => keys.some(k => x[k] != null)).sort((a, b) => a.date.localeCompare(b.date)); const view = UI.bwView || 'resumo';
  const last = list[list.length - 1];
  const head = `<section class="bm-head"><div class="grow"><div class="eyebrow">Medidas do corpo</div><div class="small muted" style="margin-top:4px">${last ? `Última medição ${relDay(last.date).toLowerCase()} · ${list.length} ${list.length === 1 ? 'registro' : 'registros'}` : 'Nenhuma medição ainda'}</div></div><button class="btn primary sm" data-act="bw-open">${I.plus}Registrar</button></section>`;
  if (!list.length) return `${planRow}${head}<section class="empty"><b>${inTab ? 'Comece pela cintura' : 'Comece pelo peso e pela cintura'}</b>Para acompanhar definição, a cintura costuma dizer mais que a balança. As demais medidas são opcionais.<button class="btn primary" style="margin-top:14px" data-act="bw-open">Registrar primeira medição</button></section>`;
  const seg = `<div class="seg bm-seg">${[['resumo', 'Resumo'], ['graficos', 'Gráficos'], ['historico', 'Histórico']].map(([v, l]) => `<button data-act="bw-view" data-v="${v}" aria-pressed="${view === v}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (view === 'resumo'){
    const tiles = keys.map(k => { const pts = bwSeries(k); if (!pts.length) return `<button class="bm-tile empty-t" data-act="bw-open" data-f="${k}"><span class="bm-l">${BWN(k)}</span><span class="bm-add">${I.plus}Adicionar</span></button>`;
      const lastp = pts[pts.length - 1]; return `<button class="bm-tile${k === 'kg' ? ' wide' : ''}" data-act="bw-metric" data-m="${k}"><span class="bm-l">${BWN(k)}<em>${relDay(lastp.date).toLowerCase()}</em></span><span class="bm-v"><b class="num">${fmtN(lastp.v)}</b> ${BWU(k)}</span><span class="bm-dl">${deltaTxt(bwDelta(pts), BWU(k))}</span><span class="bm-spw">${sparkline(pts)}</span></button>`; }).join('');
    const der = bwDerived();
    body = `<section class="bm-grid">${tiles}</section>${der.length ? `<section class="card bm-der">${der.map(d => `<div><span class="bm-l">${d.t}</span><b class="num">${d.v}</b><span class="sub ${d.ok === true ? 'good' : d.ok === false ? 'warn' : ''}">${d.sub}</span></div>`).join('')}</section>` : ''}
      <p class="tiny muted" style="margin:10px 4px 0">Toque numa medida para ver o gráfico e o histórico dela.</p>`;
  } else if (view === 'graficos'){
    body = has.map(k => { const pts = bwSeries(k); const lp = pts[pts.length - 1]; return `<section class="card stack bm-chart"><button class="bm-ch" data-act="bw-metric" data-m="${k}"><span class="grow"><span class="bm-l">${BWN(k)}</span><span class="bm-v"><b class="num">${fmtN(lp.v)}</b> ${BWU(k)}</span><span class="bm-dl">${deltaTxt(bwDelta(pts), BWU(k))}</span></span>${I.chev}</button>${pts.length > 1 ? lineChart(pts, BWU(k)) : '<p class="tiny muted" style="margin:0">O gráfico aparece a partir da segunda medição.</p>'}</section>`; }).join('');
  } else {
    body = `<section class="list bm-hist">${list.slice().reverse().map(x => { const ks = keys.filter(k => x[k] != null); return `<div class="li bm-row"><div class="grow"><b>${fmtD(x.date)}</b><span class="bm-vals">${ks.map(k => `<span><em>${BWN(k)}</em>${fmtN(x[k])}</span>`).join('')}</span></div><button class="icon sm" data-act="bw-edit" data-d="${x.date}" aria-label="Editar medição de ${fmtD(x.date)}">${I.edit || I.note}</button><button class="icon sm" data-act="bw-del-day" data-d="${x.date}" aria-label="Apagar medição de ${fmtD(x.date)}">${I.trash}</button></div>`; }).join('')}</section>`;
  }
  return `${planRow}${head}${seg}${body}`;
}
/* página de uma medida: gráfico grande, números e cada registro */
function vBodyMetric(p){
  const k = p.m; const pts = bwSeries(k); const u = BWU(k);
  if (!pts.length) return `<div class="empty"><b>Sem registros de ${BWN(k).toLowerCase()}</b><button class="btn primary" style="margin-top:12px" data-act="bw-open" data-f="${k}">Registrar</button></div>`;
  const lp = pts[pts.length - 1]; const vs = pts.map(x => x.v);
  const ago = d => { const lim = isoDate(addDays(new Date(), -d)); const base = pts.filter(x => x.date <= lim).pop(); return base && base !== lp ? r1(lp.v - base.v) : null; };
  const stat = (t, v) => `<div><span>${t}</span><b class="num">${v}</b></div>`;
  const ch = v => v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + fmtN(Math.abs(v)) + ' ' + u;
  return `<section style="margin-top:8px"><div class="display h1 num">${fmtN(lp.v)}<span style="font-size:20px"> ${u}</span></div><div class="bm-dl" style="margin-top:4px">${deltaTxt(bwDelta(pts), u)}</div></section>
  <section class="card stack">${pts.length > 1 ? lineChart(pts, u) : '<p class="tiny muted" style="margin:0">O gráfico aparece a partir da segunda medição.</p>'}
    <div class="bm-stats">${stat('30 dias', ch(ago(30)))}${stat('90 dias', ch(ago(90)))}${stat('Mínimo', fmtN(Math.min(...vs)) + ' ' + u)}${stat('Máximo', fmtN(Math.max(...vs)) + ' ' + u)}</div></section>
  <section><div class="sec-head"><span class="eyebrow">Registros</span><button class="link" data-act="bw-open" data-f="${k}">Registrar</button></div>
    <div class="list">${pts.slice().reverse().map((x, i, arr) => { const prev = arr[i + 1]; const d = prev ? r1(x.v - prev.v) : null; return `<div class="li bm-row"><div class="grow"><b class="num">${fmtN(x.v)} ${u}</b><span class="sub">${fmtD(x.date)}${d != null ? ` · ${d > 0 ? '+' : d < 0 ? '−' : ''}${fmtN(Math.abs(d))} desde a anterior` : ''}</span></div><button class="icon sm" data-act="bw-del-val" data-d="${x.date}" data-m="${k}" aria-label="Apagar ${BWN(k).toLowerCase()} de ${fmtD(x.date)}">${I.trash}</button></div>`; }).join('')}</div></section>`;
}
PAGES.bmetric = {title: p => BWN(p.m), view: p => vBodyMetric(p)};
/* registrar ou editar medidas de um dia (mesmo dia: soma às medidas já salvas, não apaga as outras) */
function openBwSheet(date, focus){
  const d = date || today(); const cur = (ST.bw || []).find(x => x.date === d) || {};
  UI.sheet = {kind: 'bw'};
  openSheet(`${sheetHead('Medidas do corpo', date ? 'Editar medição' : 'Nova medição')}
    <p class="small muted" style="margin:10px 0 0">Preencha só o que mediu. Medidas do mesmo dia são somadas ao registro existente.</p>
    <div class="formgrid" style="margin-top:14px"><label class="flabel" style="grid-column:1/-1"><span class="tiny muted">Data</span><input id="bw-date" class="field" type="date" value="${d}" max="${today()}" ${date ? 'readonly' : ''}></label>
    ${Object.keys(BWF).map(k => { const pts = bwSeries(k); const lp = pts[pts.length - 1]; return `<label class="flabel"><span class="tiny muted">${BWF[k]}</span><input id="bw-${k}" class="field num" inputmode="decimal" value="${cur[k] != null ? fmtN(cur[k]) : ''}" placeholder="${lp ? 'último ' + fmtN(lp.v) : '—'}"></label>`; }).join('')}</div>
    <button class="btn primary block" style="margin-top:16px" data-act="bw-add" data-edit="${date ? 1 : ''}">Salvar medição</button>`);
  if (focus) setTimeout(() => { const i = $('#bw-' + focus); if (i) i.focus(); }, 80);
}
// ================= folhas =================
function openSheet(html){ if (!toastUndo) $('#toast').hidden = true; const w = $('#sheet'); const cur = !w.hidden && w.querySelector('.sheet');
  const kind = (UI.sheet && UI.sheet.kind) || '';
  if (cur){ /* folha já aberta: atualiza no lugar, sem repetir a animação de entrada */ const same = w.dataset.kind === kind; morph(cur, `<div class="grab"></div>${html}`); if (!same) cur.scrollTop = 0; w.dataset.kind = kind; return; }
  w.dataset.kind = kind; w.innerHTML = `<div class="sheet-wrap" data-act="sheet-bg"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div></div>`; w.hidden = false; document.body.style.overflow = 'hidden'; }
function closeSheet(){ const w = $('#sheet'); if (!w) return; w.hidden = true; w.innerHTML = ''; document.body.style.overflow = ''; UI.sheet = null; }
const sheetHead = (sub, title) => `<div class="row between" style="align-items:flex-start;gap:12px"><div class="grow"><div class="eyebrow">${esc(sub)}</div><h2 class="display h2" style="margin-top:6px">${esc(title)}</h2></div><button class="icon" data-act="close" aria-label="Fechar">${I.x}</button></div>`;
function confirmSheet(o){ UI.sheet = {kind: 'confirm', onOk: o.onOk, onCancel: o.onCancel}; openSheet(`${sheetHead(o.sub || 'Confirmar', o.title)}${o.text ? `<p class="ink2" style="margin:12px 0 0">${esc(o.text)}</p>` : ''}<div class="stack" style="margin-top:18px"><button class="btn ${o.danger ? 'danger' : 'primary'} block" data-act="confirm-ok">${esc(o.ok)}</button><button class="btn ghost block" data-act="confirm-cancel">${esc(o.cancel || 'Cancelar')}</button></div>`); }
function menuSheet(sub, title, items){ UI.sheet = {kind: 'menu', items}; openSheet(`${sheetHead(sub, title)}<div class="menu">${items.map((it, i) => it ? `<button class="${it.danger ? 'danger' : ''}" data-act="menu-pick" data-i="${i}" ${it.disabled ? 'disabled' : ''}>${it.icon || ''}${esc(it.label)}</button>` : '').join('')}</div>`); }
function openPicker(mode){ UI.sheet = {...mode, q: '', m: '', sel: []}; drawPicker(); }
function pickerBody(){
  const sh = UI.sheet; const q = norm(sh.q.trim());
  const opt = k => { const e = getEx(k); const on = sh.sel.includes(k); return `<button class="opt" data-act="pick" data-ex="${k}" ${sh.multi ? `aria-pressed="${on}"` : ''}>${thumb(k)}<span class="grow"><b>${esc(e.n)}</b><span class="s">${MUSC[e.m] || ''} · ${EQUIP[e.e] || ''}</span></span>${sh.multi ? `<span class="tick">${I.check}</span>` : ''}</button>`; };
  const all = [...Object.keys(CAT), ...Object.keys(ST.custom)].filter(k => k !== sh.cur && !getEx(k).hid);
  if (q || sh.m){ const hits = all.filter(k => { const e = getEx(k); return (!sh.m || e.m === sh.m) && exHit(k, q); }); return hits.length ? `<div class="stack" style="gap:8px">${hits.map(opt).join('')}</div>` : '<p class="muted">Nada encontrado.</p>'; }
  if (sh.cur){ const c = getEx(sh.cur); const same = all.filter(k => getEx(k).p === c.p && c.p !== 'custom'); const musc = all.filter(k => getEx(k).m === c.m && !same.includes(k));
    return `<div class="eyebrow" style="margin:6px 0 10px">Mesmo movimento</div><div class="stack" style="gap:8px">${same.map(opt).join('') || '<p class="small muted">Sem outra opção do mesmo movimento.</p>'}</div><div class="eyebrow" style="margin:18px 0 10px">Mesmo músculo, outro ângulo</div><div class="stack" style="gap:8px">${musc.map(opt).join('') || '<p class="small muted">Sem outras opções.</p>'}</div>`; }
  return Object.keys(MUSC).map(g => { const l = all.filter(k => getEx(k).m === g); return l.length ? `<div class="eyebrow" style="margin:16px 0 10px">${MUSC[g]}</div><div class="stack" style="gap:8px">${l.map(opt).join('')}</div>` : ''; }).join('');
}
function drawPicker(){
  const sh = UI.sheet; const titles = {add: ['Adicionar ao treino', 'Escolha um ou mais'], swap: ['Trocar só hoje', 'O plano continua igual'], replace: ['Substituir no plano', 'Vale para os próximos treinos'], move: ['Qual exercício você fez?', 'Mover registros'], extra: ['Adicionar ao treino de hoje', 'Escolha um ou mais']};
  const [t, sub] = titles[sh.kind];
  openSheet(`${sheetHead(sub, t)}${sh.cur ? `<div style="margin-top:10px" class="small muted">Atual: <b style="color:var(--ink)">${esc(exName(sh.cur))}</b></div>` : ''}
    <div class="search" style="margin:14px 0 10px">${svg('M11 17.5a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13zM20 20l-4.2-4.2')}<input id="pick-q" class="field" type="search" placeholder="Buscar exercício" value="${esc(sh.q)}" data-act="pickq" autocomplete="off"></div>
    <div class="chips" style="margin-bottom:12px"><button class="chip" data-act="pickm" data-m="" aria-pressed="${!sh.m}">Todos</button>${Object.keys(MUSC).map(g => `<button class="chip" data-act="pickm" data-m="${g}" aria-pressed="${sh.m === g}">${MUSC[g]}</button>`).join('')}</div>
    <div id="pick-body">${pickerBody()}</div>
    ${sh.multi ? `<div class="sheet-foot"><button class="btn primary block" id="pick-go" data-act="pick-confirm" ${sh.sel.length ? '' : 'disabled'}>${sh.sel.length ? `Adicionar ${sh.sel.length} ${sh.sel.length === 1 ? 'exercício' : 'exercícios'}` : 'Selecione exercícios'}</button></div>` : ''}`);
}
function openItemEdit(j){ const p = curPage(); const w = findWorkout(p.rid, p.wid); UI.sheet = {kind: 'item', j, draft: clone(w.items[j])}; drawItemEdit(); }
function drawItemEdit(){
  const d = UI.sheet.draft; const rests = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240];
  openSheet(`${sheetHead('Editar exercício', exName(d.ex))}<div class="stack" style="margin-top:18px">
    <div class="row between"><span class="eyebrow">Séries</span><div class="stepper"><button data-act="ie-sets" data-d="-1" aria-label="Menos">−</button><output class="num">${d.sets}</output><button data-act="ie-sets" data-d="1" aria-label="Mais">+</button></div></div>
    <div class="formgrid"><label class="flabel"><span class="tiny muted">Reps mínimas</span><input id="ie-rmin" class="field num" inputmode="numeric" value="${d.rmin}"></label><label class="flabel"><span class="tiny muted">Reps máximas</span><input id="ie-rmax" class="field num" inputmode="numeric" value="${d.rmax}"></label></div>
    <div><div class="tiny muted" style="margin-bottom:8px">Descanso</div><div class="row wrap" style="gap:6px">${rests.map(r => `<button class="chip" data-act="ie-rest" data-r="${r}" aria-pressed="${r === d.rest}">${r ? fmtRest(r) : 'nenhum'}</button>`).join('')}</div></div>
    <label class="flabel"><span class="tiny muted">Observação fixa</span><input id="ie-nota" class="field" maxlength="160" value="${esc(d.nota || '')}" placeholder="Ex.: banco no 3º furo · descanso de 2 min"></label>
    <button class="btn primary block" data-act="ie-save">Salvar</button>
    <div class="menu"><button data-act="ie-replace">${I.swap}Substituir exercício</button><button data-act="open-ex-sheet" data-ex="${d.ex}">${I.info}Ver como fazer</button><button class="danger" data-act="ie-remove">${I.trash}Remover do treino</button></div></div>`);
}
function readItemEdit(){ const d = UI.sheet.draft; const a = parseInt($('#ie-rmin')?.value, 10), b = parseInt($('#ie-rmax')?.value, 10); if (a > 0) d.rmin = a; if (b > 0) d.rmax = b; if (d.rmax < d.rmin) [d.rmin, d.rmax] = [d.rmax, d.rmin]; const n = $('#ie-nota'); if (n) d.nota = n.value.trim(); }
function openNewEx(){ UI.sheet = {kind: 'newex', pri: [], sec: []}; drawNewEx(); }
function drawNewEx(){
  const sh = UI.sheet; const v = id => esc(sh[id] ?? '');
  openSheet(`${sheetHead('Biblioteca', 'Criar exercício')}<div class="stack" style="margin-top:16px">
    <label class="flabel"><span class="tiny muted">Nome</span><input id="nx-n" class="field" maxlength="60" value="${v('nx-n')}" placeholder="Ex.: Supino na máquina articulada"></label>
    <div class="formgrid"><label class="flabel"><span class="tiny muted">Grupo</span><select id="nx-m" class="field">${Object.entries(MUSC).map(([k, l]) => `<option value="${k}" ${sh['nx-m'] === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="flabel"><span class="tiny muted">Equipamento</span><select id="nx-e" class="field">${Object.entries(EQUIP).map(([k, l]) => `<option value="${k}" ${sh['nx-e'] === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div><div class="tiny muted" style="margin-bottom:8px">Músculos principais</div><div class="row wrap" style="gap:6px">${Object.entries(REG).map(([k, l]) => `<button class="chip" data-act="nx-pri" data-r="${k}" aria-pressed="${sh.pri.includes(k)}">${l}</button>`).join('')}</div></div>
    <div><div class="tiny muted" style="margin-bottom:8px">Músculos secundários</div><div class="row wrap" style="gap:6px">${Object.entries(REG).map(([k, l]) => `<button class="chip" data-act="nx-sec" data-r="${k}" aria-pressed="${sh.sec.includes(k)}">${l}</button>`).join('')}</div></div>
    <div class="card" style="background:var(--s2)">${muscleBlock(sh.pri, sh.sec, false)}</div>
    <label class="flabel"><span class="tiny muted">Dicas de execução (uma por linha)</span><textarea id="nx-d" class="field">${v('nx-d')}</textarea></label>
    <button class="btn primary block" data-act="nx-save">Criar exercício</button></div>`);
}
function keepNewEx(){ ['nx-n', 'nx-m', 'nx-e', 'nx-d'].forEach(id => { const el = $('#' + id); if (el) UI.sheet[id] = el.value; }); }
function openAddTo(ex){
  UI.sheet = {kind: 'addto', ex};
  openSheet(`${sheetHead('Adicionar a um treino', exName(ex))}<div class="stack" style="margin-top:16px">${ST.routines.map(r => `<div><div class="eyebrow" style="margin-bottom:8px">${esc(r.nome)}</div><div class="list" style="background:var(--s2)">${r.workouts.map((w, i) => `<button class="li noimg" data-act="addto-pick" data-rid="${r.id}" data-wid="${w.id}"><span class="plate" style="${pcs(w.cor)}">${i + 1}</span><div class="grow"><b>${esc(w.nome)}</b><span class="sub">${w.items.length} exercícios</span></div>${I.plus.replace('<svg', '<svg class="chev" style="stroke:var(--ember)"')}</button>`).join('') || '<div class="li muted small">Sem treinos</div>'}</div></div>`).join('')}</div>`);
}
/* Escolha dos dias: o usuário marca os dias em que treina e os treinos são distribuídos na ordem da rotina. */
/* Distribuição recomendada: testa as ordens possíveis dos treinos nos dias marcados e escolhe a que mais
   afasta treinos que usam os mesmos músculos, olhando até 3 dias à frente (dia seguido pesa mais). Empate fica com a ordem da rotina. */
function wMus(w){ const m = {}; w.items.forEach(x => { const e = getEx(x.ex); if (e && e.m) m[e.m] = (m[e.m] || 0) + (x.sets || 0); }); return m; }
function recDays(r, sel){
  const ord = WEEK.filter(d => sel.includes(d)); const W = r.workouts; const n = W.length; if (!ord.length || !n) return {};
  const mus = W.map(wMus); const ov = (a, b) => { let t = 0; for (const k in mus[a]) if (mus[b][k]) t += Math.min(mus[a][k], mus[b][k]); return t; };
  const cost = p => { let c = 0; const L = ord.length; for (let i = 0; i < L; i++) for (let k = 1; k < L; k++){ const j = (i + k) % L; const gap = ((ord[j] - ord[i]) + 7) % 7 || 7; if (gap > 3) break; const a = p[i % n], b = p[j % n]; c += (a === b ? 40 : ov(a, b)) * (gap === 1 ? 1 : gap === 2 ? .4 : .12); }
    p.forEach((x, i) => { c += Math.abs(x - i) * .01; }); return c; };
  let best = W.map((_, i) => i), bc = cost(best);
  if (n <= 7){ const perm = (a, k = 0) => { if (k === a.length){ const c = cost(a); if (c < bc - 1e-9){ bc = c; best = a.slice(); } return; } for (let i = k; i < a.length; i++){ [a[k], a[i]] = [a[i], a[k]]; perm(a, k + 1); [a[k], a[i]] = [a[i], a[k]]; } }; perm(W.map((_, i) => i)); }
  const map = {}; ord.forEach((d, i) => { map[d] = W[best[i % n]].id; }); return map;
}
const sameMap = (a, b) => { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every(k => a[k] === b[k]); };
/* v4.37: montagem da semana. A pessoa escolhe quantos dias treina (o app já sugere a distribuição recomendada)
   e arrasta os treinos para os dias. Sem arrastar também funciona: toque num treino e depois no dia.
   Arrastar de um dia para outro troca os dois; o × de cada dia vira folga. */
const DP_ORD = [1, 2, 3, 4, 5, 6, 0];
function openDaysSheet(rid, fresh){
  const r = routineById(rid); if (!r || !r.workouts.length) return;
  if (!UI.sheet || UI.sheet.kind !== 'days' || UI.sheet.rid !== rid){
    const sel = hasSchedule(r) ? WEEK.filter(d => r.workouts.some(w => w.id === r.dias[d])) : defaultDays(r.workouts.length);
    UI.sheet = {kind: 'days', rid, fresh: !!fresh, pick: null, map: hasSchedule(r) ? Object.fromEntries(sel.map(d => [d, r.dias[d]])) : recDays(r, sel)};
  }
  const S = UI.sheet; const sel = WEEK.filter(d => S.map[d]); const rec = recDays(r, sel); const isRec = sel.length && sameMap(S.map, rec);
  const used = id => sel.filter(d => S.map[d] === id).length; const missing = r.workouts.filter(w => !used(w.id));
  const num = id => r.workouts.findIndex(w => w.id === id) + 1; const pk = S.pick;
  const chip = (w, from) => `<span class="dp-w${pk && pk.w === w.id && String(pk.from) === String(from) ? ' picked' : ''}" style="${pcs(w.cor)}" data-dgw="${w.id}" data-from="${from}" ${from === '' ? `data-act="dp-pick" data-w="${w.id}" role="button" tabindex="0" aria-label="${esc(w.nome)}: toque e depois toque num dia, ou arraste"` : ''}><i>${num(w.id)}</i><span class="grow"><b>${esc(w.nome)}</b>${from === '' ? '' : `<small>${esc(groupsOf(w.items)) || 'sem exercícios'}</small>`}</span>${from === '' ? `<em>${used(w.id) ? used(w.id) + '×' : 'fora'}</em>` : `<button class="dp-x" data-act="dp-off" data-d="${from}" aria-label="Deixar ${DIAS[from]} como folga">${I.x}</button>`}</span>`;
  openSheet(`${sheetHead(r.nome, fresh ? 'Em quais dias você treina?' : 'Sua semana de treino')}
    <div class="dp-n"><span class="tiny muted">Dias por semana</span><div class="wg-n">${[2, 3, 4, 5, 6].map(n => `<button data-act="day-n" data-n="${n}" aria-pressed="${sel.length === n}">${n}</button>`).join('')}</div></div>
    <div class="dp-tray" data-dtray="1"><div class="dp-lbl"><b>Seus treinos</b><span>${pk ? 'Agora toque no dia' : 'Arraste para um dia, ou toque e escolha o dia'}</span></div><div class="dp-tw">${r.workouts.map(w => chip(w, '')).join('')}</div></div>
    <div class="dp-week" role="list">${DP_ORD.map(d => { const w = r.workouts.find(x => x.id === S.map[d]);
      return `<div class="dp-day${w ? ' on' : ''}${pk ? ' armed' : ''}" role="listitem" data-dday="${d}" data-act="dp-day" data-d="${d}"><span class="dp-dn"><b>${DIA3[d]}</b></span>${w ? chip(w, d) : `<span class="dp-off">Folga<small>${pk ? 'toque para pôr aqui' : 'toque ou arraste um treino'}</small></span>`}</div>`; }).join('')}</div>
    <div class="dmap-head">${!sel.length ? '<span class="tiny muted grow">Nenhum dia marcado: o app segue a sequência de treinos.</span>' : isRec ? `<span class="rec-badge">${I.check}Recomendado</span><span class="tiny muted grow">Treinos com os mesmos músculos ficam separados.</span>` : `<span class="tiny muted grow">Distribuição sua.</span><button class="link" data-act="day-rec">Usar a recomendada</button>`}</div>
    ${sel.length && missing.length ? `<p class="tiny muted" style="margin:6px 4px 0">Fora da semana: ${missing.map(w => esc(w.nome)).join(', ')}.</p>` : ''}
    <div class="sheet-foot"><button class="btn primary block" data-act="days-save">${sel.length ? `Salvar ${sel.length} ${sel.length === 1 ? 'dia' : 'dias'} de treino` : 'Seguir a sequência'}</button>${hasSchedule(r) && sel.length ? '<button class="link muted" style="width:100%;margin-top:4px" data-act="days-clear">Sem dias fixos (seguir a sequência)</button>' : fresh ? '<button class="link muted" style="width:100%;margin-top:4px" data-act="close">Depois</button>' : ''}</div>`);
}
/* coloca um treino num dia. from vazio = veio da lista; from = dia = move (e troca, se o destino já tinha treino) */
function dpPlace(wid, from, to){
  const S = UI.sheet; if (!S || S.kind !== 'days') return; const m = S.map; to = String(to);
  if (from !== '' && from != null){ from = String(from); if (from === to) return; const a = m[from], b = m[to]; m[to] = a; if (b) m[from] = b; else delete m[from]; }
  else m[to] = wid;
  S.pick = null; openDaysSheet(S.rid, S.fresh); Platform.haptic('light');
}
(() => {
  let dg = null, block = false;
  const target = (x, y) => { const el = document.elementFromPoint(x, y); return el && (el.closest('[data-dday]') || el.closest('[data-dtray]')); };
  const clear = () => { document.querySelectorAll('.dp-over').forEach(x => x.classList.remove('dp-over')); };
  const end = () => { if (dg){ clearInterval(dg.auto); if (dg.ghost) dg.ghost.remove(); if (dg.src) dg.src.classList.remove('dp-src'); } document.body.classList.remove('dp-dragging'); clear(); dg = null; };
  document.addEventListener('pointerdown', ev => {
    if (!UI.sheet || UI.sheet.kind !== 'days' || ev.button > 0) return; const src = ev.target.closest('[data-dgw]'); if (!src || ev.target.closest('.dp-x')) return;
    dg = {src, wid: src.dataset.dgw, from: src.dataset.from, x0: ev.clientX, y0: ev.clientY, id: ev.pointerId, on: false};
  });
  document.addEventListener('pointermove', ev => {
    if (!dg || ev.pointerId !== dg.id) return;
    if (!dg.on){ if (Math.hypot(ev.clientX - dg.x0, ev.clientY - dg.y0) < 7) return; dg.on = true; const b = dg.src.getBoundingClientRect(); const g = dg.src.cloneNode(true); g.classList.add('dp-ghost'); g.removeAttribute('data-act'); g.style.width = b.width + 'px'; dg.dx = dg.x0 - b.left; dg.dy = dg.y0 - b.top; document.body.appendChild(g); dg.ghost = g; dg.src.classList.add('dp-src'); document.body.classList.add('dp-dragging'); Platform.haptic('light');
      /* perto da borda da folha, ela rola sozinha para alcançar sábado e domingo */
      dg.auto = setInterval(() => { const sh = document.querySelector('#sheet .sheet'); if (!sh || !dg) return; const b2 = sh.getBoundingClientRect(); const v = dg.y > b2.bottom - 90 ? 10 : dg.y < b2.top + 90 ? -10 : 0; if (v){ sh.scrollTop += v; const t = target(dg.x, dg.y); clear(); if (t) t.classList.add('dp-over'); } }, 16); }
    dg.x = ev.clientX; dg.y = ev.clientY;
    ev.preventDefault(); dg.ghost.style.transform = `translate(${ev.clientX - dg.dx}px,${ev.clientY - dg.dy}px) rotate(-2deg)`;
    const t = target(ev.clientX, ev.clientY); clear(); if (t) t.classList.add('dp-over');
  }, {passive: false});
  document.addEventListener('pointerup', ev => {
    if (!dg || ev.pointerId !== dg.id) return; if (!dg.on){ dg = null; return; }
    const t = target(ev.clientX, ev.clientY); const {wid, from} = dg; end(); block = true; setTimeout(() => { block = false; }, 0);
    if (!t) return;
    if (t.dataset.dday != null) dpPlace(wid, from, t.dataset.dday);
    else if (from !== ''){ delete UI.sheet.map[from]; UI.sheet.pick = null; openDaysSheet(UI.sheet.rid, UI.sheet.fresh); }
  });
  document.addEventListener('pointercancel', end);
  document.addEventListener('click', ev => { if (block){ ev.stopPropagation(); ev.preventDefault(); block = false; } }, true);
})();
function openStartSheet(date){
  const retro = !!date && date !== 'live'; const act = retro ? 'retro' : 'start'; const dd = retro ? `data-date="${date}"` : '';
  const r = activeRoutine(); const w = suggested(r); const todayW = !retro && hasSchedule(r) && scheduledOn(r, new Date()) === w;
  UI.sheet = {kind: 'start'};
  openSheet(`${sheetHead(retro ? `Registrar treino · ${fmtDLong(date)}` : 'Começar treino', retro ? 'Qual treino você fez?' : 'O que vamos treinar?')}<div class="stack" style="margin-top:16px">
    ${w ? `<button class="hero" style="${pcs(w.cor)};text-align:left;width:100%;padding:18px" data-act="${act}" ${dd} data-rid="${r.id}" data-wid="${w.id}">${glow()}<div class="hero-top"><span class="hero-lbl">${retro ? 'Sugestão' : todayW ? `Treino de hoje · ${DIA3[new Date().getDay()]}` : hasSchedule(r) ? 'Próximo da agenda' : 'Próximo da sequência'}</span></div>${heroTitle(w.nome, wkType(w.items, w.nome), {tag: 'div', words: badgeWords(wkType(w.items, w.nome), w.items)})}<div class="meta mono" style="margin-top:12px;font-size:12px"><span><b>${pad2(w.items.length)}</b> exercícios</span><span><b>${wMins(w)}′</b> estimados</span></div></button>` : ''}
    ${ST.routines.map(rr => { const ws = rr.workouts.filter(x => x !== w); return ws.length ? `<div class="eyebrow" style="margin-top:4px">${rr === r ? 'Outro treino de ' : ''}${esc(rr.nome)}</div><div class="list" style="background:var(--s2)">${ws.map(x => `<button class="li noimg" data-act="${act}" ${dd} data-rid="${rr.id}" data-wid="${x.id}"><span class="plate" style="${pcs(x.cor)}">${rr.workouts.indexOf(x) + 1}</span><div class="grow"><b>${esc(x.nome)}</b><span class="sub">${x.items.length} exercícios · ~${wMins(x)} min</span></div>${I.chev}</button>`).join('')}</div>` : ''; }).join('')}
    <button class="btn ghost block" data-act="${act}" ${dd} data-rid="free">${I.plus}Treino livre (montar ${retro ? 'os exercícios' : 'na hora'})</button></div>`);
}
// ================= Perfil e conta =================
function lifetime(){
  const D = done(); let vol = 0, sets = 0, mins = 0; const count = {};
  D.forEach(s => { const st = stats(s); vol += st.vol; sets += st.sets; mins += s.dur != null ? s.dur : (s.startedAt && s.finishedAt ? (new Date(s.finishedAt) - new Date(s.startedAt)) / 60000 : 0); s.items.forEach(e => { if (workSets(e).length) count[e.ex] = (count[e.ex] || 0) + 1; }); });
  const fav = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  const prs = D.reduce((a, s) => a + sessionPRs(s).length, 0);
  return {n: D.length, vol, sets, hours: mins / 60, fav: fav && fav[0], prs, first: D.length ? D[D.length - 1].date : null};
}
function installHidden(){ try { return localStorage.getItem('forja.installHide') === '1'; } catch (e) { return false; } }
function installCard(home){
  if (!Platform.canInstall()) return '';
  return `<section class="card row" style="gap:14px;align-items:center"><span class="avatar" style="background:var(--ember);color:var(--ember-ink)">${I.down}</span><div class="grow"><b>Instalar o MalhAí</b><div class="small muted">Abre em tela cheia, fica na lista de apps e funciona sem internet.</div></div><div class="stack" style="gap:6px"><button class="btn primary sm" data-act="install">Instalar</button>${home ? '<button class="link muted" style="min-height:0;padding:0" data-act="install-hide">Agora não</button>' : ''}</div></section>`;
}
function vProfile(){
  const P = ST.prefs, pf = ST.profile; const L = lifetime(); const lastBw = (ST.bw || []).slice().sort((a, b) => a.date.localeCompare(b.date)).filter(x => x.kg != null).pop();
  const acct = Store.mode === 'verify' ? `Conta <b>${esc(Auth.user?.email || '')}</b> criada. Falta confirmar o e-mail: abra o link que enviamos (confira também o spam). Até lá, tudo fica salvo neste aparelho e sobe para a conta assim que você confirmar.` : Store.mode === 'api' ? `Conectado como <b>${esc(Auth.user?.email || Auth.user?.name || 'usuário')}</b>. Seus treinos ficam salvos na sua conta e sincronizam entre aparelhos.` : Store.mode === 'cloud' ? 'Seus dados estão salvos na sua conta do Claude e sincronizam entre aparelhos.' : Store.authExpired ? 'Sua sessão expirou. Entre de novo para voltar a sincronizar.' : 'Seus dados estão salvos só neste aparelho. Crie uma conta para guardar na nuvem e usar em outros aparelhos.';
  const field = (id, label, val, attrs = '') => `<label class="flabel"><span class="tiny muted">${label}</span><input id="pf-${id}" class="field" value="${esc(val ?? '')}" data-act="pf" data-k="${id}" ${attrs}></label>`;
  const seg = (k, opts) => `<div class="seg wrapseg">${opts.map(([v, l]) => `<button data-act="pf-set" data-k="${k}" data-v="${v}" aria-pressed="${String(pf[k] || '') === String(v)}">${l}</button>`).join('')}</div>`;
  return `<section class="profile-hero"><button class="avatar xl${hasPic() ? ' pic' : ''}" data-act="avatar-menu" aria-label="${hasPic() ? 'Trocar ou remover a foto' : 'Adicionar foto'}">${avatarIn()}<span class="av-cam" aria-hidden="true">${I.camera}</span></button><input id="avatar-in" type="file" accept="image/*" data-act="avatar" hidden><div class="grow"><h1 class="display h2">${esc(pf.name || 'Seu perfil')}</h1><div class="small muted">${[pf.goal, pf.level].filter(Boolean).map(esc).join(' · ') || 'Complete seus dados abaixo'}</div></div></section>
  <section><button class="set-btn" data-act="open-settings"><span class="s-ic">${I.gear}</span><span class="grow"><b>Configurações</b><span class="sub">Treino, aparência, animações e dados</span></span>${I.chev}</button></section>
  <section class="card"><div class="row" style="align-items:flex-start"><span class="sync ${syncClass()}" style="margin-top:6px"></span><div class="grow"><div class="eyebrow" style="margin-bottom:6px">Conta</div><div class="small ink2">${acct}</div></div></div>
        <div class="stack" style="margin-top:14px;gap:10px">${Store.mode === 'verify' ? '<button class="btn primary block" data-act="check-verified">Já confirmei meu e-mail</button><button class="btn ghost block" data-act="resend-verify">Reenviar e-mail de confirmação</button>' : Store.mode === 'api' ? '' : Store.mode === 'cloud' ? '' : `<button class="btn primary block" data-act="login">Entrar ou criar conta</button>`}</div></section>
  ${typeof levelCard === 'function' ? levelCard() : ''}
  ${installCard()}
  ${aiCard('set')}
  <section><button class="set-btn" data-act="alerts-open"><span class="s-ic">${SI.bell || I.timer}</span><span class="grow"><b>Alertas e lembretes</b><span class="sub">Treino, refeições, água e dias sem treinar</span></span>${I.chev}</button></section>
  <section class="stats"><div class="stat"><b class="num">${L.n}</b><span>treinos</span></div><div class="stat"><b class="num">${fmtN(Math.round(L.hours * 10) / 10)}</b><span>horas</span></div><div class="stat ember"><b class="num">${L.vol >= 10000 ? fmtN(Math.round(L.vol / 100) / 10) : fmtInt(L.vol)}</b><span>${L.vol >= 10000 ? 'toneladas' : 'kg'} levantados</span></div></section>
  ${L.n ? `<section class="card small ink2">${L.prs} recordes batidos · ${L.sets} séries no total${L.fav ? ` · mais feito: <b style="color:var(--ink)">${esc(exName(L.fav))}</b>` : ''}${L.first ? ` · desde ${fmtDLong(L.first)}` : ''}</section>` : ''}
  <section class="card stack"><div class="eyebrow">Dados pessoais</div>
    ${field('name', 'Nome', pf.name, 'maxlength="40" autocomplete="name"')}
    <div class="formgrid">${field('birth', pf.birthApprox ? 'Nascimento (confira o dia)' : 'Nascimento', pf.birth, 'type="date"')}${field('height', 'Altura (cm)', pf.height, 'inputmode="numeric"')}</div>
    <div class="small muted">Peso atual: ${lastBw ? `<b style="color:var(--ink)">${fmtN(lastBw.kg)} kg</b> em ${fmtD(lastBw.date)}` : 'sem registro'} · <button class="link" style="min-height:0;padding:0" data-act="go-body">Registrar medidas</button></div>
    <div><div class="tiny muted" style="margin-bottom:8px">Objetivo</div>${seg('goal', [['Hipertrofia', 'Hipertrofia'], ['Definição', 'Definição'], ['Força', 'Força'], ['Condicionamento', 'Condicionamento'], ['Saúde', 'Saúde']])}</div>
    <div><div class="tiny muted" style="margin-bottom:8px">Experiência</div>${seg('level', [['Iniciante', 'Iniciante'], ['Intermediário', 'Intermediário'], ['Avançado', 'Avançado']])}</div></section>
  <p class="tiny muted" style="text-align:center;margin-top:18px">MalhAí ${APP_VERSION}</p>`;
}
/* ================= configurações ================= */
const SI = {
  sun: svg('M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'),
  bell: svg('M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10 20a2 2 0 0 0 4 0'),
  phone: svg('M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2'),
  plate: svg('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'),
  img: svg('M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 9a1 1 0 1 0 0-.01'),
  spark: svg('M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z'),
  dl: svg('M12 3v12M7 10l5 5 5-5M4 21h16'),
  ul: svg('M12 21V9M7 14l5-5 5 5M4 3h16'),
  out: svg('M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h11'),
  doc: svg('M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h6'),
};
function restNotifyRow(){ const st = Platform.restNotify(); if (st === 'none') return ''; const on = st === 'granted'; return `<button class="s-row" data-act="rest-notify-set"><span class="s-ic">${SI.bell || I.timer}</span><span class="grow"><b>Aviso com o app fechado</b><span class="sub">${st === 'native' ? 'Toca e vibra no fim do descanso' : on ? 'Ativado: toca e vibra no fim do descanso' : st === 'denied' ? 'Bloqueado nas configurações do navegador' : 'Toque para ativar'}</span></span>${on || st === 'native' ? '' : I.chev || ''}</button>`; }
/* v4.34: conexão com ChatGPT, Claude e outros apps de IA pelo servidor MCP do MalhAí (api/forja.js).
   Só leitura e só para quem tem conta: o app de IA pede login no MalhAí e a pessoa autoriza.
   "Desconectar todos" aumenta prefs.mcpGen; o servidor confere esse número e derruba os acessos antigos. */
const MCP_URL = (window.FORJA_CONFIG && window.FORJA_CONFIG.mcpUrl) || 'https://malhai-fit.com.br/mcp';
const mcpGuide = () => MCP_URL.replace(/\/mcp$/, '/conectar-ia.html');
const aiOk = () => Store.mode === 'api' && typeof backendKind === 'function' && backendKind() === 'firebase';
function aiRow(){ return Store.mode === 'api' || Store.mode === 'verify' ? `<button class="s-row" data-act="ai-open"><span class="s-ic">${SI.spark}</span><span class="grow"><b>Conectar com IA</b><span class="sub">ChatGPT, Claude e outros leem seus treinos</span></span>${I.chev}</button>` : ''; }
/* v4.37: o "Conectar com IA" ganhou um cartão de destaque (Ajustes e Progresso). Funciona com apps de IA que aceitam conectores MCP. */
function aiCard(where){
  const on = Store.mode === 'api' || Store.mode === 'verify'; if (!on && !Auth.enabled) return '';
  if (where === 'prog' && String(flagGet('aiHide') || '') > today()) return '';
  return `<section class="ai-card"><button class="ai-main" data-act="${on ? 'ai-open' : 'login'}"><span class="ai-orb" aria-hidden="true">${SI.spark}</span><span class="grow"><b>Conecte o MalhAí à sua IA</b><span class="sub">${on ? 'ChatGPT, Claude e outras com conector MCP analisam seus treinos' : 'Crie uma conta e use com ChatGPT, Claude e outras IAs'}</span></span>${I.chev}</button>${where === 'prog' ? '<button class="ai-x" data-act="ai-hide" aria-label="Ocultar por 30 dias">×</button>' : ''}</section>`;
}
function aiSheet(){
  if (!aiOk()){ openSheet(`${sheetHead('Conectar com IA', 'Falta confirmar o e-mail')}<p class="ink2" style="margin:12px 0 4px">Para conectar o ChatGPT ou o Claude, a sua conta precisa estar com o e-mail confirmado. Abra o link que enviamos e volte aqui.</p>`); return; }
  const step = (n, t) => `<li><span class="ai-n">${n}</span><span>${t}</span></li>`;
  openSheet(`${sheetHead('Conectar com IA', 'Seus treinos no ChatGPT e no Claude')}
    <p class="ink2" style="margin:12px 0 16px">Conecte o MalhAí a um app de IA e pergunte sobre seus treinos, cargas e progressão. A conexão é só de leitura: nada no MalhAí é alterado.</p>
    <div class="eyebrow">Endereço do conector</div>
    <div class="ai-url"><input id="ai-url" class="field" readonly value="${esc(MCP_URL)}" aria-label="Endereço do conector"><button class="btn primary" data-act="ai-copy">Copiar</button></div>
    <div class="ai-how"><b>No Claude</b><ol>${step(1, 'Configurações, Conectores, <i>Adicionar conector personalizado</i>.')}${step(2, 'Cole o endereço e toque em Adicionar.')}${step(3, 'Toque em Conectar e entre com sua conta do MalhAí.')}</ol></div>
    <div class="ai-how"><b>No ChatGPT</b><ol>${step(1, 'Configurações, Apps (ou Conectores). Se pedir, ative o <i>Modo desenvolvedor</i> em Avançado.')}${step(2, 'Crie um app, cole o endereço e escolha autenticação OAuth.')}${step(3, 'Entre com sua conta do MalhAí e permita o acesso.')}</ol></div>
    <p class="tiny muted" style="margin:6px 0 16px">Os menus mudam de tempos em tempos e alguns planos têm limites. O <a class="ai-link" href="${esc(mcpGuide())}" target="_blank" rel="noopener">guia completo</a> explica cada caso.</p>
    <button class="btn block" data-act="ai-revoke">Desconectar todos os apps de IA</button>`);
}
const PREF_OPTS = {
  goal: {t: 'Meta semanal', o: [0, 2, 3, 4, 5, 6], f: v => v ? `${v} treinos` : 'Automática', s: 'Treinos por semana. Automática segue a agenda'},
  rest: {t: 'Descanso padrão', o: [60, 90, 120, 180], f: v => fmtRest(v), s: 'Para exercícios novos e treino livre'},
  inc: {t: 'Botões + e − da carga', o: [1, 2, 2.5, 5], f: v => fmtN(v) + ' kg', s: 'Quanto cada toque soma ou tira no teclado'},
  loginbg: {t: 'Fundo da tela de entrada', o: ['fotos', 'figura'], f: v => ({fotos: 'Fotos em movimento', figura: 'Figura do exercício'})[v] || 'Fotos em movimento'},
  theme: {t: 'Tema', o: ['dark', 'light', 'system'], f: v => ({dark: 'Escuro', light: 'Branco', system: 'Igual ao sistema'})[v]},
  pics: {t: 'Imagens dos exercícios', o: () => ['anim'].concat(window.FORJA_NOPHOTO ? [] : ['foto']), f: v => (({anim: 'Animação 3D', fig: 'Ilustração', foto: 'Foto real'})[v] || 'Animação 3D')},
};
/* v4.35: "Sua conta" reúne e-mail, Google, senha, sair e excluir. Fica no topo das configurações. */
function acctGroup(act){
  if (!Auth.enabled || Store.mode === 'cloud') return '';
  const on = Store.mode === 'api' || Store.mode === 'verify'; const u = on && Auth.user;
  const head = '<section class="s-group"><div class="eyebrow">Sua conta</div><div class="list">';
  if (!u) return `${head}${act('login', I.user, 'Entrar ou criar conta', 'Guarde seus treinos na nuvem e use em qualquer aparelho')}</div></section>`;
  const api = Store.mode === 'api', fbk = Auth.kind === 'firebase';
  const mail = `<div class="s-row"><span class="s-ic">${I.mail}</span><span class="grow"><b>E-mail</b><span class="sub">${esc(u.email || '')}</span></span><em class="${u.verified === false ? 'acc-warn' : ''}">${u.verified === false ? 'Falta confirmar' : 'Confirmado'}</em></div>`;
  const g = !api || !fbk ? '' : u.google
    ? (Auth.googleOk && u.password ? act('unlink-google', I_G, 'Google conectado', 'Você entra com Google ou com e-mail e senha. Toque para desconectar') : `<div class="s-row"><span class="s-ic">${I_G}</span><span class="grow"><b>Google conectado</b><span class="sub">Você entra com o Google</span></span></div>`)
    : Auth.googleOk ? act('link-google', I_G, 'Conectar o Google', 'Para entrar com um toque, sem digitar a senha') : '';
  const pw = api && fbk ? act('pass-open', I.lock, u.password ? 'Mudar senha' : 'Criar senha', u.password ? '' : 'Para entrar também com e-mail e senha') : '';
  return `${head}${mail}${g}${pw}${act('logout', SI.out, 'Sair da conta')}${api ? act('ask-delete-account', I.trash, 'Excluir minha conta', 'Apaga a conta e tudo que está na nuvem', 'danger') : ''}</div></section>`;
}
function vSettings(){
  const P = ST.prefs;
  const row = (k, ic) => { const d = PREF_OPTS[k]; return `<button class="s-row" data-act="set-pick" data-k="${k}"><span class="s-ic">${ic}</span><span class="grow"><b>${d.t}</b>${d.s ? `<span class="sub">${d.s}</span>` : ''}</span><em>${esc(d.f(P[k]))}</em>${I.chev}</button>`; };
  const tg = (k, ic, t, sub) => `<button class="s-row toggle" data-act="pref-tog" data-k="${k}" role="switch" aria-checked="${!!P[k]}"><span class="s-ic">${ic}</span><span class="grow"><b>${t}</b><span class="sub">${sub}</span></span><i></i></button>`;
  const act = (a, ic, t, sub = '', cls = '', extra = '') => `<button class="s-row ${cls}" data-act="${a}" ${extra}><span class="s-ic">${ic}</span><span class="grow"><b>${t}</b>${sub ? `<span class="sub">${sub}</span>` : ''}</span>${cls ? '' : I.chev}</button>`;
  const picsOk = !window.FORJA_FIG;
  return `${acctGroup(act)}<section class="s-group"><div class="eyebrow">Treino</div><div class="list">${row('goal', I.target)}${row('rest', I.timer)}${row('inc', SI.plate)}${tg('sound', SI.bell, 'Som no fim do descanso', 'Toca três bipes curtos')}${tg('awake', SI.phone, 'Manter a tela ligada', 'Evita que o celular apague entre as séries')}${restNotifyRow()}${act('alerts-open', SI.bell || I.timer, 'Alertas e lembretes', 'Treino, refeições, água e dias sem treinar')}</div></section>
  <section class="s-group"><div class="eyebrow">Aparência</div><div class="list">${row('theme', SI.sun)}${typeof AUTH_PICS !== 'undefined' && AUTH_PICS.length ? row('loginbg', SI.img) : ''}
    <button class="s-row" data-act="motion-open"><span class="s-ic">${SI.spark}</span><span class="grow"><b>Animação do treino</b><span class="sub">${(MOTION_MODES.find(m => m.v === motionMode()) || MOTION_MODES[0]).t}</span></span>${motionPreview(motionMode())}${I.chev}</button>
    ${picsOk ? row('pics', SI.img) : ''}</div></section>
  <section class="s-group"><div class="eyebrow">Objetivo e corpo</div><div class="list">${act('plan-open', I.flame, 'Assistente de objetivo', ST.prefs.plan ? 'Calorias, proteína e ritmo do seu plano' : 'Calcule calorias e proteína para o seu objetivo')}${act('go-body', I.note, 'Peso e medidas', 'Registros do corpo e gráficos')}</div></section>
  <section class="s-group"><div class="eyebrow">Seus dados</div><div class="list">
    ${Store.mode === 'api' || Store.mode === 'cloud' ? act('sync-now', SI.sync || svg('M20 11a8 8 0 0 0-14.6-4.5M4 4v3.5h3.5M4 13a8 8 0 0 0 14.6 4.5M20 20v-3.5h-3.5'), 'Sincronizar agora', syncSub()) : ''}
    ${Store.adapter?.downloads || !Platform.isArtifact ? act('export', SI.dl, 'Exportar backup', 'Arquivo JSON com treinos, rotinas e medidas') : ''}
    ${aiRow()}
    <label class="s-row" for="import-in"><span class="s-ic">${SI.ul}</span><span class="grow"><b>Importar backup</b><span class="sub">Restaura um arquivo exportado antes</span></span>${I.chev}</label><input id="import-in" type="file" accept="application/json,.json" hidden data-act="import">
    ${act('ask-wipe', I.trash, `Apagar todos os dados${Store.mode === 'api' ? ' deste aparelho' : ''}`, '', 'danger')}
</div></section>
  <section class="s-group"><div class="eyebrow">Sobre</div><div class="list">
    ${!Platform.isArtifact ? `<a class="s-row" href="privacidade.html" target="_blank" rel="noopener"><span class="s-ic">${SI.doc}</span><span class="grow"><b>Política de privacidade</b></span>${I.chev}</a>` : ''}
    <div class="s-row"><span class="s-ic">${I.info}</span><span class="grow"><b>Versão</b></span><em>${APP_VERSION}</em></div></div></section>
  <p class="credit">Ilustrações: Open Exercise Illustrations (CC0) · Fotos: Free Exercise DB (domínio público) · Capas: Unsplash · Anatomia: react-native-body-highlighter (MIT)</p>`; /* v4.46: os créditos ficam só aqui, no fim das Configurações */
}
PAGES.settings = {title: () => 'Configurações', view: () => vSettings()};
/* v4.35: tela de troca (ou criação) de senha, aberta em "Sua conta" */
function vPassword(){
  const u = Auth.user; if (!u || Store.mode !== 'api') return '<section class="card small ink2">Entre na sua conta para mudar a senha.</section>';
  const has = !!u.password;
  const fld = (id, label, ac) => `<label class="af pw"><span class="af-ic">${I.lock}</span><input id="${id}" type="password" placeholder=" " autocomplete="${ac}" required><span class="af-l">${label}</span><button type="button" class="eye" data-act="pw-eye" aria-label="Mostrar senha" aria-pressed="false">${I.eye}</button></label>`;
  return `<section class="stack pw-page"><p class="ink2" style="margin:0">${has ? `Digite a senha que você usa hoje em <b>${esc(u.email || '')}</b> e escolha a nova.` : `Hoje você entra com o Google. Crie uma senha para entrar também com <b>${esc(u.email || '')}</b>.`}</p>
    <form class="stack" data-form="pwd" novalidate style="gap:12px">
      ${has ? fld('pw-cur', 'Senha atual', 'current-password') : ''}${fld('pw-new', 'Nova senha', 'new-password')}${fld('pw-rep', 'Repita a nova senha', 'new-password')}
      <div><p class="af-rule" id="pw-r8"><i></i>Pelo menos 8 caracteres</p><p class="af-rule" id="pw-req"><i></i>As duas iguais</p></div>
      <p id="pw-err" class="auth-err" role="alert" hidden></p>
      <button class="btn primary block auth-go" type="submit"><span>${has ? 'Salvar nova senha' : 'Criar senha'}</span></button>
      ${has ? '<div class="af-row" style="justify-content:center"><button type="button" class="link" data-act="pw-forgot">Esqueci a senha atual</button></div>' : ''}
    </form></section>`;
}
PAGES.password = {title: () => Auth.user && !Auth.user.password ? 'Criar senha' : 'Mudar senha', view: () => vPassword()};
/* ================= tela de entrada ================= */
/* v4.25: tela de entrada. Boas-vindas com Google e e-mail lado a lado (mesmo peso, como pede a marca do Google),
   formulário de e-mail separado, e vínculo quando o Google encontra um e-mail que já tem conta com senha. */
const I_G = '<svg class="g-ic" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const gBtn = (label = 'Continuar com o Google') => Auth.googleOk ? `<button type="button" class="gbtn" data-act="auth-google">${I_G}<span>${label}</span></button>` : '';
/* v4.30: etiquetas que passam devagar (da esquerda para a direita) e fundo opcional com fotos reais em colunas que se movem */
const AUTH_TAGS = ['Treinos personalizados', 'Dietas personalizadas', 'Calculadora de calorias', 'Progressão de carga', 'Registro rápido', 'Ajuste inteligente do treino', 'Cardápios prontos', 'Em casa ou na academia', 'Medidas corporais', 'Timer de descanso', 'Gráficos de progresso', 'Salvo na nuvem'];
const authMarq = () => { const t = AUTH_TAGS.map(x => `<i>${x}</i>`).join(''); return `<div class="auth-marq" aria-hidden="true"><div class="auth-marq-t">${t}${t}</div></div>`; };
function authUsePics(){ return typeof AUTH_PICS !== 'undefined' && AUTH_PICS.length >= 6 && (ST.prefs.loginbg || 'fotos') === 'fotos'; }
function authPics(){
  const P = AUTH_PICS; const cols = [[], [], []]; P.forEach((f, i) => cols[i % 3].push(f));
  return `<div class="auth-pics" aria-hidden="true">${cols.map((c, k) => { const imgs = c.map(f => `<img src="auth/${f}" alt="" decoding="async">`).join(''); return `<div class="ap-col c${k}"><div class="ap-t">${imgs}${imgs}</div></div>`; }).join('')}<i class="ap-fade"></i></div>`;
}
function authArt(){
  const fem = ST.profile && (ST.profile.sex === 'Feminino' || ST.profile.sex === 'F');
  const src = fem && typeof FIGF !== 'undefined' && FIGF.includes('desenv-halter') && !window.FORJA_FIG ? 'figf/desenv-halter.webp' : figSrc('dumbbell-shoulder-press');
  return `<div class="auth-art ${fem ? 'f' : 'm'}" aria-hidden="true"><i class="ring"></i><img src="${src}" alt="" decoding="async"></div>`;
}
function vAuth(p){
  const st = UI.auth || (UI.auth = {mode: 'start', show: false}); const m = st.mode;
  const skip = `<button class="link auth-skip" data-act="auth-skip">Continuar sem conta</button><p class="auth-fine">Sem conta, seus treinos ficam só neste aparelho. Dá para criar a conta depois, no Perfil, sem perder nada.</p>`;
  const legal = `<p class="auth-legal">Ao continuar, você concorda com a <a href="privacidade.html" target="_blank" rel="noopener">política de privacidade</a>.</p>`;
  const bg = '<div class="auth-bg" aria-hidden="true"><i class="glow g1"></i><i class="glow g2"></i><i class="grain"></i></div>';
  if (m === 'start'){
    const pics = authUsePics();
    return `<div class="auth start${pics ? ' pics' : ''}">${pics ? authPics() : bg}
      <div class="auth-top">${p.first ? '<span></span>' : `<button class="icon clear" data-act="back" aria-label="Voltar">${I.back}</button>`}<span class="brand">${I.brand}MalhAí</span><span></span></div>
      ${pics ? '<div class="auth-gap"></div>' : authArt()}
      ${authMarq()}
      <div class="auth-hero"><h1 class="cond auth-h">Treinos exclusivos<br><em>que se adaptam<br>a você</em></h1><p>Treinos personalizados, registro rápido de cargas e acompanhamento de progresso e nutrição. Seus treinos e dados ficam salvos e aparecem em qualquer aparelho.</p></div>
      ${st.err ? `<p class="auth-err" role="alert">${esc(st.err)}</p>` : ''}
      <div class="auth-cta">${gBtn()}<button class="mbtn" data-act="auth-mode" data-m="register">${I.mail}<span>Continuar com e-mail</span></button>
        <p class="auth-have">Já tem conta? <button class="link" data-act="auth-mode" data-m="login">Entrar</button></p></div>
      ${p.first ? skip : ''}${legal}</div>`;
  }
  const field = (id, label, type, ac, icon, extra = '') => `<label class="af"><span class="af-ic">${icon}</span><input id="${id}" type="${type}" placeholder=" " autocomplete="${ac}" ${extra}><span class="af-l">${label}</span></label>`;
  const title = m === 'register' ? 'Criar conta' : m === 'forgot' ? 'Nova senha' : st.link ? 'Vincular o Google' : 'Entrar';
  const sub = m === 'register' ? 'Use seu e-mail e uma senha. Enviamos um link para confirmar o e-mail.' : m === 'forgot' ? 'Digite o e-mail da conta. Enviamos um link para você criar uma senha nova.' : st.link ? `Já existe uma conta do MalhAí com ${st.email || 'este e-mail'}. Entre com a senha dela uma vez: o Google fica vinculado e depois você entra dos dois jeitos.` : 'Entre com o e-mail e a senha da sua conta.';
  return `<div class="auth mail">${bg}
    <div class="auth-top"><button class="icon clear" data-act="auth-back" aria-label="Voltar">${I.back}</button><span class="brand">${I.brand}MalhAí</span><span></span></div>
    <div class="auth-hero sm"><h1 class="cond">${title}</h1><p>${sub}</p></div>
    ${m !== 'forgot' && !st.link ? `<div class="seg auth-seg">${[['login', 'Entrar'], ['register', 'Criar conta']].map(([k, l]) => `<button type="button" data-act="auth-mode" data-m="${k}" aria-pressed="${m === k}"${k === 'register' ? ' data-reg="1"' : ''}>${l}</button>`).join('')}</div>` : ''}
    <form class="auth-form" data-form="auth" novalidate>
      ${m === 'register' ? field('au-name', 'Nome', 'text', 'name', I.user, `value="${esc(st.name || '')}" maxlength="60"`) : ''}
      ${field('au-email', 'E-mail', 'email', 'email', I.mail, `value="${esc(st.email || '')}" inputmode="email" autocapitalize="off" spellcheck="false" required${st.link ? ' readonly' : ''}`)}
      ${m !== 'forgot' ? `<label class="af pw"><span class="af-ic">${I.lock}</span><input id="au-pass" type="${st.show ? 'text' : 'password'}" placeholder=" " autocomplete="${m === 'login' ? 'current-password' : 'new-password'}" minlength="8" required><span class="af-l">Senha</span><button type="button" class="eye" data-act="pw-toggle" aria-label="${st.show ? 'Ocultar senha' : 'Mostrar senha'}" aria-pressed="${!!st.show}">${st.show ? I.eyeoff : I.eye}</button></label>` : ''}
      ${m === 'register' ? '<p class="af-rule" id="au-rule"><i></i>Pelo menos 8 caracteres</p>' : ''}
      ${m === 'login' ? '<div class="af-row"><button type="button" class="link muted" data-act="auth-mode" data-m="forgot">Esqueci minha senha</button></div>' : ''}
      ${st.note ? `<p class="auth-note" role="status">${esc(st.note)}</p>` : ''}
      <p id="au-err" class="auth-err" role="alert" ${st.err ? '' : 'hidden'}>${esc(st.err || '')}</p>
      ${m === 'forgot' ? `<button class="btn primary block auth-go" type="button" data-act="forgot"><span>Enviar link</span></button><button type="button" class="link muted" style="width:100%" data-act="auth-mode" data-m="login">Voltar para entrar</button>`
        : `<button class="btn primary block auth-go" type="submit"><span>${st.link ? 'Entrar e vincular o Google' : m === 'login' ? 'Entrar' : 'Criar conta'}</span></button>`}
    </form>
    ${m !== 'forgot' && !st.link && Auth.googleOk ? `<div class="auth-or"><span>ou</span></div>${gBtn(m === 'register' ? 'Criar conta com o Google' : 'Entrar com o Google')}` : ''}
    ${st.link ? '<button class="link muted auth-skip" data-act="auth-unlink-cancel">Agora não</button>' : ''}
    ${legal}</div>`;
}
function authKeep(){ const st = UI.auth || {}; const e = $('#au-email'), n = $('#au-name'); if (e) st.email = e.value; if (n) st.name = n.value; UI.auth = st; }
function openLogin(mode = 'start'){
  if (!Auth.enabled){ UI.sheet = {kind: 'info'}; openSheet(`${sheetHead('Conta', 'Login em breve')}<p class="ink2" style="margin:14px 0 0">O login fica ativo quando o app for ligado ao seu servidor. A tela, o fluxo e a sincronização já estão prontos no código (veja o README do projeto).</p><p class="ink2">Até lá, seus treinos ficam salvos ${Store.mode === 'cloud' ? 'na sua conta do Claude' : 'neste aparelho'}. Use “Exportar backup” para levar tudo para o app novo.</p><button class="btn primary block" style="margin-top:12px" data-act="close">Entendi</button>`); return; }
  UI.auth = {mode, show: false, email: UI.auth?.email || ''}; Auth.pending = null; const p = curPage(); if (p && p.type === 'auth'){ render(); return; } push({type: 'auth'});
}
// ================= arrastar para reordenar =================
let DRAG = null;
document.addEventListener('pointerdown', ev => {
  const h = ev.target.closest('.handle'); if (!h) return;
  const row = h.closest('[data-drag-row]'); const list = row && row.parentElement; if (!list || !list.dataset.dragKind) return;
  const rows = [...list.children].filter(x => x.hasAttribute('data-drag-row'));
  DRAG = {row, rows, list, from: rows.indexOf(row), to: rows.indexOf(row), y0: ev.clientY, rects: rows.map(r => r.getBoundingClientRect()), id: ev.pointerId};
  try { h.setPointerCapture(ev.pointerId); } catch (e) {}
  row.classList.add('dragging'); Platform.haptic('light'); ev.preventDefault();
});
document.addEventListener('pointermove', ev => {
  if (!DRAG || ev.pointerId !== DRAG.id) return;
  const dy = ev.clientY - DRAG.y0; const {rects, from, rows} = DRAG; const hgt = rects[from].height;
  DRAG.row.style.transform = `translateY(${dy}px)`;
  const center = rects[from].top + hgt / 2 + dy; let to = from;
  rects.forEach((r, i) => { const mid = r.top + r.height / 2; if (i < from && center < mid) to = Math.min(to, i); if (i > from && center > mid) to = Math.max(to, i); });
  if (to !== DRAG.to){ DRAG.to = to; Platform.haptic('light'); }
  rows.forEach((r, i) => { if (i === from) return; let s = 0; if (from < to && i > from && i <= to) s = -hgt; if (from > to && i >= to && i < from) s = hgt; r.style.transition = 'transform .15s'; r.style.transform = s ? `translateY(${s}px)` : ''; });
});
function endDrag(){
  if (!DRAG) return; const {from, to, list, rows} = DRAG; rows.forEach(r => { r.style.transform = ''; r.style.transition = ''; }); DRAG.row.classList.remove('dragging');
  const kind = list.dataset.dragKind, id = list.dataset.dragId; DRAG = null;
  if (from === to) return;
  if (kind === 'workouts'){ const r = routineById(id); const [w] = r.workouts.splice(from, 1); r.workouts.splice(to, 0, w); }
  else if (kind === 'items'){ const [rid, wid] = id.split('|'); const w = findWorkout(rid, wid); const [x] = w.items.splice(from, 1); w.items.splice(to, 0, x); }
  saveState(); render();
}
document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);

// ================= ações =================
const A = {};
A.back = () => { closeKP(); const p = curPage(); if (p?.fresh){ UI.stack = []; UI.tab = 'inicio'; render(); window.scrollTo({top: 0}); return; } if (p?.type === 'session'){ const s = curSess(); if (s && s.status === 'draft' && UI.stack.length === 1){ UI.stack = []; render(); return; } } pop(); };
A.tab = el => goTab(el.dataset.tab);
A.close = () => closeSheet();
A['sheet-bg'] = (el, ev) => { if (ev.target === el) closeSheet(); };
A.undo = () => { const f = toastUndo; toastUndo = null; $('#toast').hidden = true; if (f) f(); };
A['confirm-ok'] = () => { const f = UI.sheet && UI.sheet.onOk; closeSheet(); if (f) f(); };
A['confirm-cancel'] = () => { const f = UI.sheet && UI.sheet.onCancel; closeSheet(); if (f) f(); };
A['menu-pick'] = el => { const it = UI.sheet.items[+el.dataset.i]; closeSheet(); if (it && it.run) it.run(); };
A.profile = () => { push({type: 'profile'}); if (Auth.kind === 'firebase' && Store.mode === 'api') Auth.reloadUser().then(() => { if (curPage()?.type === 'profile' && canRerender()) render(); }); };
A.pref = el => { const k = el.dataset.k; let v = el.dataset.v; if (k !== 'theme') v = +v; ST.prefs[k] = v; saveState(); applyTheme(); render(); };
A['hint-up'] = el => { const ss = curSess(); const e = ss && ss.items[+el.dataset.k]; if (!e) return; const kg = +el.dataset.kg, r = +el.dataset.r; e.sets.forEach(x => { if (!x.ok && x.t !== 'w'){ x.kg = kg; x.reps = r; } }); saveSession(ss); render(); Platform.haptic('light'); toast(`${fmtN(kg)} kg nas próximas séries, mirando em ${r} repetições`); };
A['pref-tog'] = el => { const k = el.dataset.k; ST.prefs[k] = !ST.prefs[k]; saveState(); render(); if (k === 'sound' && ST.prefs.sound){ Platform.unlockAudio(); Platform.alarm(); } };
/* foto do perfil: reduzida no aparelho para um quadrado de até 256 px em JPEG (cerca de 15 a 30 KB) */
const AVATAR_MAX_FILE = 15 * 1024 * 1024; const AVATAR_MAX_LEN = 60000;
async function shrinkAvatar(f){
  let src, close = () => {};
  try { src = await createImageBitmap(f, {imageOrientation: 'from-image'}); close = () => src.close && src.close(); }
  catch (e) { const url = URL.createObjectURL(f); src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; }); close = () => URL.revokeObjectURL(url); }
  const w = src.width, h = src.height; if (!w || !h) throw new Error('vazia'); const side = Math.min(w, h);
  let out = '';
  for (const [px, q] of [[256, .84], [256, .72], [200, .7], [160, .66]]){
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, px, px); out = c.toDataURL('image/jpeg', q); if (out.length <= AVATAR_MAX_LEN) break;
  }
  close(); if (!/^data:image\/jpeg;base64,/.test(out) || out.length > AVATAR_MAX_LEN) throw new Error('grande');
  return out;
}
async function setAvatar(f){
  if (!/^image\//.test(f.type || '') && !/\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name || '')){ toast('Escolha uma imagem (JPG, PNG ou WEBP).'); return; }
  if (f.size > AVATAR_MAX_FILE){ toast('Imagem grande demais. O limite é 15 MB.'); return; }
  try { const img = await shrinkAvatar(f); ST.avatar = {img, at: new Date().toISOString()}; saveState(); render(); Platform.haptic('success'); toast('Foto salva'); }
  catch (e) { toast('Não consegui abrir essa imagem. Tente uma foto em JPG ou PNG.'); }
}
A['avatar-menu'] = () => {
  if (!hasPic()){ $('#avatar-in')?.click(); return; }
  openSheet(`${sheetHead('Foto do perfil', 'Sua foto')}<div class="av-prev"><span class="avatar xl pic">${avatarIn()}</span></div>
    <p class="small muted" style="margin:12px 0 0;text-align:center">Aparece no topo do app e em todos os aparelhos em que você entrar com a sua conta.</p>
    <div class="stack" style="margin-top:18px"><button class="btn primary block" data-act="avatar-pick">Escolher outra foto</button><button class="btn ghost block" data-act="avatar-del">Remover foto</button></div>`);
};
A['avatar-pick'] = () => { closeSheet(); $('#avatar-in')?.click(); };
A['avatar-del'] = () => { const old = ST.avatar; delete ST.avatar; saveState(); closeSheet(); render(); toast('Foto removida', () => { ST.avatar = old; saveState(); render(); }); };
A['share-session'] = el => { const s = SESS.find(x => x.id === el.dataset.sid); if (!s) return; const st = stats(s); const m = sessMins(s); const kc = sessKcal(s);
  const txt = `${s.wname} · Tá pago. ${fmtD(s.date)}${m ? `, ${m} min` : ''}, ${st.sets} séries, ${fmtVol(st.vol)} de volume${kc && !kc.need ? `, ~${fmtK(kc.kcal)} kcal` : ''}. MalhAí`;
  if (navigator.share) Platform.share(txt); else { try { navigator.clipboard.writeText(txt).then(() => toast('Resumo copiado'), () => toast('Não deu para compartilhar daqui')); } catch (e) { toast('Não deu para compartilhar daqui'); } } };
A['open-settings'] = () => push({type: 'settings'});
A['set-pick'] = el => { const k = el.dataset.k; const d = PREF_OPTS[k];
  menuSheet('Configurações', d.t, (typeof d.o === 'function' ? d.o() : d.o).map(v => ({label: d.f(v), icon: String(ST.prefs[k]) === String(v) ? I.check : '<span class="mi-sp"></span>', run: () => { ST.prefs[k] = v; saveState(); applyTheme(); render(); }}))); };
A['pf-set'] = el => { const k = el.dataset.k; ST.profile[k] = ST.profile[k] === el.dataset.v ? '' : el.dataset.v; saveState(); render(); };
A['go-body'] = () => goTab('corpo');
A.login = () => openLogin('start');
A['login-mode'] = el => openLogin(el.dataset.m);
A['auth-mode'] = el => { authKeep(); if (UI.auth.mode === 'start') UI.auth.from = 'start'; UI.auth.mode = el.dataset.m; UI.auth.note = ''; UI.auth.err = ''; render(); const f = $(UI.auth.mode === 'register' ? '#au-name' : '#au-email'); if (f && !f.value) f.focus(); };
A['pw-toggle'] = el => { const i = $('#au-pass'); if (!i) return; const show = i.type === 'password'; i.type = show ? 'text' : 'password'; UI.auth.show = show; el.setAttribute('aria-pressed', show); el.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha'); el.innerHTML = show ? I.eyeoff : I.eye; i.focus({preventScroll: true}); try { i.setSelectionRange(i.value.length, i.value.length); } catch (e) {} };
A['auth-back'] = () => { authKeep(); const st = UI.auth; if (st.link){ Auth.pending = null; st.link = false; } if (st.mode === 'forgot'){ st.mode = 'login'; render(); return; } if (st.mode !== 'start' && (curPage() || {}).first){ st.mode = 'start'; st.err = ''; render(); return; } if (st.mode !== 'start' && st.from === 'start'){ st.mode = 'start'; render(); return; } A.back(); };
A['auth-unlink-cancel'] = () => { Auth.pending = null; Object.assign(UI.auth, {link: false, mode: 'start', err: ''}); render(); };
/* depois de entrar (senha ou Google): liga a sincronização e leva para o lugar certo */
async function afterLogin(o = {}){
  lsSet('forja.welcome', '1'); closeSheet(); if (curPage()?.type === 'auth') UI.stack.pop(); render(); toast('Conectando…'); await Store.switchToApi();
  if (Store.mode === 'verify'){ UI.stack = [{type: 'profile'}]; render(); toast(o.reg ? 'Conta criada. Confirme o e-mail para começar a salvar na nuvem.' : 'Confirme seu e-mail para começar a salvar na nuvem.', null, '', 6000); }
  else if (Store.mode === 'api') toast(o.linked ? 'Google vinculado. Agora você entra dos dois jeitos.' : o.google ? (o.isNew ? 'Conta criada com o Google. Seus dados estão sincronizados.' : 'Conectado com o Google.') : 'Conectado. Seus dados estão sincronizados.');
  else toast('Conta conectada, mas o servidor não respondeu. Tentaremos de novo.');
  if (!ST.profile.name && Auth.user && Auth.user.name){ ST.profile.name = Auth.user.name; saveState(); } if (Store.mode !== 'verify') maybeOnb(); render();
}
A['auth-google'] = async el => { if (el.classList.contains('busy')) return; authKeep(); const st = UI.auth || (UI.auth = {mode: 'start'}); st.err = ''; el.classList.add('busy');
  try { const r = await Auth.google(); await afterLogin({google: true, isNew: r.isNew}); }
  catch (e) { el.classList.remove('busy');
    if (e.status === 499) return;   // fechou a janela do Google
    if (e.code === 'auth/account-exists-with-different-credential'){ Object.assign(st, {mode: 'login', link: true, email: e.email || st.email || '', err: '', note: ''}); render(); setTimeout(() => $('#au-pass')?.focus(), 60); return; }
    st.err = e.status === 0 ? 'Sem conexão. Verifique a internet e tente de novo.' : e.message || 'Não foi possível entrar com o Google.'; render(); } };
A['link-google'] = async () => { try { await Auth.linkGoogle(); render(); toast('Conta Google vinculada. Agora você entra dos dois jeitos.'); } catch (e) { if (e.status !== 499) toast(e.message || 'Não foi possível vincular agora.'); } };
A['unlink-google'] = () => confirmSheet({title: 'Desvincular o Google?', text: 'Você continua entrando com e-mail e senha. Dá para vincular de novo quando quiser.', ok: 'Desvincular', onOk: async () => { try { await Auth.unlinkGoogle(); render(); toast('Google desvinculado'); } catch (e) { toast(e.message || 'Não foi possível agora.'); } }});
A['auth-skip'] = () => { lsSet('forja.welcome', '1'); UI.stack.pop(); maybeOnb(); render(); window.scrollTo({top: 0}); };
document.addEventListener('input', ev => { if (ev.target.id === 'au-pass'){ const r = $('#au-rule'); if (r) r.classList.toggle('ok', ev.target.value.length >= 8); }
  if (ev.target.id === 'pw-new' || ev.target.id === 'pw-rep'){ const n = $('#pw-new').value, r = $('#pw-rep').value; $('#pw-r8').classList.toggle('ok', n.length >= 8); $('#pw-req').classList.toggle('ok', n.length > 0 && n === r); } });
A.forgot = async () => { const email = ($('#au-email').value || '').trim(); const err = $('#au-err'); if (!email){ err.textContent = 'Digite seu e-mail acima e toque de novo em Esqueci minha senha.'; err.hidden = false; return; }
  try { await Auth.resetPassword(email); if (curPage()?.type === 'auth'){ UI.auth = {mode: 'login', email, note: 'Se houver conta com esse e-mail, enviamos um link para criar uma nova senha. Confira também o spam.'}; render(); return; } closeSheet(); toast('Se houver conta com esse e-mail, enviamos um link para criar uma nova senha.', null, '', 6000); } catch (e) { err.textContent = e.status === 0 ? 'Sem conexão. Tente de novo.' : e.status === 429 ? 'Muitas tentativas. Aguarde alguns minutos.' : 'Não foi possível enviar agora.'; err.hidden = false; } };
A['check-verified'] = async el => { el.disabled = true; const ok = await Store.checkVerified(); render(); toast(ok ? 'E-mail confirmado. Seus dados estão sendo salvos na conta.' : 'Ainda não aparece como confirmado. Abra o link do e-mail e tente de novo.'); };
A['resend-verify'] = async () => { try { await Auth.resendVerification(); toast('Enviamos outro e-mail de confirmação.'); } catch (e) { toast(e.status === 429 ? 'Aguarde alguns minutos para reenviar.' : 'Não foi possível reenviar agora.'); } };
A.logout = () => Store.mode === 'verify' ? Store.logout().then(() => { render(); toast('Você saiu. Seus dados continuam neste aparelho.'); }) : confirmSheet({title: 'Sair da conta?', text: 'Seus dados continuam salvos na conta. Este aparelho fica limpo até você entrar de novo.', ok: 'Sair', onOk: async () => { const left = await Store.logout(); UI.stack = []; UI.tab = 'inicio'; render(); toast(left ? 'Saiu. Algumas alterações recentes não chegaram ao servidor.' : 'Você saiu da conta'); }});
A['pass-open'] = () => push({type: 'password'});
A['pw-eye'] = el => { const i = el.parentElement.querySelector('input'); if (!i) return; const show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.setAttribute('aria-pressed', show); el.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha'); el.innerHTML = show ? I.eyeoff : I.eye; };
A['pw-forgot'] = async () => { const em = Auth.user && Auth.user.email; if (!em) return; try { await Auth.resetPassword(em); toast('Enviamos um link para ' + em + '. Abra e crie a senha nova (confira o spam).'); } catch (e) { toast(e.status === 429 ? 'Muitas tentativas. Aguarde alguns minutos.' : 'Não foi possível enviar agora. Tente com internet.'); } };
A['ask-delete-account'] = () => { UI.sheet = {kind: 'delacc'}; openSheet(`${sheetHead('Conta', 'Excluir minha conta')}<form class="stack" style="margin-top:14px" data-form="delacc"><p class="ink2" style="margin:0">Isso apaga para sempre a conta e todos os dados dela no servidor: rotinas, treinos, medidas e perfil. Não dá para desfazer. Se quiser guardar uma cópia, exporte um backup antes.</p>
    ${Auth.user && !Auth.user.password ? '<p class="small muted" style="margin:0">Para confirmar, o Google vai pedir sua conta de novo.</p>' : '<label class="flabel"><span class="tiny muted">Confirme sua senha</span><input id="del-pass" class="field" type="password" autocomplete="current-password" required></label>'}
    <p id="del-err" class="small" style="color:var(--bad);margin:0" hidden></p>
    <button class="btn danger block" type="submit">Excluir conta e dados</button><button class="btn ghost block" type="button" data-act="close">Cancelar</button></form>`); };
A.install = async () => { const r = await Platform.install(); if (r === 'ios') openSheet(`${sheetHead('Instalar', 'Instalar no iPhone')}<ol class="cues" style="margin-top:14px"><li>Toque em Compartilhar, na barra do Safari.</li><li>Escolha “Adicionar à Tela de Início”.</li><li>Toque em Adicionar. O MalhAí abre em tela cheia, como um app.</li></ol>`); else if (r === 'accepted'){ toast('MalhAí instalado'); render(); } else if (r === 'unavailable') toast('Use o menu do navegador: Instalar app'); };
A['install-hide'] = () => { try { localStorage.setItem('forja.installHide', '1'); } catch (e) {} render(); };
A['ask-wipe'] = () => confirmSheet({title: 'Apagar todos os dados?', text: 'Rotinas, treinos, medidas, fotos e perfil serão apagados deste aparelho' + (Store.mode !== 'local' ? ' e da nuvem' : '') + '. Exporte um backup antes se quiser guardar.', ok: 'Apagar tudo', danger: true, onOk: () => { const ids = SESS.map(s => s.id); ids.forEach(id => deleteSession(id)); try { Store.recs('photo').forEach(r => Store.delRec('photo', r.id)); UI.photos = null; } catch (e) {} ST = freshState(); saveState(); UI.stack = []; UI.tab = 'inicio'; render(); toast('Dados apagados'); }});
A['retro-sheet'] = el => openStartSheet(el.dataset.date);
A.retro = el => startRetro(el.dataset.rid, el.dataset.wid, el.dataset.date);
A['save-draft'] = () => { closeKP(); const s = curSess(); if (s) saveDraft(s); };
A['edit-session'] = el => { UI.expand = {}; push({type: 'session', sid: el.dataset.sid}); };
A['repeat-session'] = el => { const s = SESS.find(x => x.id === el.dataset.sid); if (s) repeatSession(s); };
A.feel = el => { const s = SESS.find(x => x.id === el.dataset.sid); s.feel = s.feel === el.dataset.v ? null : el.dataset.v; saveSession(s); render(); };
A.fab = () => { closeKP(); const o = openSession(); if (o) openSess(o.id); else openStartSheet(); };
A.minimize = () => { closeKP(); UI.stack = []; render(); window.scrollTo({top: 0}); };
A['open-session'] = () => A.fab();
A['open-routine'] = el => push({type: 'routine', rid: el.dataset.rid});
A['open-template'] = el => push({type: 'template', tid: el.dataset.tid});
A['open-workout'] = el => push({type: 'workout', rid: el.dataset.rid, wid: el.dataset.wid});
A['edit-workout'] = el => push({type: 'workout', rid: el.dataset.rid, wid: el.dataset.wid, edit: true});
A['open-ex'] = el => { UI.exTab = 'sobre'; push({type: 'exercise', ex: el.dataset.ex}); };
A['open-ex-sheet'] = el => { closeSheet(); A['open-ex'](el); };
A.days = el => openDaysSheet(el.dataset.rid);
A['dp-pick'] = el => { const S = UI.sheet; const w = el.dataset.w; S.pick = S.pick && S.pick.w === w && S.pick.from === '' ? null : {w, from: ''}; openDaysSheet(S.rid, S.fresh); };
A['dp-day'] = (el, ev) => {
  const S = UI.sheet; if (!S) return; const d = el.dataset.d; const cur = S.map[d];
  if (S.pick){ if (S.pick.from === d){ S.pick = null; openDaysSheet(S.rid, S.fresh); return; } dpPlace(S.pick.w, S.pick.from, d); return; }
  if (cur){ S.pick = {w: cur, from: d}; openDaysSheet(S.rid, S.fresh); return; }
  const r = routineById(S.rid); const sel = WEEK.filter(x => S.map[x]); const miss = r.workouts.find(w => !sel.some(x => S.map[x] === w.id));
  dpPlace(miss ? miss.id : (recDays(r, sel.concat(+d))[d] || r.workouts[0].id), '', d);
};
A['dp-off'] = el => { const S = UI.sheet; delete S.map[el.dataset.d]; S.pick = null; openDaysSheet(S.rid, S.fresh); Platform.haptic('light'); };
A['dw'] = el => { const s = UI.sheet; const d = +el.dataset.d; if (el.dataset.w) s.map[d] = el.dataset.w; else delete s.map[d]; openDaysSheet(s.rid, s.fresh); Platform.haptic('light'); };
A['day-n'] = el => { const s = UI.sheet; s.pick = null; s.map = recDays(routineById(s.rid), defaultDays(+el.dataset.n)); openDaysSheet(s.rid, s.fresh); Platform.haptic('light'); };
A['day-rec'] = () => { const s = UI.sheet; s.pick = null; s.map = recDays(routineById(s.rid), WEEK.filter(d => s.map[d])); openDaysSheet(s.rid, s.fresh); Platform.haptic('light'); };
A['days-save'] = () => { const s = UI.sheet; const r = routineById(s.rid); if (!r) return; const ord = WEEK.filter(d => s.map[d]); if (ord.length){ r.dias = {}; ord.forEach(d => { r.dias[d] = r.workouts.some(w => w.id === s.map[d]) ? s.map[d] : r.workouts[0].id; }); } else delete r.dias; saveState(); closeSheet(); UI.homeSel = null; render(); toast(hasSchedule(r) ? 'Dias salvos. O Início mostra o treino de cada dia.' : 'Sem dias fixos: o app segue a sequência.'); };
A['days-clear'] = () => { const r = routineById(UI.sheet.rid); if (!r) return; delete r.dias; saveState(); closeSheet(); render(); toast('Sem dias fixos: o app segue a sequência.'); };
A['go-explore'] = () => goTabSub('rotinas', {rtab: 'explorar'});
A['go-progress'] = el => goProgress(el && el.dataset.t);
A['home-sel'] = el => { UI.homeSel = el.getAttribute('aria-pressed') === 'true' && UI.homeSel === el.dataset.wid ? null : el.dataset.wid; render(); };
A['open-past'] = el => push({type: 'past', sid: el.dataset.sid});
A['toggle-edit'] = () => { const p = curPage(); p.edit = !p.edit; render(); };
A.extab = el => { if (UI.exTab !== el.dataset.t) navMark(); UI.exTab = el.dataset.t; render(); };
A['new-routine'] = () => { const r = {id: uid('r'), nome: 'Nova rotina', desc: '', workouts: [{id: uid('w'), nome: 'Treino A', cor: 0, items: []}]}; ST.routines.push(r); saveState(); UI.renameRoutine = r.id; push({type: 'routine', rid: r.id}); setTimeout(() => { const i = $('#rname'); if (i){ i.focus(); i.select(); } }, 30); };
/* v4.51: renomear, duplicar e excluir visíveis na página da rotina; o ⋯ das outras rotinas dá as mesmas ações sem abrir */
A['routine-rename'] = el => { const r = routineById(el.dataset.rid); if (!r) return; UI.renameRoutine = r.id; render(); setTimeout(() => { const i = $('#rname'); if (i){ i.focus(); i.select(); } }, 0); };
A['routine-dup'] = el => { const r = routineById(el.dataset.rid); if (!r) return; const c = clone(r); c.id = uid('r'); c.nome += ' (cópia)'; c.workouts.forEach(w => { w.id = uid('w'); w.items.forEach(x => x.uid = uid('i')); }); ST.routines.push(c); saveState();
  if (curPage() && curPage().type === 'routine') UI.stack[UI.stack.length - 1] = {type: 'routine', rid: c.id}; render(); toast('Rotina duplicada'); };
A['routine-del'] = el => { const r = routineById(el.dataset.rid); if (!r) return; const inPage = curPage() && curPage().type === 'routine' && curPage().rid === r.id;
  confirmSheet({title: `Excluir ${r.nome}?`, text: 'Os treinos já registrados continuam no seu histórico.', ok: 'Excluir rotina', danger: true, onOk: () => { ST.routines = ST.routines.filter(x => x !== r); if (ST.active === r.id) ST.active = ST.routines[0]?.id || null; saveState(); if (inPage) pop(); else render(); toast('Rotina excluída'); }}); };
A['routine-quick'] = el => { const r = routineById(el.dataset.rid); if (!r) return; const d = {dataset: {rid: r.id}}; menuSheet('Rotina', r.nome, [
  {label: 'Usar como rotina ativa', icon: I.check, run: () => { ST.active = r.id; saveState(); render(); toast('Rotina ativa atualizada'); }},
  {label: 'Abrir e editar', icon: I.edit, run: () => push({type: 'routine', rid: r.id})},
  {label: 'Duplicar rotina', icon: I.plus, run: () => A['routine-dup'](d)},
  {label: 'Excluir rotina', icon: I.trash, danger: true, run: () => A['routine-del'](d)}]); };
A['routine-menu'] = el => { const r = routineById(el.dataset.rid); menuSheet('Rotina', r.nome, [
  {label: 'Renomear e descrever', icon: I.edit, run: () => { UI.renameRoutine = r.id; render(); setTimeout(() => $('#rname')?.focus(), 0); }},
  {label: 'Duplicar rotina', icon: I.plus, run: () => { const c = clone(r); c.id = uid('r'); c.nome += ' (cópia)'; c.workouts.forEach(w => { w.id = uid('w'); w.items.forEach(x => x.uid = uid('i')); }); ST.routines.push(c); saveState(); UI.stack[UI.stack.length - 1] = {type: 'routine', rid: c.id}; render(); toast('Rotina duplicada'); }},
  {label: 'Excluir rotina', icon: I.trash, danger: true, run: () => confirmSheet({title: `Excluir ${r.nome}?`, text: 'Os treinos já registrados continuam no seu histórico.', ok: 'Excluir rotina', danger: true, onOk: () => { ST.routines = ST.routines.filter(x => x !== r); if (ST.active === r.id) ST.active = ST.routines[0]?.id || null; saveState(); pop(); toast('Rotina excluída'); }})}]); };
A['routine-cancel'] = () => { UI.renameRoutine = null; render(); };
A['routine-save'] = el => { const r = routineById(el.dataset.rid); const n = $('#rname').value.trim(); if (n) r.nome = n; r.desc = $('#rdesc').value.trim(); saveState(); UI.renameRoutine = null; render(); };
A['set-active'] = el => { ST.active = el.dataset.rid; saveState(); render(); toast('Rotina ativa atualizada'); };
A['add-template-old'] = el => { const t = TEMPLATES.find(x => x.id === el.dataset.tid); const r = routineFromTemplate(t); ST.routines.push(r); saveState(); UI.tab = 'rotinas'; UI.stack = [{type: 'routine', rid: r.id}]; render(); window.scrollTo({top: 0}); toast(`${t.nome} adicionada às suas rotinas`); };
A['new-workout'] = el => { const r = routineById(el.dataset.rid); const w = {id: uid('w'), nome: 'Treino ' + 'ABCDEFGHIJ'[r.workouts.length % 10], cor: r.workouts.length % COLORS, items: []}; r.workouts.push(w); saveState(); push({type: 'workout', rid: r.id, wid: w.id, edit: true}); };
A.wcolor = el => { const w = findWorkout(el.dataset.rid, el.dataset.wid); w.cor = +el.dataset.c; saveState(); render(); };
A['dup-workout'] = el => { const r = routineById(el.dataset.rid); const w = clone(findWorkout(el.dataset.rid, el.dataset.wid)); w.id = uid('w'); w.nome += ' (cópia)'; w.items.forEach(x => x.uid = uid('i')); r.workouts.push(w); saveState(); UI.stack[UI.stack.length - 1] = {type: 'workout', rid: r.id, wid: w.id, edit: true}; render(); toast('Treino duplicado'); };
A['ask-del-workout'] = el => { const r = routineById(el.dataset.rid); const w = findWorkout(el.dataset.rid, el.dataset.wid); confirmSheet({title: `Excluir ${w.nome}?`, text: 'Ele sai da rotina. O histórico continua.', ok: 'Excluir treino', danger: true, onOk: () => { r.workouts = r.workouts.filter(x => x !== w); saveState(); pop(); toast('Treino excluído'); }}); };
A['i-edit'] = el => openItemEdit(+el.dataset.j);
A['w-sets'] = el => { const p = curPage(); const r = routineById(p.rid); const w = r && r.workouts.find(x => x.id === p.wid); const x = w && w.items[+el.dataset.j]; if (!x) return; const n = Math.max(1, Math.min(10, x.sets + +el.dataset.d)); if (n === x.sets) return; x.sets = n; saveState(); render(); Platform.haptic('light'); };
A['i-add'] = () => openPicker({kind: 'add', multi: true});
A['ie-sets'] = el => { readItemEdit(); const d = UI.sheet.draft; d.sets = Math.max(1, Math.min(10, d.sets + +el.dataset.d)); drawItemEdit(); };
A['ie-rest'] = el => { readItemEdit(); UI.sheet.draft.rest = +el.dataset.r; drawItemEdit(); };
A['ie-save'] = () => { readItemEdit(); const d = UI.sheet.draft; const nr = obNoteRest(d.nota, d.rest); if (nr){ d.rest = nr.rest; d.nota = nr.note; } const p = curPage(); const w = findWorkout(p.rid, p.wid); w.items[UI.sheet.j] = d; saveState(); closeSheet(); render(); toast(nr ? `Descanso deste exercício: ${fmtRest(nr.rest)}` : 'Exercício atualizado'); };
A['ie-replace'] = () => { readItemEdit(); const keep = UI.sheet; UI.sheet = {kind: 'replace', cur: keep.draft.ex, q: '', m: '', sel: [], back: keep}; drawPicker(); };
A['ie-remove'] = () => { const p = curPage(); const w = findWorkout(p.rid, p.wid); const j = UI.sheet.j; const [x] = w.items.splice(j, 1); saveState(); closeSheet(); render(); toast(`${exName(x.ex)} removido`, () => { w.items.splice(j, 0, x); saveState(); render(); }); };
A.pickm = el => { UI.sheet.m = el.dataset.m; drawPicker(); };
A.pick = el => {
  const sh = UI.sheet; const ex = el.dataset.ex;
  if (sh.multi){ sh.sel = sh.sel.includes(ex) ? sh.sel.filter(k => k !== ex) : [...sh.sel, ex]; el.setAttribute('aria-pressed', sh.sel.includes(ex)); const b = $('#pick-go'); if (b){ b.disabled = !sh.sel.length; b.textContent = sh.sel.length ? `Adicionar ${sh.sel.length} ${sh.sel.length === 1 ? 'exercício' : 'exercícios'}` : 'Selecione exercícios'; } return; }
  const s = curSess();
  if (sh.kind === 'swap'){ const e = s.items[sh.k]; e.ex = ex; const pre = prefillSets(ex, e.sets.length, s.id); e.sets.forEach((x, i) => { if (!x.ok){ Object.assign(x, {kg: pre[i].kg, reps: pre[i].reps, km: false, rm: false}); } }); saveSession(s); closeSheet(); render(); toast(`Hoje: ${exName(ex)}`); }
  else if (sh.kind === 'replace'){ const back = sh.back; back.draft.ex = ex; UI.sheet = back; drawItemEdit(); }
  else if (sh.kind === 'move') openMoveSheet(sh.cur, ex);
};
A['pick-confirm'] = () => {
  const sh = UI.sheet;
  if (sh.kind === 'extra'){ const s = curSess(); sh.sel.forEach(ex => s.items.push({uid: uid('x'), planned: null, ex, sets: prefillSets(ex, 3, s.id)})); saveSession(s); closeSheet(); render(); const n = s.items.length - sh.sel.length; setTimeout(() => document.getElementById(`card-${n}`)?.scrollIntoView({behavior: 'smooth', block: 'start'}), 100); return; }
  const p = curPage(); const w = findWorkout(p.rid, p.wid); sh.sel.forEach(ex => w.items.push(newItem(ex))); saveState(); closeSheet(); render(); toast(`${sh.sel.length} adicionado${sh.sel.length > 1 ? 's' : ''}`);
};
function newItem(ex){ const e = getEx(ex); const iso = ['quad-iso', 'fly', 'ombro-lat', 'ombro-front', 'ombro-post', 'biceps', 'martelo', 'triceps-over', 'triceps-push', 'flexora', 'pant', 'abd', 'abd-inf', 'obliquo', 'gluteo', 'adutor', 'antebraco', 'antebraco-flex', 'encolhimento'].includes(e.p); return {uid: uid('i'), ex, sets: 3, rmin: iso ? 10 : 8, rmax: iso ? 15 : 12, rest: iso ? 60 : 120, nota: ''}; }
A.start = el => startSession(el.dataset.rid, el.dataset.wid);
/* tocar de novo no campo selecionado tira a seleção; abrir um campo não desfaz a série (só digitar desfaz) */
A.cell = el => { const k = +el.dataset.k, j = +el.dataset.j, f = el.dataset.f; if (KP.open && KP.k === k && KP.j === j && KP.f === f){ closeKP(); render(); return; } openKP(k, j, f); };
A.kp = el => kpKey(el.dataset.k);
A['kp-close'] = () => { closeKP(); render(); };
A['kp-done'] = () => checkSet(KP.k, KP.j);
A.done = el => checkSet(+el.dataset.k, +el.dataset.j);
A['copy-prev'] = el => { Platform.haptic('light'); const s = curSess(); const k = +el.dataset.k, j = +el.dataset.j; const e = s.items[k]; const l = lastItem(e.ex, s.id); const pv = l && l.e.sets.filter(x => x.ok)[j]; if (!pv) return; const x = e.sets[j]; x.kg = pv.kg; x.reps = pv.reps; x.km = x.rm = true; propagate(e, j, 'kg'); propagate(e, j, 'reps'); saveSession(s); render(); buzz(10); };
A['set-menu'] = el => { const s = curSess(); const k = +el.dataset.k, j = +el.dataset.j; const e = s.items[k]; const x = e.sets[j]; const setT = t => () => { x.t = t; saveSession(s); render(); };
  menuSheet(exName(e.ex), `Série ${j + 1}`, [{label: 'Série normal', icon: svg('M12 5v14'), run: setT('n')}, {label: 'Aquecimento (não conta no volume)', icon: I.flame, run: setT('w')}, {label: 'Até a falha', icon: svg('M5 19L19 5M5 5l14 14'), run: setT('f')}, {label: 'Drop set', icon: svg('M12 5v14M6 13l6 6 6-6'), run: setT('d')},
    e.sets.length > 1 ? {label: 'Apagar esta série', icon: I.trash, danger: true, run: () => { const [rm] = e.sets.splice(j, 1); saveSession(s); render(); toast('Série apagada', () => { e.sets.splice(j, 0, rm); saveSession(s); render(); }); }} : null]); };
A.addset = el => { const s = curSess(); const e = s.items[+el.dataset.k]; const l = e.sets[e.sets.length - 1]; e.sets.push({kg: l ? l.kg : null, reps: l ? l.reps : null, ok: false, t: 'n', km: false, rm: false}); saveSession(s); render(); };
/* tira a última série ainda não confirmada; se todas já foram feitas, tira a última (com desfazer) */
A.rmset = el => { const s = curSess(); const k = +el.dataset.k; const e = s.items[k]; if (!e || e.sets.length < 2) return;
  let j = -1; for (let i = e.sets.length - 1; i >= 0; i--) if (!e.sets[i].ok){ j = i; break; } if (j < 0) j = e.sets.length - 1;
  const [rm] = e.sets.splice(j, 1); if (KP.open && KP.k === k) closeKP(); saveSession(s); render(); Platform.haptic('light');
  toast(`${exName(e.ex)}: ${e.sets.length} ${e.sets.length === 1 ? 'série' : 'séries'}`, () => { e.sets.splice(j, 0, rm); saveSession(s); render(); }); };
A.expand = el => { UI.expand[+el.dataset.k] = true; render(); };
A.collapse = el => { const k = +el.dataset.k; delete UI.expand[k]; if (KP.open && KP.k === k) closeKP(); render(); const c = document.getElementById(`card-${k}`); if (c && c.getBoundingClientRect().top < 60) c.scrollIntoView({block: 'start'}); };
A['ex-menu'] = el => { const s = curSess(); const k = +el.dataset.k; const e = s.items[k]; const t = itemTarget(s, e);
  menuSheet('Exercício', exName(e.ex), [
    {label: 'Ver como fazer', icon: I.info, run: () => { UI.exTab = 'inst'; push({type: 'exercise', ex: e.ex}); }},
    {label: s.status === 'open' ? 'Trocar aparelho só hoje' : 'Trocar exercício', icon: I.swap, run: () => openPicker({kind: 'swap', k, cur: e.ex})},
    warmups(e) && !e.sets.some(x => x.t === 'w') ? {label: 'Adicionar séries de aquecimento', icon: I.flame, run: () => { e.sets.unshift(...warmups(e)); saveSession(s); render(); toast('3 séries de aquecimento adicionadas (50%, 70% e 85%)'); }} : null,
    {label: 'Anotação', icon: I.note, run: () => { UI.sheet = {kind: 'note', k}; openSheet(`${sheetHead(exName(e.ex), 'Anotação deste treino')}<textarea id="note-in" class="field" style="margin-top:16px" maxlength="200" placeholder="Ex.: senti o ombro, banco no 4º furo, descanso de 2 min">${esc(e.note || '')}</textarea><button class="btn primary block" style="margin-top:12px" data-act="note-save">Salvar</button>`); setTimeout(() => $('#note-in')?.focus(), 50); }},
    {label: `Descanso: ${fmtRest(t.rest)}`, icon: I.timer, run: () => menuSheet(exName(e.ex), 'Descanso hoje', [0, 45, 60, 90, 120, 150, 180].map(r => ({label: r ? fmtRest(r) : 'Sem descanso', icon: t.rest === r ? I.check : '', run: () => { e.rest = r; saveSession(s); render(); }})))},
    k > 0 ? {label: 'Mover para cima', icon: I.up, run: () => { [s.items[k - 1], s.items[k]] = [s.items[k], s.items[k - 1]]; UI.expand = {}; saveSession(s); render(); }} : null,
    k < s.items.length - 1 ? {label: 'Mover para baixo', icon: I.down, run: () => { [s.items[k + 1], s.items[k]] = [s.items[k], s.items[k + 1]]; UI.expand = {}; saveSession(s); render(); }} : null,
    {label: s.status === 'open' ? 'Tirar do treino de hoje' : 'Remover deste treino', icon: I.trash, danger: true, run: () => { const [rm] = s.items.splice(k, 1); UI.expand = {}; saveSession(s); render(); toast(`${exName(rm.ex)} retirado de hoje`, () => { s.items.splice(k, 0, rm); saveSession(s); render(); }); }}]); };
A['note-save'] = () => { const s = curSess(); const e = s.items[UI.sheet.k]; let v = $('#note-in').value.trim(); const nr = obNoteRest(v, itemTarget(s, e).rest); if (nr){ e.rest = nr.rest; v = nr.note; } e.note = v; saveSession(s); closeSheet(); render(); if (nr) toast(`Descanso deste exercício: ${fmtRest(nr.rest)}`); };
A.unswap = el => { const s = curSess(); const e = s.items[+el.dataset.k]; e.ex = e.planned; const pre = prefillSets(e.ex, e.sets.length, s.id); e.sets.forEach((x, i) => { if (!x.ok) Object.assign(x, {kg: pre[i].kg, reps: pre[i].reps, km: false, rm: false}); }); saveSession(s); render(); };
A['add-extra'] = () => { closeKP(); openPicker({kind: 'extra', multi: true}); };
A.finish = () => { closeKP(); const s = curSess(); if (!s) return; const st = stats(s); const total = s.items.reduce((a, e) => a + e.sets.filter(x => x.t !== 'w').length, 0);
  if (!st.sets) return confirmSheet({sub: 'Concluir treino', title: 'Nenhuma série confirmada', text: 'Você pode marcar este treino como feito mesmo assim: ele entra no calendário e na sequência, mas sem cargas e repetições. Se preferir, volte e confirme as séries com o ✓.', ok: 'Marcar como feito', cancel: 'Continuar treinando', onOk: () => { s.quick = true; finishSession(s); }});
  if (st.sets < total){ const left = s.items.map(e => [e, e.sets.filter(x => x.t !== 'w' && !x.ok).length]).filter(([, n]) => n);
    const list = left.slice(0, 4).map(([e, n]) => `${exName(e.ex)} (${n})`).join(', ') + (left.length > 4 ? ` e mais ${left.length - 4}` : '');
    return confirmSheet({sub: 'Concluir treino', title: `Você fez ${st.sets} de ${total} séries`, text: `O treino não foi feito por completo. Ficaram faltando: ${list}. Tem certeza que quer concluir agora? Só as séries com ✓ entram no histórico.`, ok: 'Concluir mesmo assim', cancel: 'Continuar treinando', onOk: () => finishSession(s)}); }
  finishSession(s); };
A['ask-discard'] = () => { const s = curSess(); if (!s) return; const draft = s.status === 'draft'; confirmSheet({title: draft ? 'Descartar este registro?' : 'Descartar este treino?', text: draft ? 'Nada será salvo no histórico.' : 'As séries anotadas hoje serão apagadas.', ok: 'Descartar', danger: true, onOk: () => { closeKP(); deleteSession(s.id); if (draft){ UI.stack = []; render(); } else { stopRest(); Platform.keepAwake(false); goTab('inicio'); } toast(draft ? 'Registro descartado' : 'Treino descartado'); }}); };
A['ask-del-session'] = el => confirmSheet({title: 'Apagar este registro?', ok: 'Apagar', danger: true, onOk: () => { const sid = el.dataset.sid; const s = SESS.find(x => x.id === sid); deleteSession(sid); A.back(); toast('Registro apagado', () => { SESS.push(s); saveSession(s); render(); }); }});
A['save-free'] = el => { const s = SESS.find(x => x.id === el.dataset.sid); const r = activeRoutine(); if (!r) return; const w = {id: uid('w'), nome: 'Treino ' + 'ABCDEFGHIJ'[r.workouts.length % 10], cor: r.workouts.length % COLORS, items: s.items.map(e => ({...newItem(e.ex), sets: Math.max(1, workSets(e).length || e.sets.length)}))}; r.workouts.push(w); saveState(); toast(`Salvo como ${w.nome} em ${r.nome}`); UI.stack = [{type: 'workout', rid: r.id, wid: w.id, edit: true}]; render(); };
A['rest-notify-on'] = async () => { lsSet('forja.restask', '1'); const ok = await Platform.askNotify(); closeSheet(); toast(ok ? 'Pronto. O celular avisa no fim do descanso.' : 'Sem permissão. Dá para ativar depois nos Ajustes.'); if (ok && R.end > Date.now()) Platform.scheduleRestEnd(new Date(R.end), R.label); render(); };
A['rest-notify-no'] = () => { lsSet('forja.restask', '1'); closeSheet(); };
A['rest-exact'] = () => { closeSheet(); Platform.openExactAlarm(); };
A['rest-notify-set'] = async () => { const st = Platform.restNotify(); if (st === 'denied'){ toast('As notificações estão bloqueadas. Libere nas configurações do navegador para o MalhAí.'); return; } const ok = await Platform.askNotify(); if (ok && st === 'native' && !(await Platform.exactAlarmOk())){ restExactSheet(); return; } toast(ok ? 'Aviso do descanso ativado' : 'Sem permissão para notificações'); render(); };
/* v4.34: conexão com apps de IA (ver aiSheet) */
A['ai-open'] = () => aiSheet();
A['ai-copy'] = async () => {
  const inp = $('#ai-url'); let done = false;
  try { await navigator.clipboard.writeText(MCP_URL); done = true; } catch (e) {}
  if (!done && inp){ inp.focus(); inp.select(); try { done = document.execCommand('copy'); } catch (e) {} }
  toast(done ? 'Endereço copiado' : 'Selecione o endereço e copie');
};
function syncSub(){ const t = Store.lastOk; if (Store.pending()) return 'Enviando alterações deste aparelho'; if (!t) return 'Confere seus dados com a nuvem'; const d = new Date(t); return `Última sincronização: ${isoDate(d) === today() ? 'hoje' : fmtD(isoDate(d))}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
A['sync-now'] = async el => { if (el) el.classList.add('busy'); toast('Conferindo seus dados com a nuvem…'); const ok = await Store.fullSync(); render(); toast(ok ? 'Pronto. Este aparelho está igual à sua conta.' : 'Não deu para conferir agora. Veja a internet e tente de novo.'); };
A['ai-hide'] = () => { flagSet('aiHide', isoDate(addDays(new Date(), 30))); render(); };
A['ai-revoke'] = () => { ST.prefs.mcpGen = (+ST.prefs.mcpGen || 0) + 1; saveState(); closeSheet(); Platform.haptic('light'); toast('Apps de IA desconectados. Para usar de novo, conecte outra vez.'); };
A['bi-go'] = el => { const c = document.getElementById(`card-${el.dataset.k}`); if (c) c.scrollIntoView({behavior: reduced() ? 'auto' : 'smooth', block: 'start'}); const r = $('#rest'); if (r && !R.tick) r.hidden = true; };
A['bi-rest'] = el => startRest(+el.dataset.s || ST.prefs.rest || 90, 'Descanso do bi-set');
A['rest-add'] = () => { R.end = Math.max(R.end, Date.now()) + 15000; R.total += 15; R.buzzed = false; R.pre = Platform.alarmAt((R.end - Date.now()) / 1000); Platform.scheduleRestEnd(new Date(R.end), R.label); drawRest(); };
A['rest-sub'] = () => { R.end -= 15000; if (R.end > Date.now()){ R.pre = Platform.alarmAt((R.end - Date.now()) / 1000); Platform.scheduleRestEnd(new Date(R.end), R.label); } else { Platform.alarmCancel(); R.pre = false; Platform.cancelRestEnd(); } drawRest(); };
A['rest-stop'] = () => stopRest();
A.quick = el => quickMark(el.dataset.rid, el.dataset.wid, UI.calSel);
A.calnav = el => { let [y, m] = UI.calMonth; m += +el.dataset.d; if (m < 0){ m = 11; y--; } if (m > 11){ m = 0; y++; } UI.calMonth = [y, m]; render(); };
A.calsel = el => { UI.calSel = el.dataset.date; render(); };
A.progtab = el => { if (UI.progTab !== el.dataset.t) navMark(); UI.progTab = el.dataset.t; render(); };
A.metric = el => { UI.progMetric = el.dataset.m; render(); };
A.bwm = el => { UI.bwMetric = el.dataset.m; render(); };
A['bw-add'] = el => { const date = $('#bw-date').value || today(); const edit = el && el.dataset && el.dataset.edit; const old = (ST.bw || []).find(x => x.date === date); const e = edit ? {date} : {...(old || {}), date}; let any = false;
  Object.keys(BWF).forEach(k => { const raw = $('#bw-' + k).value.trim(); const v = parseNum(raw); if (v != null && v > 0){ e[k] = v; any = true; } else if (edit && raw === '') delete e[k]; });
  if (!any && !edit){ toast('Preencha pelo menos uma medida.'); return; }
  ST.bw = (ST.bw || []).filter(x => x.date !== date); if (Object.keys(BWF).some(k => e[k] != null)) ST.bw.push(e); saveState(); closeSheet(); render(); toast(old && !edit ? 'Medidas somadas à medição do dia' : 'Medição salva'); };
A['bw-open'] = el => openBwSheet(null, el && el.dataset && el.dataset.f);
A['bw-edit'] = el => openBwSheet(el.dataset.d);
A['bw-view'] = el => { UI.bwView = el.dataset.v; render(); };
A['bw-metric'] = el => push({type: 'bmetric', m: el.dataset.m});
A['bw-del-day'] = el => { const it = (ST.bw || []).find(x => x.date === el.dataset.d); if (!it) return; ST.bw = ST.bw.filter(x => x !== it); saveState(); render(); toast('Medição apagada', () => { ST.bw.push(it); saveState(); render(); }); };
A['bw-del-val'] = el => { const it = (ST.bw || []).find(x => x.date === el.dataset.d); if (!it) return; const k = el.dataset.m; const v = it[k]; delete it[k]; if (!Object.keys(BWF).some(q => it[q] != null)) ST.bw = ST.bw.filter(x => x !== it); saveState(); render(); toast(`${BWN(k)} de ${fmtD(it.date)} apagado`, () => { it[k] = v; if (!ST.bw.includes(it)) ST.bw.push(it); saveState(); render(); }); };
A['bw-del'] = el => { const list = ST.bw.slice().sort((a, b) => a.date.localeCompare(b.date)); const it = list[+el.dataset.i]; ST.bw = ST.bw.filter(x => x !== it); saveState(); render(); toast('Medição apagada', () => { ST.bw.push(it); saveState(); render(); }); };
A.libm = el => { UI.libM = el.dataset.m; render(); };
A.libe = el => { UI.libE = el.dataset.e; render(); };
A['new-ex'] = () => openNewEx();
A['nx-pri'] = A['nx-sec'] = (el, ev, act) => { keepNewEx(); const sh = UI.sheet; const r = el.dataset.r; const k = act === 'nx-pri' ? 'pri' : 'sec', o = k === 'pri' ? 'sec' : 'pri'; sh[k] = sh[k].includes(r) ? sh[k].filter(x => x !== r) : [...sh[k], r]; sh[o] = sh[o].filter(x => x !== r); const y = $('.sheet').scrollTop; drawNewEx(); $('.sheet').scrollTop = y; };
A['nx-save'] = () => { keepNewEx(); const sh = UI.sheet; const n = (sh['nx-n'] || '').trim(); if (!n){ toast('Dê um nome ao exercício.'); $('#nx-n')?.focus(); return; } const id = uid('c'); ST.custom[id] = {n, m: sh['nx-m'] || 'peito', p: 'custom', e: sh['nx-e'] || 'outros', pri: sh.pri, sec: sh.sec, d: (sh['nx-d'] || '').split('\n').map(x => x.trim()).filter(Boolean)}; saveState(); closeSheet(); push({type: 'exercise', ex: id}); toast('Exercício criado'); };
A['ask-del-custom'] = el => confirmSheet({title: `Excluir ${exName(el.dataset.ex)}?`, ok: 'Excluir', danger: true, onOk: () => { delete ST.custom[el.dataset.ex]; saveState(); pop(); toast('Exercício excluído'); }});
A['add-to-workout'] = el => openAddTo(el.dataset.ex);
A['addto-pick'] = el => { const w = findWorkout(el.dataset.rid, el.dataset.wid); w.items.push(newItem(UI.sheet.ex)); saveState(); closeSheet(); toast(`Adicionado ao ${w.nome}`); };
A['media-del'] = el => { const id = ST.media[el.dataset.ex]; delete ST.media[el.dataset.ex]; saveState(); render(); if (Store.adapter?.assets && id && !Object.values(ST.media).includes(id)) Store.adapter?.assets.delete(id).catch(() => {}); };
/* v4.56: um backup é um arquivo de fora e pode ter sido editado ou montado por outra pessoa para rodar código no app.
   Antes de importar: identificadores no mesmo formato que o app gera (o mesmo das regras do Firestore), números como números,
   datas como datas, nenhuma marcação HTML e aspas só nos campos de texto livre (que a tela sempre escapa). Na dúvida, recusa o arquivo inteiro. */
const BK_ID = /^[A-Za-z0-9_.~:@+-]{1,120}$/;
const BK_IDS = new Set(['id', 'uid', 'ex', 'planned', 'routine', 'workout', 'active', 'from', 'pair', 'sid', 'rid', 'wid', 'tid']);
const BK_NUMS = new Set(['cor', 'kg', 'reps', 'rest', 'rmin', 'rmax', 'dur', 'ord', 'wd', 'v']);
const BK_FREE = new Set(['nome', 'desc', 'nota', 'note', 'wname', 'n', 'd', 'name', 'obs', 'obsDraft', 'text', 'txt', 'tit', 'title', 'label']);
const BK_KEY = /^[^<>"'`&\u0000-\u001f]{1,200}$/;
function backupIssue(j){
  if (!j || typeof j !== 'object' || Array.isArray(j) || !j.estado || typeof j.estado !== 'object' || Array.isArray(j.estado) || !Array.isArray(j.sessoes)) return 'formato';
  let n = 0, bad = '';
  /* hab: dentro de prefs.habits, onde t e sub são o título e o subtítulo que a pessoa escreve */
  const walk = (v, key, d, hab) => {
    if (bad) return;
    if (++n > 2e6 || d > 16){ bad = 'tamanho'; return; }
    if (v === null || typeof v === 'boolean') return;
    if (typeof v === 'number'){ if (!Number.isFinite(v)) bad = key; return; }
    if (typeof v === 'string'){
      if (v.length > 5000 || /[<>]/.test(v)) bad = key;
      else if (BK_IDS.has(key)){ if (v !== '' && !BK_ID.test(v)) bad = key; }
      else if (BK_NUMS.has(key)){ if (!/^[0-9.,\- ]{0,20}$/.test(v)) bad = key; }
      else if (key === 'date'){ if (!/^(\d{4}-\d{2}-\d{2}([T ][0-9:.+Z-]{0,20})?)?$/.test(v)) bad = key; }
      else if (!(BK_FREE.has(key) || (hab && (key === 't' || key === 'sub'))) && /["'`]/.test(v)) bad = key;
      return;
    }
    if (Array.isArray(v)){ if (v.length > 50000){ bad = 'tamanho'; return; } for (const x of v) walk(x, key, d + 1, hab); return; }
    if (typeof v === 'object'){ for (const k of Object.keys(v)){ if (!BK_KEY.test(k)){ bad = 'chave'; return; } walk(v[k], k, d + 1, hab || k === 'habits'); } return; }
    bad = key;
  };
  walk(j.estado, 'estado', 0); walk(j.sessoes, 'sessoes', 0);
  if (!bad && Object.keys(j.estado.custom || {}).some(k => !BK_ID.test(k))) bad = 'custom';
  return bad;
}
A.export = async () => { const data = JSON.stringify({app: 'forja', version: APP_VERSION, exportedAt: new Date().toISOString(), estado: ST, sessoes: SESS}, null, 2); const name = `malhai-backup-${today()}.json`; const dl = Store.adapter?.downloads;
  if (dl){ try { await dl.save({filename: name, data}); } catch (e) { if (e && e.code !== 'declined') toast('Não foi possível exportar agora.'); } return; }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type: 'application/json'})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } catch (e) { toast('Não foi possível exportar agora.'); } };

document.addEventListener('click', ev => {
  const nav = ev.target.closest('nav.tabs a');
  if (nav){ ev.preventDefault(); const t = nav.dataset.tab; if (Platform.isArtifact && location.hash !== '#' + t){ try { location.hash = t; } catch (e) { goTab(t); } } else { if (!Platform.isArtifact) try { history.replaceState(history.state, '', '#' + t); } catch (e) {} goTab(t); } return; }
  const el = ev.target.closest('[data-act]');
  /* com o teclado aberto, tocar numa área vazia do treino tira a seleção (como fechar o teclado do celular) */
  if (KP.open && !ev.target.closest('#kp') && (!el || el.closest('#top') === null && !['cell', 'check', 'kp', 'kp-done', 'kp-close'].includes(el.dataset.act) && el.closest('.ex') === null)){ closeKP(); render(); if (!el) return; }
  if (!el) return;
  if (el.tagName === 'INPUT' || el.tagName === 'SELECT') return;
  const act = el.dataset.act; const fn = A[act]; if (!fn) return;
  fn(el, ev, act);
});
document.addEventListener('input', ev => {
  const t = ev.target; const act = t.dataset && t.dataset.act;
  if (act === 'pickq'){ UI.sheet.q = t.value; $('#pick-body').innerHTML = pickerBody(); return; }
  if (act === 'libq'){ UI.libQ = t.value; $('#lib-list').innerHTML = libRows(libList()); }
  if (act === 'progq'){ UI.progQ = t.value; const el = $('#prog-list'); if (el) el.innerHTML = progExRows(); }
});
document.addEventListener('change', async ev => {
  const t = ev.target; const act = t.dataset && t.dataset.act;
  if (act === 'progex'){ UI.progEx = t.value; render(); }
  if (act === 'day-w'){ const r = routineById(t.dataset.rid); if (!r) return; r.dias = r.dias || {}; if (t.value) r.dias[t.dataset.d] = t.value; else delete r.dias[t.dataset.d]; if (!hasSchedule(r)) delete r.dias; saveState(); render(); }
  if (act === 'pf'){ ST.profile[t.dataset.k] = t.value.trim(); if (t.dataset.k === 'birth') delete ST.profile.birthApprox; saveState(); if (t.dataset.k === 'name') render(); }
  if (act === 'ss-date' || act === 'ss-dur'){ const s = curSess(); if (!s) return; if (act === 'ss-date'){ if (t.value && t.value <= today()) s.date = t.value; } else { const v = parseInt(t.value, 10); s.dur = v > 0 ? v : null; } saveSession(s); }
  if (act === 's-note'){ const s = SESS.find(x => x.id === t.dataset.sid); if (s){ s.note = t.value.trim(); saveSession(s); } }
  if (act === 'import' && t.files && t.files[0]){
    let j = null; try { j = JSON.parse(await t.files[0].text()); } catch (e) {} t.value = '';
    if (!j || !j.estado || !Array.isArray(j.sessoes)){ toast('Este arquivo não é um backup do MalhAí.'); return; }
    if (backupIssue(j)){ toast('Este backup tem dados fora do formato do MalhAí e não foi importado. Use um arquivo exportado pelo próprio app.', null, '', 5000); return; }
    confirmSheet({title: 'Importar backup?', text: `${j.sessoes.length} treinos e ${(j.estado.routines || []).length} rotinas. Os dados atuais serão substituídos.`, ok: 'Importar', onOk: () => { const keep = new Set(j.sessoes.map(x => x.id)); SESS.filter(x => !keep.has(x.id)).map(x => x.id).forEach(id => deleteSession(id)); ST = j.estado; fixState(); saveState(); SESS = j.sessoes.map(normSession); SESS.forEach(x => saveSession(x)); applyTheme(); render(); toast('Backup importado'); }});
  }
  if (act === 'wname'){ const w = findWorkout(t.dataset.rid, t.dataset.wid); const v = t.value.trim(); if (w && v){ w.nome = v; saveState(); } }
  if (act === 'ph-file' && t.files && t.files[0]){ const f = t.files[0]; t.value = ''; addPhoto(f); return; }
  if (act === 'avatar' && t.files && t.files[0]){ const f = t.files[0]; t.value = ''; setAvatar(f); return; }
  if (act === 'media' && t.files && t.files[0]){
    const f = t.files[0]; if (f.size > 20 * 1024 * 1024){ toast('Arquivo grande demais (máx. 20 MB).'); return; }
    toast('Enviando imagem…');
    try { const r = await Store.adapter?.assets.upload(f); const old = ST.media[t.dataset.ex]; ST.media[t.dataset.ex] = r.id; saveState(); render(); toast('Imagem salva'); if (old && !Object.values(ST.media).includes(old)) Store.adapter?.assets.delete(old).catch(() => {}); }
    catch (e) { toast(e && e.code === 'unsupported_type' ? 'Formato não aceito. Use JPG, PNG, GIF ou WEBP.' : 'Não consegui enviar a imagem.'); }
  }
});
document.addEventListener('submit', async ev => {
  const f = ev.target; if (f.dataset.form !== 'auth') return; ev.preventDefault();
  const err = $('#au-err'); const btn = f.querySelector('[type=submit]'); btn.disabled = true; err.hidden = true;
  const wasReg = ((UI.auth && curPage()?.type === 'auth') ? UI.auth.mode : UI.sheet?.mode) === 'register';
  { const em = $('#au-email'), pw = $('#au-pass'), nm = $('#au-name'); const bad = nm && !nm.value.trim() ? 'Digite seu nome.' : em && !/^\S+@\S+\.\S+$/.test(em.value.trim()) ? 'Digite um e-mail válido.' : pw && pw.value.length < 8 ? 'A senha tem pelo menos 8 caracteres.' : '';
    if (bad){ err.textContent = bad; err.hidden = false; btn.disabled = false; btn.classList.remove('busy'); return; } }
  btn.classList.add('busy');
  try { if (wasReg) await Auth.register($('#au-name').value.trim(), $('#au-email').value.trim(), $('#au-pass').value); else await Auth.login($('#au-email').value.trim(), $('#au-pass').value);
    const linked = !!Auth.linked; Auth.linked = false; if (UI.auth) UI.auth.link = false; await afterLogin({reg: wasReg, linked}); }
  catch (e) { err.textContent = e.status === 401 ? 'E-mail ou senha incorretos.' : e.status === 409 ? 'Já existe uma conta com este e-mail.' : e.status === 429 ? 'Muitas tentativas. Aguarde alguns minutos.' : e.status === 400 ? (e.message || 'Confira os dados.') : 'Não foi possível conectar ao servidor. Verifique a internet.'; err.hidden = false; btn.disabled = false; btn.classList.remove('busy'); }
});
document.addEventListener('submit', async ev => {
  const f = ev.target; if (f.dataset.form !== 'pwd') return; ev.preventDefault();
  const err = $('#pw-err'), btn = f.querySelector('[type=submit]'); err.hidden = true;
  const cur = $('#pw-cur'), nw = $('#pw-new').value, rp = $('#pw-rep').value;
  const bad = cur && !cur.value ? 'Digite a senha atual.' : nw.length < 8 ? 'A nova senha precisa de pelo menos 8 caracteres.' : nw !== rp ? 'As duas senhas não estão iguais.' : cur && cur.value === nw ? 'A nova senha precisa ser diferente da atual.' : '';
  if (bad){ err.textContent = bad; err.hidden = false; return; }
  btn.disabled = true; btn.classList.add('busy');
  try { if (cur) await Auth.changePassword(cur.value, nw); else await Auth.createPassword(nw); pop(); toast(cur ? 'Senha alterada' : 'Senha criada. Agora você entra também com e-mail e senha.'); }
  catch (e) { btn.disabled = false; btn.classList.remove('busy'); if (e.status === 499) return;
    err.textContent = e.code === 'cur' ? 'A senha atual está incorreta.' : e.status === 429 ? 'Muitas tentativas. Aguarde alguns minutos.' : e.status === 0 ? 'Sem conexão. Tente de novo com internet.' : e.code === 'auth/user-mismatch' ? 'Escolha a mesma conta Google desta conta do MalhAí.' : e.status === 400 || e.status === 409 ? (e.message || 'Confira os dados.') : 'Não foi possível salvar agora. Tente de novo.'; err.hidden = false; }
});
document.addEventListener('submit', async ev => {
  const f = ev.target; if (f.dataset.form !== 'delacc') return; ev.preventDefault();
  const err = $('#del-err'); const btn = f.querySelector('[type=submit]'); btn.disabled = true; err.hidden = true;
  try { const pw = $('#del-pass'); await Store.deleteAccount(pw ? pw.value : null); closeSheet(); UI.stack = []; UI.tab = 'inicio'; render(); toast('Conta e dados excluídos'); }
  catch (e) { if (e.status === 499){ btn.disabled = false; return; } err.textContent = (e.status === 401 || e.status === 403) && $('#del-pass') ? 'Senha incorreta.' : e.code === 'auth/user-mismatch' ? 'Escolha a mesma conta Google desta conta do MalhAí.' : 'Não foi possível excluir agora. Tente de novo com internet.'; err.hidden = false; btn.disabled = false; }
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape'){ handleBack(); return; }
  if (!KP.open || isTyping() || !$('#sheet').hidden) return;
  const map = {Backspace: 'bk', Enter: 'next', Tab: 'next', ',': ',', '.': ',', '+': 'plus', '-': 'minus'};
  const k = /^[0-9]$/.test(ev.key) ? ev.key : map[ev.key]; if (!k) return; ev.preventDefault(); kpKey(k);
});
window.addEventListener('hashchange', () => { const r = routeFromHash(location.hash.slice(1)); if (!r) return; if (Object.keys(r[1]).length) goTabSub(r[0], r[1]); else goTab(r[0]); });
setInterval(() => { const s = curSess(); const c = $('#clock'); if (c && s) c.textContent = fmtClock(sessElapsed(s) / 1000); }, 1000);
{ const r = routeFromHash(location.hash.slice(1)); if (r){ UI.tab = r[0]; Object.assign(UI, r[1]); } }
A['w-rest'] = el => { const w = findWorkout(el.dataset.rid, el.dataset.wid); if (!w) return; const v = +el.dataset.v; const before = w.items.map(x => x.rest);
  w.items.forEach(x => { x.rest = v; }); saveState(); render(); Platform.haptic('light');
  toast(`Descanso de ${fmtRest(v)} em todas as séries`, () => { w.items.forEach((x, i) => { x.rest = before[i]; }); saveState(); render(); }); };
A['w-restex'] = el => { const w = findWorkout(el.dataset.rid, el.dataset.wid); if (!w) return; if (el.dataset.v === '') delete w.restEx; else w.restEx = +el.dataset.v; saveState(); render(); Platform.haptic('light'); };
