// ================= Relatório de progressão (v4.39; edições na v4.42) =================
/* v4.42: o relatório chega em edições. O semanal (domingo a sábado) sai no domingo seguinte às 8h; o mensal (mês do calendário)
   sai no dia 1º às 8h. Cada edição é aberta sozinha, fica guardada em Treinos > Progresso > Relatórios e sabe se já foi vista.
   Comparação sempre com o período anterior do mesmo tipo.
   A nota (0 a 100) junta 5 partes, com pesos que mudam pelo objetivo do perfil:
   - Frequência: dias treinados contra a meta semanal no período.
   - Progressão: exercícios cuja melhor série (1RM estimado, ou repetições com a mesma carga) subiu
     contra a referência anterior. Na definição, manter a força já conta como bom resultado.
   - Volume: séries por semana de cada músculo do plano (série indireta vale meia) contra a faixa do objetivo
     (hipertrofia 10 a 20; força 6 a 15; definição 8 a 20; condicionamento 6 a 15).
   - Equilíbrio: metade regularidade (cada músculo 2 vezes ou mais na semana, sem pausas longas) e metade
     equilíbrio entre grupos (empurrar contra puxar, pernas contra tronco, nenhum músculo do plano abandonado).
   - Plano cumprido: séries planejadas que foram feitas e séries dentro da faixa de repetições do plano.
     (Antes se chamava Execução; o app não vê o movimento, então o nome agora diz o que é medido.)
   Depois, regras leem o histórico e escrevem as conclusões (o que está bom, o que melhorar, o que atrapalha),
   sempre com os números da própria pessoa. Nada sai de IA: é tudo calculado no aparelho. */
const RP_GOAL = () => { const g = ST.profile && ST.profile.goal; return g === 'Força' ? 'forca' : g === 'Definição' ? 'def' : g === 'Condicionamento' ? 'cond' : 'hip'; };
const RP_RANGE = {hip: [10, 20], forca: [6, 15], def: [8, 20], cond: [6, 15]};
const RP_W = {hip: {freq: .25, prog: .25, vol: .25, bal: .10, plan: .15}, forca: {freq: .25, prog: .35, vol: .15, bal: .10, plan: .15}, def: {freq: .30, prog: .20, vol: .20, bal: .15, plan: .15}, cond: {freq: .35, prog: .15, vol: .15, bal: .20, plan: .15}};
const RP_PN = {freq: 'Frequência', prog: 'Progressão', vol: 'Volume', bal: 'Equilíbrio', plan: 'Plano cumprido'};
const RP_BAND = n => n >= 85 ? ['Excelente', 'var(--good)'] : n >= 70 ? ['Ótimo', 'var(--ember)'] : n >= 55 ? ['Bom', 'var(--warn)'] : ['Pode melhorar', 'var(--bad)'];
const RP_MAIN = ['peito', 'costas', 'ombros', 'biceps', 'triceps', 'quadriceps', 'posteriores', 'gluteos', 'panturrilha', 'abdomen'];
const pctTxt = v => `${v > 0 ? '+' : ''}${fmtN(Math.round(v * 10) / 10)}%`;
/* melhor desempenho de um exercício numa sessão: 1RM estimado (até 15 reps) ou, sem carga, repetições */
function rpPerf(e){ let e1 = 0, kg = 0, reps = 0, rAtTop = 0; workSets(e).forEach(x => { const k = +x.kg || 0, r = +x.reps || 0; if (!r) return; reps = Math.max(reps, r); if (k > 0 && r <= 15){ const v = e1rm(k, r); if (v > e1){ e1 = v; } } if (k > kg || (k === kg && r > rAtTop)){ kg = k; rAtTop = r; } }); return {e1, kg, reps, rAtTop}; }
/* histórico por exercício (ordem cronológica) */
let RPH = {k: null, v: null};
function rpHist(){
  const D = done(); const key = D.length + '|' + (D[0] ? D[0].id + (D[0].finishedAt || '') : ''); if (RPH.k === key) return RPH.v;
  const H = {}; D.slice().reverse().forEach(s => (s.items || []).forEach(e => { if (!workSets(e).length) return; const p = rpPerf(e); (H[e.ex] = H[e.ex] || []).push({date: s.date, sid: s.id, ...p}); }));
  RPH = {k: key, v: H}; return H;
}
function rpWindow(end, N){ const en = end, st = isoDate(addDays(new Date(end + 'T12:00'), -(N - 1))); return {st, en}; }
/* séries por músculo (primário 1, secundário 0,5) e dias por músculo */
function rpMuscles(L){
  const sets = {}, days = {};
  L.forEach(s => (s.items || []).forEach(e => { const n = workSets(e).length; if (!n) return; const g = getEx(e.ex); const pm = g.m; if (pm === 'cardio') return;
    sets[pm] = (sets[pm] || 0) + n; (days[pm] = days[pm] || new Set()).add(s.date);
    const sec = new Set((g.sec || []).map(r => REG2GROUP[r]).filter(x => x && x !== pm)); sec.forEach(m => { sets[m] = (sets[m] || 0) + n * .5; }); }));
  return {sets, days};
}
/* músculos que o plano treina (para saber o que avaliar) */
function rpPlanMuscles(){ const r = activeRoutine(); const S = new Set(); if (r) r.workouts.forEach(w => w.items.forEach(x => { const m = getEx(x.ex).m; if (m && m !== 'cardio') S.add(m); })); return S; }
function rpCore(end, N){
  const goal = RP_GOAL(); const lvl = (ST.profile && ST.profile.level) || 'Intermediário';
  const {st, en} = rpWindow(end, N); const pw = rpWindow(isoDate(addDays(new Date(st + 'T12:00'), -1)), N);
  const D = done(); const L = D.filter(s => s.date >= st && s.date <= en); const P = D.filter(s => s.date >= pw.st && s.date <= pw.en);
  const first = D.length ? D[D.length - 1].date : null;
  const effDays = first && first > st ? Math.round((new Date(en + 'T12:00') - new Date(first + 'T12:00')) / 864e5) + 1 : N;
  const wks = Math.max(1, effDays) / 7;
  /* frequência */
  const g = goalAt(isoDate(weekStartOf(new Date(en + 'T12:00'))));
  const days = new Set(L.map(s => s.date)).size, pdays = new Set(P.map(s => s.date)).size;
  const expected = Math.max(1, Math.round(g * wks * 10) / 10);
  const freq = Math.min(1, days / expected);
  /* progressão */
  const H = rpHist(); const exs = {}; L.forEach(s => (s.items || []).forEach(e => { if (workSets(e).length) exs[e.ex] = true; }));
  const prog = []; Object.keys(exs).forEach(ex => {
    const h = H[ex] || []; const cur = h.filter(x => x.date >= st && x.date <= en); const base = h.filter(x => x.date < st).slice(-3); if (!cur.length || !base.length) return;
    const bc = cur.reduce((a, x) => (x.e1 || 0) > (a.e1 || 0) ? x : a, cur[0]); const bb = base.reduce((a, x) => (x.e1 || 0) > (a.e1 || 0) ? x : a, base[0]);
    let ch, kind;
    if (bc.e1 && bb.e1){ ch = (bc.e1 - bb.e1) / bb.e1 * 100; kind = 'e1'; }
    else { ch = bb.reps ? (bc.reps - bb.reps) / bb.reps * 100 : 0; kind = 'reps'; }
    const st_ = ch > 1 ? 'up' : ch < -2.5 ? 'down' : 'flat';
    prog.push({ex, ch, st: st_, kind, from: bb, to: bc, n: cur.length, comp: ['barra', 'smith', 'halter'].includes(getEx(ex).e) || /agach|supino|terra|remada|desenv|leg-press|stiff|puxada|barra-fixa/.test(ex)});
  });
  const flatW = goal === 'def' ? .9 : N <= 7 ? .75 : lvl === 'Avançado' ? .7 : .55;
  const progS = prog.length ? prog.reduce((a, x) => a + (x.st === 'up' ? 1 : x.st === 'flat' ? flatW : 0) * (x.comp ? 1.3 : 1), 0) / prog.reduce((a, x) => a + (x.comp ? 1.3 : 1), 0) : null;
  /* volume */
  const M = rpMuscles(L); const PM = rpMuscles(P); const plan = rpPlanMuscles(); const [lo, hi] = RP_RANGE[goal];
  const musc = RP_MAIN.filter(m => plan.has(m) || (M.sets[m] || 0) >= 2).map(m => { const wk = (M.sets[m] || 0) / wks; const fq = (M.days[m] ? M.days[m].size : 0) / wks; const s = wk >= lo && wk <= hi ? 1 : wk >= lo - 3 && wk < lo ? .65 : wk < lo - 3 ? (wk < 4 ? .15 : .35) : wk <= hi + 5 ? .85 : .5; return {m, wk, fq, s, pwk: (PM.sets[m] || 0) / wks}; });
  const volS = musc.length ? musc.reduce((a, x) => a + x.s * (['abdomen', 'panturrilha'].includes(x.m) ? .5 : 1), 0) / musc.reduce((a, x) => a + (['abdomen', 'panturrilha'].includes(x.m) ? .5 : 1), 0) : null;
  /* regularidade */
  const dates = [...new Set(L.map(s => s.date))].sort(); let gap = 0; const pts = [st, ...dates, en]; for (let i = 1; i < pts.length; i++){ const d = Math.round((new Date(pts[i] + 'T12:00') - new Date(pts[i - 1] + 'T12:00')) / 864e5) - (i === pts.length - 1 ? 0 : 1); if (i > 1 || dates.length) gap = Math.max(gap, d); }
  const mainM = musc.filter(x => !['abdomen', 'panturrilha'].includes(x.m)); const twice = mainM.length ? mainM.filter(x => x.fq >= 1.8).length / mainM.length : 0;
  const regS = .6 * twice + .4 * (gap <= 3 ? 1 : gap <= 5 ? .7 : gap <= 7 ? .4 : .1);
  /* equilíbrio entre grupos */
  const sw_ = m => (musc.find(x => x.m === m) || {}).wk || 0; const pushV = sw_('peito') + sw_('ombros') * .5, pullV = sw_('costas');
  const legsV = sw_('quadriceps') + sw_('posteriores') + sw_('gluteos'), upperV = sw_('peito') + sw_('costas') + sw_('ombros');
  const bl = [];
  if (pushV > 0 && pullV > 0){ const rt = pushV / pullV; bl.push(rt <= 1.5 && rt >= .67 ? 1 : Math.max(0, 1 - (Math.abs(Math.log(rt)) - Math.log(1.5)) * 1.5)); } else if (pushV + pullV > 4) bl.push(.3);
  if (upperV > 6 && (plan.has('quadriceps') || plan.has('posteriores') || plan.has('gluteos'))) bl.push(Math.min(1, legsV / (upperV * .55)));
  if (mainM.length) bl.push(mainM.filter(x => x.wk >= lo * .5).length / mainM.length);
  const balP = bl.length ? bl.reduce((a, b) => a + b, 0) / bl.length : null; const balS = balP == null ? regS : .5 * regS + .5 * balP;
  /* plano cumprido */
  let planned = 0, didP = 0, inR = 0, allW = 0; const skipped = {}; const cov = [];
  L.forEach(s => { const w = s.routine ? findWorkout(s.routine, s.workout) : null; if (w) cov.push({s, w, planEx: w.items.length, doneEx: w.items.filter(it => (s.items || []).some(e => e.uid === it.uid && workSets(e).length)).length, miss: w.items.filter(it => !(s.items || []).some(e => e.uid === it.uid && workSets(e).length))});
    (s.items || []).forEach(e => { const p = w ? w.items.find(x => x.uid === e.uid) : null; const ws = workSets(e);
    if (p){ planned += p.sets; didP += Math.min(p.sets, ws.length); if (ws.length < p.sets) skipped[e.ex] = (skipped[e.ex] || 0) + (p.sets - ws.length); }
    const rmin = p ? p.rmin : goal === 'forca' ? 3 : 6, rmax = p ? p.rmax : goal === 'cond' ? 30 : 15;
    ws.forEach(x => { if (!x.reps) return; allW++; if (x.reps >= rmin - 2 && x.reps <= rmax + 3) inR++; }); }); });
  const comp = planned ? didP / planned : null; const rng = allW ? inR / allW : null;
  const exeS = comp != null && rng != null ? .6 * comp + .4 * rng : comp != null ? comp : rng;
  /* nota */
  const W = RP_W[goal]; const parts = {freq, prog: progS, vol: volS, bal: balS, plan: exeS};
  let sw = 0, sv = 0; Object.entries(parts).forEach(([k, v]) => { if (v == null) return; sw += W[k]; sv += W[k] * v; });
  const score = L.length >= 2 && sw ? Math.round(sv / sw * 100) : null;
  return {N, st, en, pw, goal, lvl, L, P, days, pdays, expected, g, wks, prog, musc, gap, twice, comp, rng, skipped, parts, score, lo, hi, M, first, planned, didP, cov, pushV, pullV, legsV, upperV, plan};
}
/* ---------- edições: quando cada relatório chega ---------- */
const RP_ISSUE_H = 8;
let RPE = {k: null, v: null};
function rpEds(){
  const D = done(); if (!D.length) return [];
  const now = new Date(); const key = D.length + '|' + D[0].id + (D[0].finishedAt || '') + '|' + today() + '|' + (now.getHours() >= RP_ISSUE_H);
  if (RPE.k === key) return RPE.v;
  const first = D[D.length - 1].date; const dates = D.map(s => s.date);
  const cnt = (a, b) => { let n = 0; for (const d of dates) if (d >= a && d <= b) n++; return n; };
  const out = [];
  let wk = weekStartOf(new Date(first + 'T12:00'));
  for (let g = 0; g < 800; g++){
    const st = isoDate(wk), en = isoDate(addDays(wk, 6)); const iss = addDays(wk, 7); iss.setHours(RP_ISSUE_H, 0, 0, 0);
    if (iss > now) break;
    if (cnt(st, en) >= 2) out.push({id: 'w' + st, k: 'w', st, en, N: 7, iss: iss.getTime()});
    wk = addDays(wk, 7);
  }
  let m = new Date(+first.slice(0, 4), +first.slice(5, 7) - 1, 1, 12);
  for (let g = 0; g < 200; g++){
    const y = m.getFullYear(), mo = m.getMonth(); const last = new Date(y, mo + 1, 0, 12); const st = isoDate(new Date(y, mo, 1)), en = isoDate(last); const iss = new Date(y, mo + 1, 1, RP_ISSUE_H);
    if (iss > now) break;
    if (cnt(st, en) >= 2) out.push({id: 'm' + st.slice(0, 7), k: 'm', st, en, N: last.getDate(), mo, iss: iss.getTime()});
    m = new Date(y, mo + 1, 1, 12);
  }
  out.sort((a, b) => b.iss - a.iss || (a.k === 'm' ? -1 : 1));
  RPE = {k: key, v: out}; return out;
}
const rpEd = id => rpEds().find(e => e.id === id);
const rpLatest = k => rpEds().find(e => e.k === k);
const rpName = ed => ed.k === 'm' ? MESL[ed.mo] : `${fmtD(ed.st)} a ${fmtD(ed.en)}`;
function rpPrevEd(ed){
  if (ed.k === 'w'){ const s = new Date(ed.st + 'T12:00'); return {id: 'w' + isoDate(addDays(s, -7)), k: 'w', st: isoDate(addDays(s, -7)), en: isoDate(addDays(s, -1)), N: 7}; }
  const d = new Date(ed.st + 'T12:00'); const y = d.getFullYear(), mo = d.getMonth() - 1; const last = new Date(y, mo + 1, 0, 12);
  return {id: 'm' + isoDate(new Date(y, mo, 1)).slice(0, 7), k: 'm', st: isoDate(new Date(y, mo, 1)), en: isoDate(last), N: last.getDate(), mo: (mo + 12) % 12};
}
let RPC = {k: null, m: {}, b: {}};
function rpCache(){ const D = done(); const key = D.length + '|' + (D[0] ? D[0].id + (D[0].finishedAt || '') : '') + '|' + (ST.active || '') + '|' + (ST.profile && ST.profile.goal); if (RPC.k !== key) RPC = {k: key, m: {}, b: {}}; return RPC; }
function rpCalc(ed){ const C = rpCache(); return C.m[ed.id] || (C.m[ed.id] = rpCore(ed.en, ed.N)); }

/* ---------- estado: visto, aplicado (prefs.rp, sincroniza) ---------- */
function rpSt(){ const p = ST.prefs; if (!p.rp || typeof p.rp !== 'object') p.rp = {}; p.rp.seen = p.rp.seen || {}; p.rp.applied = p.rp.applied || {}; return p.rp; }
/* v4.46: o que vai para a conta não cresce sem fim. As edições não ficam guardadas (são calculadas no aparelho a partir dos
   treinos); só fica a marca de "visto" e de "aplicado" de cada uma. Passando de 60 marcas, as mais antigas viram uma data de
   corte (cut): tudo o que começa antes dela conta como período passado. */
const RP_KEEP = 40, RP_MAXK = 60;
const rpIdSt = id => id.length === 8 ? id.slice(1) + '-01' : id.slice(1); /* 'm2026-11' → '2026-11-01'; 'w2026-11-01' → '2026-11-01' */
const rpSeenV = (s, ed) => s.seen[ed.id] || (s.cut && ed.st < s.cut ? 'old' : '');
function rpPrune(s){
  const ks = Object.keys(s.seen); if (ks.length <= RP_MAXK) return;
  const sorted = ks.sort((a, b) => rpIdSt(b).localeCompare(rpIdSt(a))); const cut = rpIdSt(sorted[RP_KEEP - 1]);
  s.cut = s.cut && s.cut > cut ? s.cut : cut;
  sorted.forEach(k => { if (rpIdSt(k) < s.cut) delete s.seen[k]; }); Object.keys(s.applied).forEach(k => { if (rpIdSt(k) < s.cut) delete s.applied[k]; });
}
/* primeira vez: chegam o último semanal e o último mensal; os mais antigos entram como período passado */
function rpInit(){
  const s = rpSt(); if (s.init) return; if (Store.mode === 'api' && !Store.lastOk) return;
  const E = rpEds(); if (!E.length) return; const kw = rpLatest('w'), km = rpLatest('m');
  /* v4.46: as edições antigas viram período passado por uma data de corte, sem gravar uma marca para cada uma */
  const keep = [kw, km].filter(Boolean); s.cut = keep.reduce((a, e) => !a || e.st < a ? e.st : a, '');
  E.forEach(e => { if (!keep.includes(e) && e.st >= s.cut) s.seen[e.id] = 'old'; }); s.init = 1; saveState();
}
const rpUnseen = () => { if (!ST.prefs.rp || !ST.prefs.rp.init) return []; const s = rpSt(); return rpEds().filter(e => !rpSeenV(s, e)); };
function rpSeenTxt(ed){ const v = rpSeenV(rpSt(), ed); return !v ? '' : v === 'old' ? 'Período passado' : `Visto em ${fmtD(v)}`; }

/* ---------- motor: diagnóstico e recomendações ---------- */
const listJoin = L => L.length <= 1 ? (L[0] || '') : L.slice(0, -1).join(', ') + ' e ' + L[L.length - 1];
const RP_FAM = {peito: 'push', ombros: 'push', triceps: 'push', costas: 'pull', biceps: 'pull', antebraco: 'pull', quadriceps: 'leg', posteriores: 'leg', gluteos: 'leg', panturrilha: 'leg', adutores: 'leg', abdomen: 'core'};
const rpStep = ex => getEx(ex).e === 'halter' ? 2 : (ST.prefs.inc || 2.5);
const rpRound = (ex, kg) => { const st = rpStep(ex); return Math.max(st, Math.round(kg / st) * st); };
const rpNext = (ex, kg) => { const st = rpStep(ex); return ['halter', 'barra', 'smith'].includes(getEx(ex).e) ? Math.round((kg + st) / st) * st : Math.round((kg + st) * 2) / 2; };
/* onde o exercício está no plano ativo */
function rpPlanFind(ex){ const r = activeRoutine(); if (!r) return null; for (const w of r.workouts){ const it = w.items.find(x => x.ex === ex); if (it) return {rid: r.id, w, it}; } return null; }
/* treinos seguidos sem superar a melhor marca anterior */
function rpStallK(ex){ const h = rpHist()[ex] || []; let k = 0; for (let i = h.length - 1; i >= 1; i--){ const best = Math.max(...h.slice(0, i).map(x => x.e1 || x.reps)); if ((h[i].e1 || h[i].reps) > best + .01) break; k++; } return k; }
const kgSet = x => x.kg ? `${fmtN(x.kg)} kg × ${x.rAtTop}` : `${x.reps} reps`;
function rpDiag(x, R, G){
  const ex = x.ex, g = getEx(ex), P = rpPlanFind(ex), p = P && P.it; const nm = exName(ex);
  const H = rpHist()[ex] || []; const last = H[H.length - 1] || x.to;
  let ls = null, le = null, idx = -1; R.L.forEach(s => (s.items || []).forEach((e, i) => { if (e.ex === ex && workSets(e).length && (!ls || s.date > ls.date)){ ls = s; le = e; idx = i; } }));
  const ws = le ? workSets(le) : []; const reps = ws.map(z => +z.reps || 0).filter(Boolean); const kg = last.kg || 0;
  const info = x.st === 'down' ? `${kgSet(x.from)} → ${kgSet(x.to)}` : `${kgSet(last)} · ${x.k > 1 ? `igual há ${x.k} treinos` : 'igual à melhor marca'}`;
  const o = {ex, st: x.st, info, cause: '', todo: '', ch: null, pri: 40, tag: ''};
  if (p && kg > 0 && reps.length && Math.min(...reps) >= p.rmax){ const nk = rpNext(ex, kg);
    o.cause = reps.some(r => r > p.rmax) ? `você faz ${Math.max(...reps)} repetições, e o plano pede de ${p.rmin} a ${p.rmax}. A carga ficou leve para a faixa, então o músculo não tem motivo para mudar.` : `você já chega no topo da faixa (${p.rmax} repetições) em todas as séries. Passou da hora de subir a carga.`;
    o.todo = `suba para ${fmtN(nk)} kg na próxima. Se passar de ${p.rmax} repetições de novo, suba mais ${fmtN(rpStep(ex))} kg.`;
    o.ch = {t: 'load', rid: P.rid, wid: P.w.id, uid: p.uid, ex, kg: nk, lbl: `${nm}: começar com ${fmtN(nk)} kg`}; o.pri = 92; o.tag = 'load'; return o; }
  if (p && kg > 0 && reps.length >= 2 && Math.max(...reps) < p.rmin - 1){ const nk = rpRound(ex, kg * .9);
    o.cause = `a carga está pesada para a faixa: ${Math.max(...reps)} repetições contra um mínimo de ${p.rmin}. Séries curtas demais rendem menos para o seu objetivo.`;
    o.todo = `baixe para ${fmtN(nk)} kg e volte para ${p.rmin} a ${p.rmax} repetições. Depois suba de novo, com a faixa completa.`;
    o.ch = {t: 'load', rid: P.rid, wid: P.w.id, uid: p.uid, ex, kg: nk, lbl: `${nm}: começar com ${fmtN(nk)} kg`}; o.pri = 80; o.tag = 'load'; return o; }
  if (p && le && ws.length < p.sets){ o.cause = `na última vez foram ${ws.length} das ${p.sets} séries previstas. Menos séries, menos estímulo para crescer.`; o.todo = `faça as ${p.sets} séries antes de pensar em subir a carga.`; o.pri = 70; return o; }
  /* cansaço pela ordem: só quando 2 ou mais exercícios do MESMO músculo principal vêm antes; nunca manda um isolado para antes de um composto */
  const isComp = z => ['barra', 'smith'].includes(getEx(z).e) || /agach|supino|terra|remada|desenv|leg-press|stiff|puxada|barra-fixa/.test(z);
  if (ls && idx >= 2){ const m = g.m; const before = ls.items.slice(0, idx).filter(e => workSets(e).length && getEx(e.ex).m === m);
    if (before.length >= 2){ const w = ls.routine ? findWorkout(ls.routine, ls.workout) : null; const me = w && w.items.find(it => it.ex === ex);
      const tgt = me && w.items.find(it => it !== me && w.items.indexOf(it) < w.items.indexOf(me) && getEx(it.ex).m === m && (isComp(ex) || !isComp(it.ex)));
      o.cause = `ele vem depois de ${listJoin(before.slice(-3).map(e => exName(e.ex)))} no ${esc(ls.wname)}. O ${(MUSC[m] || m).toLowerCase()} chega cansado.`;
      o.todo = tgt ? `faça ${nm} antes de ${exName(tgt.ex)}, enquanto o músculo ainda está descansado.` : `faça ${nm} mais cedo no treino.`;
      if (tgt) o.ch = {t: 'move', rid: ls.routine, wid: w.id, uid: me.uid, before: tgt.uid, lbl: `${w.nome}: ${nm} antes de ${exName(tgt.ex)}`};
      o.pri = 76; o.tag = 'order'; return o; } }
  if (x.k >= 6){ let alt = null; try { alt = P && typeof obAlt === 'function' ? obAlt(ex, P.w.items, new Set()) : null; } catch (e) { alt = null; }
    o.cause = `são ${x.k} treinos sem superar a melhor marca. O músculo se acostumou a esse estímulo.`;
    o.todo = alt ? `troque por ${exName(alt)} por 4 a 6 semanas e depois volte para ${nm}.` : 'troque por uma variação parecida por 4 a 6 semanas.';
    if (alt && P) o.ch = {t: 'swap', rid: P.rid, wid: P.w.id, uid: p.uid, ex: alt, lbl: `${P.w.nome}: trocar ${nm} por ${exName(alt)}`};
    o.pri = 72; o.tag = 'swap'; return o; }
  if (R.goal === 'def'){ o.cause = 'em definição, com menos energia disponível, manter a força já é um bom resultado.'; o.todo = 'mantenha as cargas e as séries. A progressão volta quando você sair do déficit.'; o.pri = 30; return o; }
  const heavy = R.L.filter(s => s.feel === '1').length;
  if (R.L.length >= 3 && heavy / R.L.length >= .5){ o.cause = `${heavy} de ${R.L.length} treinos foram marcados como pesados. Cansaço acumulado segura a força.`; o.todo = 'priorize sono e comida esta semana. Se continuar pesado, faça uma semana mais leve.'; o.pri = 60; return o; }
  if (x.st === 'down'){ o.cause = 'rendeu menos que antes. Uma queda isolada costuma ser cansaço do dia, sono curto ou pouca comida.'; o.todo = 'repita a mesma carga na próxima. Se cair de novo, vale uma semana mais leve.'; o.pri = 45; return o; }
  o.cause = `carga e repetições iguais nas últimas ${Math.max(2, x.k)} vezes. Sem um pequeno aumento, o corpo não tem motivo para mudar.`;
  o.todo = p ? `com ${fmtN(kg)} kg, busque 1 repetição a mais em cada série. Ao chegar em ${p.rmax} em todas, suba a carga.` : 'busque 1 repetição a mais em cada série antes de subir a carga.'; o.pri = 50; return o;
}
/* treino do plano onde um músculo novo se encaixa melhor */
function rpHostWorkout(m){ const r = activeRoutine(); if (!r || !r.workouts.length) return null; const f = RP_FAM[m] || 'core'; let best = null, bs = -1;
  r.workouts.forEach(w => { if (!w.items.length) return; const sc = w.items.filter(it => RP_FAM[getEx(it.ex).m] === f).length * 10 - w.items.length; if (sc > bs){ bs = sc; best = w; } }); return best ? {rid: r.id, w: best} : null; }

/* monta a edição inteira (com cache) */
function rpBuild(ed){
  const C = rpCache(); if (C.b[ed.id]) return C.b[ed.id];
  const R = rpCalc(ed); if (R.score == null) return (C.b[ed.id] = {ed, R});
  const pe = rpPrevEd(ed); const PR = C.m[pe.id] || (C.m[pe.id] = rpCore(pe.en, pe.N)); const G = typeof game === 'function' ? game() : null;
  const monthly = ed.k === 'm'; const goal = R.goal; const ML = m => MUSC[m] || m;
  const r = activeRoutine();
  /* componentes */
  const up = R.prog.filter(x => x.st === 'up'), fl = R.prog.filter(x => x.st === 'flat'), dn = R.prog.filter(x => x.st === 'down');
  const inRange = R.musc.filter(x => x.wk >= R.lo && x.wk <= R.hi);
  const doneW = new Set(R.L.map(s => s.workout)); const missW = !monthly && r ? r.workouts.filter(w => w.items.length && !doneW.has(w.id)) : [];
  const worst = R.cov.slice().sort((a, b) => a.doneEx / a.planEx - b.doneEx / b.planEx)[0];
  const balTxt = (() => { if (R.upperV > 6 && R.legsV < R.upperV * .55) return `Tronco com ${fmtN(Math.round(R.upperV / Math.max(1, R.legsV) * 10) / 10)}x mais séries que pernas.`; if (R.pushV > 0 && R.pullV > 0 && R.pushV / R.pullV > 1.5) return `Empurrar com ${fmtN(Math.round(R.pushV / R.pullV * 10) / 10)}x mais séries que puxar.`; if (R.pullV > 0 && R.pushV / R.pullV < .67) return 'Puxar bem acima de empurrar.'; const low = R.musc.filter(x => x.wk < R.lo * .5 && !['abdomen', 'panturrilha'].includes(x.m)); if (low.length) return `${listJoin(low.map(x => ML(x.m)))} quase sem séries.`; return `Músculos distribuídos e ${Math.round(R.twice * 100)}% deles 2 vezes por semana.`; })();
  const notes = {
    freq: `${R.days} ${R.days === 1 ? 'treino' : 'treinos'} para uma meta de ${Math.round(R.expected)}.${missW.length && R.days < R.expected ? ` Ficou de fora: ${listJoin(missW.map(w => esc(w.nome)))}.` : ''}`,
    prog: R.prog.length ? `${up.length} ${up.length === 1 ? 'exercício subiu' : 'exercícios subiram'}, ${fl.length} ${fl.length === 1 ? 'empatou' : 'empataram'}, ${dn.length} ${dn.length === 1 ? 'caiu' : 'caíram'}.` : 'Sem referência anterior ainda.',
    vol: `${inRange.length} de ${R.musc.length} músculos dentro da faixa (${R.lo} a ${R.hi} séries por semana).`,
    bal: balTxt,
    plan: R.planned ? `${R.didP} de ${R.planned} séries do plano.${worst && worst.doneEx / worst.planEx < .8 ? ` ${esc(worst.s.wname)} teve ${worst.doneEx} de ${worst.planEx} exercícios.` : ''}` : 'Treinos fora do plano.'
  };
  const comps = Object.keys(RP_PN).filter(k => R.parts[k] != null).map(k => ({k, v: Math.round(R.parts[k] * 100), pv: PR.parts && PR.parts[k] != null && PR.score != null ? Math.round(PR.parts[k] * 100) : null, note: notes[k]}));
  /* o que progrediu */
  const ups = up.slice().sort((a, b) => b.ch - a.ch).slice(0, monthly ? 8 : 5).map((x, i) => {
    let why = ''; if (i === 0 && x.kind === 'e1' && x.to.kg > x.from.kg && x.to.rAtTop >= x.from.rAtTop - 1) why = `Maior salto ${monthly ? 'do mês' : 'da semana'}: +${fmtN(Math.round((x.to.kg - x.from.kg) * 10) / 10)} kg mantendo ${x.to.rAtTop} repetições.`;
    return {ex: x.ex, from: kgSet(x.from), to: kgSet(x.to), ch: x.ch, why}; });
  /* o que não progrediu */
  const cand = R.prog.filter(x => x.st !== 'up').map(x => ({...x, k: Math.max(1, rpStallK(x.ex))})).filter(x => x.st === 'down' || x.k >= 2)
    .sort((a, b) => (b.st === 'down') - (a.st === 'down') || b.k - a.k);
  const stalls = cand.map(x => rpDiag(x, R, G)).sort((a, b) => b.pri - a.pri).slice(0, monthly ? 5 : 3);
  /* o que faltou */
  const missed = [];
  if (!monthly && R.days < R.expected){ const n = Math.round(R.expected - R.days); missed.push({lv: 'x', t: `${n === 1 ? 'Faltou 1 treino' : `Faltaram ${n} treinos`} para a meta.`, d: missW.length ? `${listJoin(missW.map(w => esc(w.nome)))} não ${missW.length === 1 ? 'entrou' : 'entraram'} nesta semana.` : ''}); }
  if (monthly && R.days < R.expected * .85) missed.push({lv: 'x', t: `${R.days} de ${Math.round(R.expected)} treinos previstos.`, d: 'A meta semanal não fechou em todas as semanas do mês.'});
  const partial = []; const seenW = new Set();
  R.cov.slice().sort((a, b) => b.s.date.localeCompare(a.s.date)).forEach(c => { if (seenW.has(c.w.id)) return; seenW.add(c.w.id); if (c.miss.length && c.planEx >= 3) partial.push(c); });
  if (!monthly) partial.filter(c => c.doneEx / c.planEx < .8).slice(0, 2).forEach(c => { const mins = sessMins(c.s); const dw = DIAS[new Date(c.s.date + 'T12:00').getDay()];
    missed.push({lv: 'x', t: `${esc(c.s.wname)} pela metade.`, d: `${dw[0].toUpperCase() + dw.slice(1)} ficaram de fora ${listJoin(c.miss.map(it => exName(it.ex)))}.${mins && mins >= 5 && mins <= 300 ? ` Foram ${mins} minutos de treino.` : ''}`}); });
  if (!monthly) partial.filter(c => c.doneEx / c.planEx >= .8).slice(0, 2).forEach(c => c.miss.slice(0, 1).forEach(it => { const m = getEx(it.ex).m; const mm = R.musc.find(x => x.m === m);
    missed.push({lv: 'x', t: `${exName(it.ex)} pulado`, d: `no ${esc(c.s.wname)} de ${DIAS[new Date(c.s.date + 'T12:00').getDay()]}.${mm ? ` ${ML(m)} fechou a semana com ${fmtN(Math.round(mm.wk * 10) / 10)} séries.` : ''}`}); }));
  let skipMonth = [];
  if (monthly){ const occ = {}; R.cov.forEach(c => c.w.items.forEach(it => { const o = occ[it.uid] = occ[it.uid] || {it, w: c.w, n: 0, miss: 0}; o.n++; if (c.miss.includes(it)) o.miss++; }));
    skipMonth = Object.values(occ).filter(o => o.n >= 2 && o.miss / o.n >= .5).sort((a, b) => b.miss / b.n - a.miss / a.n);
    if (skipMonth.length) missed.push({lv: 'x', t: 'Exercícios que mais ficaram de fora', d: listJoin(skipMonth.slice(0, 4).map(o => `${exName(o.it.ex)} (${o.miss} de ${o.n} vezes)`)) + '.'}); }
  const setsOf = L => L.reduce((a, s) => a + (s.items || []).reduce((b, e) => b + workSets(e).length, 0), 0); const cs = setsOf(R.L), ps = setsOf(PR.L || []);
  if (ps && cs < ps * .85) missed.push({lv: 'w', t: `${ps - cs} séries a menos`, d: `que no período anterior (${cs} contra ${ps}).`});
  /* atenção por músculo e o que pode entrar */
  const att = R.musc.slice().sort((a, b) => a.wk - b.wk).map(x => { let note = '';
    if (x.wk < R.lo - 1){ const f = r && r.workouts.flatMap(w => w.items.map(it => ({it, w}))).filter(o => getEx(o.it.ex).m === x.m);
      const skippedHere = f && f.find(o => R.cov.some(c => c.w.id === o.w.id && c.miss.includes(o.it)));
      note = skippedHere ? `${exName(skippedHere.it.ex)} está no plano, mas não foi ${monthly ? 'feito em todas as vezes' : 'feito'}.` : f && f.length ? `Faltam ${fmtN(Math.max(1, Math.round(R.lo - x.wk)))} séries por semana para chegar na faixa.` : `Nenhum exercício do plano trabalha ${ML(x.m).toLowerCase()} diretamente.`; }
    return {m: x.m, wk: x.wk, note}; });
  const adds = []; const used = new Set();
  R.musc.filter(x => x.wk < R.lo - 1 && !['abdomen', 'panturrilha', 'antebraco'].includes(x.m)).sort((a, b) => a.wk - b.wk).forEach(x => {
    if (adds.length >= 3 || !r) return; const planned = r.workouts.flatMap(w => w.items.map(it => ({it, w}))).filter(o => getEx(o.it.ex).m === x.m);
    const skippedHere = planned.find(o => R.cov.some(c => c.w.id === o.w.id && c.miss.includes(o.it))); if (skippedHere) return;
    const canUp = planned.filter(o => o.it.sets < 5 && !used.has(o.it.uid));
    if (canUp.length){ const o = canUp.sort((a, b) => a.it.sets - b.it.sets)[0]; used.add(o.it.uid);
      adds.push({kind: 'sets', m: x.m, name: `+1 série de ${exName(o.it.ex)}`, why: `${ML(x.m)} está com ${fmtN(Math.round(x.wk * 10) / 10)} séries por semana, e o mínimo para o seu objetivo é ${R.lo}`, where: `no ${esc(o.w.nome)}`, ch: {t: 'sets', rid: r.id, wid: o.w.id, uid: o.it.uid, to: o.it.sets + 1, lbl: `${o.w.nome}: ${exName(o.it.ex)} com ${o.it.sets + 1} séries`}}); return; }
    const host = rpHostWorkout(x.m); if (!host) return; let ex = null; try { ex = typeof obAddFor === 'function' ? obAddFor(x.m, host.w.items, new Set()) : null; } catch (e) { ex = null; }
    if (!ex || used.has(ex)) return; used.add(ex);
    adds.push({kind: 'add', m: x.m, name: exName(ex), why: `${ML(x.m)} está com ${fmtN(Math.round(x.wk * 10) / 10)} séries por semana e nenhum exercício direto no plano`, where: `no ${esc(host.w.nome)}`, ch: {t: 'add', rid: host.rid, wid: host.w.id, ex, lbl: `${host.w.nome}: incluir ${exName(ex)} (3 séries)`}}); });
  /* ações: as 3 mudanças que mais fazem diferença */
  const acts = [];
  const half = partial.filter(c => c.doneEx / c.planEx < .8)[0] || (monthly && skipMonth.length ? (() => { const o = skipMonth[0]; const c = R.cov.find(z => z.w.id === o.w.id); return c ? {...c, miss: skipMonth.filter(z => z.w.id === o.w.id).map(z => z.it)} : null; })() : null);
  if (half && half.miss.length){ const names = half.miss.slice(0, 2).map(it => exName(it.ex));
    acts.push({pri: 96, t: `Faça o ${esc(half.w.nome)} inteiro, começando por ${names[0]}`, d: `Coloque ${listJoin(names)} no começo do treino. ${half.miss.length > 1 ? 'São os exercícios que mais ficam de fora.' : 'É o exercício que mais fica de fora.'}`, chs: [{t: 'front', rid: half.s.routine || (r && r.id), wid: half.w.id, uids: half.miss.slice(0, 3).map(it => it.uid), lbl: `${half.w.nome}: ${listJoin(half.miss.slice(0, 3).map(it => exName(it.ex)))} no começo`}]}); }
  const loads = stalls.filter(o => o.tag === 'load' && o.ch);
  if (loads.length) acts.push({pri: 92, t: loads.length === 1 ? `Ajuste a carga do ${exName(loads[0].ex)}` : `Ajuste as cargas de ${loads.length} exercícios`, d: `${listJoin(loads.map(o => `${exName(o.ex)} para ${fmtN(o.ch.kg)} kg`))}. ${loads.every(o => o.ch.kg > ((rpHist()[o.ex] || []).slice(-1)[0] || {}).kg) ? `Você já passou da faixa${loads.length === 2 ? ' nos dois' : loads.length > 2 ? ' em todos' : ''}.` : 'Assim as séries voltam para a faixa do plano.'}`, chs: loads.map(o => o.ch)});
  stalls.filter(o => o.tag === 'order' && o.ch).slice(0, 1).forEach(o => acts.push({pri: 80, t: `Mude a ordem no ${o.ch.lbl.split(':')[0]}`, d: `${exName(o.ex)} antes de ${o.ch.lbl.split(' antes de ')[1]}, enquanto o músculo ainda está descansado.`, chs: [o.ch]}));
  if (adds.length) acts.push({pri: 78, t: adds[0].kind === 'add' ? `Inclua ${adds[0].name} ${adds[0].where}` : `Some ${adds[0].name.slice(1)} ${adds[0].where}`, d: `${adds[0].why}.${adds[1] ? ` Vale também ${adds[1].kind === 'add' ? `incluir ${adds[1].name} ${adds[1].where}` : `somar ${adds[1].name.slice(1)} ${adds[1].where}`}.` : ''}`, chs: adds.slice(0, 2).map(a => a.ch)});
  stalls.filter(o => o.tag === 'swap' && o.ch).slice(0, 1).forEach(o => acts.push({pri: 70, t: `Troque ${exName(o.ex)} por um tempo`, d: o.todo[0].toUpperCase() + o.todo.slice(1), chs: [o.ch]}));
  if (R.days / R.expected < .75) acts.push({pri: 86, t: monthly ? 'Volte a bater a meta semanal' : `Garanta os ${R.g} treinos da semana`, d: 'Se a rotina apertou, ajuste a meta semanal para o que cabe. Uma meta cumprida vale mais que uma grande pela metade.', chs: []});
  /* semana mais leve: muitas semanas seguidas de treino forte ou força caindo em vários */
  let wkRun = 0; if (G){ const ws = G.weeks.filter(w => w.wk <= ed.en); for (let i = ws.length - 1; i >= 0 && (ws[i].met || ws[i].days >= 3); i--) wkRun++; }
  const deload = (R.prog.length >= 3 && dn.length / R.prog.length >= .35) || (monthly && wkRun >= 6);
  if (deload) acts.push({pri: monthly ? 84 : 88, t: monthly ? `Semana mais leve na 3ª semana de ${MESL[(ed.mo + 1) % 12].toLowerCase()}` : 'Faça uma semana mais leve', d: monthly ? `Depois de ${wkRun} semanas seguidas de treino, uma semana com metade das séries e a mesma carga ajuda a continuar progredindo.` : `${dn.length} de ${R.prog.length} exercícios renderam menos. Metade das séries, mesma carga, por uma semana, costuma devolver a força.`, chs: []});
  const actions = acts.sort((a, b) => b.pri - a.pri).slice(0, monthly ? 4 : 3);
  /* veredito */
  const area = (() => { const L = up.map(x => RP_FAM[getEx(x.ex).m]); const legs = L.filter(f => f === 'leg').length; return up.length >= 3 ? (legs / up.length >= .6 ? 'Pernas em alta' : legs / up.length <= .3 ? 'Superior em alta' : 'Força em alta') : ''; })();
  const prs = R.L.reduce((a, s) => a + ((G && G.per[s.id]) ? G.per[s.id].prs : 0), 0);
  let v1 = area ? `${area}${prs >= 2 ? `, com ${prs} recordes` : ''}.` : R.days >= R.expected ? 'Todos os treinos da meta feitos.' : up.length ? `${up.length} ${up.length === 1 ? 'exercício evoluiu' : 'exercícios evoluíram'}.` : 'Período de manutenção.';
  const low = comps.filter(c => c.v < 65).sort((a, b) => a.v - b.v)[0];
  const v2 = !low ? (R.score >= 85 ? 'Nada importante ficou para trás.' : 'Sem pontos fracos graves, só ajustes finos.') : low.k === 'freq' ? `${R.days < R.expected ? `Faltaram ${Math.round(R.expected - R.days)} treinos para a meta` : 'A frequência caiu'} e isso pesou na nota.` : low.k === 'plan' ? `${worst ? (worst.doneEx / worst.planEx < .8 ? `O ${esc(worst.s.wname)} ficou pela metade` : 'Parte do plano ficou de fora') : 'Parte do plano ficou de fora'} e puxou a nota para baixo.` : low.k === 'vol' ? `${listJoin(R.musc.filter(x => x.wk < R.lo - 1).sort((a, b) => a.wk - b.wk).slice(0, 2).map(x => ML(x.m)))} com pouco volume puxaram a nota para baixo.` : low.k === 'bal' ? `${balTxt.replace(/\.$/, '')}, e isso puxou a nota para baixo.` : `${fl.length + dn.length} exercícios sem evoluir seguraram a nota.`;
  const verdict = `${v1} ${v2}`;
  const hi = [prs ? `${prs} ${prs === 1 ? 'recorde' : 'recordes'}` : '', G && G.seq >= 2 ? `${G.seq} semanas seguidas` : '', `${R.L.length} treinos`].filter(Boolean);
  /* mensal: força nos principais e leitura do mês */
  let lifts = [], read = [];
  if (monthly){ const H = rpHist(); const exs = {}; R.L.forEach(s => (s.items || []).forEach(e => { if (workSets(e).length) exs[e.ex] = (exs[e.ex] || 0) + 1; }));
    const isComp = ex => ['barra', 'smith', 'halter'].includes(getEx(ex).e) || /agach|supino|terra|remada|desenv|leg-press|stiff|puxada|barra-fixa/.test(ex);
    lifts = Object.keys(exs).filter(ex => exs[ex] >= 3).sort((a, b) => (isComp(b) - isComp(a)) || exs[b] - exs[a]).slice(0, 4).map(ex => { const h = (H[ex] || []).filter(x => x.date >= ed.st && x.date <= ed.en && x.e1); if (h.length < 2) return null; const a = h[0], b = h[h.length - 1]; return {ex, pts: h.map(x => x.e1), from: kgSet(a), to: kgSet(b), ch: (b.e1 - a.e1) / a.e1 * 100}; }).filter(Boolean).slice(0, 3);
    const D = done(); const firstD = D.length ? D[D.length - 1].date : ed.st; const months = (new Date(ed.en) - new Date(firstD)) / 864e5 / 30.4; const ur = R.prog.length ? up.length / R.prog.length : 0;
    if (months <= 3 && ur >= .5) read.push(['Fase de ganhos rápidos.', 'Nos primeiros meses a força sobe mais pelo aprendizado dos movimentos do que por músculo novo. Aproveite enquanto dura, mas espere o ritmo cair em 6 a 8 semanas.']);
    else if (months > 6 && ur < .3) read.push(['Ganhos mais lentos.', 'Depois de alguns meses, a progressão pede ajustes finos: faixas de repetição diferentes, variações de exercício e semanas mais leves de vez em quando.']);
    else if (R.prog.length) read.push([ur >= .5 ? 'Progressão em dia.' : 'Progressão travando.', `${up.length} de ${R.prog.length} exercícios subiram no mês.${ur < .5 ? ' Os ajustes de carga abaixo destravam boa parte deles.' : ''}`]);
    if (skipMonth.length >= 2){ const ms = [...new Set(skipMonth.map(o => ML(getEx(o.it.ex).m).toLowerCase()))].slice(0, 3); read.push(['O que fica de fora.', `O plano no papel é equilibrado, mas quando o tempo aperta o que sai é quase sempre o mesmo: ${listJoin(ms)}.`]); }
    if (G){ const wsM = G.weeks.filter(w => !w.cur && w.wk >= isoDate(weekStartOf(new Date(ed.st + 'T12:00'))) && w.wk <= ed.en); if (wsM.length){ const met = wsM.filter(w => w.met || w.st === 'met').length; read.push(['Constância.', `Meta semanal batida em ${met} de ${wsM.length} semanas.${met === wsM.length ? ' Esse é o fator que mais pesa no longo prazo.' : ''}`]); } }
    const bw = (ST.bw || []).filter(x => x.kg != null).sort((a, b) => a.date.localeCompare(b.date)); const lb = bw[bw.length - 1];
    if (!lb || lb.date < isoDate(addDays(new Date(ed.en + 'T12:00'), -14))) read.push(['Registre o peso.', `${goal === 'hip' ? 'Seu objetivo é ganhar massa' : goal === 'def' ? 'Seu objetivo é perder gordura' : 'Para acompanhar o corpo'}${lb ? ` e o último registro de peso é de ${fmtD(lb.date)}` : ' e ainda não há registro de peso'}. Pese-se uma vez por semana para o app medir se você está ${goal === 'def' ? 'perdendo no ritmo certo' : 'comendo o bastante'}.`]);
    const mins = R.L.map(sessMins).filter(m => m != null && m >= 10 && m <= 240); const avg = mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : 0;
    if (avg > 95) read.push(['Treinos longos.', `Média de ${Math.round(avg)} minutos. Passando de 90, a qualidade das últimas séries cai.`]);
  }
  /* v4.42.1: mensal mais completo */
  let mm = null, weeks = [], musP = [], reps = null;
  if (monthly){
    const agg = L => { let vol = 0; L.forEach(s => (s.items || []).forEach(e => workSets(e).forEach(z => { vol += (+z.kg || 0) * (+z.reps || 0); }))); const mins = L.map(sessMins).filter(m => m != null && m >= 10 && m <= 240);
      return {n: L.length, sets: setsOf(L), vol, avg: mins.length ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : null, prs: L.reduce((a, s) => a + ((G && G.per[s.id]) ? G.per[s.id].prs : 0), 0)}; };
    const cur = agg(R.L), prv = PR.L && PR.L.length ? agg(PR.L) : null;
    const wkIn = (a, b) => G ? G.weeks.filter(w => !w.cur && w.wk >= isoDate(weekStartOf(new Date(a + 'T12:00'))) && w.wk <= b) : [];
    const wM = wkIn(ed.st, ed.en), wP = wkIn(pe.st, pe.en);
    mm = [['Treinos', cur.n, prv && prv.n, ''], ['Séries', cur.sets, prv && prv.sets, ''], ['Volume', Math.round(cur.vol / 100) / 10, prv && Math.round(prv.vol / 100) / 10, ' t'], ['Recordes', cur.prs, prv && prv.prs, ''], ['Duração média', cur.avg, prv && prv.avg, ' min'], ['Semanas com meta', wM.filter(w => w.met).length + '/' + wM.length, wP.length ? wP.filter(w => w.met).length + '/' + wP.length : null, '']];
    /* semana a semana */
    weeks = wM.map(w => { const e = rpEd('w' + w.wk); const sc = e ? rpCalc(e).score : null; const en = isoDate(addDays(new Date(w.wk + 'T12:00'), 6)); const L = done().filter(x => x.date >= w.wk && x.date <= en);
      return {wk: w.wk, en, days: w.days, goal: w.goal, met: w.met, sets: setsOf(L), score: sc, id: e ? e.id : null}; });
    /* progresso por grupo muscular */
    const g = {}; R.prog.forEach(x => { const m = getEx(x.ex).m; const o = g[m] = g[m] || {m, up: 0, fl: 0, dn: 0, sum: 0, n: 0}; o[x.st === 'up' ? 'up' : x.st === 'down' ? 'dn' : 'fl']++; o.sum += x.ch; o.n++; });
    musP = Object.values(g).filter(o => o.n >= 1).sort((a, b) => b.up / b.n - a.up / a.n || b.sum / b.n - a.sum / a.n);
    /* faixa de repetições do plano */
    let ab = 0, be = 0, ins = 0; R.L.forEach(s0 => { const w = s0.routine ? findWorkout(s0.routine, s0.workout) : null; (s0.items || []).forEach(e => { const p = w ? w.items.find(x => x.uid === e.uid) : null; if (!p || !p.rmax) return; workSets(e).forEach(z => { const r = +z.reps || 0; if (!r) return; if (r > p.rmax) ab++; else if (r < p.rmin) be++; else ins++; }); }); });
    const tot = ab + be + ins; if (tot >= 20) reps = {ab: ab / tot, be: be / tot, ins: ins / tot, tot};
    /* treinos incompletos ao longo do mês */
    const byW = {}; R.cov.forEach(c => { const o = byW[c.w.id] = byW[c.w.id] || {w: c.w, n: 0, sum: 0}; o.n++; o.sum += c.doneEx; });
    Object.values(byW).filter(o => o.n >= 2 && o.sum / o.n / o.w.items.length < .85).sort((a, b) => a.sum / a.n / a.w.items.length - b.sum / b.n / b.w.items.length).slice(0, 2).forEach(o =>
      missed.splice(1, 0, {lv: 'x', t: `${esc(o.w.nome)} incompleto.`, d: `Em média ${fmtN(Math.round(o.sum / o.n * 10) / 10)} de ${o.w.items.length} exercícios, nas ${o.n} vezes do mês.`}));
    const below = wM.filter(w => !w.met); if (below.length && wM.length) missed.push({lv: 'w', t: `${below.length} ${below.length === 1 ? 'semana' : 'semanas'} abaixo da meta`, d: `(${below.map(w => fmtD(w.wk)).join(', ')}).`});
    /* leitura do mês: mais conclusões */
    if (musP.length >= 3){ const best = musP[0], worst = musP[musP.length - 1];
      if (best.up / best.n >= .6 && worst.up / worst.n <= .34 && best.m !== worst.m) read.splice(1, 0, ['Evolução desigual.', `${ML(best.m)} foi o grupo que mais evoluiu (${best.up} de ${best.n} exercícios subiram). ${ML(worst.m)} ficou para trás (${worst.up} de ${worst.n}). ${(R.musc.find(x => x.m === worst.m) || {}).wk < R.lo ? `Com só ${fmtN(Math.round(R.musc.find(x => x.m === worst.m).wk * 10) / 10)} séries por semana, falta estímulo.` : 'O volume está bom; o ajuste é de carga e ordem dos exercícios.'}`]); }
    if (reps){ if (reps.ab >= .3) read.push(['Cargas leves no geral.', `${Math.round(reps.ab * 100)}% das séries passaram do teto da faixa de repetições do plano. Sempre que bater o teto em todas as séries, suba a carga na próxima.`]);
      else if (reps.be >= .25) read.push(['Cargas pesadas no geral.', `${Math.round(reps.be * 100)}% das séries ficaram abaixo do mínimo da faixa. Para hipertrofia, séries completas dentro da faixa rendem mais que carga alta com poucas repetições.`]);
      else if (reps.ins >= .7) read.push(['Faixas bem respeitadas.', `${Math.round(reps.ins * 100)}% das séries ficaram dentro da faixa de repetições do plano.`]); }
    if (weeks.length >= 3){ const h1 = weeks.slice(0, Math.floor(weeks.length / 2)), h2 = weeks.slice(Math.floor(weeks.length / 2)); const a1 = h1.reduce((a, w) => a + w.sets, 0) / h1.length, a2 = h2.reduce((a, w) => a + w.sets, 0) / h2.length;
      if (a1 > 0 && a2 < a1 * .8) read.push(['Volume caindo no fim do mês.', `De ${Math.round(a1)} para ${Math.round(a2)} séries por semana na segunda metade. Se foi cansaço, uma semana mais leve resolve; se foi falta de tempo, um treino mais curto e completo vale mais que um longo pela metade.`]);
      else if (a1 > 0 && a2 > a1 * 1.2) read.push(['Volume subindo.', `De ${Math.round(a1)} para ${Math.round(a2)} séries por semana na segunda metade do mês.`]); }
    const ds = [...new Set(R.L.map(x => x.date))].sort(); const prevD = done().find(x => x.date < ed.st); if (prevD) ds.unshift(prevD.date);
    let gap = 0, gA = null; for (let i = 1; i < ds.length; i++){ const d = Math.round((new Date(ds[i]) - new Date(ds[i - 1])) / 864e5); if (d > gap){ gap = d; gA = [ds[i - 1], ds[i]]; } }
    if (gap >= 5) read.push(['Pausa longa.', `${gap} dias sem treinar, de ${fmtD(gA[0])} a ${fmtD(gA[1])}. Depois de 5 dias parado, a primeira sessão costuma render menos; vale começar com a carga um pouco abaixo.`]);
    const wd = [0, 0, 0, 0, 0, 0, 0]; R.L.forEach(x => wd[new Date(x.date + 'T12:00').getDay()]++); const never = [1, 2, 3, 4, 5].filter(i => !wd[i]);
    if (R.L.length >= 8 && never.length && never.length <= 2) read.push(['Dias da semana.', `Você não treinou nenhuma ${listJoin(never.map(i => DIAS[i]))} no mês. Se esse dia é sempre corrido, distribua os treinos nos outros para não perder a meta.`]);
    const heavyN = R.L.filter(x => x.feel === '1').length; if (heavyN >= 3) read.push(['Treinos pesados.', `${heavyN} treinos marcados como pesados. Junto com força parada, é sinal de cansaço acumulado: sono e comida primeiro, semana leve se continuar.`]);
    const bwM = (ST.bw || []).filter(x => x.kg != null && x.date >= isoDate(addDays(new Date(ed.st + 'T12:00'), -7)) && x.date <= ed.en).sort((a, b) => a.date.localeCompare(b.date));
    if (bwM.length >= 2){ const a = bwM[0], b = bwM[bwM.length - 1]; const wks = Math.max(1, (new Date(b.date) - new Date(a.date)) / 864e5 / 7); const rate = (b.kg - a.kg) / a.kg * 100 / wks;
      const ok = goal === 'def' ? rate <= -.4 && rate >= -1.1 : goal === 'hip' ? rate >= .15 && rate <= .6 : Math.abs(rate) < .3;
      read.push([ok ? 'Peso no ritmo.' : 'Peso fora do ritmo.', `${fmtN(a.kg)} kg para ${fmtN(b.kg)} kg (${rate > 0 ? '+' : ''}${fmtN(Math.round(rate * 100) / 100)}% por semana). ${goal === 'def' ? 'O alvo na definição é perder de 0,5% a 1% por semana.' : goal === 'hip' ? 'O alvo no ganho de massa é subir de 0,25% a 0,5% por semana.' : ''}${!ok && goal === 'hip' && rate < .15 ? ' Coma um pouco mais: cerca de 200 kcal por dia.' : !ok && goal === 'def' && rate > -.4 ? ' Ajuste a dieta em cerca de 200 kcal por dia.' : !ok && goal === 'def' && rate < -1.1 ? ' Está rápido demais: risco de perder músculo.' : ''}`]); }
  }
  const out = {ed, R, PR, delta: PR.score != null ? R.score - PR.score : null, verdict, hi, comps, ups, stalls, missed, att, adds, actions, lifts, read, prs, mm, weeks, musP, reps};
  C.b[ed.id] = out; return out;
}

/* ---------- telas ---------- */
const rpCol = v => v >= 80 ? 'var(--good)' : v >= 60 ? 'var(--ember)' : 'var(--warn)';
function rpGauge(score, col, size, anim){ return `<svg class="rp2-g${anim ? ' rev' : ''}" viewBox="0 0 120 120" style="width:${size}px;height:${size}px" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="var(--s2)" stroke-width="10"/><circle class="rp2-gv" cx="60" cy="60" r="50" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round" pathLength="100" stroke-dasharray="${score} 100" transform="rotate(-90 60 60)"/><text x="60" y="68" text-anchor="middle" class="rp2-gn">${score}</text><text x="60" y="86" text-anchor="middle" class="rp2-gs">DE 100</text></svg>`; }
const rpArrow = (d, cls) => `<span class="rp2-ar ${cls}">${svg(d)}</span>`;
const RP_UP = 'M5 15l7-7 7 7', RP_DN = 'M5 9l7 7 7-7', RP_FL = 'M5 12h14';
function rpMusBar(x, R){ const mx = R.hi; const w = Math.max(2, Math.min(100, x.wk / mx * 100)); const cls = x.wk >= R.lo ? 'ok' : x.wk >= R.lo - 3 ? 'mid' : 'low';
  return `<div class="rp2-mb"><div class="row between"><span>${MUSC[x.m] || x.m}</span><b class="num ${cls}">${fmtN(Math.round(x.wk * 10) / 10)} ${Math.round(x.wk * 10) / 10 === 1 ? 'série' : 'séries'}</b></div><div class="rp2-mbt"><i class="rng" style="left:${R.lo / mx * 100}%"></i><i class="v ${cls}" style="width:${w}%"></i></div>${x.note ? `<small>${x.note}</small>` : ''}</div>`; }
function rpSpark(pts){ const mx = Math.max(...pts), mn = Math.min(...pts); const xy = pts.map((p, i) => [i * 300 / Math.max(1, pts.length - 1), 52 - (p - mn) / ((mx - mn) || 1) * 44]); const d = 'M' + xy.map(p => p[0].toFixed(0) + ' ' + p[1].toFixed(0)).join(' L');
  return `<svg class="rp2-sp" viewBox="0 0 300 56" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${d} L300 56 L0 56 Z"/><path class="l" d="${d}"/></svg>`; }
PAGES.report = {title: p => { const ed = p.id ? rpEd(p.id) : rpLatest('w'); return ed && ed.k === 'm' ? 'Relatório do mês' : 'Relatório da semana'; }, view: p => {
  const ed = (p.id && rpEd(p.id)) || rpLatest('w') || rpLatest('m');
  if (!ed) return `<section class="empty" style="margin-top:24px"><b>Seu primeiro relatório ainda vai chegar</b>O relatório da semana sai todo domingo às 8h, com pelo menos 2 treinos anotados na semana anterior.</section>`;
  const S = rpSt(); const fresh = !rpSeenV(S, ed) || UI.rpReveal === ed.id;
  if (!rpSeenV(S, ed)){ S.seen[ed.id] = today(); rpPrune(S); UI.rpReveal = ed.id; saveState(); setTimeout(() => { if (UI.rpReveal === ed.id) UI.rpReveal = null; }, 3000); }
  const B = rpBuild(ed); const R = B.R; const monthly = ed.k === 'm';
  if (R.score == null) return `<section class="empty" style="margin-top:24px"><b>Poucos treinos neste período</b>O relatório precisa de pelo menos 2 treinos com séries anotadas.</section>`;
  const latest = rpLatest(ed.k) === ed; const [band, col] = RP_BAND(R.score);
  let h = `<section class="rp2-top"><span class="eyebrow">${monthly ? 'Relatório do mês' : 'Relatório da semana'}</span><span class="num muted">${monthly ? MESL[ed.mo].toLowerCase() + ' ' + ed.st.slice(0, 4) : `${fmtD(ed.st)} a ${fmtD(ed.en)}`}</span></section>`;
  if (!latest) h += `<section class="rp2-past">${svg('M12 7v5l3 2M21 12a9 9 0 1 1-9-9')}<span><b>Período passado.</b> Este relatório é de ${monthly ? MESL[ed.mo].toLowerCase() : `${fmtD(ed.st)} a ${fmtD(ed.en)}`}, e as recomendações eram para ${monthly ? 'o mês seguinte' : 'a semana seguinte'}. <button class="link" data-act="rp-open" data-id="${rpLatest(ed.k).id}">Ver o mais recente</button></span></section>`;
  h += `<section class="card rp2-hero" style="--bc:${col}"><div class="rp2-hrow">${rpGauge(R.score, col, 124, fresh)}<div class="grow"><b class="rp2-band" style="color:${col}">${band}</b>${B.delta != null ? `<span class="rp2-dl ${B.delta > 0 ? 'up' : B.delta < 0 ? 'dn' : ''}">${B.delta ? `${B.delta > 0 ? '+' : '−'}${Math.abs(B.delta)} vs. ${monthly ? 'mês' : 'semana'} anterior` : `Igual ${monthly ? 'ao mês' : 'à semana'} anterior`}</span>` : `<span class="rp2-dl">${monthly ? 'Seu primeiro mês completo' : 'Sua primeira semana avaliada'}</span>`}<p>${B.verdict}</p></div></div>
    ${monthly ? `<div class="rp2-kpis">${[[R.L.length, 'treinos'], [R.L.reduce((a, s) => a + (s.items || []).reduce((b, e) => b + workSets(e).length, 0), 0), 'séries'], [B.prs, B.prs === 1 ? 'recorde' : 'recordes']].map(([a, b]) => `<div><b class="num">${a}</b><span>${b}</span></div>`).join('')}</div>` : `<div class="rp2-chips">${B.hi.map(t => `<span>${t}</span>`).join('')}</div>`}</section>`;
  h += `<section class="card"><div class="eyebrow">O que entra na nota</div><div class="rp2-comps">${B.comps.map(c => { const d = c.pv != null ? c.v - c.pv : null; return `<div class="rp2-c"><div class="row between"><b>${RP_PN[c.k]}</b><span class="num">${d != null ? `<em class="${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d > 0 ? '+' : d < 0 ? '−' : ''}${d ? Math.abs(d) : '='}</em>` : ''}${c.v}</span></div><div class="rp2-cb"><i style="width:${c.v}%;background:${rpCol(c.v)}"></i></div><small>${c.note}</small></div>`; }).join('')}</div></section>`;
  if (monthly && B.mm) h += `<section class="card"><div class="eyebrow">Mês contra mês</div><p class="rp2-lead">${MESL[ed.mo]} comparado com ${MESL[(ed.mo + 11) % 12].toLowerCase()}.</p><div class="rp2-mm">${B.mm.map(([l, v, pv, u]) => { const n = typeof v === 'number' && typeof pv === 'number' ? v - pv : null;
      return `<div><span>${l}</span><b class="num">${v == null ? '—' : (typeof v === 'number' ? fmtN(v) : v) + (v != null ? u : '')}</b>${n != null && pv ? `<em class="${n > 0 ? 'up' : n < 0 ? 'dn' : ''}">${n > 0 ? '+' : n < 0 ? '−' : ''}${n ? fmtN(Math.abs(Math.round(n * 10) / 10)) + u : 'igual'}</em>` : pv != null && typeof v !== 'number' ? `<em>antes ${pv}</em>` : '<em>sem referência</em>'}</div>`; }).join('')}</div></section>`;
  if (monthly && B.weeks.length) { const bw = B.weeks.filter(w => w.score != null).sort((a, b) => b.score - a.score)[0];
    h += `<section class="card"><div class="eyebrow">Semana a semana</div><div class="rp2-wk">${B.weeks.map(w => `<${w.id ? `button data-act="rp-open" data-id="${w.id}"` : 'div'} class="rp2-wr"><span class="num">${fmtD(w.wk)}</span><span class="rp2-wd">${Array.from({length: Math.max(w.goal, w.days)}, (_, i) => `<i class="${i < w.days ? 'on' : ''}"></i>`).join('')}</span><span class="num muted">${w.sets} séries</span><b class="num" style="color:${w.score != null ? RP_BAND(w.score)[1] : 'var(--faint)'}">${w.score != null ? w.score : '—'}</b></${w.id ? 'button' : 'div'}>`).join('')}</div>${bw ? `<p class="rp2-lead" style="margin-top:10px">Melhor semana: ${fmtD(bw.wk)}, com nota ${bw.score}. Toque numa semana para abrir o relatório dela.</p>` : ''}</section>`; }
  if (B.ups.length) h += `<section class="card"><div class="eyebrow">O que progrediu</div><p class="rp2-lead">Força estimada contra a sua melhor marca anterior.</p>${B.ups.map(u => `<div class="rp2-row">${rpArrow(RP_UP, 'g')}<div class="grow"><div class="row between"><b>${esc(exName(u.ex))}</b><span class="num g">${pctTxt(u.ch)}</span></div><span class="rp2-set num">${u.from} → ${u.to}</span>${u.why ? `<small>${u.why}</small>` : ''}</div></div>`).join('')}</section>`;
  if (monthly && B.lifts.length) h += `<section class="card"><div class="eyebrow">Força nos principais</div>${B.lifts.map(l => `<div class="rp2-lift"><div class="row between"><b>${esc(exName(l.ex))}</b><span class="num ${l.ch >= 0 ? 'g' : 'r'}">${pctTxt(l.ch)}</span></div><span class="rp2-set num">${l.from} → ${l.to}</span>${rpSpark(l.pts)}</div>`).join('')}</section>`;
  if (monthly && B.musP.length >= 2) h += `<section class="card"><div class="eyebrow">Progresso por grupo muscular</div><p class="rp2-lead">Exercícios que subiram, empataram e caíram em cada grupo.</p>${B.musP.map(o => `<div class="rp2-mp"><div class="row between"><span>${MUSC[o.m] || o.m}</span><span class="num muted">${o.up} de ${o.n} ${o.n === 1 ? 'subiu' : 'subiram'}</span></div><div class="rp2-mpb">${o.up ? `<i class="g" style="flex:${o.up}"></i>` : ''}${o.fl ? `<i class="f" style="flex:${o.fl}"></i>` : ''}${o.dn ? `<i class="r" style="flex:${o.dn}"></i>` : ''}</div></div>`).join('')}</section>`;
  if (B.stalls.length) h += `<section class="card"><div class="eyebrow">O que não progrediu</div>${B.stalls.map(o => `<div class="rp2-st"><div class="rp2-row">${rpArrow(o.st === 'down' ? RP_DN : RP_FL, o.st === 'down' ? 'r' : 'y')}<div class="grow"><b>${esc(exName(o.ex))}</b><span class="rp2-set num">${o.info}</span></div></div><p class="rp2-why"><b>Provável causa:</b> ${o.cause}</p><p class="rp2-do"><b>${latest ? 'Faça' : 'Recomendação'}:</b> ${o.todo}</p></div>`).join('')}</section>`;
  if (B.missed.length) h += `<section class="card"><div class="eyebrow">O que faltou</div><div class="rp2-miss">${B.missed.map(x => `<div>${x.lv === 'x' ? `<span class="rp2-mx">${I.x}</span>` : '<span class="rp2-mw">!</span>'}<p><b>${x.t}</b> ${x.d}</p></div>`).join('')}</div></section>`;
  if (monthly && B.reps) h += `<section class="card"><div class="eyebrow">Faixa de repetições</div><p class="rp2-lead">${B.reps.tot} séries comparadas com a faixa que o plano pede para cada exercício.</p><div class="rp2-rb"><i class="b" style="flex:${B.reps.be}"></i><i class="g" style="flex:${B.reps.ins}"></i><i class="a" style="flex:${B.reps.ab}"></i></div><div class="rp2-rl"><span><i class="b"></i>Abaixo ${Math.round(B.reps.be * 100)}%</span><span><i class="g"></i>Na faixa ${Math.round(B.reps.ins * 100)}%</span><span><i class="a"></i>Acima ${Math.round(B.reps.ab * 100)}%</span></div></section>`;
  const attL = B.att.filter(x => !['antebraco', 'adutores'].includes(x.m));
  if (attL.length) h += `<section class="card"><div class="eyebrow">${monthly ? 'Séries por semana, média do mês' : 'Precisa de mais atenção'}</div><p class="rp2-lead">Séries por semana. A faixa marcada é o recomendado para o seu objetivo (${R.lo} a ${R.hi}).</p>${attL.map(x => rpMusBar(x, R)).join('')}</section>`;
  if (B.adds.length) h += `<section class="card"><div class="eyebrow">O que pode entrar</div><p class="rp2-lead">Escolhidos entre os equipamentos que você já usa.</p>${B.adds.map(a => `<div class="rp2-row"><span class="rp2-add">${I.plus}</span><div class="grow"><b>${esc(a.name)}</b><small>${a.why}</small></div><span class="rp2-where">${a.where}</span></div>`).join('')}</section>`;
  if (monthly && B.read.length) h += `<section class="card"><div class="eyebrow">Leitura do mês</div><div class="rp2-read">${B.read.map(([t, d]) => `<p><b>${t}</b> ${d}</p>`).join('')}</div></section>`;
  if (B.actions.length){ const chs = B.actions.flatMap(a => a.chs); const ap = S.applied[ed.id];
    h += `<section class="rp2-plan"><div class="eyebrow">${latest ? (monthly ? `Plano para ${MESL[(ed.mo + 1) % 12].toLowerCase()}` : 'Para a próxima semana') : 'O que foi recomendado'}</div><b class="rp2-pt">${B.actions.length === 1 ? 'A mudança que mais faz diferença' : `${B.actions.length} mudanças que mais fazem diferença`}</b>
      ${B.actions.map((a, i) => `<div class="rp2-act"><span class="rp2-n num">${i + 1}</span><div><b>${a.t}</b><p>${a.d}</p></div></div>`).join('')}
      ${latest && chs.length ? (ap ? `<div class="rp2-done">${I.check}Aplicado no seu plano em ${fmtD(ap)}</div>` : `<button class="btn primary block" data-act="rp-apply" data-id="${ed.id}">Aplicar no meu plano</button><p class="rp2-note">Você revisa cada mudança antes de salvar</p>`) : ''}</section>`; }
  h += `<section class="card rp-how"><button class="row between" data-act="rp-how" aria-expanded="${!!UI.rpHow}" style="width:100%;background:none;border:0;padding:0;color:inherit;font:inherit"><span class="eyebrow">Como a nota é calculada</span>${UI.rpHow ? I.up : I.down}</button>${UI.rpHow ? `<div class="rp-howt"><p>A nota junta cinco partes, com pesos que dependem do seu objetivo (${({hip: 'hipertrofia', forca: 'força', def: 'definição', cond: 'condicionamento'})[R.goal]}): ${Object.keys(RP_PN).map(k => `${RP_PN[k].toLowerCase()} ${Math.round(RP_W[R.goal][k] * 100)}%`).join(', ')}. Faixas: 85 ou mais é excelente, 70 a 84 ótimo, 55 a 69 bom, abaixo disso pode melhorar.</p><p><b>Frequência:</b> dias de treino contra a sua meta semanal.</p><p><b>Progressão:</b> melhor série de cada exercício, pela força estimada (fórmula de Epley) ou pelas repetições, contra as 3 sessões anteriores ao período. Exercícios compostos pesam mais.</p><p><b>Volume:</b> séries por semana de cada músculo do seu plano contra a faixa do objetivo. Mais séries por semana, até uns 20, se associam a mais ganho de massa (Schoenfeld, Ogborn e Krieger, 2017). Série indireta conta meia.</p><p><b>Equilíbrio:</b> cada músculo treinado 2 vezes ou mais por semana (Schoenfeld e colegas, 2016 e 2019), sem pausas longas, e os grupos em proporção: empurrar e puxar, pernas e tronco.</p><p><b>Plano cumprido:</b> séries que o plano pedia e foram feitas, e séries dentro da faixa de repetições do plano. O app não vê o movimento; mede o que foi anotado.</p><p><b>Peso:</b> na definição, o alvo é perder 0,5% a 1% por semana (Helms e colegas, 2014); no ganho de massa, subir 0,25% a 0,5% (Iraki e colegas, 2019).</p></div>` : ''}</section>`;
  if (typeof aiCard === 'function' && (Store.mode === 'api' || Store.mode === 'verify')) h += `<section><button class="btn ghost block" data-act="ai-open">${SI.spark}Conversar com sua IA sobre o relatório</button></section>`;
  return h;
}};
A['report-open'] = () => { const u = rpUnseen()[0]; push({type: 'report', id: (u || rpLatest('w') || rpLatest('m') || {}).id}); };
A['rp-open'] = el => push({type: 'report', id: el.dataset.id});
A['rp-how'] = () => { UI.rpHow = !UI.rpHow; render(); };

/* ---------- aplicar no plano: revisão e gravação ---------- */
function rpApplyList(ed){ const B = rpBuild(ed); return (B.actions || []).flatMap(a => a.chs).filter(c => c && c.rid && findWorkout(c.rid, c.wid)); }
A['rp-apply'] = el => { const ed = rpEd(el.dataset.id); if (!ed) return; const L = rpApplyList(ed); UI.sheet = {kind: 'rp-apply', id: ed.id, off: {}};
  if (!L.length){ toast('Nada para mudar no plano agora.'); return; } rpApplySheet(); };
function rpApplySheet(){ const sh = UI.sheet; const ed = rpEd(sh.id); const L = rpApplyList(ed);
  const ic = {load: 'M4 14h3v-4H4zM17 14h3v-4h-3zM7 12h10', move: 'M8 7l4-4 4 4M12 3v18', front: 'M8 7l4-4 4 4M12 3v18', sets: 'M12 5v14M5 12h14', add: 'M12 5v14M5 12h14', swap: 'M7 7h11l-3-3M17 17H6l3 3'};
  openSheet(`${sheetHead('Aplicar no meu plano', 'Revise as mudanças')}<p class="small muted" style="margin:6px 0 0">Desmarque o que não quiser. Tudo pode ser desfeito depois na tela da rotina.</p>
    <div class="rp2-chl">${L.map((c, i) => `<button class="rp2-ch${sh.off[i] ? '' : ' on'}" data-act="rp-ch-tog" data-i="${i}" role="checkbox" aria-checked="${!sh.off[i]}"><span class="hb-box">${sh.off[i] ? '' : I.check}</span><span class="rp2-chi">${svg(ic[c.t] || ic.add)}</span><span class="grow">${esc(c.lbl)}</span></button>`).join('')}</div>
    <button class="btn primary block" style="margin-top:16px" data-act="rp-apply-ok">Salvar no plano</button>`); }
A['rp-ch-tog'] = el => { const sh = UI.sheet; if (!sh || sh.kind !== 'rp-apply') return; sh.off[el.dataset.i] = !sh.off[el.dataset.i]; rpApplySheet(); };
A['rp-apply-ok'] = () => { const sh = UI.sheet; if (!sh || sh.kind !== 'rp-apply') return; const ed = rpEd(sh.id); const L = rpApplyList(ed).filter((c, i) => !sh.off[i]); let n = 0;
  L.forEach(c => { const w = findWorkout(c.rid, c.wid); if (!w) return; const at = uid => w.items.findIndex(it => it.uid === uid);
    if (c.t === 'load'){ const it = w.items.find(x => x.uid === c.uid); if (it){ it.alvo = c.kg; n++; } }
    else if (c.t === 'move'){ const i = at(c.uid), j = at(c.before); if (i > j && j >= 0){ const [it] = w.items.splice(i, 1); w.items.splice(j, 0, it); n++; } }
    else if (c.t === 'front'){ const mv = c.uids.map(u => w.items.find(it => it.uid === u)).filter(Boolean); if (mv.length){ w.items = [...mv, ...w.items.filter(it => !mv.includes(it))]; n++; } }
    else if (c.t === 'sets'){ const it = w.items.find(x => x.uid === c.uid); if (it){ it.sets = c.to; n++; } }
    else if (c.t === 'add'){ if (!w.items.some(it => it.ex === c.ex)){ w.items.push(newItem(c.ex)); n++; } }
    else if (c.t === 'swap'){ const it = w.items.find(x => x.uid === c.uid); if (it){ it.ex = c.ex; delete it.alvo; n++; } } });
  if (n){ rpSt().applied[sh.id] = today(); saveState(); }
  closeSheet(); render(); toast(n ? `${n} ${n === 1 ? 'mudança salva' : 'mudanças salvas'} no seu plano.` : 'Nada mudou.'); };
/* carga do relatório: o próximo treino já começa com ela (se ainda estiver abaixo) */
function rpAlvoSets(x, sets){ if (!x.alvo) return sets; const top = Math.max(0, ...sets.map(z => +z.kg || 0)); if (top && top >= x.alvo) return sets; return sets.map(z => z.t === 'w' ? z : {...z, kg: x.alvo}); }

/* ---------- chegada: aviso no Treinar e arquivo em Treinos > Progresso > Relatórios ---------- */
function rpArrival(){
  if (typeof rpEds !== 'function' || !done().length) return ''; rpInit(); const U = rpUnseen(); if (!U.length) return '';
  const ed = U.find(e => e.k === 'm') || U[0]; const B = rpBuild(ed); if (B.R.score == null) return '';
  const nUp = (B.ups || []).length, fix = (B.stalls || []).length;
  const sub = [nUp ? `${nUp} ${nUp === 1 ? 'exercício evoluiu' : 'exercícios evoluíram'}` : '', fix ? `${fix} ${fix === 1 ? 'pede' : 'pedem'} ajuste` : ''].filter(Boolean).join(', ') || 'Sua nota e o que ajustar';
  return `<section><button class="rp2-mini" data-act="rp-open" data-id="${ed.id}"><span class="rp2-mic">${svg('M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5zM4.5 7l7.5 6 7.5-6')}<i></i></span>
    <span class="grow"><span class="rp2-mk">Novo relatório ${ed.k === 'm' ? 'do mês' : 'da semana'}</span><b>${ed.k === 'm' ? `Como foi ${MESL[ed.mo].toLowerCase()}` : `Sua semana de ${fmtD(ed.st)} a ${fmtD(ed.en)}`}</b><small>${sub}</small></span><span class="rp2-mgo">Abrir</span></button></section>`;
}
function rpArchive(){
  rpInit(); const E = rpEds(); const S = rpSt();
  if (!E.length) return `<section class="empty" style="margin-top:18px"><b>Seu primeiro relatório ainda vai chegar</b>O relatório da semana sai todo domingo às 8h, e o do mês no dia 1º, quando houver pelo menos 2 treinos anotados no período.</section>`;
  const item = ed => { const B = rpCalc(ed); const seen = !!rpSeenV(S, ed); const sc = B.score; const [band, col] = sc != null ? RP_BAND(sc) : ['', 'var(--muted)'];
    return `<button class="rp2-it" data-act="rp-open" data-id="${ed.id}"><span class="rp2-ir">${ring(seen ? sc || 0 : 0, 100, 46, 4, col)}<b class="num">${seen ? sc : '?'}</b></span><span class="grow"><b>${rpName(ed)}</b><small>${seen ? `${B.L.length} treinos · ${rpSeenTxt(ed)}` : `chegou ${DIAS[new Date(ed.iss).getDay()]}, ${fmtD(isoDate(new Date(ed.iss)))}`}</small></span>${seen ? `<span class="rp2-b" style="color:${col}">${band}</span>` : '<span class="rp2-new">Novo</span>'}</button>`; };
  const M = E.filter(e => e.k === 'm'), W = E.filter(e => e.k === 'w');
  const nm = new Date(); const nextM = new Date(nm.getFullYear(), nm.getMonth() + 1, 1); const nextW = addDays(weekStartOf(nm), 7);
  let h = `<section class="rp2-nx">${svg('M12 7v5l3 2M21 12a9 9 0 1 1-9-9')}<span>Próximo semanal: ${DIAS[0]}, ${fmtD(isoDate(nextW))}, às 8h. Próximo mensal: 1º de ${MESL[nextM.getMonth()].toLowerCase()}.</span></section>`;
  if (M.length) h += `<section class="card"><div class="eyebrow">Mensais</div><div class="rp2-list">${M.map(item).join('')}</div></section>`;
  if (W.length) h += `<section class="card"><div class="eyebrow">Semanais</div><div class="rp2-list">${W.slice(0, UI.rpMore ? 200 : 8).map(item).join('')}</div>${W.length > 8 && !UI.rpMore ? `<button class="btn ghost sm" style="margin-top:10px" data-act="rp-more">Ver mais ${W.length - 8}</button>` : ''}</section>`;
  const WS = W.slice(0, 12).filter(e => rpSeenV(S, e) && rpCalc(e).score != null).reverse(); const ws = WS.map(e => rpCalc(e).score);
  if (ws.length >= 3) h += `<section class="card"><div class="eyebrow">Sua nota semana a semana</div>${rpSpark(ws)}<div class="row between tiny muted num" style="margin-top:4px"><span>${fmtD(WS[0].st)}</span><span>${fmtD(WS[WS.length - 1].st)}</span></div></section>`;
  if (Platform.isNative) h += `<section><button class="s-row toggle" data-act="rp-notif" role="switch" aria-checked="${S.notif !== false}"><span class="s-ic">${svg('M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0')}</span><span class="grow"><b>Avisar quando chegar</b><span class="sub">Domingo às 8h e dia 1º às 8h</span></span><span class="sw"></span></button></section>`;
  return h;
}
A['rp-more'] = () => { UI.rpMore = true; render(); };
A['rp-notif'] = () => { const s = rpSt(); s.notif = s.notif === false; saveState(); render(); try { alSync(); } catch (e) {} };
/* notificações no app instalado. v4.46: só avisa quando o relatório vai existir de fato (2 treinos ou mais na semana ou no
   mês); quem parou de treinar não recebe aviso de relatório vazio. Os avisos são de uma vez só e são remarcados a cada
   abertura do app e a cada treino concluído (alSync), então o aviso da semana aparece assim que o segundo treino entra. */
function rpNotifItems(D = done()){
  const s = ST.prefs.rp || {}; if (s.notif === false || !D.length) return [];
  const now = new Date(); const cnt = (a, b) => { let n = 0; for (const x of D) if (x.date >= a && x.date <= b) n++; return n; }; const out = [];
  const ws = weekStartOf(now);
  [[addDays(ws, -7), 8962], [ws, 8960]].forEach(([st, id]) => { const at = addDays(st, 7); at.setHours(RP_ISSUE_H, 0, 0, 0);
    if (at > now && cnt(isoDate(st), isoDate(addDays(st, 6))) >= 2) out.push({id, title: 'Seu relatório da semana chegou', body: 'Veja o que evoluiu, o que travou e o que mudar no próximo treino.', at}); });
  [[now.getMonth() - 1, 8963], [now.getMonth(), 8961]].forEach(([mo, id]) => { const a = new Date(now.getFullYear(), mo, 1, 12), b = new Date(now.getFullYear(), mo + 1, 0, 12); const at = new Date(now.getFullYear(), mo + 1, 1, RP_ISSUE_H);
    if (at > now && cnt(isoDate(a), isoDate(b)) >= 2) out.push({id, title: `Seu relatório de ${MESL[a.getMonth()].toLowerCase()} chegou`, body: 'A nota do mês, a curva de força e o plano para o próximo mês.', at}); });
  return out;
}
