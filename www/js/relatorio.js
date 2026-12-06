// ================= Relatório de progressão (v4.39) =================
/* Semanal (7 dias), quinzenal (14) e mensal (28), sempre comparando com o período anterior de mesmo tamanho.
   A nota (0 a 100) junta 5 partes, com pesos que mudam pelo objetivo do perfil:
   - Frequência: dias treinados contra a meta semanal no período.
   - Progressão: exercícios cuja melhor série (1RM estimado, ou repetições com a mesma carga) subiu
     contra a referência anterior. Na definição, manter a força já conta como bom resultado.
   - Volume: séries por semana de cada músculo do plano (série indireta vale meia) contra a faixa do objetivo
     (hipertrofia 10 a 20; força 6 a 15; definição 8 a 20; condicionamento 6 a 15).
   - Regularidade: cada músculo treinado 2 vezes ou mais na semana e sem intervalos longos.
   - Execução: séries planejadas que foram feitas e séries dentro da faixa de repetições do plano.
   Depois, regras leem o histórico e escrevem as conclusões (o que está bom, o que melhorar, o que atrapalha),
   sempre com os números da própria pessoa. Nada sai de IA: é tudo calculado no aparelho. */
const RP_TYPES = {7: ['Semanal', 'Últimos 7 dias'], 14: ['Quinzenal', 'Últimos 14 dias'], 28: ['Mensal', 'Últimas 4 semanas']};
const RP_GOAL = () => { const g = ST.profile && ST.profile.goal; return g === 'Força' ? 'forca' : g === 'Definição' ? 'def' : g === 'Condicionamento' ? 'cond' : 'hip'; };
const RP_RANGE = {hip: [10, 20], forca: [6, 15], def: [8, 20], cond: [6, 15]};
const RP_W = {hip: {freq: .25, prog: .25, vol: .25, reg: .10, exe: .15}, forca: {freq: .25, prog: .35, vol: .15, reg: .10, exe: .15}, def: {freq: .30, prog: .20, vol: .20, reg: .15, exe: .15}, cond: {freq: .35, prog: .15, vol: .15, reg: .20, exe: .15}};
const RP_BAND = n => n >= 85 ? ['Excelente', 'var(--good)'] : n >= 70 ? ['Ótimo', 'var(--ember)'] : n >= 55 ? ['Bom', '#C77700'] : ['Pode melhorar', 'var(--danger)'];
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
  /* execução */
  let planned = 0, didP = 0, inR = 0, allW = 0; const skipped = {};
  L.forEach(s => { const w = s.routine ? findWorkout(s.routine, s.workout) : null; (s.items || []).forEach(e => { const p = w ? w.items.find(x => x.uid === e.uid) : null; const ws = workSets(e);
    if (p){ planned += p.sets; didP += Math.min(p.sets, ws.length); if (ws.length < p.sets) skipped[e.ex] = (skipped[e.ex] || 0) + (p.sets - ws.length); }
    const rmin = p ? p.rmin : goal === 'forca' ? 3 : 6, rmax = p ? p.rmax : goal === 'cond' ? 30 : 15;
    ws.forEach(x => { if (!x.reps) return; allW++; if (x.reps >= rmin - 2 && x.reps <= rmax + 3) inR++; }); }); });
  const comp = planned ? didP / planned : null; const rng = allW ? inR / allW : null;
  const exeS = comp != null && rng != null ? .6 * comp + .4 * rng : comp != null ? comp : rng;
  /* nota */
  const W = RP_W[goal]; const parts = {freq, prog: progS, vol: volS, reg: regS, exe: exeS};
  let sw = 0, sv = 0; Object.entries(parts).forEach(([k, v]) => { if (v == null) return; sw += W[k]; sv += W[k] * v; });
  const score = L.length >= 2 && sw ? Math.round(sv / sw * 100) : null;
  return {N, st, en, pw, goal, lvl, L, P, days, pdays, expected, g, wks, prog, musc, gap, twice, comp, rng, skipped, parts, score, lo, hi, M, first};
}
/* conclusões: cada uma com prioridade, para o semanal mostrar só as principais */
function rpInsights(R){
  const good = [], imp = [], bad = []; const G = typeof game === 'function' ? game() : null;
  const name = ex => esc(exName(ex)); const ML = m => MUSC[m] || m;
  /* frequência */
  if (R.days >= R.expected) good.push([90, 'Frequência em dia', `${R.days} ${R.days === 1 ? 'dia' : 'dias'} de treino para uma meta de ${fmtN(R.expected)} no período.`]);
  else if (R.days / R.expected < .75) imp.push([85, 'Treinos abaixo da meta', `${R.days} de ${fmtN(R.expected)} treinos previstos. Se a rotina apertou, ajustar a meta semanal para o que cabe evita perder a sequência.`]);
  if (R.pdays && R.days >= R.pdays * 1.25 && R.days - R.pdays >= 2) good.push([60, 'Mais treinos que antes', `${R.days} dias contra ${R.pdays} no período anterior.`]);
  if (R.pdays && R.days <= R.pdays * .7 && R.pdays - R.days >= 2) bad.push([88, 'Frequência caiu', `${R.days} dias de treino contra ${R.pdays} no período anterior. Queda de frequência costuma vir antes da perda de força.`]);
  if (R.gap >= 6) bad.push([80, `${R.gap} dias seguidos sem treinar`, 'Pausas longas no meio do período atrasam a progressão. Quando não der para o treino completo, um treino curto de 30 minutos mantém o estímulo.']);
  /* progressão */
  const up = R.prog.filter(x => x.st === 'up').sort((a, b) => b.ch - a.ch), down = R.prog.filter(x => x.st === 'down'), flat = R.prog.filter(x => x.st === 'flat');
  up.slice(0, R.N >= 28 ? 3 : 2).forEach((x, i) => good.push([75 - i * 5, `${name(x.ex)} em alta`, x.kind === 'e1' ? `Melhor série foi de ${fmtN(x.from.kg)} kg × ${x.from.rAtTop} para ${fmtN(x.to.kg)} kg × ${x.to.rAtTop} (força estimada ${pctTxt(x.ch)}).` : `De ${x.from.reps} para ${x.to.reps} repetições.`]));
  if (R.prog.length >= 3 && up.length / R.prog.length >= .6) good.push([70, 'Progressão consistente', `${up.length} de ${R.prog.length} exercícios avaliados subiram de carga ou repetições.`]);
  if (R.prog.length >= 3 && down.length / R.prog.length >= .35) bad.push([92, 'Força caindo em vários exercícios', `${down.length} de ${R.prog.length} exercícios renderam menos que antes. Sono curto, comer pouco ou muitas semanas sem uma semana mais leve costumam explicar. Se faz mais de 6 a 8 semanas de treino pesado, vale uma semana com metade das séries.`]);
  /* estagnação: as 3 últimas vezes sem superar a melhor anterior */
  const H = rpHist(); const inc = ST.prefs.inc || 2.5; const stall = [];
  Object.keys(H).forEach(ex => { if (!R.L.some(s => s.items.some(e => e.ex === ex && workSets(e).length))) return; const h = H[ex]; if (h.length < 4) return; const last = h.slice(-3), before = h.slice(0, -3); const bb = Math.max(...before.map(x => x.e1 || x.reps)); const lb = Math.max(...last.map(x => x.e1 || x.reps)); if (lb <= bb + 0.01){ let k = 3; for (let i = h.length - 4; i >= 0 && Math.max(...h.slice(i).map(x => x.e1 || x.reps)) <= Math.max(...h.slice(0, i + 1).map(x => x.e1 || x.reps)) + 0.01 && k < 20; i--) k++; stall.push({ex, k, last: h[h.length - 1]}); } });
  stall.sort((a, b) => b.k - a.k).slice(0, R.N >= 28 ? 3 : 2).forEach((x, i) => {
    const r = activeRoutine(); let p = null; if (r) r.workouts.forEach(w => w.items.forEach(it => { if (it.ex === x.ex) p = it; }));
    const atTop = p && x.last.rAtTop >= p.rmax; const tip = x.k >= 6 ? `Parado há ${x.k} treinos: troque por uma variação parecida por 4 a 6 semanas ou faça uma semana mais leve e recomece 5% abaixo.` : atTop ? `Você já chega no topo da faixa (${p.rmax} reps): suba ${fmtN(inc)} kg e volte para ${p.rmin} repetições.` : `Busque 1 repetição a mais por série com a mesma carga; ao chegar em ${p ? p.rmax : 12} em todas, suba o peso.`;
    imp.push([78 - i * 4, `${name(x.ex)} sem evoluir`, `${x.k} treinos sem superar a melhor marca (${fmtN(x.last.kg)} kg × ${x.last.rAtTop}). ${tip}`]);
  });
  /* volume por músculo */
  const r = activeRoutine(); const findEx = m => { let f = null; if (r) r.workouts.forEach(w => w.items.forEach(it => { if (!f && getEx(it.ex).m === m) f = {it, w}; })); return f; };
  const ok = R.musc.filter(x => x.wk >= R.lo && x.wk <= R.hi && !['abdomen', 'panturrilha'].includes(x.m));
  if (ok.length >= 3) good.push([55, 'Volume na faixa certa', `${ok.map(x => ML(x.m)).join(', ')} entre ${R.lo} e ${R.hi} séries por semana.`]);
  R.musc.filter(x => x.wk < R.lo - 1 && !['abdomen', 'panturrilha'].includes(x.m)).sort((a, b) => a.wk - b.wk).slice(0, R.N >= 28 ? 3 : 2).forEach((x, i) => { const add = Math.max(2, Math.round(R.lo - x.wk)); const f = findEx(x.m);
    imp.push([80 - i * 3, `${ML(x.m)} com pouco volume`, `${fmtN(Math.round(x.wk * 10) / 10)} séries por semana; o recomendado para o seu objetivo começa em ${R.lo}. ${f ? `Some ${add} ${add === 1 ? 'série' : 'séries'} por semana em ${name(f.it.ex)} (${esc(f.w.nome)})` : `Inclua uns ${add} séries semanais de um exercício para ${ML(x.m).toLowerCase()}`}, ou um exercício novo.`]); });
  R.musc.filter(x => x.wk > R.hi + 5).slice(0, 2).forEach(x => imp.push([62, `${ML(x.m)} com volume alto`, `${fmtN(Math.round(x.wk))} séries por semana. Acima de ${R.hi + 5} o ganho extra é pequeno e a recuperação pesa; tirar algumas séries libera energia para os outros músculos.`]));
  /* frequência por músculo */
  const once = R.musc.filter(x => x.fq > 0 && x.fq < 1.5 && x.wk >= 4 && !['abdomen', 'panturrilha', 'biceps', 'triceps'].includes(x.m));
  if (R.N >= 14 && once.length) imp.push([64, `${once.map(x => ML(x.m)).slice(0, 3).join(', ')} uma vez por semana`, 'Dividir as mesmas séries em 2 dias costuma render mais qualidade em cada série do que fazer tudo num dia só.']);
  /* equilíbrio empurrar e puxar, e pernas */
  const s = m => R.musc.find(x => x.m === m)?.wk || 0; const push = s('peito') + s('ombros') * .5, pull = s('costas');
  if (push > 6 && pull > 0 && push / pull > 1.5) imp.push([66, 'Mais empurrar que puxar', `${fmtN(Math.round(push))} séries de peito e ombros contra ${fmtN(Math.round(pull))} de costas por semana. Equilibrar com mais remadas ajuda a postura e a saúde do ombro.`]);
  const legs = s('quadriceps') + s('posteriores') + s('gluteos'), upper = s('peito') + s('costas') + s('ombros');
  if (upper > 20 && legs < upper * .35) imp.push([68, 'Pernas ficando para trás', `${fmtN(Math.round(legs))} séries de pernas contra ${fmtN(Math.round(upper))} de tronco por semana.`]);
  /* execução */
  if (R.comp != null && R.comp >= .95 && R.L.length >= 2) good.push([50, 'Treinos completos', `${Math.round(R.comp * 100)}% das séries planejadas foram feitas.`]);
  if (R.comp != null && R.comp < .8){ const top = Object.entries(R.skipped).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([ex]) => name(ex));
    imp.push([76, 'Séries planejadas ficando de fora', `${Math.round(R.comp * 100)}% do planejado foi feito${top.length ? `; mais puladas: ${top.join(' e ')}` : ''}. Se falta tempo, um plano um pouco menor feito inteiro rende mais que um grande pela metade.`]); }
  if (R.rng != null && R.rng < .7 && R.goal !== 'forca') imp.push([58, 'Repetições fora da faixa do plano', `${Math.round((1 - R.rng) * 100)}% das séries ficaram longe da faixa planejada. Ajustar a carga para cair na faixa deixa a progressão mais previsível.`]);
  const lowRep = R.L.flatMap(s => s.items.flatMap(e => workSets(e))).filter(x => x.reps && x.reps < 5).length; const allS = R.L.flatMap(s => s.items.flatMap(e => workSets(e))).length;
  if (R.goal === 'hip' && allS >= 10 && lowRep / allS > .3) imp.push([57, 'Muitas séries muito pesadas', `${Math.round(lowRep / allS * 100)}% das séries com menos de 5 repetições. Para crescer músculo, séries entre 6 e 15 perto da falha rendem o mesmo com menos desgaste.`]);
  /* duração e cansaço */
  const mins = R.L.map(sessMins).filter(m => m != null && m >= 10 && m <= 300); const avg = mins.length ? mins.reduce((a, b) => a + b, 0) / mins.length : 0;
  if (avg > 95) imp.push([52, 'Treinos longos', `Média de ${Math.round(avg)} minutos. Passando de 90, a qualidade das últimas séries cai; dividir o treino em mais dias ajuda.`]);
  const heavy = R.L.filter(s => s.feel === '1').length; if (R.L.length >= 3 && heavy / R.L.length >= .5) bad.push([70, 'Treinos sentidos como pesados', `${heavy} de ${R.L.length} treinos marcados como pesados. Cansaço frequente pede atenção ao sono, à comida e a uma semana mais leve.`]);
  const quick = R.L.filter(s => s.quick).length; if (quick >= 2) bad.push([45, 'Treinos sem séries anotadas', `${quick} treinos foram só marcados como feitos. Sem cargas anotadas, o relatório não consegue medir a sua progressão neles.`]);
  /* sequência e recordes */
  if (G && G.seq >= 4) good.push([58, `${G.seq} semanas seguidas`, 'A constância é o fator que mais pesa no resultado de longo prazo.']);
  const prs = R.L.reduce((a, s2) => a + ((G && G.per[s2.id]) ? G.per[s2.id].prs : 0), 0); if (prs >= 2) good.push([65, `${prs} recordes pessoais`, 'Novas melhores marcas no período.']);
  /* corpo (peso) */
  const bw = (ST.bw || []).filter(x => x.kg != null && x.date >= isoDate(addDays(new Date(R.en + 'T12:00'), -Math.max(R.N, 21))) && x.date <= R.en).sort((a, b) => a.date.localeCompare(b.date));
  if (bw.length >= 2){ const a = bw[0], b = bw[bw.length - 1]; const dd = Math.round((new Date(b.date) - new Date(a.date)) / 864e5); if (dd >= 10){ const rate = (b.kg - a.kg) / a.kg * 100 / (dd / 7); const rt = `${pctTxt(rate)} do peso por semana (${fmtN(a.kg)} para ${fmtN(b.kg)} kg)`;
    if (R.goal === 'def'){ if (rate <= -.5 && rate >= -1.1) good.push([72, 'Perda de peso no ritmo certo', `${rt}, dentro da faixa de 0,5% a 1% que preserva músculo.`]); else if (rate > -.2) bad.push([74, 'Peso parado na definição', `${rt}. Para perder gordura sem perder músculo, o alvo é cair de 0,5% a 1% por semana.`]); else if (rate < -1.2) bad.push([78, 'Perdendo peso rápido demais', `${rt}. Acima de 1% por semana aumenta o risco de perder músculo; coma um pouco mais.`]); }
    else if (R.goal === 'hip'){ if (rate >= .15 && rate <= .6) good.push([62, 'Peso subindo no ritmo certo', `${rt}, dentro da faixa de 0,25% a 0,5% para ganhar massa com pouca gordura.`]); else if (rate < -.25) bad.push([76, 'Peso caindo no período de ganho', `${rt}. Para crescer, o corpo precisa de um pequeno excedente de calorias.`]); else if (rate > .9) imp.push([55, 'Peso subindo rápido', `${rt}. Acima de 0,5% por semana, boa parte tende a ser gordura.`]); } } }
  else if (R.N >= 14) imp.push([30, 'Registre o peso', 'Com uma pesagem por semana, o relatório também diz se o seu peso está indo na direção do objetivo.']);
  const by = (a, b) => b[0] - a[0];
  return {good: good.sort(by), imp: imp.sort(by), bad: bad.sort(by)};
}
/* ---------- tela ---------- */
PAGES.report = {title: () => 'Relatório de progressão', view: () => {
  const N = [7, 14, 28].includes(UI.rpN) ? UI.rpN : 7; const R = rpCore(today(), N);
  const chips = `<div class="seg rp-seg">${[7, 14, 28].map(n => `<button data-act="rp-n" data-n="${n}" aria-pressed="${n === N}">${RP_TYPES[n][0]}</button>`).join('')}</div>`;
  const sub = `<p class="small muted" style="margin:10px 4px 0">${RP_TYPES[N][1]} (${fmtD(R.st)} a ${fmtD(R.en)}), comparados com os ${N} dias anteriores.</p>`;
  if (R.score == null) return `<section style="margin-top:14px">${chips}${sub}</section><section class="empty"><b>Poucos treinos neste período</b>O relatório precisa de pelo menos 2 treinos com séries anotadas no período. ${N < 28 ? 'Experimente o mensal.' : ''}</section>`;
  const prev = rpCore(R.pw.en, N); const dlt = prev.score != null ? R.score - prev.score : null;
  const [band, col] = RP_BAND(R.score); const I_ = rpInsights(R);
  const lim = N === 7 ? [2, 2, 1] : N === 14 ? [3, 3, 2] : [5, 6, 4];
  const item = (cls, [, t, d]) => `<div class="rp-it ${cls}"><span class="rp-ic">${cls === 'g' ? I.check : cls === 'i' ? svg('M12 19V5M6 11l6-6 6 6') : svg('M12 8v5M12 16.5v.5M10.3 3.9L2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z')}</span><div><b>${t}</b><p>${d}</p></div></div>`;
  const sec = (t, L, cls, n) => L.length ? `<section class="card"><div class="eyebrow">${t}</div><div class="rp-list">${L.slice(0, n).map(x => item(cls, x)).join('')}</div>${L.length > n && N < 28 ? `<p class="tiny muted" style="margin:8px 0 0">Mais ${L.length - n} no relatório mensal.</p>` : ''}</section>` : '';
  const W = RP_W[R.goal]; const pn = {freq: 'Frequência', prog: 'Progressão', vol: 'Volume por músculo', reg: 'Regularidade', exe: 'Execução'};
  const pnote = {freq: `${R.days} de ${fmtN(R.expected)} dias previstos`, prog: R.prog.length ? `${R.prog.filter(x => x.st === 'up').length} de ${R.prog.length} exercícios subiram` : 'sem referência anterior ainda', vol: `${R.musc.filter(x => x.wk >= R.lo && x.wk <= R.hi).length} de ${R.musc.length} músculos na faixa`, reg: `${Math.round(R.twice * 100)}% dos músculos 2x por semana · maior pausa ${R.gap} ${R.gap === 1 ? 'dia' : 'dias'}`, exe: R.comp != null ? `${Math.round(R.comp * 100)}% do planejado feito` : 'séries dentro da faixa'};
  const bars = Object.keys(pn).filter(k => R.parts[k] != null).map(k => { const v = Math.round(R.parts[k] * 100); return `<div class="rp-bar"><div class="row between"><span>${pn[k]} <small class="muted">· peso ${Math.round(W[k] * 100)}%</small></span><b class="num">${v}</b></div><div class="mt-bar"><i style="width:${v}%;background:${v >= 80 ? 'var(--good)' : v >= 60 ? 'var(--ember)' : '#C77700'}"></i></div><small>${pnote[k]}</small></div>`; }).join('');
  const gauge = `<div class="rp-g"><div class="rp-gr">${ring(R.score, 100, 112, 10, col)}<div class="rp-gi"><b class="num">${R.score}</b><span>de 100</span></div></div><div class="grow"><div class="eyebrow">Sua nota</div><div class="rp-band cond" style="color:${col}">${band}</div>${dlt != null ? `<div class="rp-d ${dlt >= 0 ? 'up' : 'dn'}">${dlt >= 0 ? '▲' : '▼'} ${Math.abs(dlt)} ${Math.abs(dlt) === 1 ? 'ponto' : 'pontos'} vs. período anterior</div>` : ''}<div class="rp-scale">${['Pode melhorar', 'Bom', 'Ótimo', 'Excelente'].map((b, i) => `<i class="${[0, 55, 70, 85][i] <= R.score ? 'on' : ''}"></i>`).join('')}</div></div></div>`;
  let det = '';
  if (N >= 28){
    const pr = R.prog.slice().sort((a, b) => b.ch - a.ch).slice(0, 10);
    det += pr.length ? `<section class="card"><div class="eyebrow">Exercícios</div><div class="rp-ex">${pr.map(x => `<div><span class="grow">${esc(exName(x.ex))}</span><span class="small muted num">${x.kind === 'e1' ? `${fmtN(x.to.kg)} kg × ${x.to.rAtTop}` : `${x.to.reps} reps`}</span><b class="num ${x.st}">${pctTxt(x.ch)}</b></div>`).join('')}</div></section>` : '';
    det += `<section class="card"><div class="eyebrow">Séries por semana, por músculo</div><p class="tiny muted" style="margin:4px 0 10px">Faixa do seu objetivo: ${R.lo} a ${R.hi}. Série indireta conta meia.</p><div class="rp-mv">${R.musc.slice().sort((a, b) => b.wk - a.wk).map(x => { const mx = R.hi + 8; return `<div><span>${MUSC[x.m]}</span><div class="rp-mvb"><i class="rng" style="left:${R.lo / mx * 100}%;width:${(R.hi - R.lo) / mx * 100}%"></i><i class="v ${x.wk >= R.lo && x.wk <= R.hi ? 'ok' : ''}" style="width:${Math.min(100, x.wk / mx * 100)}%"></i></div><b class="num">${fmtN(Math.round(x.wk * 10) / 10)}</b></div>`; }).join('')}</div></section>`;
  }
  return `<section style="margin-top:14px">${chips}${sub}</section>
    <section class="card">${gauge}</section>
    <section class="card"><div class="eyebrow">O que entra na nota</div><div class="rp-bars">${bars}</div></section>
    ${sec('O que está bom', I_.good, 'g', lim[0])}${sec('O que pode melhorar', I_.imp, 'i', lim[1])}${sec('O que pode estar atrapalhando', I_.bad, 'b', lim[2])}
    ${det}
    <section class="card rp-how"><button class="row between" data-act="rp-how" aria-expanded="${!!UI.rpHow}" style="width:100%;background:none;border:0;padding:0;color:inherit;font:inherit"><span class="eyebrow">Como a nota é calculada</span>${UI.rpHow ? I.up : I.down}</button>${UI.rpHow ? `<div class="rp-howt"><p>A nota junta cinco partes, com pesos que dependem do seu objetivo (${({hip: 'hipertrofia', forca: 'força', def: 'definição', cond: 'condicionamento'})[R.goal]}). Faixas: 85 ou mais é excelente, 70 a 84 ótimo, 55 a 69 bom, abaixo disso pode melhorar.</p><p><b>Volume:</b> séries por semana de cada músculo do seu plano contra a faixa do objetivo. Mais séries por semana, até uns 20, se associam a mais ganho de massa (Schoenfeld, Ogborn e Krieger, 2017).</p><p><b>Regularidade:</b> treinar cada músculo 2 vezes ou mais por semana ajuda a distribuir o volume com qualidade (Schoenfeld e colegas, 2016 e 2019).</p><p><b>Progressão:</b> melhor série de cada exercício, pela força estimada (fórmula de Epley) ou pelas repetições, contra as 3 sessões anteriores ao período.</p><p><b>Peso:</b> na definição, o alvo é perder 0,5% a 1% por semana (Helms e colegas, 2014); no ganho de massa, subir 0,25% a 0,5% (Iraki e colegas, 2019).</p></div>` : ''}</section>
    ${typeof aiCard === 'function' && (Store.mode === 'api' || Store.mode === 'verify') ? `<section><button class="btn ghost block" data-act="ai-open">${SI.spark}Conversar com sua IA sobre o relatório</button></section>` : ''}`;
}};
A['report-open'] = () => push({type: 'report'});
A['rp-n'] = el => { navMark(); UI.rpN = +el.dataset.n; render(); };
A['rp-how'] = () => { UI.rpHow = !UI.rpHow; render(); };
/* cartão do Progresso */
function reportCard(){
  const R = rpCore(today(), 7); if (R.score == null) return '';
  const [band, col] = RP_BAND(R.score); const I_ = rpInsights(R); const top = I_.imp[0] || I_.bad[0] || I_.good[0];
  return `<section><button class="rp-card" data-act="report-open"><div class="rp-cg">${ring(R.score, 100, 56, 6, col)}<b class="num">${R.score}</b></div><span class="grow"><span class="eyebrow">Relatório da semana</span><b style="color:${col}">${band}</b>${top ? `<small>${top[1]}</small>` : ''}</span>${I.chev}</button></section>`;
}
