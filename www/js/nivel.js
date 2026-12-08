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
/* v4.41: dois visuais em teste (escolha em Metas): A brasão forjado, C anilha. Os dois mostram o mesmo dado. */
let LV_UID = 0;
const lvStyle = () => (ST.prefs.lvStyle === 'c' ? 'c' : 'a');
/* nível + sequência com o seletor de visual em teste; mora no topo de Treinos > Progresso > Resumo (v4.43) */
function journeyBlock(){
  const seg = (k, cur, opts) => opts.map(([v, l]) => `<button data-act="lv-style" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('');
  return `<section class="mt-pick" aria-label="Visual em teste"><span class="eyebrow">Visual em teste</span><div class="mt-seg"><span>Nível</span>${seg('lvStyle', lvStyle(), [['a', 'Brasão'], ['c', 'Anilha']])}</div><div class="mt-seg"><span>Sequência</span>${seg('skStyle', skStyle(), [['a', 'Chamas'], ['c', 'Barra']])}</div></section>
    ${levelCard('mini')}${streakCard()}`;
}
A['lv-style'] = el => { if (!['lvStyle', 'skStyle'].includes(el.dataset.k) || !['a', 'c'].includes(el.dataset.v)) return; ST.prefs[el.dataset.k] = el.dataset.v; saveState(); render(); Platform.haptic('light'); };
const skStyle = () => (ST.prefs.skStyle === 'c' ? 'c' : 'a');
function lvHex(cx, cy, r){ const p = []; for (let a = -90; a < 270; a += 60){ const t = a * Math.PI / 180; p.push((cx + r * Math.cos(t)).toFixed(1) + ' ' + (cy + r * Math.sin(t)).toFixed(1)); } return 'M' + p.join(' L') + 'Z'; }
function lvEmblem(G){
  const u = 'e' + (++LV_UID); const pos = (G.level - 1) % 4;
  return `<svg class="lv-emb" viewBox="0 0 100 118" aria-hidden="true"><defs><linearGradient id="${u}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFB443"/><stop offset=".55" stop-color="#FF6B2C"/><stop offset="1" stop-color="#B8380E"/></linearGradient><linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B2620"/><stop offset="1" stop-color="#15120F"/></linearGradient><radialGradient id="${u}g"><stop offset="0" stop-color="#FF6B2C" stop-opacity=".5"/><stop offset="1" stop-color="#FF6B2C" stop-opacity="0"/></radialGradient></defs>
    <circle class="lv-halo" cx="50" cy="55" r="58" fill="url(#${u}g)"/><path d="${lvHex(50, 55, 50)}" fill="url(#${u}a)"/><path d="${lvHex(50, 55, 42)}" fill="url(#${u}b)" stroke="rgba(255,180,67,.35)" stroke-width="1"/>
    <text x="50" y="${G.level > 9 ? 68 : 69}" text-anchor="middle" class="lv-emb-n" fill="#FFD9A8" font-size="${G.level > 9 ? 36 : 40}">${G.level}</text>
    <g transform="translate(29 110)">${[0, 1, 2, 3].map(i => `<rect x="${i * 11}" y="0" width="8" height="4" rx="2" fill="${i <= pos ? '#FFB443' : 'rgba(255,255,255,.18)'}"/>`).join('')}</g></svg>`;
}
function lvPlate(G, pct){
  const u = 'p' + (++LV_UID); const rim = `${G.title} · NÍVEL ${G.level} · FORJA · `.toUpperCase(); const txt = rim.repeat(Math.max(2, Math.ceil(70 / rim.length)));
  return `<svg class="lv-plate" viewBox="0 0 160 160" aria-hidden="true"><defs><radialGradient id="${u}a" cx=".4" cy=".35"><stop offset="0" stop-color="#3A3C41"/><stop offset="1" stop-color="#1B1C1F"/></radialGradient><path id="${u}r" d="M80 80 m-62 0 a62 62 0 1 1 124 0 a62 62 0 1 1 -124 0"/><linearGradient id="${u}p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD66B"/><stop offset="1" stop-color="#E8481E"/></linearGradient></defs>
    <circle cx="80" cy="80" r="76" fill="url(#${u}a)" stroke="rgba(255,255,255,.08)"/><circle cx="80" cy="80" r="74" fill="none" stroke="#24262A" stroke-width="5"/>
    <circle cx="80" cy="80" r="74" fill="none" stroke="url(#${u}p)" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(1, Math.round(pct * 100))} 100" transform="rotate(-90 80 80)" class="lv-rimfill"/>
    <g class="lv-spin"><text class="lv-rimtxt" fill="#8E9095"><textPath href="#${u}r" textLength="389">${esc(txt.slice(0, 70))}</textPath></text></g>
    <circle cx="80" cy="80" r="50" fill="#141518" stroke="rgba(255,255,255,.06)"/><circle cx="80" cy="80" r="44" fill="none" stroke="rgba(255,255,255,.05)" stroke-dasharray="2 4"/>
    <text x="80" y="${G.level > 9 ? 93 : 94}" text-anchor="middle" class="lv-emb-n" fill="#F2F2F0" font-size="${G.level > 9 ? 40 : 46}">${G.level}</text><circle cx="80" cy="115" r="5" fill="#0E0F11" stroke="rgba(255,255,255,.12)"/></svg>`;
}
function levelCard(where){
  const G = game(); const pct = G.hi ? Math.min(1, (G.xp - G.lo) / (G.hi - G.lo)) : 1; const nextA = (G.tier + 1) * 4 + 1; const nextT = G.level < LV_MAX && nextA <= LV_MAX ? lvTitle(nextA) : null;
  const stats = where === 'mini' ? '' : `<div class="lv-stats"><div><b class="num">${G.nTreinos}</b><span>treinos</span></div><div><b class="num">${G.nPr}</b><span>recordes</span></div><div><b class="num">+${fmtXp(xpWeek())}</b><span>XP na semana</span></div></div>`;
  const left = G.hi ? `faltam ${fmtXp(G.hi - G.xp)} para o nível ${G.level + 1}` : 'Topo alcançado';
  if (lvStyle() === 'c') return `<section class="lv-card lv-c"><button class="lv-top" data-act="lv-open" aria-label="Nível ${G.level}, ${G.title}. Ver a jornada">${lvPlate(G, pct)}
      <span class="grow"><span class="lv-k">Nível ${G.level} de ${LV_MAX}</span><b class="lv-t cond">${esc(G.title)}</b>${G.hi ? `<span class="lv-xp num">+${fmtXp(G.hi - G.xp)} XP</span><span class="lv-s">para o nível ${G.level + 1}</span>` : '<span class="lv-s">Topo alcançado</span>'}<span class="lv-s dim">${fmtXp(G.xp)} XP no total</span></span>${I.chev}</button>${stats}</section>`;
  return `<section class="lv-card lv-a"><i class="lv-glow" aria-hidden="true"></i>
    <button class="lv-top" data-act="lv-open" aria-label="Nível ${G.level}, ${G.title}. Ver a jornada">${lvEmblem(G)}<span class="grow"><span class="lv-k">Nível ${G.level} de ${LV_MAX}</span><b class="lv-t lv-tg cond">${esc(G.title)}</b>${nextT ? `<span class="lv-s">Próximo título: <b>${esc(nextT)}</b>, no nível ${nextA}</span>` : ''}</span>${I.chev}</button>
    <div class="lv-heat"><i style="width:${Math.max(2, Math.round(pct * 100))}%"><span class="lv-sheen"></span></i></div>
    <div class="lv-sub"><span class="num">${fmtXp(G.xp)} XP</span><span>${left}</span></div>${stats}</section>`;
}
const SK_SH = 'M12 2.5l7.5 3v6c0 4.6-3.2 8.4-7.5 10-4.3-1.6-7.5-5.4-7.5-10v-6z';
const SK_FL = 'M32 2C36 14 50 22 50 40C50 54 42 62 32 62C22 62 14 54 14 42C14 32 20 27 23 20C24 28 28 32 30 32C27 22 29 11 32 2Z';
const skFlameStill = () => flameSvg().replace('class="flame"', 'class="flame still"');
const skFlameOff = () => `<svg class="sk-off" viewBox="0 0 64 64" aria-hidden="true"><path d="${SK_FL}"/></svg>`;
function streakCard(){
  const G = game(); const hot = G.curMet; const left = Math.max(0, G.goal - G.curDays);
  const msg = hot ? 'Meta desta semana batida. A sequência segue.' : `Esta semana: <b>${G.curDays} de ${G.goal} treinos</b>. ${left === 1 ? 'Falta 1' : `Faltam ${left}`} para manter a chama acesa.`;
  const shN = `${G.shields} ${G.shields === 1 ? 'escudo' : 'escudos'}`;
  if (skStyle() === 'c'){
    /* barra: cada semana da sequência atual carrega uma anilha (azul = salva pelo escudo) */
    const run = []; for (let i = G.weeks.length - 1; i >= 0; i--){ const w = G.weeks[i]; if (w.cur) continue; if (w.st === 'met' || w.st === 'shield') run.unshift(w.st); else break; }
    if (G.curMet) run.push('met');
    const max = 9; const extra = Math.max(0, run.length - max); const vis = run.slice(-max);
    const plates = vis.map(st => `<i class="sk-pl${st === 'shield' ? ' sh' : ''}"></i>`).join('') + (G.curMet ? '' : '<i class="sk-pl next"></i>');
    return `<section class="card sk sk-c"><div class="sk-ch"><span class="sk-cf">${G.seq ? skFlameStill() : skFlameOff()}</span><b class="grow">Sequência: ${G.seq} ${G.seq === 1 ? 'semana' : 'semanas'}</b><span class="sk-shn">${svg(SK_SH)}<span class="num">${G.shields}</span></span></div>
      <p class="sk-cd">Cada semana com a meta batida carrega uma anilha. Azul é semana salva pelo escudo.</p>
      <div class="sk-bar" aria-hidden="true"><span class="sk-rod"></span><span class="sk-col"></span>${extra ? `<span class="sk-more num">+${extra}</span>` : ''}<span class="sk-pls">${plates}</span><span class="sk-nx">${hot ? 'anilha da semana garantida' : `próxima anilha: ${left === 1 ? '1 treino' : left + ' treinos'}`}</span></div>
      <p class="sk-p">${msg} <span class="muted">Recorde: ${G.bestSeq} ${G.bestSeq === 1 ? 'semana' : 'semanas'}.</span></p></section>`;
  }
  const last = G.weeks.slice(-8);
  const cells = last.map(w => { const d = +w.wk.slice(8, 10); let ic;
    if (w.cur) ic = w.met ? skFlameStill() : `<span class="sk-part">${skFlameOff()}<span style="clip-path:inset(${Math.round((1 - Math.min(1, w.days / Math.max(1, w.goal))) * 100)}% 0 0 0)">${skFlameStill()}</span></span>`;
    else if (w.st === 'met') ic = skFlameStill(); else if (w.st === 'shield') ic = `<span class="sk-shw">${svg(SK_SH)}</span>`; else ic = skFlameOff();
    return `<div class="sk-cell${w.cur ? ' cur' : ''}" title="Semana de ${fmtD(w.wk)}">${ic}<span class="num">${w.cur ? 'agora' : d}</span></div>`; }).join('');
  return `<section class="card sk sk-a${hot ? ' hot' : ''}"><div class="sk-top"><span class="sk-big">${G.seq ? flameBig() : skFlameOff()}</span>
    <div class="grow"><div class="sk-n"><b class="cond">${G.seq}</b><span>${G.seq === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div><div class="sk-rec">Recorde: ${G.bestSeq} ${G.bestSeq === 1 ? 'semana' : 'semanas'}</div></div>
    <div class="sk-shb${G.shields ? ' on' : ''}" aria-label="${shN}">${svg(SK_SH)}<span class="num">${shN}</span></div></div>
    <div class="sk-row" aria-hidden="true">${cells}</div>
    <p class="sk-msg">${msg}</p></section>`;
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
