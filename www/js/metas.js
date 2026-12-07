// ================= Aba Metas e hábitos (v4.39) =================
/* No lugar do antigo botão Treinar (o treino do dia fica na aba Treinar, que é o antigo Início).
   Reúne nível, sequência, o dia de hoje (treino, água, hábitos), metas da semana, hábitos marcáveis,
   alertas e o relatório de progressão. Hábitos em ST.prefs.habits = {list: [{id, t, sub}], log: {data: [ids]}}. */
const HB_SUGG = () => { const R = typeof planRes === 'function' ? planRes() : null; return [
  {id: 'hb-creat', t: 'Creatina', sub: '3 a 5 g, qualquer hora do dia'},
  {id: 'hb-prot', t: 'Bater a proteína', sub: R && R.p ? `${Math.round(R.p)} g no dia, pelo seu plano` : 'a meta do seu plano de calorias'},
  {id: 'hb-sono', t: 'Dormir 7 horas ou mais', sub: 'o músculo cresce no descanso'},
  {id: 'hb-along', t: 'Alongar 10 minutos', sub: 'depois do treino ou antes de dormir'},
  {id: 'hb-pass', t: 'Caminhar 30 minutos', sub: 'ou 7 mil passos'},
]; };
const hbCfg = () => ST.prefs.habits || {list: [], log: {}};
const hbDone = (d = today()) => (hbCfg().log || {})[d] || [];
function hbSave(c){ const lim = isoDate(addDays(new Date(), -70)); Object.keys(c.log || {}).forEach(k => { if (k < lim) delete c.log[k]; }); ST.prefs.habits = c; saveState(); }
function ringM(v, max, col, lab, val, sub){ const pct = max ? Math.min(1, v / max) : 0;
  return `<div class="mt-ring"><div class="mt-r">${ring(Math.min(v, max || 1), max || 1, 84, 8, col)}<b class="num">${val}</b></div><span>${lab}</span>${sub ? `<small>${sub}</small>` : ''}</div>`; }
function vMetas(){
  const G = game(); const r = activeRoutine(); const td = today(); const plan = todayPlan(r);
  const trained = done().some(s => s.date === td); const open = openSession();
  const wkStart = isoDate(weekStartOf(new Date())); const daysIn = Math.round((new Date(td + 'T12:00') - new Date(wkStart + 'T12:00')) / 864e5) + 1;
  const W = typeof wtCalc === 'function' ? wtCalc() : null; const wOn = W && W.ok && ST.prefs.water && ST.prefs.water.on;
  const H = hbCfg(); const hd = hbDone().filter(id => H.list.some(x => x.id === id));
  const tRing = trained ? ringM(1, 1, 'var(--good)', 'Treino', 'Feito') : open ? ringM(.5, 1, 'var(--ember)', 'Treino', 'Agora') : plan.kind === 'rest' ? ringM(1, 1, 'var(--s3)', 'Treino', 'Folga') : ringM(0, 1, 'var(--ember)', 'Treino', 'Hoje');
  const wRing = wOn ? ringM(wtDrunk(), W.target, '#3D9BE9', 'Água', fmtL(wtDrunk()), `de ${fmtL(W.target)}`) : `<button class="mt-ring as-btn" data-act="wt-setup"><div class="mt-r">${ring(0, 1, 84, 8, '#3D9BE9')}<b>${I.plus}</b></div><span>Água</span><small>calcular</small></button>`;
  const hRing = H.list.length ? ringM(hd.length, H.list.length, 'var(--ember)', 'Hábitos', `${hd.length}/${H.list.length}`) : `<button class="mt-ring as-btn" data-act="hb-edit"><div class="mt-r">${ring(0, 1, 84, 8, 'var(--ember)')}<b>${I.plus}</b></div><span>Hábitos</span><small>criar</small></button>`;
  /* semana */
  let wDays = 0; if (wOn){ for (let i = 0; i < daysIn; i++){ const d = isoDate(addDays(new Date(wkStart + 'T12:00'), i)); if (wtDrunk(d) >= W.base) wDays++; } }
  let hTot = 0; for (let i = 0; i < daysIn; i++){ const d = isoDate(addDays(new Date(wkStart + 'T12:00'), i)); hTot += hbDone(d).filter(id => H.list.some(x => x.id === id)).length; }
  const hPct = H.list.length ? hTot / (H.list.length * daysIn) : 0;
  const goalRow = (t, sub, pct, col, right) => `<div class="mt-goal"><div class="row between"><b>${t}</b><span class="num">${right}</span></div><div class="mt-bar"><i style="width:${Math.round(Math.min(1, pct) * 100)}%;background:${col}"></i></div><small>${sub}</small></div>`;
  const left = Math.max(0, G.goal - G.curDays);
  return `<section class="mt-head"><h2>Metas e hábitos</h2><p class="small muted">${DIAS[new Date().getDay()]}, ${fmtD(td)}</p></section>
    ${levelCard('mini')}
    ${streakCard()}
    <section class="card"><div class="eyebrow">Hoje</div><div class="mt-rings">${tRing}${wRing}${hRing}</div></section>
    <section class="card"><div class="eyebrow">Metas da semana</div>
      ${goalRow('Treinos', G.curMet ? 'Meta batida. A sequência continua.' : `${left === 1 ? 'Falta 1 treino' : `Faltam ${left} treinos`} para fechar a semana`, G.curDays / G.goal, 'var(--ember)', `${Math.min(G.curDays, 7)}/${G.goal}`)}
      ${wOn ? goalRow('Água', `Dias com pelo menos a base de ${fmtL(W.base)}`, wDays / daysIn, '#3D9BE9', `${wDays}/${daysIn} dias`) : ''}
      ${H.list.length ? goalRow('Hábitos', `${hTot} de ${H.list.length * daysIn} marcados até hoje`, hPct, 'var(--ember)', `${Math.round(hPct * 100)}%`) : ''}</section>
    ${H.list.length ? `<section class="card"><div class="row between"><span class="eyebrow">Hábitos de hoje</span><button class="link" data-act="hb-edit">Editar</button></div>
      <div class="hb-list">${H.list.map(x => { const on = hd.includes(x.id); return `<button class="hb${on ? ' on' : ''}" data-act="hb-tog" data-id="${x.id}" role="checkbox" aria-checked="${on}"><span class="hb-box">${on ? I.check : ''}</span><span class="grow"><b>${esc(x.t)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span></button>`; }).join('')}</div></section>` : hbPromo()}
    <section><button class="set-btn" data-act="report-open"><span class="s-ic">${I.chart || svg('M4 19.5h16M6.5 16V11M11 16V6.5M15.5 16v-6M20 16V8.5')}</span><span class="grow"><b>Relatório de progressão</b><span class="sub">Semanal, quinzenal ou mensal, com nota e dicas</span></span>${I.chev}</button></section>
    <section><button class="set-btn" data-act="alerts-open"><span class="s-ic">${SI.bell || I.timer}</span><span class="grow"><b>Alertas e lembretes</b><span class="sub">${alSumLine()}</span></span>${I.chev}</button></section>`;
}
function hbPromo(){
  return `<section><div class="plan-promo hb-promo"><i class="glow g1" aria-hidden="true"></i><div class="eyebrow">Hábitos</div><h3>O que você quer cumprir todo dia?</h3>
    <p>Creatina, proteína, sono, passos, o que fizer diferença no seu resultado. Você marca com um toque e acompanha a semana aqui.</p>
    <div class="hb-mock" aria-hidden="true"><span><i class="on">${I.check}</i>Creatina</span><span><i class="on">${I.check}</i>Dormir 7 horas</span><span><i></i>Caminhar 30 min</span></div>
    <button class="btn primary" style="width:100%;margin-top:16px" data-act="hb-edit">Criar meus hábitos</button></div></section>`;
}
function alSumLine(){ const L = typeof alList === 'function' ? alList().filter(a => a.on) : []; return L.length ? `${L.length} ${L.length === 1 ? 'ligado' : 'ligados'}` : 'Treino, refeições, água e dias sem treinar'; }
function hbSheet(){
  const H = hbCfg(); const S = HB_SUGG().filter(x => !H.list.some(y => y.id === x.id));
  UI.sheet = {kind: 'habits'};
  openSheet(`${sheetHead('Hábitos', 'Seus hábitos diários')}
    <div class="list" style="margin-top:14px">${H.list.map(x => `<div class="hb-ed"><span class="grow"><b>${esc(x.t)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span><button class="icon sm" data-act="hb-del" data-id="${x.id}" aria-label="Tirar ${esc(x.t)}">${I.x}</button></div>`).join('') || '<p class="small muted" style="padding:12px">Nenhum hábito ainda. Crie o seu abaixo ou toque numa ideia.</p>'}</div>
    <div class="eyebrow" style="margin:18px 0 8px">Criar o seu</div><div class="row" style="gap:8px"><input class="field grow" id="hb-new" maxlength="40" placeholder="Ex.: Tomar sol 15 min"><button class="btn primary" data-act="hb-new">Adicionar</button></div>
    ${S.length ? `<div class="eyebrow" style="margin:18px 0 8px">Ideias para começar</div><div class="chips">${S.map(x => `<button class="chip" data-act="hb-add" data-id="${x.id}">${I.plus}${esc(x.t)}</button>`).join('')}</div>` : ''}`);
}
A['hb-tog'] = el => { const c = hbCfg(); c.log = c.log || {}; const td = today(); const L = new Set(c.log[td] || []); const id = el.dataset.id; L.has(id) ? L.delete(id) : L.add(id); c.log[td] = [...L]; hbSave(c); render(); Platform.haptic(L.has(id) ? 'success' : 'light'); };
A['hb-edit'] = () => hbSheet();
A['hb-add'] = el => { const c = hbCfg(); const x = HB_SUGG().find(y => y.id === el.dataset.id); if (x && !c.list.some(y => y.id === x.id)) c.list.push(x); hbSave(c); hbSheet(); render(); };
A['hb-del'] = el => { const c = hbCfg(); c.list = c.list.filter(y => y.id !== el.dataset.id); hbSave(c); hbSheet(); render(); };
A['hb-new'] = () => { const v = ($('#hb-new') || {}).value; const t = (v || '').trim(); if (!t){ toast('Escreva o hábito.'); return; } const c = hbCfg(); c.list.push({id: uid('hb'), t, sub: ''}); hbSave(c); hbSheet(); render(); };
