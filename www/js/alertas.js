// ================= Alertas e lembretes (v4.38) =================
/* Lembretes com horário e texto personalizado: treino, refeições, água, suplemento, um aviso quando
   a pessoa fica dias sem treinar e lembretes livres. Ficam em ST.prefs.alerts = {list: [...]}.
   Entrega:
   - App Android: notificações locais agendadas no próprio celular (tocam com o app fechado).
   - Navegador ou app instalado pelo navegador: o próprio app confere os horários enquanto está aberto
     ou em segundo plano e avisa; fechado de vez, o navegador não deixa um site agendar avisos.
   - Dentro do Claude: o aviso aparece no próprio app enquanto ele está aberto. */
const AL_KINDS = {
  treino: {n: 'Treino', ic: 'M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11', msg: 'Hoje é {treino}. Bora treinar?'},
  refeicao: {n: 'Refeição', ic: 'M7 3v8a2 2 0 0 0 2 2v8M11 3v8M7 7h4M16 3c-1.7 1.3-2.5 3.6-2.5 6.5 0 1.7.9 2.5 2.5 2.5V21', msg: 'Hora de comer. Capriche na proteína.'},
  agua: {n: 'Água', ic: 'M12 3.2s6.2 6.6 6.2 10.8a6.2 6.2 0 0 1-12.4 0C5.8 9.8 12 3.2 12 3.2z', msg: 'Hora da água: um copo de {copo} ml.'},
  suplemento: {n: 'Suplemento', ic: 'M8.5 3.5h7v4l1.5 2v10a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1v-10l1.5-2zM8.5 7.5h7M7 13h10', msg: 'Hora da creatina.'},
  inativo: {n: 'Dias sem treinar', ic: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', msg: 'Já são {dias} dias sem treinar. Que tal hoje?'},
  livre: {n: 'Lembrete', ic: 'M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10 20a2 2 0 0 0 4 0', msg: ''},
};
const AL_DEFAULT = () => [
  {id: 'al-treino', kind: 'treino', on: false, title: 'Hora do treino', msg: AL_KINDS.treino.msg, t: '18:00', days: 'agenda'},
  {id: 'al-cafe', kind: 'refeicao', on: false, title: 'Café da manhã', msg: 'Bom dia! Hora do café da manhã.', t: '07:30', days: [0, 1, 2, 3, 4, 5, 6]},
  {id: 'al-almoco', kind: 'refeicao', on: false, title: 'Almoço', msg: 'Hora do almoço. Capriche na proteína.', t: '12:30', days: [0, 1, 2, 3, 4, 5, 6]},
  {id: 'al-lanche', kind: 'refeicao', on: false, title: 'Lanche', msg: 'Hora do lanche.', t: '16:00', days: [1, 2, 3, 4, 5]},
  {id: 'al-jantar', kind: 'refeicao', on: false, title: 'Jantar', msg: 'Hora do jantar.', t: '20:00', days: [0, 1, 2, 3, 4, 5, 6]},
  {id: 'al-agua', kind: 'agua', on: false, title: 'Beber água', msg: AL_KINDS.agua.msg, from: '08:00', to: '20:00', every: 120, days: [0, 1, 2, 3, 4, 5, 6]},
  {id: 'al-supl', kind: 'suplemento', on: false, title: 'Creatina', msg: 'Hora da creatina.', t: '09:00', days: [0, 1, 2, 3, 4, 5, 6]},
  {id: 'al-inativo', kind: 'inativo', on: false, title: 'Dias sem treinar', msg: AL_KINDS.inativo.msg, t: '19:00', n: 3},
];
const DL1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
function alList(){ const a = ST.prefs.alerts; return a && Array.isArray(a.list) ? a.list : AL_DEFAULT(); }
function alSave(list){ ST.prefs.alerts = {list}; saveState(); alSync(); }
const hm = s => { const [h, m] = String(s || '').split(':').map(Number); return h >= 0 && h < 24 && m >= 0 && m < 60 ? [h, m] : null; };
const hmTxt = n => `${pad2(Math.floor(n / 60))}:${pad2(n % 60)}`;
/* dias da semana do alerta: lista, ou os dias da agenda (treino) */
function alDays(a){ if (a.days === 'agenda'){ const r = activeRoutine(); return r && hasSchedule(r) ? WEEK.filter(d => r.workouts.some(w => w.id === r.dias[d])) : [1, 2, 3, 4, 5]; } return Array.isArray(a.days) ? a.days : WEEK.slice(); }
/* horários do dia (em minutos) */
function alTimes(a){
  if (a.kind === 'agua'){ const f = hm(a.from), t = hm(a.to); if (!f || !t) return []; const s = f[0] * 60 + f[1], e = t[0] * 60 + t[1], st = Math.max(30, +a.every || 120); const L = []; for (let x = s; x <= e && L.length < 16; x += st) L.push(x); return L; }
  const x = hm(a.t); return x ? [x[0] * 60 + x[1]] : [];
}
const lastTrainDate = () => { const d = done()[0]; return d ? d.date : null; };
const daysSince = date => date ? Math.round((new Date(today() + 'T12:00') - new Date(date + 'T12:00')) / 864e5) : null;
/* texto final, com as trocas {treino}, {copo}, {meta}, {dias} */
function alText(a, day){
  const r = activeRoutine(); const w = r && hasSchedule(r) && day != null ? r.workouts.find(x => x.id === r.dias[day]) : (r ? suggested(r) : null);
  const R = typeof wtCalc === 'function' ? wtCalc() : null; const ds = daysSince(lastTrainDate());
  return String(a.msg || AL_KINDS[a.kind].msg || '').replace(/\{treino\}/g, w ? w.nome : 'dia de treino').replace(/\{copo\}/g, (ST.prefs.water && ST.prefs.water.cup) || 250).replace(/\{meta\}/g, R && R.ok ? fmtL(R.target) : 'sua meta').replace(/\{dias\}/g, ds != null ? ds : a.n || 3).trim() || a.title;
}
function alSummary(a){
  if (a.kind === 'inativo') return `Depois de ${a.n || 3} dias sem treinar, às ${a.t}`;
  const d = alDays(a); const dd = a.days === 'agenda' ? 'nos dias da agenda' : d.length === 7 ? 'todo dia' : d.length === 5 && !d.includes(0) && !d.includes(6) ? 'de segunda a sexta' : d.map(x => DIA3[x]).join(', ');
  if (a.kind === 'agua') return `De ${a.from} às ${a.to}, a cada ${(+a.every || 120) % 60 ? fmtN((+a.every || 120) / 60) + ' h' : (+a.every || 120) / 60 + ' h'} · ${dd}`;
  return `${a.t} · ${dd}`;
}
/* ---------- entrega ---------- */
function alSync(){
  if (!Platform.isNative) return;
  const items = []; const list = alList().filter(a => a.on);
  list.forEach((a, i) => {
    const base = 8000 + i * 40; let k = 0;
    if (a.kind === 'inativo'){
      const last = lastTrainDate(); const x = hm(a.t); if (!x) return;
      const at = new Date((last || today()) + 'T00:00'); at.setDate(at.getDate() + (+a.n || 3)); at.setHours(x[0], x[1], 0, 0);
      if (at < new Date()){ at.setFullYear(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()); if (at < new Date()) at.setDate(at.getDate() + 1); }
      items.push({id: base, title: a.title, body: alText(a), at}); return;
    }
    const days = alDays(a); const times = alTimes(a);
    days.forEach(d => times.forEach(m => { if (k < 40) items.push({id: base + k++, title: a.title, body: alText(a, d), on: {weekday: d + 1, hour: Math.floor(m / 60), minute: m % 60}}); }));
  });
  try { if (typeof rpNotifItems === 'function') items.push(...rpNotifItems()); } catch (e) {}
  Platform.scheduleAlerts(items.slice(0, 300));
}
/* navegador: confere a cada 20 s; avisa uma vez por horário (até 3 min de atraso) */
function alFire(a, body){
  const vis = document.visibilityState === 'visible';
  if (!vis && Platform.canNotify()) Platform.notify(a.title, body, 'forja-al-' + a.id);
  else alBanner(a, body);
}
function alBanner(a, body){
  let el = $('#albanner'); if (!el){ el = document.createElement('div'); el.id = 'albanner'; el.className = 'albanner'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.innerHTML = `<span class="al-ic">${svg((AL_KINDS[a.kind] || AL_KINDS.livre).ic)}</span><span class="grow"><b>${esc(a.title)}</b><span>${esc(body)}</span></span><button data-act="al-banner-x" aria-label="Fechar">${I.x}</button>`;
  el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); Platform.haptic('medium'); try { Platform.alarm(); } catch (e) {}
  clearTimeout(alBanner.t); alBanner.t = setTimeout(() => { el.hidden = true; }, 12000);
}
function alTick(){
  if (Platform.isNative || !booted) return;
  const now = new Date(), td = today(), cur = now.getHours() * 60 + now.getMinutes(), wd = now.getDay();
  const fired = k => lsGet(k); const mark = k => { lsSet(k, '1'); };
  alList().filter(a => a.on).forEach(a => {
    if (a.kind === 'inativo'){
      const ds = daysSince(lastTrainDate()); const x = hm(a.t); if (ds == null || ds < (+a.n || 3) || !x) return;
      if (cur >= x[0] * 60 + x[1] && !fired(`forja.alf.${a.id}.${td}`)){ mark(`forja.alf.${a.id}.${td}`); alFire(a, alText(a)); }
      return;
    }
    if (!alDays(a).includes(wd)) return;
    alTimes(a).forEach(m => { const k = `forja.alf.${a.id}.${td}.${m}`; if (cur >= m && cur - m <= 3 && !fired(k)){ mark(k); if (a.kind === 'agua' && typeof wtCalc === 'function'){ const R = wtCalc(); if (R.ok && wtDrunk() >= R.target) return; } alFire(a, alText(a, wd)); } });
  });
}
setInterval(alTick, 20000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(alTick, 800); });
/* limpa marcas antigas uma vez por dia */
try { const lim = isoDate(addDays(new Date(), -3)); Object.keys(localStorage).filter(k => k.startsWith('forja.alf.')).forEach(k => { const d = k.split('.')[3]; if (d && d < lim) localStorage.removeItem(k); }); } catch (e) {}

/* ---------- tela ---------- */
function alDelivery(){
  if (Platform.isNative) return {ok: true, txt: 'Os alertas tocam no celular mesmo com o app fechado.'};
  if (Platform.isArtifact) return {ok: false, txt: 'Aqui dentro do Claude, os alertas aparecem só com o MalhAí aberto. No app Android eles tocam mesmo com o app fechado.'};
  const p = Platform.restNotify();
  if (p === 'granted') return {ok: true, txt: 'No navegador, os alertas tocam com o MalhAí aberto ou em segundo plano. Com o app fechado de vez, só o app Android consegue avisar.'};
  if (p === 'denied') return {ok: false, txt: 'As notificações estão bloqueadas nas configurações do navegador. Os alertas aparecem só com o MalhAí na tela.'};
  return {ok: false, ask: true, txt: 'Permita as notificações para os alertas tocarem com o MalhAí em segundo plano.'};
}
PAGES.alerts = {title: () => 'Alertas e lembretes', view: () => {
  const L = alList(); const dv = alDelivery();
  const row = a => { const k = AL_KINDS[a.kind] || AL_KINDS.livre; return `<div class="al-row${a.on ? ' on' : ''}"><button class="al-main" data-act="al-edit" data-id="${a.id}"><span class="al-ic">${svg(k.ic)}</span><span class="grow"><b>${esc(a.title)}</b><span class="sub">${esc(alSummary(a))}</span></span></button><button class="al-sw" data-act="al-tog" data-id="${a.id}" role="switch" aria-checked="${!!a.on}" aria-label="${a.on ? 'Desligar' : 'Ligar'} ${esc(a.title)}"><i></i></button></div>`; };
  const grp = (t, f) => { const x = L.filter(f); return x.length ? `<section class="s-group"><div class="eyebrow">${t}</div><div class="list">${x.map(row).join('')}</div></section>` : ''; };
  return `<section style="margin-top:14px"><p class="ink2 small" style="margin:0 4px">Escolha o horário e escreva a mensagem do seu jeito. O app lembra do treino, das refeições, da água e de você quando ficar dias sem treinar.</p></section>
    <section class="al-dv${dv.ok ? ' ok' : ''}">${SI.bell || ''}<span class="grow">${dv.txt}</span>${dv.ask ? '<button class="btn primary sm" data-act="al-perm">Permitir</button>' : ''}</section>
    ${grp('Treino', a => a.kind === 'treino' || a.kind === 'inativo')}${grp('Alimentação', a => a.kind === 'refeicao' || a.kind === 'suplemento')}${grp('Água', a => a.kind === 'agua')}${grp('Seus lembretes', a => a.kind === 'livre')}
    <section><button class="btn block" data-act="al-new">${I.plus}Novo lembrete</button></section>`;
}};
function alEdit(id, fresh){
  const L = alList(); let a = L.find(x => x.id === id);
  if (!UI.sheet || UI.sheet.kind !== 'alert' || UI.sheet.id !== id) UI.sheet = {kind: 'alert', id, fresh: !!fresh, d: JSON.parse(JSON.stringify(a || {id, kind: 'livre', on: true, title: '', msg: '', t: '09:00', days: WEEK.slice()}))};
  const S = UI.sheet, d = S.d, k = AL_KINDS[d.kind] || AL_KINDS.livre;
  const vars = d.kind === 'treino' ? '{treino} vira o nome do treino do dia.' : d.kind === 'agua' ? '{copo} vira o tamanho do seu copo e {meta}, a meta de água do dia.' : d.kind === 'inativo' ? '{dias} vira quantos dias você está sem treinar.' : '';
  const dayChips = d.kind === 'inativo' ? '' : `<div class="wt-f"><span>Dias</span><div class="al-days">${d.kind === 'treino' ? `<button class="chip" data-act="al-days" data-v="agenda" aria-pressed="${d.days === 'agenda'}">Dias da agenda</button>` : ''}${[1, 2, 3, 4, 5, 6, 0].map(x => `<button class="al-day" data-act="al-days" data-v="${x}" aria-pressed="${d.days !== 'agenda' && (d.days || []).includes(x)}" aria-label="${DIAS[x]}">${DL1[x]}</button>`).join('')}</div></div>`;
  const timeF = d.kind === 'agua' ? `<div class="wt-grid"><label class="wt-f"><span>Das</span><input class="field" type="time" id="al-from" value="${esc(d.from || '08:00')}"></label><label class="wt-f"><span>Até</span><input class="field" type="time" id="al-to" value="${esc(d.to || '20:00')}"></label></div>
      <div class="wt-f"><span>A cada</span><div class="chips">${[60, 90, 120, 180].map(v => `<button class="chip" data-act="al-every" data-v="${v}" aria-pressed="${(+d.every || 120) === v}">${v % 60 ? fmtN(v / 60) : v / 60} h</button>`).join('')}</div></div>`
    : `<label class="wt-f"><span>Horário</span><input class="field" type="time" id="al-t" value="${esc(d.t || '09:00')}"></label>`;
  openSheet(`${sheetHead(k.n, fresh ? 'Novo lembrete' : 'Editar alerta')}
    <div class="stack" style="gap:16px;margin-top:16px">
      <label class="wt-f"><span>Título</span><input class="field" id="al-title" maxlength="40" value="${esc(d.title || '')}" placeholder="Ex.: Tomar creatina"></label>
      <label class="wt-f"><span>Mensagem</span><textarea class="field" id="al-msg" rows="2" maxlength="140" placeholder="O que o aviso vai dizer">${esc(d.msg || '')}</textarea>${vars ? `<small>${vars}</small>` : ''}</label>
      ${d.kind === 'inativo' ? `<div class="wt-f"><span>Avisar depois de</span><div class="chips">${[2, 3, 4, 5, 7].map(v => `<button class="chip" data-act="al-n" data-v="${v}" aria-pressed="${(+d.n || 3) === v}">${v} dias</button>`).join('')}</div></div>` : ''}
      ${timeF}${dayChips}
      <div class="al-prev"><span class="eyebrow">Prévia</span><b>${esc(d.title || 'Lembrete')}</b><span id="al-pv">${esc(alText(d, new Date().getDay()))}</span></div>
    </div>
    <div class="sheet-foot"><button class="btn primary block" data-act="al-save">${d.on || fresh ? 'Salvar' : 'Salvar e ligar'}</button><div class="row" style="gap:8px;margin-top:8px"><button class="btn ghost grow" data-act="al-test">Testar agora</button>${d.kind === 'livre' && !fresh ? '<button class="btn ghost grow danger" data-act="al-del">Excluir</button>' : ''}</div></div>`);
}
function alKeep(){ const S = UI.sheet; if (!S || S.kind !== 'alert') return; const d = S.d; const v = id => { const e = $('#' + id); return e ? e.value : null; };
  if (v('al-title') != null) d.title = v('al-title').trim(); if (v('al-msg') != null) d.msg = v('al-msg').trim(); if (v('al-t')) d.t = v('al-t'); if (v('al-from')) d.from = v('al-from'); if (v('al-to')) d.to = v('al-to'); }
async function alAskPerm(){ if (Platform.isArtifact) return; const st = Platform.restNotify(); if (st === 'granted' || st === 'denied' || st === 'none') return; const ok = await Platform.askNotify(); if (ok) alSync(); if (curPage()?.type === 'alerts' && canRerender()) render(); }
A['alerts-open'] = el => { push({type: 'alerts'}); const k = el && el.dataset && el.dataset.k; if (k){ const a = alList().find(x => x.kind === k); if (a) setTimeout(() => alEdit(a.id), 60); } };
A['al-tog'] = el => { const L = alList().map(x => ({...x})); const a = L.find(x => x.id === el.dataset.id); if (!a) return; a.on = !a.on; alSave(L); render(); Platform.haptic('light'); if (a.on){ alAskPerm(); toast(`${a.title}: ${alSummary(a)}`); } };
A['al-edit'] = el => alEdit(el.dataset.id);
A['al-new'] = () => alEdit(uid('al'), true);
A['al-days'] = el => { alKeep(); const d = UI.sheet.d; const v = el.dataset.v; if (v === 'agenda') d.days = d.days === 'agenda' ? [1, 2, 3, 4, 5] : 'agenda'; else { const x = +v; let L = d.days === 'agenda' ? alDays(d).slice() : (d.days || []).slice(); L = L.includes(x) ? L.filter(y => y !== x) : L.concat(x); d.days = L.sort(); } alEdit(d.id, UI.sheet.fresh); };
A['al-every'] = el => { alKeep(); UI.sheet.d.every = +el.dataset.v; alEdit(UI.sheet.d.id, UI.sheet.fresh); };
A['al-n'] = el => { alKeep(); UI.sheet.d.n = +el.dataset.v; alEdit(UI.sheet.d.id, UI.sheet.fresh); };
A['al-save'] = () => {
  alKeep(); const S = UI.sheet, d = S.d;
  if (!d.title){ toast('Dê um título ao lembrete.'); return; }
  if (d.kind === 'agua' ? !(hm(d.from) && hm(d.to) && alTimes(d).length) : !hm(d.t)){ toast('Confira o horário.'); return; }
  if (d.kind !== 'inativo' && d.days !== 'agenda' && !(d.days || []).length){ toast('Escolha pelo menos um dia.'); return; }
  d.on = true; const L = alList().map(x => ({...x})); const i = L.findIndex(x => x.id === d.id); if (i >= 0) L[i] = d; else L.push(d);
  alSave(L); closeSheet(); render(); Platform.haptic('success'); toast(`${d.title}: ${alSummary(d)}`); alAskPerm();
};
A['al-test'] = () => { alKeep(); const d = UI.sheet.d; const body = alText(d, new Date().getDay()); if (Platform.isNative || (Platform.canNotify() && document.visibilityState !== 'visible')) Platform.notify(d.title || 'Lembrete', body, 'forja-al-test'); alBanner(d, body); };
A['al-del'] = () => { const id = UI.sheet.d.id; alSave(alList().filter(x => x.id !== id)); closeSheet(); render(); toast('Lembrete excluído'); };
A['al-perm'] = () => alAskPerm();
A['al-banner-x'] = () => { const el = $('#albanner'); if (el) el.hidden = true; };
document.addEventListener('input', ev => { const t = ev.target; if (!t || !UI.sheet || UI.sheet.kind !== 'alert' || (t.id !== 'al-msg' && t.id !== 'al-title')) return; alKeep(); const pv = $('#al-pv'); if (pv) pv.textContent = alText(UI.sheet.d, new Date().getDay()); });
/* treino salvo: reagenda o aviso de dias sem treinar (no Android) */
{ const ss = saveSession; let t = null; saveSession = function(s){ const r = ss.apply(this, arguments); if (s && s.status === 'done' && Platform.isNative){ clearTimeout(t); t = setTimeout(() => { try { alSync(); } catch (e) {} }, 800); } return r; }; }
