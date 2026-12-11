// ================= Nível, XP e sequência de semanas (v4.39) =================
/* v4.50: 50 níveis, 25 títulos e 5 fases (Começo, Base, Evolução, Elite, Lenda). Cada título vale 2 níveis; o segundo vale 3
   (o terceiro título só chega na segunda semana) e o último é só o nível 50. O XP de cada nível não mudou: ninguém perde nível.
   Forma feminina quando o perfil diz Feminino. O brasão troca de metal a cada fase (ferro, bronze, prata, ouro e brasa).
   Até a v4.49: 40 níveis em 10 títulos. v4.40: XP total para o nível n = 29,6 × (n − 1)^2,1, limitado à curva antiga 14,74 × (n − 1)^2,5 nos primeiros níveis (ninguém desce de nível com a troca).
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
/* [masculino, feminino (null = igual), nível em que começa] */
const LV_T = [['Novato', 'Novata', 1], ['Calouro', 'Caloura', 3], ['Ex-sedentário', 'Ex-sedentária', 6], ['Focado', 'Focada', 8], ['Shape em construção', null, 10],
  ['Rato de academia', 'Rata de academia', 12], ['Caçador de pump', 'Caçadora de pump', 14], ['Puxador de ferro', 'Puxadora de ferro', 16], ['Maromba', null, 18], ['Sarado', 'Sarada', 20],
  ['Viciado em treino', 'Viciada em treino', 22], ['Casca-grossa', null, 24], ['Espartano', 'Espartana', 26], ['Shape de respeito', null, 28], ['Trincado', 'Trincada', 30],
  ['Monstro', 'Monstra', 32], ['Máquina', null, 34], ['Titã', null, 36], ['Mestre do ferro', 'Mestra do ferro', 38], ['Colosso', null, 40],
  ['Shape de campeão', 'Shape de campeã', 42], ['Rei da hipertrofia', 'Rainha da hipertrofia', 44], ['Marombeiro supremo', 'Marombeira suprema', 46], ['Músculo imortal', null, 48], ['Lenda da Forja', null, 50]];
const LV_MAX = 50;
const LV_PH = ['Começo', 'Base', 'Evolução', 'Elite', 'Lenda'];
/* metal de cada fase: claro, médio, escuro, número e o brilho (rgb) */
const LV_MET = [{n: 'Ferro', a: '#D9DDE2', b: '#8A9099', c: '#3F434A', t: '#EEF0F2', g: '150,156,165'}, {n: 'Bronze', a: '#F4C394', b: '#C27A3E', c: '#6A3815', t: '#FFE4CC', g: '200,120,60'},
  {n: 'Prata', a: '#FFFFFF', b: '#BCC3CC', c: '#66707B', t: '#FFFFFF', g: '200,210,225'}, {n: 'Ouro', a: '#FFEA9C', b: '#F2B632', c: '#96610A', t: '#FFF3CC', g: '245,185,50'},
  {n: 'Brasa', a: '#FFD36B', b: '#FF6B2C', c: '#B8380E', t: '#FFE1B5', g: '255,107,44'}];
const XPR = {treino: 60, extra: 20, serie: 2, seriesMax: 25, prPct: 16, prMin: 15, prGainMax: 10, prComp: 1.25, prCap: 160, prMinPrev: 3, meta: 100, seq: 10, seqMax: 200, marcos: {4: 150, 8: 250, 12: 400, 26: 800, 52: 1500, 78: 2000}};
const lvXp = n => n <= 1 ? 0 : Math.round(Math.min(29.6 * Math.pow(n - 1, 2.1), 14.74 * Math.pow(n - 1, 2.5)) / 10) * 10;
const lvComp = ex => { const g = getEx(ex) || {}; return ['barra', 'smith', 'halter'].includes(g.e) || /agach|supino|terra|remada|desenv|leg-press|stiff|puxada|barra-fixa/.test(ex); };
const lvFem = () => !!(ST.profile && ST.profile.sex === 'Feminino');
const lvTier = n => { let i = 0; while (i < LV_T.length - 1 && LV_T[i + 1][2] <= n) i++; return i; };
const lvName = i => { const t = LV_T[i]; return (lvFem() && t[1]) || t[0]; };
const lvTitle = n => lvName(lvTier(n));
const lvPhase = i => Math.min(LV_PH.length - 1, Math.floor(i / 5));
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
  const key = D.length + '|' + (D.length ? D[D.length - 1].id + (D[D.length - 1].finishedAt || '') : '') + '|' + weeklyGoal() + '|' + JSON.stringify(ST.prefs.goalHist || []) + '|' + today() + '|' + lvFem();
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
  const tier = lvTier(level), nx = LV_T[tier + 1];
  const v = {xp, level, title: lvName(tier), tier, phase: lvPhase(tier), tA: LV_T[tier][2], span: (nx ? nx[2] : LV_MAX + 1) - LV_T[tier][2], nextA: nx ? nx[2] : null, nextT: nx ? lvName(tier + 1) : null, lo: lvXp(level), hi: level < LV_MAX ? lvXp(level + 1) : null, per, seq, bestSeq, shields, curMet, curDays, goal: weeklyGoal(), weeks, nTreinos: D.length, nPr: Object.values(per).reduce((a, b) => a + b.prs, 0)};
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
/* brasão: metal da fase, rebites e um brilho que passa. Cada fase soma um detalhe: Base ganha a estrela no topo,
   Evolução os brilhos piscando, Elite os raios girando e Lenda pega fogo (chamas, faíscas e o halo pulsando). */
const LV_FL = 'M0 0C-6-3-8-11-4-19C-3-14-1-12 0-11C0-17 2-23 5-27C6-19 9-14 8-7C7-2 4 0 0 0Z';
const LV_SP = 'M0-6L1.3-1.3L6 0L1.3 1.3L0 6L-1.3 1.3L-6 0L-1.3-1.3Z';
function lvEmblem(G, cls = ''){
  const u = 'e' + (++LV_UID); const ph = G.phase, M = LV_MET[ph]; const pos = G.level - G.tA, span = G.span;
  const vx = r => { const p = []; for (let a = -90; a < 270; a += 60){ const t = a * Math.PI / 180; p.push([50 + r * Math.cos(t), 55 + r * Math.sin(t)]); } return p; };
  let back = '', front = '';
  if (ph === 3) back += `<g class="lv-rays" fill="${M.a}" fill-opacity=".4">${Array.from({length: 12}, (_, i) => { const a = (i * 30 + 15) * Math.PI / 180, d = 3.2 * Math.PI / 180;
    const P = (r, x) => (50 + r * Math.cos(a + x)).toFixed(1) + ' ' + (55 + r * Math.sin(a + x)).toFixed(1); return `<path d="M${P(44, -d * 2)} L${P(66, 0)} L${P(44, d * 2)}Z"/>`; }).join('')}</g>`;
  if (ph === 4){ const T = [[-90, 1.15, 0], [-125, 1, .25], [-55, 1, .5], [-155, .8, .15], [-25, .8, .4], [180, .62, .3], [0, .62, .1]];
    const tongue = (k, sc, f, dl) => { const a = k * Math.PI / 180; return `<g transform="translate(${(50 + 37 * Math.cos(a)).toFixed(1)} ${(55 + 37 * Math.sin(a)).toFixed(1)}) rotate(${k + 90}) scale(${sc})"><path class="lv-fl" style="animation-delay:-${dl}s" fill="${f}" d="${LV_FL}"/></g>`; };
    back += T.map(([k, sc, dl]) => tongue(k, sc, `url(#${u}f)`, dl)).join('') + T.map(([k, sc, dl]) => tongue(k, sc * .6, '#FFE08A', dl + .2)).join('');
    front += [[30, 0], [58, .7], [44, 1.3], [70, 1.9], [38, 2.4]].map(([x, dl]) => `<circle class="lv-em" cx="${x}" cy="12" r="1.3" fill="#FFD36B" style="animation-delay:-${dl}s"/>`).join(''); }
  const rivets = vx(46).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="url(#${u}r)"/>`).join('');
  if (ph >= 1) front += `<path d="${(() => { const p = []; for (let i = 0; i < 10; i++){ const r = i % 2 ? 3 : 7, t = (-90 + i * 36) * Math.PI / 180; p.push((50 + r * Math.cos(t)).toFixed(1) + ' ' + (5 + r * Math.sin(t)).toFixed(1)); } return 'M' + p.join(' L') + 'Z'; })()}" fill="url(#${u}a)" stroke="${M.c}" stroke-width=".8"/>`;
  if (ph >= 2) front += [[86, 22, 0], [13, 84, 1.1], ...(ph >= 3 ? [[89, 82, 2]] : [])].map(([x, y, dl]) => `<g transform="translate(${x} ${y})"><path class="lv-tw" style="animation-delay:-${dl}s" fill="#FFFFFF" d="${LV_SP}"/></g>`).join('');
  const pw = span * 13 - 4, px = 50 - pw / 2;
  const pips = span > 1 ? Array.from({length: span}, (_, i) => `<rect x="${(px + i * 13).toFixed(1)}" y="110" width="9" height="4" rx="2" fill="${i <= pos ? M.a : 'rgba(255,255,255,.18)'}"/>`).join('') : '';
  const inner = ph === 4 ? ['#2B2620', '#15120F'] : ['#2A2C31', '#121316'];
  return `<svg class="lv-emb${ph === 4 ? ' hot' : ''}${cls ? ' ' + cls : ''}" viewBox="0 0 100 118" aria-hidden="true"><defs><linearGradient id="${u}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${M.a}"/><stop offset=".55" stop-color="${M.b}"/><stop offset="1" stop-color="${M.c}"/></linearGradient><linearGradient id="${u}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${inner[0]}"/><stop offset="1" stop-color="${inner[1]}"/></linearGradient><radialGradient id="${u}g"><stop offset="0" stop-color="rgb(${M.g})" stop-opacity=".5"/><stop offset="1" stop-color="rgb(${M.g})" stop-opacity="0"/></radialGradient><radialGradient id="${u}r" cx=".35" cy=".35"><stop offset="0" stop-color="${M.a}"/><stop offset="1" stop-color="${M.c}"/></radialGradient><linearGradient id="${u}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="${u}f" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#B8380E"/><stop offset=".5" stop-color="#FF6B2C"/><stop offset="1" stop-color="#FFC24A"/></linearGradient><clipPath id="${u}c"><path d="${lvHex(50, 55, 50)}"/></clipPath></defs>
    <circle class="lv-halo" cx="50" cy="55" r="58" fill="url(#${u}g)"/>${back}<path d="${lvHex(50, 55, 50)}" fill="url(#${u}a)"/><path d="${lvHex(50, 55, 42)}" fill="url(#${u}b)" stroke="${M.a}" stroke-opacity=".35" stroke-width="1"/>${rivets}
    <g clip-path="url(#${u}c)"><g transform="rotate(18 50 55)"><rect class="lv-shine" x="-40" y="-20" width="34" height="158" fill="url(#${u}s)"/></g></g>
    <text x="50" y="${G.level > 9 ? 68 : 69}" text-anchor="middle" class="lv-emb-n" fill="${M.t}" font-size="${G.level > 9 ? 36 : 40}">${G.level}</text>${front}${pips}</svg>`;
}
function lvPlate(G, pct){
  const u = 'p' + (++LV_UID); const rim = `${G.title} · NÍVEL ${G.level} · FORJA · `.toUpperCase(); const txt = rim.repeat(Math.max(2, Math.ceil(70 / rim.length)));
  return `<svg class="lv-plate" viewBox="0 0 160 160" aria-hidden="true"><defs><radialGradient id="${u}a" cx=".4" cy=".35"><stop offset="0" stop-color="#3A3C41"/><stop offset="1" stop-color="#1B1C1F"/></radialGradient><path id="${u}r" d="M80 80 m-62 0 a62 62 0 1 1 124 0 a62 62 0 1 1 -124 0"/><linearGradient id="${u}p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${LV_MET[G.phase].a}"/><stop offset="1" stop-color="${LV_MET[G.phase].c}"/></linearGradient></defs>
    <circle cx="80" cy="80" r="76" fill="url(#${u}a)" stroke="rgba(255,255,255,.08)"/><circle cx="80" cy="80" r="74" fill="none" stroke="#24262A" stroke-width="5"/>
    <circle cx="80" cy="80" r="74" fill="none" stroke="url(#${u}p)" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(1, Math.round(pct * 100))} 100" transform="rotate(-90 80 80)" class="lv-rimfill"/>
    <g class="lv-spin"><text class="lv-rimtxt" fill="#8E9095"><textPath href="#${u}r" textLength="389">${esc(txt.slice(0, 70))}</textPath></text></g>
    <circle cx="80" cy="80" r="50" fill="#141518" stroke="rgba(255,255,255,.06)"/><circle cx="80" cy="80" r="44" fill="none" stroke="rgba(255,255,255,.05)" stroke-dasharray="2 4"/>
    <text x="80" y="${G.level > 9 ? 93 : 94}" text-anchor="middle" class="lv-emb-n" fill="#F2F2F0" font-size="${G.level > 9 ? 40 : 46}">${G.level}</text><circle cx="80" cy="115" r="5" fill="#0E0F11" stroke="rgba(255,255,255,.12)"/></svg>`;
}
function levelCard(where){
  const G = game(); const pct = G.hi ? Math.min(1, (G.xp - G.lo) / (G.hi - G.lo)) : 1; const nextA = G.nextA, nextT = G.nextT;
  const ph = ` lv-ph${G.phase + 1}${G.title.length > 15 ? ' lv-long' : ''}" style="--lvA:${LV_MET[G.phase].a};--lvG:${LV_MET[G.phase].g}`;
  const stats = where === 'mini' ? '' : `<div class="lv-stats"><div><b class="num">${G.nTreinos}</b><span>treinos</span></div><div><b class="num">${G.nPr}</b><span>recordes</span></div><div><b class="num">+${fmtXp(xpWeek())}</b><span>XP na semana</span></div></div>`;
  const left = G.hi ? `faltam ${fmtXp(G.hi - G.xp)} para o nível ${G.level + 1}` : 'Topo alcançado';
  if (lvStyle() === 'c') return `<section class="lv-card lv-c${ph}"><button class="lv-top" data-act="lv-open" aria-label="Nível ${G.level}, ${G.title}. Ver a jornada">${lvPlate(G, pct)}
      <span class="grow"><span class="lv-k">Nível ${G.level} de ${LV_MAX}</span><b class="lv-t cond">${esc(G.title)}</b>${G.hi ? `<span class="lv-xp num">+${fmtXp(G.hi - G.xp)} XP</span><span class="lv-s">para o nível ${G.level + 1}</span>` : '<span class="lv-s">Topo alcançado</span>'}<span class="lv-s dim">${fmtXp(G.xp)} XP no total</span></span>${I.chev}</button>${stats}</section>`;
  return `<section class="lv-card lv-a${ph}"><i class="lv-glow" aria-hidden="true"></i>
    <button class="lv-top" data-act="lv-open" aria-label="Nível ${G.level}, ${G.title}. Ver a jornada">${lvEmblem(G)}<span class="grow"><span class="lv-k">Nível ${G.level} de ${LV_MAX} · ${LV_PH[G.phase]}</span><b class="lv-t lv-tg cond">${esc(G.title)}</b>${nextT ? `<span class="lv-s">Próximo título: <b>${esc(nextT)}</b>, no nível ${nextA}</span>` : ''}</span>${I.chev}</button>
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
  const tiers = LV_T.map((t, i) => { const a = t[2], b = (LV_T[i + 1] ? LV_T[i + 1][2] : LV_MAX + 1) - 1; const st = G.level > b ? 'done' : G.level >= a ? 'cur' : 'lock'; const M = LV_MET[lvPhase(i)];
    const lv = a === b ? `Nível ${a}` : b === a + 1 ? `Níveis ${a} e ${b}` : `Níveis ${a} a ${b}`;
    const head = i % 5 ? '' : `<div class="lv-phh${G.phase === i / 5 ? ' cur' : ''}"><i style="background:linear-gradient(135deg,${M.a},${M.c})"></i><span>Fase ${i / 5 + 1} · ${LV_PH[i / 5]}</span><em>${M.n}</em></div>`;
    return `${head}<div class="lv-row ${st}"><span class="lv-n num"${st !== 'lock' ? ` style="background:linear-gradient(135deg,${M.a},${M.c});color:${lvPhase(i) === 2 || lvPhase(i) === 3 ? '#1A1206' : '#fff'}"` : ''}>${i + 1}</span><span class="grow"><b>${esc(lvName(i))}</b><span>${lv} · a partir de ${fmtXp(lvXp(a))} XP</span></span><em>${st === 'cur' ? 'Atual' : st === 'done' ? 'Conquistado' : 'Bloqueado'}</em></div>`; }).join('');
  const rule = (a, b) => `<div class="lv-rule"><span>${a}</span><b class="num">${b}</b></div>`;
  return `<section style="margin-top:14px">${levelCard()}</section><section style="margin-top:14px">${streakCard()}</section>
    <section class="card"><div class="eyebrow">Como ganhar XP</div><div class="lv-rules">${rule('Treino concluído', '+60')}${rule('Cada série válida (até 25)', '+2')}${rule('Progressão: cada 1% acima da sua melhor marca', '+16')}${rule('Exercício composto (supino, agachamento, remada…)', '+25%')}${rule('Meta da semana batida', '+100')}${rule('Bônus de sequência, por semana', '+10 a +200')}${rule('Marcos: 4, 8, 12, 26, 52 e 78 semanas', '+150 a +2.000')}</div>
    <p class="tiny muted" style="margin:10px 0 0">A constância é a base: a sequência aumenta o bônus toda semana. Progredir nas cargas acelera, e conta o ganho em porcentagem, não o peso total, então ninguém sai na frente só por levantar mais. Treinos antigos contam desde o primeiro registro.</p></section>
    <section class="card"><div class="eyebrow">Títulos</div><p class="tiny muted" style="margin:6px 0 0">${LV_T.length} títulos em ${LV_PH.length} fases. O brasão muda de metal a cada fase.</p><div class="lv-tiers">${tiers}</div></section>`;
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
  const pt = lvTier(prev); const newTier = pt !== G.tier; const newPh = newTier && lvPhase(pt) !== G.phase;
  const tag = newPh ? `Título novo e começo da fase ${G.phase + 1}, ${LV_PH[G.phase]}` : newTier ? 'Título novo desbloqueado' : '';
  UI.sheet = {kind: 'lvup'};
  openSheet(`<div class="lvup lv-ph${G.phase + 1}"><div class="lvup-em">${lvEmblem(G, 'big')}</div><div class="lvup-k">Você subiu para o</div><div class="lvup-n num">Nível ${G.level}</div><div class="lvup-t cond${G.title.length > 15 ? ' long' : G.title.length > 10 ? ' mid' : ''}">${esc(G.title)}</div>
    ${tag ? `<span class="lvup-tag"><i style="background:linear-gradient(135deg,${LV_MET[G.phase].a},${LV_MET[G.phase].c})"></i>${tag}</span>` : ''}
    <p>${newTier ? '' : `Mais um passo como ${esc(G.title)}. `}${G.nextT ? `O próximo título, ${esc(G.nextT)}, chega no nível ${G.nextA}.` : G.level >= LV_MAX ? 'Você chegou ao topo da Forja.' : ''}</p>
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
    <button class="xpc-lv" data-act="lv-open"><span class="lv-badge sm num" style="background:linear-gradient(150deg,${LV_MET[G.phase].a},${LV_MET[G.phase].c});color:${G.phase === 2 || G.phase === 3 ? '#1A1206' : '#fff'}">${G.level}</span><span class="grow"><b>${esc(G.title)}</b><span class="lv-bar"><i style="width:${Math.round(pct * 100)}%"></i></span></span><span class="tiny muted num">${G.hi ? fmtXp(G.hi - G.xp) + ' XP' : 'topo'}</span></button></section>`;
}
