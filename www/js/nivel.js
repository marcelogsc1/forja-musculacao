// ================= Nível, XP e sequência de semanas (v4.39) =================
/* Pensado para o longo prazo: 40 níveis em 10 títulos. v4.40: XP total para o nível n = 29,6 × (n − 1)^2,1, limitado à curva antiga 14,74 × (n − 1)^2,5 nos primeiros níveis (ninguém desce de nível com a troca).
   Com 4 treinos por semana, metas batidas e progressão normal: nível 20 por volta de 6 meses, 31 em 1 ano e 40 em cerca de 18 meses.
   Quem progride bem nas cargas chega uns 3 meses antes; quem treina menos sobe mais devagar.
   XP: treino concluído 60 (um por dia; o segundo no mesmo dia vale 20), série válida 2 (até 25 por treino),
   progressão: cada recorde de força estimada vale 16 XP por 1% de ganho sobre a melhor marca (mínimo 15, conta até 10%),
   com 25% a mais em exercício composto e teto de 160 por treino; só em exercício já feito 3 vezes ou mais.
   O ganho é relativo (percentual), não a carga absoluta: quem é mais leve ou usa máquina não sai em desvantagem.
   Meta da semana 100, bônus de sequência 10 × semanas seguidas (até 200 por semana) e marcos de 4, 8, 12, 26, 52 e 78 semanas.
   Sequência: semanas seguidas (domingo a sábado) batendo a meta semanal, com no máximo um treino contado por dia.
   A semana atual só conta quando a meta é batida e nunca quebra a sequência antes de acabar.
   Escudo: a cada 4 semanas seguidas ganha 1 (guarda até 2); uma semana perdida gasta o escudo em vez de zerar.
   Tudo sai do histórico (nada guardado à parte), então treinos antigos contam e nada se perde ao sincronizar. */
const LV_TITLES = ['Novato', 'Aprendiz', 'Praticante', 'Dedicado', 'Forte', 'Atleta', 'Veterano', 'Titã', 'Elite', 'Lenda da Forja'];
const LV_MAX = 40;
const XPR = {treino: 60, extra: 20, serie: 2, seriesMax: 25, prPct: 16, prMin: 15, prGainMax: 10, prComp: 1.25, prCap: 160, prMinPrev: 3, meta: 100, seq: 10, seqMax: 200, marcos: {4: 150, 8: 250, 12: 400, 26: 800, 52: 1500, 78: 2000}};
const lvXp = n => n <= 1 ? 0 : Math.round(Math.min(29.6 * Math.pow(n - 1, 2.1), 14.74 * Math.pow(n - 1, 2.5)) / 10) * 10;
const lvComp = ex => { const g = getEx(ex) || {}; return ['barra', 'smith', 'halter'].includes(g.e) || /agach|supino|terra|remada|desenv|leg-press|stiff|puxada|barra-fixa/.test(ex); };
const lvTitle = n => LV_TITLES[Math.min(LV_TITLES.length - 1, Math.floor((Math.max(1, n) - 1) / 4))];
const lvOf = xp => { let n = 1; while (n < LV_MAX && lvXp(n + 1) <= xp) n++; return n; };
/* meta semanal: a das configurações, senão os dias da agenda, senão o número de treinos da rotina (até 7) */
function weeklyGoal(){ const r = activeRoutine(); if (ST.prefs.goal) return +ST.prefs.goal; if (r && hasSchedule(r)) return WEEK.filter(d => r.workouts.some(w => w.id === r.dias[d])).length || 3; return r ? Math.min(7, r.workouts.length) || 3 : 3; }
/* mudar a meta só vale a partir da semana seguinte: guarda o histórico */
function goalAt(wk){ const H = ST.prefs.goalHist || []; let g = null; H.forEach(h => { if (h.from <= wk) g = h.g; }); return g || weeklyGoal(); }
let GM = {k: null, v: null};
function goalHistSync(){
  const g = weeklyGoal(); const H = ST.prefs.goalHist || []; const last = H[H.length - 1];
  if (!last){ ST.prefs.goalHist = [{from: '0000-00-00', g}]; saveState(); return; }
  if (last.g !== g){ const nx = isoDate(addDays(weekStartOf(new Date()), 7)); const L = H.filter(h => h.from < nx); L.push({from: nx, g}); ST.prefs.goalHist = L.slice(-24); saveState(); }
}
function game(){
  try { goalHistSync(); } catch (e) {}
  const D = done().slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.finishedAt || '').localeCompare(String(b.finishedAt || '')));
  const key = D.length + '|' + (D.length ? D[D.length - 1].id + (D[D.length - 1].finishedAt || '') : '') + '|' + weeklyGoal() + '|' + JSON.stringify(ST.prefs.goalHist || []) + '|' + today();
  if (GM.k === key) return GM.v;
  const per = {}; let xp = 0; const cnt = {}, best = {}; const seen = new Set();
  /* XP de cada treino (sem bônus de semana) */
  D.forEach(s => {
    const b = {treino: 0, series: 0, pr: 0, prs: 0, meta: 0, seq: 0, marco: 0, nSeries: 0};
    b.treino = seen.has(s.date) ? XPR.extra : XPR.treino; seen.add(s.date);
    let n = 0, prs = 0, prXp = 0, gain = 0;
    (s.items || []).forEach(e => {
      const ws = workSets(e); n += ws.length; const c = cnt[e.ex] || 0; let top = 0;
      ws.forEach(x => { if (x.kg > 0 && x.reps > 0 && x.reps <= 15) top = Math.max(top, e1rm(+x.kg, +x.reps)); });
      const bb = best[e.ex] || 0;
      if (top && bb && c >= XPR.prMinPrev && top > bb + 0.01){ const g = (top - bb) / bb * 100; prs++; gain = Math.max(gain, g);
        prXp += Math.round(Math.max(XPR.prMin, Math.min(g, XPR.prGainMax) * XPR.prPct) * (lvComp(e.ex) ? XPR.prComp : 1)); }
      if (top) best[e.ex] = Math.max(bb, top); if (ws.length) cnt[e.ex] = c + 1;
    });
    b.nSeries = n; b.series = Math.min(n, XPR.seriesMax) * XPR.serie; b.prs = prs; b.pr = Math.min(prXp, XPR.prCap); b.gain = gain;
    per[s.id] = b; xp += b.treino + b.series + b.pr;
  });
  /* semanas: meta, sequência, escudos e marcos */
  let seq = 0, bestSeq = 0, shields = 0, run = 0, curMet = false, curDays = 0; const weeks = [];
  const thisWk = isoDate(weekStartOf(new Date()));
  if (D.length){
    let w = weekStartOf(new Date(D[0].date + 'T12:00')); const byWk = {};
    D.forEach(s => { const k = isoDate(weekStartOf(new Date(s.date + 'T12:00'))); (byWk[k] = byWk[k] || []).push(s); });
    for (let guard = 0; guard < 800; guard++){
      const wk = isoDate(w); const L = byWk[wk] || []; const g = goalAt(wk); const days = new Set(); let met = false;
      for (const s of L){ days.add(s.date); if (!met && days.size >= g){ met = true; seq++; run++; bestSeq = Math.max(bestSeq, seq); const b = per[s.id]; b.meta = XPR.meta; b.seq = Math.min(XPR.seq * seq, XPR.seqMax); b.marco = XPR.marcos[seq] || 0; b.seqN = seq; xp += b.meta + b.seq + b.marco; if (run % 4 === 0) shields = Math.min(2, shields + 1); } }
      if (wk === thisWk){ curMet = met; curDays = days.size; weeks.push({wk, days: days.size, goal: g, met, cur: true}); break; }
      let st = met ? 'met' : 'miss';
      if (!met){ if (shields > 0 && seq > 0){ shields--; st = 'shield'; } else { seq = 0; run = 0; } }
      weeks.push({wk, days: days.size, goal: g, met, st});
      w = addDays(w, 7);
    }
  }
  const level = lvOf(xp);
  const v = {xp, level, title: lvTitle(level), tier: Math.floor((level - 1) / 4), lo: lvXp(level), hi: level < LV_MAX ? lvXp(level + 1) : null, per, seq, bestSeq, shields, curMet, curDays, goal: weeklyGoal(), weeks, nTreinos: D.length, nPr: Object.values(per).reduce((a, b) => a + b.prs, 0)};
  GM = {k: key, v}; return v;
}
const sessXp = s => { const b = game().per[s.id]; return b ? b.treino + b.series + b.pr + b.meta + b.seq + b.marco : 0; };
const xpWeek = () => { const G = game(); const wk = isoDate(weekStartOf(new Date())); return done().filter(s => s.date >= wk).reduce((a, s) => a + sessXp(s), 0); };
const fmtXp = n => Math.round(n).toLocaleString('pt-BR');

/* ---------- peças de tela ---------- */
function levelCard(where){
  const G = game(); const pct = G.hi ? Math.min(1, (G.xp - G.lo) / (G.hi - G.lo)) : 1; const nextT = G.level < LV_MAX ? lvTitle(Math.min(LV_MAX, (G.tier + 1) * 4 + 1)) : null;
  return `<section class="lv-card${where === 'mini' ? ' mini' : ''}"><i class="lv-glow" aria-hidden="true"></i>
    <button class="lv-top" data-act="lv-open" aria-label="Nível ${G.level}, ${G.title}. Ver a jornada"><span class="lv-badge num">${G.level}</span><span class="grow"><span class="lv-k">Nível ${G.level} de ${LV_MAX}</span><b class="lv-t cond">${esc(G.title)}</b></span>${I.chev}</button>
    <div class="lv-bar"><i style="width:${Math.round(pct * 100)}%"></i></div>
    <div class="lv-sub"><span class="num">${fmtXp(G.xp)} XP</span><span>${G.hi ? `faltam ${fmtXp(G.hi - G.xp)} para o nível ${G.level + 1}` : 'Topo alcançado'}</span></div>
    ${where === 'mini' ? '' : `<div class="lv-stats"><div><b class="num">${G.nTreinos}</b><span>treinos</span></div><div><b class="num">${G.nPr}</b><span>recordes</span></div><div><b class="num">+${fmtXp(xpWeek())}</b><span>XP na semana</span></div></div>`}</section>`;
}
function streakCard(){
  const G = game(); const hot = G.curMet; const sh = [0, 1].map(i => `<span class="sk-sh${i < G.shields ? ' on' : ''}" title="Escudo">${svg('M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z')}</span>`).join('');
  const last = G.weeks.slice(-8); const dots = last.map(w => `<i class="${w.cur ? (w.met ? 'met cur' : 'cur') : w.st}" title="${fmtD(w.wk)}"></i>`).join('');
  return `<section class="card sk${hot ? ' hot' : ''}"><div class="sk-top">${hot ? flameBig() : `<span class="sk-ic">${svg('M12 3c1.5 3.5 5 5.4 5 10a5 5 0 0 1-10 0c0-2.6 1.4-3.9 2.2-5.6.3 1.6 1.2 2.4 2 2.4-.6-2.4-.3-4.6.8-6.8z')}</span>`}
    <div class="grow"><div class="eyebrow">Sequência</div><div class="sk-n"><b class="num">${G.seq}</b><span>${G.seq === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div></div>
    <div class="sk-shs" aria-label="${G.shields} de 2 escudos">${sh}</div></div>
    <div class="sk-wk" aria-hidden="true">${dots}</div>
    <p class="sk-p">${hot ? 'Meta desta semana batida. A sequência segue.' : `Esta semana: ${G.curDays} de ${G.goal} treinos. ${G.goal - G.curDays === 1 ? 'Falta 1' : `Faltam ${G.goal - G.curDays}`} para manter a sequência.`} <span class="muted">Recorde: ${G.bestSeq} ${G.bestSeq === 1 ? 'semana' : 'semanas'}.</span></p></section>`;
}
PAGES.levels = {title: () => 'Sua jornada', view: () => {
  const G = game();
  const tiers = LV_TITLES.map((t, i) => { const a = i * 4 + 1, b = a + 3; const st = G.level > b ? 'done' : G.level >= a ? 'cur' : 'lock';
    return `<div class="lv-row ${st}"><span class="lv-n num">${i + 1}</span><span class="grow"><b>${t}</b><span>Níveis ${a} a ${b} · a partir de ${fmtXp(lvXp(a))} XP</span></span><em>${st === 'cur' ? 'Atual' : st === 'done' ? 'Conquistado' : 'Bloqueado'}</em></div>`; }).join('');
  const rule = (a, b) => `<div class="lv-rule"><span>${a}</span><b class="num">${b}</b></div>`;
  return `<section style="margin-top:14px">${levelCard()}</section><section style="margin-top:14px">${streakCard()}</section>
    <section class="card"><div class="eyebrow">Como ganhar XP</div><div class="lv-rules">${rule('Treino concluído', '+60')}${rule('Cada série válida (até 25)', '+2')}${rule('Progressão: cada 1% acima da sua melhor marca', '+16')}${rule('Exercício composto (supino, agachamento, remada…)', '+25%')}${rule('Meta da semana batida', '+100')}${rule('Bônus de sequência, por semana', '+10 a +200')}${rule('Marcos: 4, 8, 12, 26, 52 e 78 semanas', '+150 a +2.000')}</div>
    <p class="tiny muted" style="margin:10px 0 0">A constância é a base: a sequência aumenta o bônus toda semana. Progredir nas cargas acelera, e conta o ganho em porcentagem, não o peso total, então ninguém sai na frente só por levantar mais. Treinos antigos contam desde o primeiro registro.</p></section>
    <section class="card"><div class="eyebrow">Títulos</div><div class="lv-tiers">${tiers}</div></section>`;
}};
A['lv-open'] = () => push({type: 'levels'});
/* subiu de nível: comemora uma vez (o primeiro cálculo só registra, sem festa pelo histórico) */
function lvCheck(){
  const G = game(); const prev = +(flagGet('lv') || 0);
  if (!prev){ flagSet('lv', G.level); return; }
  if (G.level > prev){ flagSet('lv', G.level); setTimeout(() => lvCelebrate(G, prev), 900); }
  else if (G.level < prev) flagSet('lv', G.level);
}
function lvCelebrate(G, prev){
  const newTier = Math.floor((prev - 1) / 4) !== G.tier; const nt = G.level < LV_MAX ? (G.tier + 1) * 4 + 1 : null;
  UI.sheet = {kind: 'lvup'};
  openSheet(`<div class="lvup"><div class="lvup-fl">${flameBig()}</div><div class="lvup-k">Você subiu para o</div><div class="lvup-n num">Nível ${G.level}</div><div class="lvup-t cond">${esc(G.title)}</div>
    <p>${newTier ? 'Título novo desbloqueado.' : `Mais um passo como ${esc(G.title)}.`} ${nt ? `O próximo título, ${LV_TITLES[G.tier + 1]}, chega no nível ${nt}.` : ''}</p>
    <button class="btn primary block" data-act="close">Continuar</button></div>`);
  Platform.haptic('success');
}

/* XP do treino, no resumo */
function xpCard(s){
  const G = game(); const b = G.per[s.id]; if (!b) return ''; const tot = b.treino + b.series + b.pr + b.meta + b.seq + b.marco;
  const L = [[b.treino === XPR.treino ? 'Treino concluído' : 'Segundo treino do dia', b.treino], [`${b.nSeries} ${b.nSeries === 1 ? 'série válida' : 'séries válidas'}${b.nSeries > XPR.seriesMax ? ` (contam ${XPR.seriesMax})` : ''}`, b.series], b.prs ? [`Progressão: ${b.prs} ${b.prs === 1 ? 'recorde' : 'recordes'} de força`, b.pr] : null, b.meta ? ['Meta da semana batida', b.meta] : null, b.seq ? [`Sequência de ${b.seqN} ${b.seqN === 1 ? 'semana' : 'semanas'}`, b.seq] : null, b.marco ? [`Marco de ${b.seqN} semanas`, b.marco] : null].filter(Boolean);
  const pct = G.hi ? Math.min(1, (G.xp - G.lo) / (G.hi - G.lo)) : 1;
  return `<section class="card xpc"><div class="row between"><span class="eyebrow">XP do treino</span><b class="xpc-t num">+${fmtXp(tot)} XP</b></div>
    <div class="xpc-l">${L.map(([t, v]) => `<div><span>${t}</span><b class="num">+${fmtXp(v)}</b></div>`).join('')}</div>
    <button class="xpc-lv" data-act="lv-open"><span class="lv-badge sm num">${G.level}</span><span class="grow"><b>${esc(G.title)}</b><span class="lv-bar"><i style="width:${Math.round(pct * 100)}%"></i></span></span><span class="tiny muted num">${G.hi ? fmtXp(G.hi - G.xp) + ' XP' : 'topo'}</span></button></section>`;
}
