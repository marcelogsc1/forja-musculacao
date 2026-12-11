// ================= Água (v4.38) =================
/* Meta de água do dia: quanto beber (copos, garrafas, chá, café e outras bebidas contam).
   Conta, em três partes:
   1. Base: a referência da EFSA (2010) para água total por dia é 2,0 L para mulheres e 2,5 L para homens,
      a mesma para idosos. Corpos maiores precisam de mais, então a base é o maior valor entre a referência
      e 35 ml por kg de peso (regra clínica usada para adultos). Cerca de 20% da água total vem da comida,
      por isso o que se bebe é 80% desse total.
   2. Gestação soma 300 ml e amamentação 700 ml à água total (EFSA).
   3. Dia de treino: soma o suor perdido no treino, pela taxa de suor por hora vezes a duração do treino.
      Sem medida própria, usa uma estimativa (pouco 0,4, médio 0,6, muito 0,9 L/h); o teste do suor
      (peso antes e depois, mais o que bebeu) troca a estimativa pela taxa real (ACSM 2007).
   Também mostra quanto beber antes do treino (5 a 7 ml/kg umas 4 h antes, ACSM) e quanto repor depois
   do teste do suor (1,5 L por kg perdido). Dados em ST.prefs.water: {on, kg, preg, sweat, rate, cup, log}. */
const WT_SWEAT = {pouco: [.4, 'Pouco', 'academia fresca, treino tranquilo'], medio: [.6, 'Médio', 'camiseta úmida no fim'], muito: [.9, 'Muito', 'pinga suor, lugar quente']};
const WT_CUPS = [200, 250, 300, 350, 500];
const I_DROP = svg('M12 3.2s6.2 6.6 6.2 10.8a6.2 6.2 0 0 1-12.4 0C5.8 9.8 12 3.2 12 3.2z');
const wtCfg = () => ST.prefs.water || {};
const wtSex = () => { const s = ST.profile && ST.profile.sex; return s === 'Feminino' || s === 'F' ? 'F' : s === 'Masculino' || s === 'M' ? 'M' : (wtCfg().sex || null); };
const wtKg = () => { const lw = typeof lastWeight === 'function' ? lastWeight() : null; return lw && lw.kg ? +lw.kg : (wtCfg().kg ? +wtCfg().kg : null); };
const fmtL = ml => fmtN(Math.round(ml / 100) / 10) + ' L';
/* treino de hoje: o feito (duração real), o em andamento ou o da agenda */
function wtTrain(){
  const td = today(); const D = done().filter(s => s.date === td);
  if (D.length){ const m = D.reduce((a, s) => a + (sessMins(s) || 0), 0); return {mins: m >= 10 ? Math.min(m, 240) : trainStats().min, kind: 'done'}; }
  const o = openSession(); if (o){ const w = findWorkout(o.routine, o.workout); return {mins: w ? wMins(w) : trainStats().min, kind: 'open'}; }
  const r = activeRoutine(); if (r && hasSchedule(r)){ const w = scheduledOn(r, new Date()); if (w) return {mins: wMins(w), kind: 'plan', w}; }
  return null;
}
function wtCalc(){
  const c = wtCfg(), kg = wtKg(), sex = wtSex();
  if (!kg || !sex) return {ok: false, kg, sex};
  const ai = sex === 'F' ? 2000 : 2500; const byKg = Math.round(kg * 35); const total = Math.max(ai, byKg);
  const extra = sex === 'F' ? (c.preg === 'gest' ? 300 : c.preg === 'lact' ? 700 : 0) : 0;
  const base = r50((total + extra) * 0.8);
  const rate = c.rate ? +c.rate : WT_SWEAT[c.sweat || 'medio'][0];
  const tr = wtTrain(); const train = tr ? r50(rate * tr.mins / 60 * 1000) : 0;
  return {ok: true, kg, sex, ai, byKg, total, extra, base, rate, measured: !!c.rate, tr, train, target: base + train, pre: [r50(kg * 5), r50(kg * 7)]};
}
const wtDrunk = (d = today()) => +((wtCfg().log || {})[d] || 0);
function wtAdd(ml){
  const c = ST.prefs.water = ST.prefs.water || {}; const log = c.log = c.log || {}; const td = today();
  log[td] = Math.max(0, Math.min(9000, (+log[td] || 0) + ml));
  const lim = isoDate(addDays(new Date(), -45)); Object.keys(log).forEach(k => { if (k < lim) delete log[k]; });
  saveState(); Platform.haptic('light');
}
/* v4.44: na aba Nutrição o cartão é compacto (uma linha, abaixo dos cardápios): quanto já foi, a barra e o botão de
   um copo. O resto (outras quantidades, de onde vem a meta, teste do suor, lembrete e ajuste) fica na folha de detalhes. */
/* v4.52: cartão maior, do tamanho dos outros da aba: quanto já foi, os copos do dia, de onde vem a meta e dois botões.
   O resto (como calculamos, teste do suor, lembrete e ajuste) continua na folha de detalhes. */
const WT_GLASS = 'M6 3h12l-1.4 16.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z';
function waterCard(){
  const c = wtCfg(); const R = wtCalc();
  if (!c.on || !R.ok) return `<section><button class="wt-cta" data-act="wt-setup">${I_DROP}<span class="grow"><b>Quanta água você precisa?</b><span class="sub">Calculada pelo seu peso, treino e rotina, com lembretes se quiser</span></span>${I.chev}</button></section>`;
  const got = wtDrunk(), cup = c.cup || 250, pct = Math.min(1, got / R.target); const done_ = got >= R.target;
  const nC = Math.max(1, Math.min(12, Math.ceil(R.target / cup))); const full = got / cup;
  const glasses = Array.from({length: nC}, (_, i) => { const f = Math.max(0, Math.min(1, full - i)); return `<i class="wt-g${f >= 1 ? ' on' : ''}" style="--f:${Math.round(f * 100)}%"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${WT_GLASS}"/></svg></i>`; }).join('');
  const left = done_ ? 'Meta do dia batida' : `Faltam ${fmtL(R.target - got)}, uns ${Math.ceil((R.target - got) / cup)} copos`;
  const why = `Base ${fmtL(R.base)}${R.train ? ` + treino ${fmtL(R.train)}` : ''}`;
  return `<section class="wt-card wt-c${done_ ? ' full' : ''}"><button class="wt-top" data-act="wt-more" aria-label="Água de hoje: ${fmtL(got)} de ${fmtL(R.target)}. Ver detalhes">
      <span class="wt-hd">${I_DROP}<span class="eyebrow">Água de hoje</span><span class="wt-why">${why}</span>${I.chev}</span>
      <span class="wt-big"><b class="num">${fmtL(got)}</b><small>de ${fmtL(R.target)}</small><span class="wt-pc num">${Math.round(pct * 100)}%</span></span>
      <span class="wt-gl" aria-hidden="true">${glasses}</span>
      <span class="wt-left">${left}</span></button>
    <div class="wt-act"><button class="btn sm wt-add" data-act="wt-add" data-ml="${cup}">+ ${cup} ml</button><button class="btn sm wt-add" data-act="wt-add" data-ml="500">+ 500 ml</button>${got ? `<button class="btn ghost sm wt-sub" data-act="wt-add" data-ml="-${cup}" aria-label="Tirar ${cup} ml">−</button>` : ''}</div></section>`;
}
function wtDetails(){
  const c = wtCfg(); const R = wtCalc(); if (!c.on || !R.ok) return wtSetup();
  const got = wtDrunk(), cup = c.cup || 250; const done_ = got >= R.target;
  const tl = R.tr ? (R.tr.kind === 'done' ? 'treino de hoje' : R.tr.kind === 'open' ? 'treino em andamento' : `treino da agenda (${esc(R.tr.w.nome)})`) : '';
  UI.sheet = {kind: 'wtday'};
  openSheet(`${sheetHead('Água', 'Água de hoje')}
    <div class="wt-main"><div class="wt-ring">${ring(Math.min(got, R.target), R.target, 112, 10, done_ ? 'var(--good)' : '#3D9BE9')}<div class="wt-in"><b class="num">${fmtL(got)}</b><span>de ${fmtL(R.target)}</span></div></div>
      <div class="wt-side"><div class="wt-left">${done_ ? '<b>Meta do dia batida.</b>' : `<b>Faltam ${fmtL(R.target - got)}</b><span>uns ${Math.ceil((R.target - got) / cup)} copos de ${cup} ml</span>`}</div>
        <div class="wt-btns"><button class="btn primary sm" data-act="wt-add" data-ml="${cup}">+ ${cup} ml</button><button class="btn sm" data-act="wt-add" data-ml="500">+ 500 ml</button>${got ? `<button class="btn ghost sm" data-act="wt-add" data-ml="-${cup}" aria-label="Tirar ${cup} ml">−</button>` : ''}</div></div></div>
    <div class="wt-parts"><span>Base <b class="num">${fmtL(R.base)}</b></span>${R.train ? `<span>Treino <b class="num">+${fmtL(R.train)}</b></span>` : '<span class="muted">Sem treino hoje</span>'}<button class="link" data-act="wt-how">Como calculamos</button></div>
    ${R.tr && R.tr.kind === 'plan' ? `<p class="wt-tip">${I_DROP}<span>Dia de ${tl}: beba de ${R.pre[0]} a ${R.pre[1]} ml umas 4 horas antes de treinar.</span></p>` : ''}
    ${!R.measured ? '<button class="wt-tip as-btn" data-act="wt-sweat"><span>A parte do treino é estimada. Faça o teste do suor para usar a sua taxa real.</span>' + I.chev + '</button>' : ''}
    <div class="row between wt-foot"><button class="link wt-alert" data-act="alerts-open" data-k="agua">${SI.bell || ''}Lembrar de beber água</button><button class="link" data-act="wt-setup">Ajustar a meta</button></div>`);
}
/* ajuste */
function wtSetup(){
  const c = wtCfg(); const lw = typeof lastWeight === 'function' ? lastWeight() : null; const sexP = ST.profile && ST.profile.sex;
  UI.sheet = {kind: 'water', sex: UI.sheet && UI.sheet.kind === 'water' ? UI.sheet.sex : (wtSex() || ''), preg: UI.sheet && UI.sheet.kind === 'water' ? UI.sheet.preg : (c.preg || ''), sweat: UI.sheet && UI.sheet.kind === 'water' ? UI.sheet.sweat : (c.sweat || 'medio'), cup: UI.sheet && UI.sheet.kind === 'water' ? UI.sheet.cup : (c.cup || 250), kg: UI.sheet && UI.sheet.kind === 'water' ? UI.sheet.kg : (lw ? lw.kg : (c.kg || ''))};
  const S = UI.sheet; const chip = (k, v, l) => `<button class="chip" data-act="wt-opt" data-k="${k}" data-v="${v}" aria-pressed="${String(S[k]) === String(v)}">${l}</button>`;
  openSheet(`${sheetHead('Água', 'Sua meta de água')}
    <p class="small ink2" style="margin:10px 0 0">A meta muda sozinha nos dias de treino. Tudo o que você bebe conta: água, chá, café, suco e leite.</p>
    <div class="stack" style="gap:16px;margin-top:16px">
      <label class="wt-f"><span>Peso (kg)</span><input class="field" id="wt-kg" inputmode="decimal" value="${esc(S.kg ? fmtN(S.kg) : '')}" placeholder="ex.: 72"${lw ? ' readonly' : ''}>${lw ? `<small>Do seu último registro (${fmtD(lw.date)}). Para mudar, registre o peso em Corpo.</small>` : ''}</label>
      ${!(sexP === 'Feminino' || sexP === 'Masculino' || sexP === 'F' || sexP === 'M') ? `<div class="wt-f"><span>Sexo</span><div class="chips">${chip('sex', 'F', 'Feminino')}${chip('sex', 'M', 'Masculino')}</div></div>` : ''}
      ${S.sex === 'F' ? `<div class="wt-f"><span>Gestação ou amamentação</span><div class="chips">${chip('preg', '', 'Nenhuma')}${chip('preg', 'gest', 'Gestante')}${chip('preg', 'lact', 'Amamentando')}</div></div>` : ''}
      <div class="wt-f"><span>Quanto você sua no treino?</span><div class="chips">${Object.entries(WT_SWEAT).map(([k, v]) => chip('sweat', k, v[1])).join('')}</div><small>${c.rate ? `Usando sua taxa medida: ${fmtN(c.rate)} L por hora. ` : esc(WT_SWEAT[S.sweat || 'medio'][2]) + '. '}<button class="link" data-act="wt-sweat">${c.rate ? 'Medir de novo' : 'Medir com o teste do suor'}</button></small></div>
      <div class="wt-f"><span>Tamanho do seu copo</span><div class="chips">${WT_CUPS.map(v => chip('cup', v, v + ' ml')).join('')}</div></div>
    </div>
    <div class="sheet-foot"><button class="btn primary block" data-act="wt-save">${c.on ? 'Salvar' : 'Calcular minha meta'}</button>${c.on ? '<button class="link muted" style="width:100%;margin-top:4px" data-act="wt-off">Não acompanhar água</button>' : ''}</div>`);
}
function wtHow(){
  const R = wtCalc(); if (!R.ok) return wtSetup(); const c = wtCfg();
  UI.sheet = {kind: 'wthow'};
  openSheet(`${sheetHead('Água', 'Como calculamos')}
    <div class="wt-how">
      <div><b>Base: ${fmtL(R.base)}</b><p>A referência europeia (EFSA) de água total por dia é ${R.sex === 'F' ? '2,0 L para mulheres' : '2,5 L para homens'}. Com ${fmtN(R.kg)} kg, 35 ml por kg dá ${fmtL(R.byKg)}; usamos o maior: ${fmtL(R.total)}${R.extra ? `, mais ${R.extra} ml de ${c.preg === 'gest' ? 'gestação' : 'amamentação'}` : ''}. Cerca de 20% vem da comida, então beber ${fmtL(R.base)} completa o dia.</p></div>
      <div><b>Treino: ${R.train ? '+' + fmtL(R.train) : 'nada hoje'}</b><p>${R.tr ? `${R.tr.mins} min de treino × ${fmtN(R.rate)} L de suor por hora (${R.measured ? 'sua taxa medida' : 'estimativa; faça o teste do suor para usar a sua'}).` : 'Nos dias de treino, somamos o suor que você perde: taxa de suor por hora × duração do treino.'}</p></div>
      <div><b>Antes do treino</b><p>De ${R.pre[0]} a ${R.pre[1]} ml umas 4 horas antes (5 a 7 ml por kg), para começar hidratado.</p></div>
      <div><b>Sinal prático</b><p>Urina amarelo-clara ao longo do dia indica boa hidratação. Escura pede mais água.</p></div>
      <p class="tiny muted">Fontes: EFSA, valores de referência para água (2010); American College of Sports Medicine, posicionamento sobre exercício e reposição de líquidos (2007). Quem tem doença nos rins ou no coração, ou orientação médica de restringir líquidos, deve seguir o médico.</p>
    </div>`);
}
function wtSweat(){
  UI.sheet = {kind: 'wtsweat'};
  openSheet(`${sheetHead('Teste do suor', 'Quanto você sua por hora')}
    <p class="small ink2" style="margin:10px 0 0">Num treino normal: pese-se antes, sem roupa ou com pouca, e logo depois, enxuto e com a mesma roupa. Anote quanto bebeu durante.</p>
    <div class="wt-grid">
      <label class="wt-f"><span>Peso antes (kg)</span><input class="field" id="ws-a" inputmode="decimal" placeholder="72,4"></label>
      <label class="wt-f"><span>Peso depois (kg)</span><input class="field" id="ws-b" inputmode="decimal" placeholder="71,8"></label>
      <label class="wt-f"><span>Duração (min)</span><input class="field" id="ws-m" inputmode="numeric" placeholder="60"></label>
      <label class="wt-f"><span>Bebeu durante (ml)</span><input class="field" id="ws-d" inputmode="numeric" placeholder="500"></label>
    </div>
    <div id="ws-res"></div>
    <div class="sheet-foot"><button class="btn primary block" data-act="ws-calc">Calcular</button></div>`);
}
A['wt-setup'] = () => wtSetup();
A['wt-go'] = () => goTab('nutricao');
A['wt-how'] = () => wtHow();
A['wt-more'] = () => wtDetails();
A['wt-sweat'] = () => wtSweat();
A['wt-opt'] = el => { const S = UI.sheet; const kg = $('#wt-kg'); if (kg && !kg.readOnly) S.kg = parseNum(kg.value) || S.kg; S[el.dataset.k] = el.dataset.k === 'cup' ? +el.dataset.v : el.dataset.v; if (el.dataset.k === 'sex' && S.sex !== 'F') S.preg = ''; wtSetup(); };
A['wt-save'] = () => {
  const S = UI.sheet; const c = ST.prefs.water = ST.prefs.water || {}; const kgEl = $('#wt-kg');
  if (kgEl && !kgEl.readOnly){ const v = parseNum(kgEl.value); if (!(v >= 30 && v <= 250)){ toast('Digite seu peso entre 30 e 250 kg.'); return; } c.kg = r1(v); }
  if (!wtSex() && !S.sex){ toast('Escolha o sexo para o cálculo.'); return; }
  if (S.sex && !(ST.profile && ST.profile.sex)) c.sex = S.sex;
  c.preg = S.sex === 'F' || wtSex() === 'F' ? (S.preg || '') : ''; c.sweat = S.sweat || 'medio'; c.cup = +S.cup || 250; c.on = true;
  saveState(); closeSheet(); render(); Platform.haptic('success'); const R = wtCalc(); if (R.ok) toast(`Meta de hoje: ${fmtL(R.target)}`);
};
A['wt-off'] = () => { const c = ST.prefs.water; if (c){ c.on = false; saveState(); } closeSheet(); render(); toast('Acompanhamento de água desligado'); };
A['wt-add'] = el => { wtAdd(+el.dataset.ml); render(); if (UI.sheet && UI.sheet.kind === 'wtday') wtDetails(); const R = wtCalc(); if (R.ok && +el.dataset.ml > 0 && wtDrunk() >= R.target && wtDrunk() - +el.dataset.ml < R.target){ toast('Meta de água do dia batida'); Platform.haptic('success'); } };
A['ws-calc'] = () => {
  const a = parseNum($('#ws-a').value), b = parseNum($('#ws-b').value), m = parseNum($('#ws-m').value), d = parseNum($('#ws-d').value) || 0;
  const box = $('#ws-res');
  if (!(a >= 30 && b >= 30 && m >= 15 && m <= 300)){ box.innerHTML = '<p class="pw-warn" style="margin-top:12px">Preencha os dois pesos e a duração (de 15 a 300 min).</p>'; return; }
  const lost = a - b, rate = (lost + d / 1000) / (m / 60);
  if (!(rate >= 0.1 && rate <= 3)){ box.innerHTML = '<p class="pw-warn" style="margin-top:12px">O resultado ficou fora do esperado (entre 0,1 e 3 L por hora). Confira os números, de preferência na mesma balança.</p>'; return; }
  UI.sheet.rate = Math.round(rate * 100) / 100;
  box.innerHTML = `<div class="wt-res"><b class="num">${fmtN(UI.sheet.rate)} L por hora</b><span>${lost > 0 ? `Você perdeu ${fmtN(r1(lost))} kg. Para repor, beba cerca de ${fmtL(r50(lost * 1500))} nas próximas horas (1,5 L por kg perdido).` : 'Você bebeu o suficiente para não perder peso no treino.'}</span>${lost / a > 0.02 ? '<span class="warn">Passou de 2% do peso: vale beber um pouco mais durante o treino.</span>' : ''}<button class="btn primary block" data-act="ws-use">Usar essa taxa</button></div>`;
};
A['ws-use'] = () => { const v = UI.sheet && UI.sheet.rate; if (!v) return; const c = ST.prefs.water = ST.prefs.water || {}; c.rate = v; saveState(); closeSheet(); render(); toast(`Taxa de suor salva: ${fmtN(v)} L por hora`); };
