/* ============================================================================
   Explorar: biblioteca de programas, filtros, página do programa e
   assistente "Montar meu programa". Depende de programs.js e app.js.
   ========================================================================== */
const GOAL_COLOR = {hipertrofia: 'var(--ember)', forca: 'var(--c1)', definicao: 'var(--c3)', condicionamento: 'var(--c0)', saude: 'var(--c7)'};
const GOAL_SHORT = {hipertrofia: 'Hipertrofia', forca: 'Força', definicao: 'Definição', condicionamento: 'HIIT', saude: 'Saúde'};
const XF_KEYS = {
  goal: {n: 'Objetivo', opts: () => Object.entries(GOALS)},
  local: {n: 'Local', opts: () => Object.entries(LOCAIS).map(([k, v]) => [k, v.n])},
  nivel: {n: 'Nível', opts: () => NIVEIS.map(n => [n, n])},
  dias: {n: 'Dias por semana', opts: () => [['2', '2 dias'], ['3', '3 dias'], ['4', '4 dias'], ['5', '5 dias'], ['6', '6 dias']]},
  dur: {n: 'Duração', opts: () => [['30', 'Até 30 min'], ['45', 'Até 45 min'], ['60', 'Até 60 min'], ['90', 'Até 90 min']]},
  tipo: {n: 'Tipo', opts: () => [['programa', 'Programas completos'], ['avulso', 'Treinos avulsos'], ['comp', 'Complementos']]},
};
const tplById = id => id === '_bld' ? builderTpl() : TEMPLATES.find(t => t.id === id);
/* Programa com os ajustes do usuário (local, duração, nível) aplicados, quando for gerado */
function effTpl(t){
  const o = t && t.gen && UI.tplOpt[t.id];
  /* v4.28: programas de academia saem com o que a academia da pessoa tem */
  const pg = t && t.gen && ((o && o.local) || t.gen.local) === 'academia' && ST.profile && ST.profile.gym;
  if (!o && !pg) return t;
  const g = {...t.gen, ...(o || {}), ...(pg ? {gym: ST.profile.gym} : {})}; return {...t, gen: g, nivel: g.nivel, dur: g.dur, local: [g.local], workouts: genProgram(g)};
}
function tplFilter(f, q){
  const nq = norm((q || '').trim());
  return TEMPLATES.filter(t => (!f.goal || t.goal.includes(f.goal)) && (!f.local || t.local.includes(f.local)) && (!f.nivel || t.nivel === f.nivel)
    && (!f.dias || (!t.avulso && !t.comp && String(t.freq) === f.dias)) && (!f.dur || t.dur <= +f.dur) && (!f.foco || (t.foco || []).includes(f.foco))
    && (!f.tipo || (f.tipo === 'avulso' ? t.avulso : f.tipo === 'comp' ? t.comp : !t.avulso && !t.comp))
    && (!nq || norm(t.nome + ' ' + t.desc + ' ' + (t.tag || []).join(' ')).includes(nq)));
}
const tplMeta = t => t.avulso ? `Treino avulso · ${t.workouts[0].items.length} exercícios · ~${t.dur} min` : `${t.comp ? 'Complemento · ' : ''}${t.freq}x por semana · ${t.nivel} · ~${t.dur} min`;

// ---------- peças visuais ----------
/* Capa: fundo escuro com brilho na cor do objetivo, atleta à direita e título à esquerda */
/* v4.25: capas com figura feminina para quem marcou sexo feminino no perfil (ext2/figf, feitas das animações femininas) */
const isFem = () => !!(ST.profile && (ST.profile.sex === 'Feminino' || ST.profile.sex === 'F'));
const covSrc = (art, ex) => isFem() && !window.FORJA_FIG && typeof FIGF !== 'undefined' && FIGF.includes(art) ? `figf/${art}.webp` : figSrc(ex.f);
/* v4.35: capas com foto real, por tema do treino, em versão masculina e feminina: covers/<m|f>-<tema>.webp
   (créditos em docs/CREDITOS-capas.txt). COVER_PHOTOS lista os temas que já têm foto; sem foto, fica a figura do exercício. */
const COVER_TEMAS = ['peito', 'costas', 'pernas', 'gluteos', 'ombros', 'bracos', 'forca', 'core', 'hiit', 'casa', 'calistenia', 'elastico', 'kettlebell', 'trx', 'academia'];
const COVER_PHOTOS = {m: COVER_TEMAS, f: COVER_TEMAS};
const COVER_FP = {};   // enquadramento por foto, ex.: {'m-peito': '62% 40%'}
const COVER_LOCAL = {academia: 'academia', casa: 'casa', halteres: 'bracos', peso: 'calistenia', elastico: 'elastico', kettlebell: 'kettlebell', suspensao: 'trx', viagem: 'hiit', cardio: 'hiit'};
const COVER_TPL = {'g-ul4-def': 'academia', 'g-casa-glute': 'gluteos', 't-fb3': 'academia', 'c-phul': 'forca'};   // menos capas repetidas lado a lado
/* v4.36.1: uma foto diferente por treino e por local (sem capas repetidas). Chave: id do template, ou 'L:' + local. */
const COVER_PICK = {
  m: {'L:academia': 'academia', 'L:casa': 'casa', 'L:halteres': 'bracos5', 'L:peso': 'calistenia', 'L:elastico': 'elastico', 'L:kettlebell': 'kettlebell', 'L:suspensao': 'trx', 'L:viagem': 'hiit9', 'L:cardio': 'hiit10', 't-hip5': 'peito', 't-ul4': 'costas', 't-ppl': 'ombros', 't-fb3': 'academia2', 't-maq3': 'peito2', 't-bracos': 'bracos', 't-express': 'pernas', 'c-phul': 'forca', 'c-phat': 'costas2', 'c-gbr': 'pernas2', 'c-ppl-reddit': 'ombros2', 'c-gzclp': 'forca2', 'c-5x5': 'forca3', 'c-3x5': 'forca4', 'c-bbb': 'forca5', 'c-arnold': 'ombros3', 'c-abc': 'peito3', 'c-abcd': 'ombros4', 'c-abcde': 'bracos2', 'c-retorno': 'peito4', 'c-abs': 'core', 'c-pernas-comp': 'pernas3', 'c-hiit-cardio': 'hiit', 'c-avulso-peito': 'peito5', 'c-avulso-costas': 'costas3', 'c-avulso-ombro': 'ombros5', 'c-avulso-pernas': 'pernas4', 'c-avulso-gluteo': 'gluteos', 'c-avulso-bracos': 'bracos3', 'c-avulso-pc': 'hiit2', 'c-avulso-elastico': 'elastico2', 'c-avulso-kb': 'kettlebell2', 'c-avulso-hiit': 'hiit3', 'c-trx': 'trx2', 'c-casa-cadeira': 'casa2', 'c-core-avancado': 'core2', 'c-pernas-halteres': 'pernas5', 'c-condic-academia': 'kettlebell3', 'g-fb2-ac': 'pernas6', 'g-ul4-def': 'academia3', 'g-circ-ac': 'hiit4', 'g-glute4': 'gluteos2', 'g-glute3': 'gluteos3', 'g-peito4': 'peito6', 'g-costas4': 'costas4', 'g-bracos5': 'bracos4', 'g-ombros4': 'ombros6', 'g-forca3': 'forca6', 'g-maq-def': 'peito7', 'g-ppl3': 'costas5', 'g-hal-fb3': 'pernas7', 'g-hal-ul4': 'peito8', 'g-hal-ppl': 'costas6', 'g-hal-def': 'pernas8', 'g-casa3': 'casa3', 'g-casa4': 'casa4', 'g-casa-glute': 'gluteos4', 'g-cal-fb3': 'calistenia2', 'g-cal-ul4': 'calistenia3', 'g-hiit-pc': 'hiit5', 'g-el-fb3': 'elastico3', 'g-el-ul4': 'elastico4', 'g-kb-fb3': 'kettlebell4', 'g-kb-hiit': 'kettlebell5', 'g-trx-fb3': 'trx3', 'g-trx-ul4': 'trx4', 'g-viagem3': 'hiit6', 'g-viagem-hiit': 'hiit7', 'g-cardio-ac': 'hiit8'},
  f: {'L:academia': 'academia', 'L:casa': 'casa', 'L:halteres': 'bracos4', 'L:peso': 'calistenia', 'L:elastico': 'elastico', 'L:kettlebell': 'kettlebell', 'L:suspensao': 'trx', 'L:viagem': 'hiit2', 'L:cardio': 'hiit3', 't-hip5': 'peito', 't-ul4': 'costas', 't-ppl': 'ombros', 't-fb3': 'academia2', 't-maq3': 'peito2', 't-bracos': 'bracos', 't-express': 'pernas', 'c-phul': 'forca', 'c-phat': 'costas2', 'c-gbr': 'pernas2', 'c-ppl-reddit': 'ombros2', 'c-gzclp': 'forca2', 'c-5x5': 'forca3', 'c-3x5': 'forca4', 'c-bbb': 'forca5', 'c-arnold': 'ombros3', 'c-abc': 'peito3', 'c-abcd': 'ombros4', 'c-abcde': 'bracos2', 'c-retorno': 'peito4', 'c-abs': 'core', 'c-pernas-comp': 'pernas3', 'c-hiit-cardio': 'hiit', 'c-avulso-peito': 'peito5', 'c-avulso-costas': 'costas3', 'c-avulso-ombro': 'ombros5', 'c-avulso-pernas': 'pernas4', 'c-avulso-gluteo': 'gluteos', 'c-avulso-bracos': 'bracos3', 'c-avulso-pc': 'hiit4', 'c-avulso-elastico': 'elastico2', 'c-avulso-kb': 'kettlebell2', 'c-avulso-hiit': 'hiit5', 'c-trx': 'trx2', 'c-casa-cadeira': 'casa2', 'c-core-avancado': 'core2', 'c-pernas-halteres': 'pernas5', 'c-condic-academia': 'kettlebell3', 'g-fb2-ac': 'pernas6', 'g-ul4-def': 'academia3', 'g-circ-ac': 'hiit6', 'g-glute4': 'gluteos2', 'g-glute3': 'gluteos3', 'g-peito4': 'peito6', 'g-costas4': 'costas4', 'g-bracos5': 'bracos5', 'g-ombros4': 'ombros6', 'g-forca3': 'forca6', 'g-maq-def': 'peito7', 'g-ppl3': 'costas5', 'g-hal-fb3': 'pernas7', 'g-hal-ul4': 'peito8', 'g-hal-ppl': 'costas6', 'g-hal-def': 'pernas8', 'g-casa3': 'casa3', 'g-casa4': 'casa4', 'g-casa-glute': 'gluteos4', 'g-cal-fb3': 'calistenia2', 'g-cal-ul4': 'calistenia3', 'g-hiit-pc': 'hiit7', 'g-el-fb3': 'elastico3', 'g-el-ul4': 'elastico4', 'g-kb-fb3': 'kettlebell4', 'g-kb-hiit': 'kettlebell5', 'g-trx-fb3': 'trx3', 'g-trx-ul4': 'trx4', 'g-viagem3': 'hiit8', 'g-viagem-hiit': 'hiit9', 'g-cardio-ac': 'hiit10'}
};
function coverTheme(t){
  if (t.cov) return t.cov; if (COVER_TPL[t.id]) return COVER_TPL[t.id];
  const L = t.local || [], m = (CAT[t.art] || {}).m, g = t.goal || [], art = t.art || '';
  if (L.includes('suspensao')) return 'trx';
  if (L[0] === 'elastico') return 'elastico';
  if (L[0] === 'kettlebell' || /^(kb-|kettlebell)/.test(art)) return 'kettlebell';
  if (m === 'cardio' || (g[0] === 'condicionamento' && !L.includes('halteres'))) return 'hiit';
  if (L[0] === 'peso') return 'calistenia';
  if (['casa', 'viagem'].includes(L[0])) return 'casa';
  if (m === 'abdomen') return 'core';
  if (g[0] === 'forca') return 'forca';
  return ({peito: 'peito', costas: 'costas', ombros: 'ombros', biceps: 'bracos', triceps: 'bracos', antebraco: 'bracos', quadriceps: 'pernas', posteriores: 'pernas', panturrilha: 'pernas', adutores: 'gluteos', gluteos: 'gluteos'})[m] || 'academia';
}
function coverPhoto(t){
  if (window.FORJA_FIG) return null; const sx = isFem() ? 'f' : 'm', th = coverTheme(t);
  const pk = (COVER_PICK[sx] || {})[t.lk ? 'L:' + t.lk : t.id], nm = pk || th;
  return pk || COVER_PHOTOS[sx].includes(th) ? {src: `covers/${sx}-${nm}.webp`, fp: COVER_FP[`${sx}-${nm}`] || ''} : null;
}
function coverArt(t, cls = 'row', o = {}){
  const ac = GOAL_COLOR[t.goal[0]] || 'var(--ember)'; const ex = CAT[t.art]; const ph = coverPhoto(t);
  const eb = o.eb != null ? o.eb : (t.avulso ? 'Treino avulso' : t.comp ? 'Complemento' : GOALS[t.goal[0]]);
  const meta = o.meta != null ? o.meta : (t.avulso ? `${t.workouts[0].items.length} exercícios · ~${t.dur} min` : `${t.freq}x por semana · ~${t.dur} min`);
  const chips = o.chips || (t.nivel ? [t.nivel] : []);
  return `<span class="cov ${cls}${ph ? ' ph' : ''}" style="--ac:${ac}${ph && ph.fp ? `;--fp:${ph.fp}` : ''}">${ph ? `<span class="cov-img"><img src="${ph.src}" alt="" loading="lazy" decoding="async"></span>` : ex ? `<span class="cov-img"><img src="${covSrc(t.art, ex)}" alt="" loading="lazy" decoding="async"></span>` : ''}
    <span class="cov-txt">${eb ? `<span class="cov-eb">${esc(eb)}</span>` : ''}<b class="cov-tt">${esc(o.title || t.nome)}</b>${meta ? `<span class="cov-m">${esc(meta)}</span>` : ''}${chips.length ? `<span class="cov-ch">${chips.map(c => `<i>${esc(c)}</i>`).join('')}</span>` : ''}</span></span>`;
}
const pcard = t => `<button class="pcard" data-act="open-template" data-tid="${t.id}">${coverArt(t, 'row')}</button>`;
const pslide = t => `<button class="pslide" data-act="open-template" data-tid="${t.id}">${coverArt(t, 'big')}</button>`;
function bodyThumb(regs, back){
  const D = typeof BODYDATA_F !== 'undefined' && isFem() ? BODYDATA_F : BODYDATA;
  const arr = back ? D.back : D.front, vb = back ? D.vbB : D.vbF, border = back ? D.bb : D.bf;
  const all = regs === true; let h = ''; for (const [skin, r, d] of arr) h += `<path class="${skin ? 'm-skin' : all || r.some(x => regs.includes(x)) ? 'm-pri' : 'm-off'}" d="${d}"/>`;
  return `<svg viewBox="${vb.join(' ')}" aria-hidden="true">${h}<path class="m-border" d="${border}"/></svg>`;
}
const FOCO_BACK = {costas: 1, gluteos: 1};

// ---------- Explorar ----------
function xActive(){ return Object.values(UI.xf).some(Boolean) || !!(UI.xq || '').trim(); }
function xChips(){
  return `<div class="chips" role="group" aria-label="Filtros">${Object.entries(XF_KEYS).map(([k, d]) => { const v = UI.xf[k]; const lbl = v ? (d.opts().find(o => o[0] === v) || [, v])[1] : d.n;
    return `<button class="chip ${v ? 'on' : ''}" data-act="xf-open" data-k="${k}" aria-pressed="${!!v}">${esc(lbl)}${v ? '' : `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`}</button>`; }).join('')}
    ${xActive() ? `<button class="chip" data-act="xf-clear">Limpar</button>` : ''}</div>`;
}
function xResults(){
  const list = tplFilter(UI.xf, UI.xq);
  return `<div class="tiny muted" style="margin:0 4px 10px">${list.length} ${list.length === 1 ? 'resultado' : 'resultados'}</div>${list.length ? `<div class="stack">${list.map(pcard).join('')}</div>` : '<div class="empty"><b>Nenhum programa com esses filtros</b>Tire um filtro ou monte um programa sob medida no assistente.</div>'}`;
}
function xSection(title, f, n = 8){
  const list = tplFilter(f); if (!list.length) return '';
  return `<section><div class="sec-head"><span class="eyebrow">${esc(title)}</span><button class="link" data-act="open-xlist" data-f='${esc(JSON.stringify(f))}' data-title="${esc(title)}">Ver todos</button></div>
    <div class="hscroll">${list.slice(0, n).map(pslide).join('')}</div></section>`;
}
function vExplore(){
  const feat = ['t-hip5', 'g-glute4', 'c-phul', 'g-casa3', 'c-avulso-hiit'].map(tplById).filter(Boolean);
  let h = `<section class="stack" style="gap:12px;margin-top:16px"><div class="search">${svg('M11 17.5a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13zM20 20l-4.2-4.2')}<input id="x-q" class="field" type="search" placeholder="Buscar programas e treinos" value="${esc(UI.xq || '')}" data-act="xq" autocomplete="off"></div>${xChips()}</section>`;
  if (xActive()) return h + `<section id="x-results" style="margin-top:14px">${xResults()}</section>`;
  h += `<section>${builderCta()}</section>
  <section><div class="sec-head"><span class="eyebrow">Em destaque</span><span class="tiny muted">${TEMPLATES.length} programas e treinos</span></div><div class="hscroll">${feat.map(pslide).join('')}</div></section>
  <section><div class="sec-head"><span class="eyebrow">Onde você treina</span></div><div class="ltiles">${Object.entries(LOCAIS).map(([k, l]) => `<button class="ltile" data-act="open-xlist" data-f='{"local":"${k}"}' data-title="${esc(l.n)}">${coverArt({goal: ['hipertrofia'], art: l.art, nome: l.n, cov: COVER_LOCAL[k], lk: k}, '', {eb: '', meta: `${tplFilter({local: k}).length} opções`, chips: []})}</button>`).join('')}</div></section>
  <section><div class="sec-head"><span class="eyebrow">Foco muscular</span></div><div class="list">${Object.entries(FOCOS).map(([k, fo]) => `<button class="li frow" data-act="open-xlist" data-f='{"foco":"${k}"}' data-title="${esc(fo.n)}"><span class="fthumb">${bodyThumb(fo.reg, FOCO_BACK[k])}</span><div class="grow"><b>${esc(fo.n)}</b><span class="sub">${tplFilter({foco: k}).length} programas e treinos</span></div>${I.chev}</button>`).join('')}</div></section>`;
  h += xSection('Ganhar músculo', {goal: 'hipertrofia', tipo: 'programa'}) + xSection('Ganhar força', {goal: 'forca'}) + xSection('Definição e perda de gordura', {goal: 'definicao'})
    + xSection('Iniciantes', {nivel: 'Iniciante', tipo: 'programa'}) + xSection('Treinos avulsos', {tipo: 'avulso'}, 12) + xSection('Condicionamento e HIIT', {goal: 'condicionamento'}) + xSection('Complementos', {tipo: 'comp'});
  return h;
}
PAGES.xlist = {title: p => p.title || 'Programas', view: p => { const list = tplFilter(p.f || {}); return `<section style="margin-top:14px"><div class="tiny muted" style="margin:0 4px 10px">${list.length} ${list.length === 1 ? 'opção' : 'opções'}</div><div class="stack">${list.map(pcard).join('')}</div></section>`; }};

// ---------- página do programa ----------
const exRow = x => `<button class="li hv" data-act="open-ex" data-ex="${x.ex}">${thumb(x.ex, 'round')}<div class="grow"><b>${esc(exName(x.ex))}</b><span class="sub num">${x.sets} ${x.sets === 1 ? 'série' : 'séries'} · ${x.rmin === x.rmax ? x.rmin : x.rmin + '–' + x.rmax} reps${x.rest ? ' · ' + fmtRest(x.rest) : ''}</span>${x.nota ? `<span class="sub" style="color:var(--ink2)">${esc(x.nota)}</span>` : ''}</div></button>`;
function optGroup(label, k, opts, cur, act, extra = ''){
  return `<div class="og"><span class="eyebrow">${esc(label)}</span><div class="chips">${opts.map(([v, l]) => `<button class="chip" data-act="${act}" data-k="${k}" data-v="${esc(v)}" ${extra} aria-pressed="${String(cur) === String(v)}">${esc(l)}</button>`).join('')}</div></div>`;
}
function vTemplate(p){
  const t0 = tplById(p.tid); if (!t0) return ''; const t = effTpl(t0);
  const m = musclesOf(t.workouts.flatMap(w => w.items)); const g = t.gen;
  let h = `<section class="tpl-hero">${coverArt(t, 'xl', {chips: [t.nivel, t.avulso ? 'Avulso' : t.freq + 'x por semana', '~' + t.dur + ' min']})}</section>
  <section><p class="ink2" style="margin:0">${esc(t.desc)}</p>
    <div class="row wrap" style="gap:6px;margin-top:12px">${t.goal.map(x => `<span class="tag" style="background:color-mix(in srgb,${GOAL_COLOR[x]} 16%,transparent);color:${GOAL_COLOR[x]}">${esc(GOALS[x])}</span>`).join('')}${t.local.filter(l => LOCAIS[l]).map(l => `<span class="tag">${esc(LOCAIS[l].n)}</span>`).join('')}</div></section>`;
  if (g) h += `<section class="card stack" style="gap:14px"><div><div class="eyebrow" style="color:var(--ink2)">Ajuste à sua realidade</div><p class="tiny muted" style="margin:6px 0 0">Os exercícios mudam na hora conforme o equipamento e o tempo disponíveis.</p></div>
    ${optGroup('Onde', 'local', Object.entries(LOCAIS).filter(([k]) => k !== 'cardio').map(([k, l]) => [k, l.n]), g.local, 'tpl-opt', `data-tid="${t.id}"`)}
    ${optGroup('Tempo por treino', 'dur', [[30, '30 min'], [45, '45 min'], [60, '60 min'], [75, '75 min']], g.dur, 'tpl-opt', `data-tid="${t.id}"`)}
    ${optGroup('Nível', 'nivel', NIVEIS.map(n => [n, n]), g.nivel, 'tpl-opt', `data-tid="${t.id}"`)}</section>`;
  h += `<section class="stack" style="gap:10px"><button class="btn primary block" data-act="add-template" data-tid="${t.id}">${I.plus}${t.avulso ? 'Salvar como nova rotina' : 'Salvar nas minhas rotinas'}</button>
    ${t.avulso && activeRoutine() ? `<button class="btn block" data-act="add-tpl-workout" data-tid="${t.id}">Adicionar à rotina ativa</button>` : ''}</section>`;
  h += t.workouts.map((w, i) => `<section><div class="row" style="margin-bottom:10px"><span class="plate" style="${pcs(w.cor)}">${i + 1}</span><div class="grow"><h2 class="display h3">${esc(w.nome)}</h2><span class="tiny muted">${w.items.length} exercícios · ${wSets(w)} séries · ~${wMins(w)} min</span></div></div><div class="list">${w.items.map(exRow).join('')}</div></section>`).join('');
  h += `<section class="card"><div class="eyebrow" style="margin-bottom:10px">Músculos trabalhados</div>${muscleBlock(m.pri, m.sec, false)}</section>`;
  return h;
}

// ---------- assistente ----------
const BLD0 = {goal: 'hipertrofia', dias: 4, wd: [1, 2, 4, 5], local: 'academia', nivel: 'Intermediário', dur: 60, focos: [], div: 'auto', obs: '', gym: null, lim: [], ritmo: 'equil', cardio: null, v: 0, g2: null, tech: undefined, pref: {}, evitar: [], rot: {}, formato: null};
const gymDefault = () => ST.profile && ST.profile.gym ? {...ST.profile.gym, inv: [...ST.profile.gym.inv]} : {tipo: 'nsei', inv: [...GYM_TIPOS.nsei.inv], pref: 'equil'};
const FOCO_MAX = 3;
const focosTxt = fs => { const n = fs.map(k => FOCOS[k].n.toLowerCase()); return n.length > 1 ? n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1] : n[0] || ''; };
/* v4.48: a divisão sai do motor (motor.js), por pontuação entre várias possíveis */
function builderTpl(){
  const b = UI.bld || (UI.bld = {...BLD0}); if (b.local === 'academia' && !b.gym) b.gym = gymDefault();
  const nm = `${{hipertrofia: 'Hipertrofia', forca: 'Força', definicao: 'Definição', condicionamento: 'Condicionamento', saude: 'Saúde'}[b.goal]} sob medida ${b.dias}x`;
  /* observações: recusas, trocas e preferências entram na montagem; a versão sem elas serve para mostrar o que mudou */
  const op = obPrefs(b.obs, {gym: b.local === 'academia'}); const pre = op.groups.length > 0; const inv = b.local === 'academia' && b.gym ? b.gym.inv : null;
  const bo = {...b, ...(op.eqPref ? {gym: {...b.gym, pref: op.eqPref}} : {}), ...(op.formato ? {formato: op.formato} : {}), ...(op.cardio ? {cardio: op.cardio} : {})};
  const gp = genProgram5(mtOpts(bo, pre ? {xban: [...op.ban], xswap: op.swap, xlike: op.like} : {})); const base = pre ? genProgram5(mtOpts(b)) : null;
  const why = gp.why || [], clear = !!gp.clear;
  if (pre) bldPlaceLikes(gp, op, b);
  const ob = bldObs(gp, b.obs, inv, op, base);
  const dv = (why.find(x => x.t === 'Divisão') || {d: ''}).d.replace(/^[^.]*\.\s*/, '');
  return {id: '_bld', nome: nm, desc: `${GOALS[b.goal]}, ${b.dias} dias por semana, ${b.local === 'academia' && b.gym && b.gym.tipo !== 'nsei' ? GYM_TIPOS[b.gym.tipo].n.toLowerCase() : LOCAIS[b.local].n.toLowerCase()}, cerca de ${b.dur} minutos${b.focos.length ? ', prioridade para ' + focosTxt(b.focos) : ''}. Montado pelo assistente do Forja.${ob.text ? ` Suas observações: “${ob.text}”.` : ''}`,
    goal: [b.goal], local: [b.local], nivel: bldNivel(b.nivel), freq: b.dias, dur: b.dur, foco: b.focos.slice(), tag: ['MEU', 'PROGRAMA'], art: LOCAIS[b.local].art, workouts: ob.workouts, obsRes: ob, why: why.filter(x => x.t !== 'Divisão'), clear,
    label: gp.label, splitTxt: dv, alts: gp.alts || [], prio: gp.prio || [], fmt: bldFmt(bo)};
}
/* exercício preferido que nenhuma vaga da divisão pegou: entra no fim de até 2 treinos que já trabalham o músculo dele */
function bldPlaceLikes(ws, pf, b){
  const inv = b.local === 'academia' && b.gym && b.gym.inv ? new Set(b.gym.inv) : null; const beg = b.nivel === 'Começando' || b.nivel === 'Iniciante';
  pf.groups.filter(g => g.kind === 'like' && !ws.some(w => w.items.some(x => g.ids.has(x.ex)))).forEach(g => {
    const k = [...g.ids].filter(x => CAT[x] && !CAT[x].hid && !pf.ban.has(x) && exOk(x, b.local) && (!inv || gymOk(x, inv)) && !(beg && HARD.includes(x))).sort((x, y) => qualOf(y) - qualOf(x))[0]; if (!k) return;
    const m = CAT[k].m; let n = 0;
    ws.forEach(w => { if (n >= 2 || !w.items.some(x => (CAT[x.ex] || {}).m === m)) return; const it = {...newItem(k), sets: 3}; w.items.splice(obInsertAt(w.items, k), 0, it); n++; });
  });
}
/* resumo das preferências aplicadas na montagem: o que saiu e o que entrou em cada treino */
function bldPrefRules(pf, base, out){
  return pf.groups.map(g => { const log = [];
    if (g.kind === 'ban'){
      out.forEach((w, i) => { const b0 = base[i] ? base[i].items : []; b0.forEach((x, j) => { if (!g.ids.has(x.ex)) return; const y = w.items[j]; log.push(`${w.nome}: ${exName(x.ex)} → ${y && !g.ids.has(y.ex) && y.ex !== x.ex ? exName(y.ex) : 'sai do treino'}`); }); });
      if (!log.length) log.push('Não estava no programa e fica de fora nas próximas versões.');
      return {title: `Sem ${g.label}`, log, ws: []};
    }
    if (g.kind === 'pref'){
      const mq = e => ['maquina', 'cabo', 'smith'].includes(e); const want = g.label === 'máquinas' ? mq : e => !mq(e);
      out.forEach((w, i) => { const b0 = base[i] ? base[i].items : []; w.items.forEach((y, j) => { const x = b0[j]; if (x && x.ex !== y.ex && CAT[x.ex] && CAT[y.ex] && CAT[x.ex].m === CAT[y.ex].m && want(CAT[y.ex].e) && !want(CAT[x.ex].e)) log.push(`${w.nome}: ${exName(x.ex)} → ${exName(y.ex)}`); }); });
      if (!log.length) log.push('O programa já estava assim.');
      return {title: `Preferência por ${g.label}`, log, ws: []};
    }
    if (g.kind === 'fmt') return {title: g.off ? `Sem ${OB_FMT_N[g.off]}` : g.fmt === 'biset' ? 'Em bi-sets' : g.fmt === 'circuito' ? 'Em circuito' : 'Séries tradicionais',
      log: [g.fmt === 'biset' ? 'Dois exercícios de músculos diferentes em sequência, com descanso no fim do par.' : g.fmt === 'circuito' ? 'Os exercícios em sequência, com descanso no fim de cada volta.' : 'Um exercício de cada vez, com descanso entre as séries.'], ws: []};
    if (g.kind === 'cardio') return {title: g.v === 'nao' ? 'Sem cardio' : g.v === 'hiit' ? 'Intervalado no fim' : 'Cardio leve no fim', log: [g.v === 'nao' ? 'Os treinos terminam na musculação.' : 'Entra no fim de cada treino.'], ws: []};
    if (g.kind === 'swap'){
      out.forEach((w, i) => { const b0 = base[i] ? base[i].items : []; b0.forEach((x, j) => { if (!g.ids.has(x.ex)) return; const y = w.items[j]; log.push(`${w.nome}: ${exName(x.ex)} → ${y && !g.ids.has(y.ex) ? exName(y.ex) : 'sai do treino'}`); }); });
      if (!log.length) log.push(`O programa não tinha ${g.label}. Fica de fora nas próximas versões.`);
      return {title: `Trocar ${g.label} por ${g.label2}`, log, ws: []};
    }
    out.forEach((w, i) => { const b0 = base[i] ? base[i].items : []; w.items.forEach((y, j) => { if (!g.ids.has(y.ex) || b0.some(x => x.ex === y.ex)) return; const x = b0[j]; log.push(`${w.nome}: ${x && x.ex !== y.ex && !b0.some(z => z.ex === y.ex) && CAT[x.ex] && CAT[x.ex].p === CAT[y.ex].p ? `${exName(x.ex)} → ${exName(y.ex)}` : `entra ${exName(y.ex)}`}`); }); });
    if (!log.length) log.push(out.some(w => w.items.some(x => g.ids.has(x.ex))) ? 'Já estava no programa.' : 'Não coube nesta divisão com o seu equipamento.');
    return {title: `Preferência: ${g.label}`, log, ws: []};
  });
}
function bldObs(workouts, text, inv, pf, base){
  text = String(text || '').trim().slice(0, 400); if (!text) return {workouts, text: '', rules: [], flags: [], notes: []};
  const rules = new Map(), flags = new Map(); const notes = [];
  const skip = pf && pf.used.size ? pf.used : null; const exBan = pf && pf.ban.size ? pf.ban : null; const keep = pf ? new Set(pf.like.flat()) : null;
  const out = workouts.map(w => { const res = obInterpret(text, w, new Set(), {program: true, inv: inv || null, skip, exBan, keep});
    res.rules.forEach(x => { const g = rules.get(x.title) || {title: x.title, ws: [], log: []}; g.ws.push(w.nome); g.log.push(...x.log.map(l => `${w.nome}: ${l}`)); rules.set(x.title, g); });
    res.flags.forEach(f => { const g = flags.get(f.title) || {...f, all: []}; if (f.list) g.all.push(...f.list); flags.set(f.title, g); }); notes.push(res.notes);
    return {...w, items: res.items.map(({_f, uid, ...x}) => x), ...(res.wset && 'restEx' in res.wset ? {restEx: res.wset.restEx} : {})}; });
  /* lembrete só para a frase que nenhum treino conseguiu usar */
  const left = notes.length ? notes[0].filter(n => notes.every(l => l.includes(n))) : [];
  if (left.length) out.forEach(w => { w.obs = left.join('. '); });
  /* alerta de dor: junta os exercícios de todos os treinos do programa */
  const fl = [...flags.values()].map(f => !f.joint ? f : {title: f.title, text: f.all.length ? `Os exercícios do programa que costumam exigir mais do ${f.joint}: ${[...new Set(f.all)].join(', ')}. Com dor, o ajuste certo depende de avaliação: fale com um fisioterapeuta ou médico antes de mudar a carga. Depois de salvar, você pode trocar cada um em Editar.` : `Nenhum exercício do programa costuma exigir muito do ${f.joint}, mas com dor vale falar com um fisioterapeuta ou médico.`});
  const pr = pf && pf.groups.length ? bldPrefRules(pf, base || workouts, out) : [];
  return {workouts: out, text, rules: [...pr, ...rules.values()], flags: fl, notes: left};
}
const OBS_EX = ['Sem polia', 'Não gosto de agachamento livre', 'Mais foco em glúteo', 'Prefiro leg press', 'Prefiro halteres', 'Mais força'];
function bldObsField(b, where){
  const v = where === 'res' && b.obsDraft != null ? b.obsDraft : b.obs || '';
  return `<textarea id="bld-obs" class="field ob-ta" rows="3" maxlength="400" placeholder="Ex.: sem polia · não gosto de agachamento livre · mais foco em glúteo · prefiro halteres" data-w="${where}" aria-label="Observações e preferências">${esc(v)}</textarea>
    <div class="ob-ex" role="group" aria-label="Exemplos">${OBS_EX.map(x => `<button class="chip" data-act="bld-obs-ex" data-v="${esc(x)}" data-w="${where}">+ ${esc(x)}</button>`).join('')}</div>`;
}
function bldObsSummary(ob){
  if (!ob || !ob.text) return '';
  return `${ob.rules.length ? `<div class="ob-list">${ob.rules.map(x => `<div class="ob-rule static"><span class="grow"><b>${esc(x.title)}</b>${x.log.slice(0, 6).map(l => `<span>${esc(l)}</span>`).join('')}${x.log.length > 6 ? `<span>e mais ${x.log.length - 6}</span>` : ''}</span></div>`).join('')}</div>` : ''}
    ${ob.flags.map(f => `<div class="ob-flag"><b>${esc(f.title)}</b><p>${esc(f.text)}</p></div>`).join('')}
    ${ob.notes.length ? `<div class="ob-notes"><span class="eyebrow">Guardado como lembrete</span>${ob.notes.map(n => `<p>“${esc(n)}”</p>`).join('')}<p class="tiny muted">Não reconheci um ajuste nessas frases. Elas aparecem no começo de cada treino.</p></div>` : ''}
    ${!ob.rules.length && !ob.flags.length && !ob.notes.length ? '<p class="small muted" style="margin:10px 0 0">Nada para ajustar com essa anotação.</p>' : ''}`;
}
/* Assistente em passos: uma pergunta por tela, cada passo é uma página da pilha
   (o voltar do celular e o do topo voltam uma pergunta). No fim, o programa recomendado
   e, discretamente, outras opções compatíveis com as respostas. */
const BSTEPS = ['goal', 'dias', 'local', 'gym', 'nivel', 'tecnica', 'prefs', 'rotina', 'saude', 'estilo', 'foco', 'obs'];
/* o passo da academia só aparece para quem treina em academia */
function builderCta(){ const b = UI.bld || BLD0; const n = BSTEPS.filter(x => (x !== 'gym' || b.local === 'academia') && (x !== 'tecnica' || b.nivel !== 'Começando')).length;
  return `<button class="builder-cta spin-b" data-act="open-builder"><span class="grow"><span class="eyebrow" style="color:var(--ember)">Sob medida</span><b class="display h3" style="display:block;margin-top:6px">Montar meu programa</b><span class="small ink2" style="display:block;margin-top:6px">Perguntas rápidas sobre você e sua rotina. O Forja calcula volume, divisão e cada exercício a partir das respostas.</span></span><span class="bc-chips"><i>${n} passos</i><i class="hot">2 minutos</i></span></button>`; }
const bSteps = () => BSTEPS.filter(x => (x !== 'gym' || (UI.bld && UI.bld.local === 'academia')) && (x !== 'goal' || !(UI.bld && UI.bld.skipGoal)) && (x !== 'tecnica' || !(UI.bld && UI.bld.nivel === 'Começando')));
const GOAL_SUB = {hipertrofia: 'Aumentar a massa muscular, com volume e repetições moderadas.', forca: 'Levantar mais peso nos básicos. Poucas repetições e descansos longos.', definicao: 'Perder gordura mantendo os músculos. Bi-sets e cardio no fim.', condicionamento: 'Fôlego e gasto calórico. Circuitos quase sem descanso.', saude: 'Começar ou voltar a treinar com segurança e constância.'};
/* v4.28: quatro níveis no assistente. "Começando agora" gera como Iniciante, com treinos ainda mais simples. */
const BLD_RITMO = [['leve', 'Mais tranquilo', 'Séries com folga, longe do limite'], ['equil', 'Equilibrado', 'Esforço alto, com a técnica sob controle'], ['forte', 'Puxado', 'Perto do limite, para quem já treina']];
const BLD_CARDIO = [['nao', 'Sem cardio'], ['leve', 'Leve no fim'], ['hiit', 'Intervalado']];
/* v4.48: perguntas de seguimento do objetivo */
const G2 = {
  forca: {q: 'Em quais movimentos?', multi: true, o: [['agachamento', 'Agachamento'], ['supino', 'Supino'], ['terra', 'Terra'], ['desenvolvimento', 'Desenvolvimento'], ['barra', 'Barra fixa']]},
  definicao: {q: 'Como você prefere gastar mais energia?', o: [['dinamico', 'Treino mais dinâmico'], ['cardio', 'Cardio separado'], ['ambos', 'Os dois']]},
  saude: {q: 'O que mais importa?', o: [['dores', 'Dores e postura'], ['disposicao', 'Disposição'], ['equilibrio', 'Equilíbrio'], ['ossos', 'Ossos']]},
  condicionamento: {q: 'Para quê?', o: [['corrida', 'Corrida'], ['bola', 'Esporte com bola'], ['luta', 'Luta'], ['dia', 'Dia a dia']]},
};
const G2_DEF = {dinamico: ['biset', 'nao'], cardio: ['trad', 'leve'], ambos: ['biset', 'leve']};
const bldCardio = b => b.cardio || (b.goal === 'definicao' && G2_DEF[b.g2] ? G2_DEF[b.g2][1] : b.goal === 'definicao' ? 'leve' : 'nao');
const bldFmt = b => b.formato || (b.goal === 'condicionamento' ? 'circuito' : b.goal === 'definicao' ? (G2_DEF[b.g2] || ['biset'])[0] : 'trad');
const FMT = [['trad', 'Tradicional', 'Uma série de cada vez, com descanso entre elas.'], ['biset', 'Bi-sets', 'Dois exercícios em sequência e descanso no fim do par. O mesmo volume em menos tempo.'], ['circuito', 'Circuito', 'Todos em sequência e descanso no fim da volta. Mais fôlego e gasto.']];
const TECH_Q = [['agachamento', 'agachamento', 'Agachamento livre'], ['terra', 'levantamento-terra', 'Levantamento terra'], ['supino', 'supino-reto-barra', 'Supino com barra'], ['desenvolvimento', 'desenv-barra', 'Desenvolvimento em pé'], ['barra', 'barra-fixa', 'Barra fixa'], ['bulgaro', 'bulgaro', 'Búlgaro e afundo']];
const SPORTS = [['nenhum', 'Nenhuma'], ['corrida', 'Corrida'], ['bike', 'Bike'], ['bola', 'Futebol ou quadra'], ['luta', 'Luta'], ['natacao', 'Natação']];
const EV_SUG = ['agachamento', 'levantamento-terra', 'bulgaro', 'afundo', 'burpee', 'abd-solo', 'barra-fixa', 'stiff-barra'];
const I_SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>';
function bldG2(b, k){ const G = G2[k]; const cur = b.g2; const on = v => G.multi ? (Array.isArray(cur) && cur.includes(v)) : cur === v;
  return `<div class="bq-g2"><b>${G.q}</b><div class="bq-lims">${G.o.map(([v, n]) => `<button class="bq-lim" data-act="bld-g2" data-v="${v}" aria-pressed="${on(v)}">${n}</button>`).join('')}</div></div>`; }
const bqCard = (act, attrs, ex, name, on, cls = '') => `<button class="bq-tc ${cls}" data-act="${act}" ${attrs} aria-pressed="${on}">${thumb(ex, 'bq-tt')}<b>${esc(name)}</b><i class="tick">${I.check}</i></button>`;
function bldEvRes(q){ const ev = new Set(UI.bld.evitar || []); const nq = norm(String(q || '').trim());
  const L = nq.length >= 2 ? Object.keys(CAT).filter(k => !CAT[k].hid && exHit(k, nq)).slice(0, 12) : EV_SUG.filter(k => CAT[k]);
  return `${nq.length < 2 ? '<span class="eyebrow ev-h">Os mais evitados</span>' : ''}${L.map(k => `<button class="li ev-r" data-act="bld-ev" data-ex="${k}" aria-pressed="${ev.has(k)}">${thumb(k, 'round')}<span class="grow">${esc(exName(k))}</span><span class="ev-b">${ev.has(k) ? 'Evitado' : 'Evitar'}</span></button>`).join('') || '<p class="small muted" style="margin:10px 2px">Nenhum exercício com esse nome.</p>'}`; }
/* lista e botão do passo "O que você não faz", atualizados sem redesenhar a tela (o campo de busca não perde o foco) */
const bldEvChips = ev => ev.length ? `<span class="eyebrow">Fora do programa</span><div class="bq-evs">${ev.map(k => `<span class="bq-ev">${thumb(k, 'bq-evt')}<span>${esc(exName(k))}</span><button data-act="bld-ev" data-ex="${k}" aria-label="Tirar ${esc(exName(k))} da lista">${I.x}</button></span>`).join('')}</div>` : '';
const bldEvCta = n => n ? `Continuar · ${n} fora do programa` : 'Nenhum, continuar';
function bldEvRefresh(){ const box = $('#bld-ev-res'); if (!box){ render(); return; } const ev = UI.bld.evitar || [];
  box.innerHTML = bldEvRes(UI.evq); const ch = $('#bld-ev-chips'); if (ch) ch.innerHTML = bldEvChips(ev); const cta = $('#bld-ev-cta'); if (cta) cta.textContent = bldEvCta(ev.length); }
const BLD_NIVEIS = [['Começando', 'Começando agora', 'Nunca treinou ou fez só algumas semanas.'], ['Iniciante', 'Iniciante', 'Menos de 6 meses treinando, ou voltando de uma pausa longa.'], ['Intermediário', 'Intermediário', 'De 6 meses a 2 anos treinando, sem parar.'], ['Avançado', 'Avançado', 'Mais de 2 anos treinando, com cargas altas.']];
const NIVEL_SUB = Object.fromEntries(BLD_NIVEIS.map(([k, , d]) => [k, d]));
const bldNivel = n => n === 'Começando' ? 'Iniciante' : n;
const bldDiasSub = (b, n) => mtLabel([...mtSplitOf({...b, dias: n, wd: null, div: 'auto'}).c]);
function bldAlts(b, t){
  /* outras divisões que o motor também pontuou bem para estas respostas (e a recomendada, se a pessoa trocou) */
  const divs = (t.alts || []).slice(); if (b.div && b.div !== 'auto') divs.unshift({div: 'auto', label: 'A recomendada para você'});
  // programas da biblioteca compatíveis com as respostas
  const sc = t => (t.freq === b.dias ? 4 : Math.abs(t.freq - b.dias) === 1 ? 1 : -9) + (t.nivel === bldNivel(b.nivel) ? 2 : 0) + 3 * b.focos.filter(f => (t.foco || []).includes(f)).length + (t.dur <= b.dur ? 1 : 0);
  const lib = tplFilter({goal: b.goal, local: b.local, tipo: 'programa'}).map(t => [sc(t), t]).filter(x => x[0] > 0).sort((x, y) => y[0] - x[0]).slice(0, 4).map(x => x[1]);
  return {divs, lib};
}
function bldProgress(i){ const ST_ = bSteps(); return `<div class="bq-prog" aria-label="Passo ${i + 1} de ${ST_.length}">${ST_.map((_, j) => `<i class="${j < i ? 'done' : j === i ? 'on' : ''}"></i>`).join('')}</div><div class="eyebrow" style="margin-top:14px">Passo ${i + 1} de ${ST_.length}${i === 0 ? ' · cerca de 2 minutos' : ''}</div>`; }
const bqChoice = (k, v, cur, title, sub, lead = '') => `<button class="choice" data-act="bld-pick" data-k="${k}" data-v="${esc(v)}" aria-pressed="${String(cur) === String(v)}">${lead}<span class="grow"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span><i class="tick">${I.check}</i></button>`;
function vBuilderStep(b, step){
  const i = bSteps().indexOf(step); let q = '', body = '';
  if (step === 'goal'){ q = 'Qual é o seu objetivo agora?'; body = `<div class="stack" style="gap:10px">${Object.entries(GOALS).map(([k, n]) => `<div class="bq-gc${b.goal === k ? ' on' : ''}">${bqChoice('goal', k, b.goal, esc(n), GOAL_SUB[k])}${b.goal === k && G2[k] ? bldG2(b, k) : ''}</div>`).join('')}</div>
    <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="goal">Continuar</button></div>`; }
  else if (step === 'tecnica'){ q = 'Quais destes você já faz com segurança?'; const T = Array.isArray(b.tech) ? b.tech : [];
    body = `<p class="ink2" style="margin:-6px 0 16px">Os marcados viram exercício principal. Os outros entram numa versão mais fácil de aprender.</p>
      <div class="bq-tg">${TECH_Q.map(([k, ex, n]) => bqCard('bld-tech', `data-v="${k}"`, ex, n, T.includes(k))).join('')}</div>
      <button class="btn ghost block bq-none" data-act="bld-tech" data-v="" aria-pressed="${Array.isArray(b.tech) && !b.tech.length}">Nenhum ainda</button>
      <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="tecnica">Continuar</button></div>`; }
  else if (step === 'prefs'){ q = 'Algum exercício que você não faz?'; const ev = b.evitar || []; if (UI.evStep !== b) { UI.evq = ''; UI.evStep = b; }
    body = `<p class="ink2" style="margin:-6px 0 16px">O app tira do programa e coloca um equivalente no lugar. Outras preferências você escreve no fim.</p>
      <label class="bq-search in">${I_SEARCH}<input id="bld-ev-q" type="search" value="${esc(UI.evq || '')}" placeholder="Buscar outro exercício" autocomplete="off" enterkeyhint="search" aria-label="Buscar exercício que você não faz"></label>
      <div id="bld-ev-res" class="ev-list">${bldEvRes(UI.evq)}</div>
      <div id="bld-ev-chips" class="bq-pr">${bldEvChips(ev)}</div>
      <div class="bq-foot"><button id="bld-ev-cta" class="btn primary block" data-act="bld-next" data-step="prefs">${bldEvCta(ev.length)}</button></div>`; }
  else if (step === 'rotina'){ q = 'Como é a sua rotina fora da academia?'; const R = b.rot || (b.rot = {}); const sp = R.esporte && R.esporte !== 'nenhum';
    const sg = (k, opts) => `<div class="seg">${opts.map(([v, n]) => `<button data-act="bld-rot" data-k="${k}" data-v="${v}" aria-pressed="${R[k] === v}">${n}</button>`).join('')}</div>`;
    body = `<p class="ink2" style="margin:-6px 0 16px">Isso decide quanto treinar e em que dia, para você recuperar bem.</p>
      <div class="og"><span class="eyebrow">Sono por noite</span>${sg('sono', [['<6', 'Menos de 6 h'], ['6-7', '6 a 7 h'], ['7+', '7 h ou mais']])}</div>
      <div class="og" style="margin-top:18px"><span class="eyebrow">No dia a dia</span>${sg('dia', [['sentado', 'Sentado'], ['pe', 'Em pé'], ['pesado', 'Esforço físico']])}</div>
      <div class="og" style="margin-top:18px"><span class="eyebrow">Outra atividade</span><div class="bq-lims">${SPORTS.map(([v, n]) => `<button class="bq-lim" data-act="bld-rot" data-k="esporte" data-v="${v}" aria-pressed="${(R.esporte || '') === v}">${n}</button>`).join('')}</div></div>
      ${sp ? `<div class="og" style="margin-top:18px"><span class="eyebrow">Em quais dias?</span><div class="bq-wd">${WEEK.map(d => `<button class="bq-wday" data-act="bld-rotd" data-d="${d}" aria-pressed="${(R.dias || []).includes(d)}"><b>${DIA3[d].slice(0, 3)}</b></button>`).join('')}</div></div>` : ''}
      ${sp && ['corrida', 'bola'].includes(R.esporte) && (R.dias || []).length ? `<div class="bq-safe">${I.info}<p>As pernas ficam com menos séries e nunca na véspera ${R.esporte === 'corrida' ? 'da corrida' : 'do jogo'}.</p></div>` : ''}
      <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="rotina">Continuar</button></div>`; }
  else if (step === 'dias'){
    const ok = b.dias >= 2 && b.dias <= 6;
    q = b.wd ? 'Em quais dias você vai treinar?' : 'Quantos dias por semana você consegue treinar?';
    body = (b.wd ? `<div class="bq-wd" role="group" aria-label="Dias da semana">${WEEK.map(d => `<button class="bq-wday" data-act="bld-wd" data-d="${d}" aria-pressed="${b.wd.includes(d)}"><b>${DIA3[d].slice(0, 3)}</b></button>`).join('')}</div>
      <button class="link bq-sw" data-act="bld-wdmode" data-v="0">Não tenho dias fixos</button>`
      : `<div class="bq-days">${[2, 3, 4, 5, 6].map(n => `<button class="bq-day" data-act="bld-set" data-k="dias" data-v="${n}" aria-pressed="${b.dias === n}"><b class="mono">${n}</b><span>dias</span></button>`).join('')}</div>
      <button class="link bq-sw" data-act="bld-wdmode" data-v="1">Escolher os dias da semana</button>`)
    + `<div class="card bq-note"><div class="eyebrow">${ok ? `${b.dias} dias por semana` : b.dias < 2 ? 'Escolha pelo menos 2 dias' : '7 dias por semana'}</div><b>${ok ? bldDiasSub(b, b.dias) : b.dias < 2 ? 'O assistente monta de 2 a 6 treinos' : 'Deixe pelo menos um dia livre'}</b>
      <p>${ok ? (b.wd ? 'Os treinos já ficam marcados nesses dias e o Início mostra o treino certo de cada dia.' : 'Sem dias fixos, o app segue a sequência dos treinos. Dá para marcar os dias depois.') : 'O assistente monta programas de 2 a 6 treinos por semana.'} Prefira o que você mantém nas semanas corridas.</p></div>
      <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="dias" ${ok ? '' : 'disabled'}>Continuar</button></div>`; }
  else if (step === 'local'){ q = 'Onde você vai treinar?'; body = `<div class="stack" style="gap:10px">${Object.entries(LOCAIS).filter(([k]) => k !== 'cardio').map(([k, l]) => bqChoice('local', k, b.local, esc(l.n), l.d || 'Máquinas, polias, barras e halteres')).join('')}</div>
    <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="local">Continuar</button></div>`; }
  else if (step === 'gym'){ q = 'Como é a sua academia?'; const g = b.gym || (b.gym = gymDefault()); const inv = new Set(g.inv);
    body = `<p class="ink2" style="margin:-6px 0 16px">Escolha pelo que tem na sua academia.</p>
      <div class="stack" style="gap:10px">${Object.entries(GYM_TIPOS).map(([k, t]) => `<button class="choice" data-act="bld-gym" data-v="${k}" aria-pressed="${g.tipo === k}"><span class="grow"><b>${esc(t.n)}</b><span>${esc(t.d)}</span></span><i class="tick">${I.check}</i></button>`).join('')}</div>
      <div class="og" style="margin-top:22px"><span class="eyebrow">Você prefere</span><div class="seg" style="margin-top:8px">${GYM_PREF.map(([k, n]) => `<button data-act="bld-gpref" data-v="${k}" aria-pressed="${g.pref === k}">${n}</button>`).join('')}</div></div>
      <details class="gym-more" ${UI.gymMore ? 'open' : ''}><summary data-act="gym-more">Ajustar equipamentos <span>opcional</span>${I.down}</summary>
        <div class="gym-inv">${GYM_INV.map(([k, n, d]) => `<button class="gym-it" data-act="bld-inv" data-v="${k}" aria-pressed="${inv.has(k)}"><i class="tick">${I.check}</i><span><b>${esc(n)}</b>${d ? `<small>${esc(d)}</small>` : ''}</span></button>`).join('')}</div></details>
      <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="gym">Continuar</button></div>`; }
  else if (step === 'nivel'){ q = 'Como está a sua experiência?'; body = `<div class="stack" style="gap:10px">${BLD_NIVEIS.map(([k, n, d]) => bqChoice('nivel', k, b.nivel, n, d)).join('')}</div>
    <div class="og" style="margin-top:22px"><span class="eyebrow">Tempo por treino</span><div class="seg">${[30, 45, 60, 75].map(m => `<button data-act="bld-set" data-k="dur" data-v="${m}" aria-pressed="${b.dur === m}">${m} min</button>`).join('')}</div></div>
    <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="nivel">Continuar</button></div>`; }
  else if (step === 'saude'){ q = 'Tem alguma dor, lesão ou condição de saúde?'; const L = b.lim || (b.lim = []);
    const chip = ([k, n]) => `<button class="bq-lim" data-act="bld-lim" data-v="${k}" aria-pressed="${L.includes(k)}">${esc(n)}</button>`;
    const conds = [['pressao', 'Pressão alta'], ['coracao', 'Coração, diabetes ou outra'], ...(isFem() ? [['gestacao', 'Gestação']] : []), ['impacto', 'Prefiro sem impacto']];
    const clear = L.some(k => LIMS[k] && LIMS[k].clear);
    body = `<p class="ink2" style="margin:-6px 0 16px">O treino evita o que pode piorar e troca por opções seguras.</p>
      <button class="choice" data-act="bld-lim" data-v="" aria-pressed="${!L.length}"><span class="grow"><b>Nada disso</b><span>Pode montar sem restrições</span></span><i class="tick">${I.check}</i></button>
      <div class="eyebrow" style="margin-top:20px">Dor ou lesão</div><div class="bq-lims">${[['ombro', 'Ombro'], ['joelho', 'Joelho'], ['lombar', 'Lombar'], ['punho', 'Punho ou cotovelo'], ['quadril', 'Quadril'], ['pescoco', 'Pescoço']].map(chip).join('')}</div>
      <div class="eyebrow" style="margin-top:18px">Condição</div><div class="bq-lims">${conds.map(chip).join('')}</div>
      ${L.length ? `<div class="bq-safe${clear ? ' warn' : ''}">${I.info}<p>${clear ? 'Antes de começar, peça a liberação do seu médico. O app ajusta o treino, mas não substitui essa avaliação.' : L.includes('pressao') ? 'Se a pressão não estiver controlada, fale com seu médico antes de começar. Com dor forte ou que piora no treino, procure um fisioterapeuta.' : L.includes('impacto') && L.length === 1 ? 'Tudo certo: o cardio e os exercícios ficam sem saltos e sem corrida.' : 'Se a dor for forte, recente ou piorar com o treino, procure um fisioterapeuta ou médico. O app adapta os exercícios, mas não substitui uma avaliação.'}</p></div>` : ''}
      <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="saude">Continuar</button></div>`; }
  else if (step === 'estilo'){ q = 'Como você gosta de treinar?'; const cur = bldCardio(b);
    body = `<div class="stack" style="gap:10px">${BLD_RITMO.map(([k, n, d]) => `<button class="choice" data-act="bld-set" data-k="ritmo" data-v="${k}" aria-pressed="${(b.ritmo || 'equil') === k}"><span class="grow"><b>${n}</b><span>${d}</span></span><i class="tick">${I.check}</i></button>`).join('')}</div>
      <div class="og" style="margin-top:22px"><span class="eyebrow">Formato</span><div class="seg">${FMT.map(([k, n]) => `<button data-act="bld-set" data-k="formato" data-v="${k}" aria-pressed="${bldFmt(b) === k}">${n}</button>`).join('')}</div><p class="tiny muted" style="margin:8px 2px 0">${FMT.find(x => x[0] === bldFmt(b))[2]}</p></div>
      <div class="og" style="margin-top:22px"><span class="eyebrow">Cardio no treino</span><div class="seg">${BLD_CARDIO.map(([k, n]) => `<button data-act="bld-set" data-k="cardio" data-v="${k}" aria-pressed="${cur === k}">${n}</button>`).join('')}</div></div>
      <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="estilo">Continuar</button></div>`; }
  else if (step === 'foco'){ q = 'Quer dar prioridade a algum músculo?'; const fs = b.focos;
    body = `<p class="ink2" style="margin:-6px 0 16px">Opcional. Escolha até ${FOCO_MAX}: eles ganham mais dias e séries e entram mais cedo nos treinos, sem deixar o resto de lado.</p><div class="list">
      <button class="li frow bq-foco" data-act="bld-foco" data-v="" aria-pressed="${!fs.length}"><span class="fthumb">${bodyThumb(true, 0)}</span><div class="grow"><b>Não, quero equilíbrio</b><span class="sub">Todos os grupos com o mesmo peso</span></div><i class="tick">${I.check}</i></button>
      ${Object.entries(FOCOS).map(([k, f]) => { const on = fs.includes(k); const full = !on && fs.length >= FOCO_MAX; return `<button class="li frow bq-foco multi" data-act="bld-foco" data-v="${k}" aria-pressed="${on}" ${full ? 'data-full="1"' : ''}><span class="fthumb">${bodyThumb(f.reg, FOCO_BACK[k])}</span><div class="grow"><b>${esc(f.n)}</b>${on ? `<span class="sub">${fs.indexOf(k) === 0 && fs.length > 1 ? 'Prioridade principal' : 'Prioridade'}</span>` : ''}</div><i class="tick">${on && fs.length > 1 ? `<span class="mono">${fs.indexOf(k) + 1}</span>` : I.check}</i></button>`; }).join('')}</div>
      <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="foco">${fs.length ? `Continuar · ${fs.length} ${fs.length === 1 ? 'prioridade' : 'prioridades'}` : 'Continuar'}</button></div>`; }
  else if (step === 'obs'){ q = 'Alguma observação ou preferência?';
    body = `<p class="ink2" style="margin:-6px 0 16px">Opcional. Escreva do seu jeito o que gosta, o que não tem na academia ou o que quer evitar. O app lê e ajusta os treinos sugeridos.</p>
      ${bldObsField(b, 'step')}
      <div class="bq-foot"><button class="btn primary block" data-act="bld-next" data-step="obs">Ver meu programa</button>${b.obs ? '' : '<button class="link bq-more" data-act="bld-next" data-step="obs">Pular</button>'}</div>`; }
  return `<section class="bq">${bldProgress(i)}<h1 class="display h2 bq-q">${q}</h1>${body}</section>`;
}
/* exercício com o motivo da escolha, quando há um */
const bldExRow = x => x._tag ? exRow(x).replace(/<\/div><\/button>$/, `<span class="bq-tag">${esc(x._tag)}</span></div></button>`) : exRow(x);
/* séries por semana de cada músculo, contadas no programa final (prioridades em laranja) */
function bldVol(t){ const v = {}; t.workouts.forEach(w => w.items.forEach(x => { const g = x._g || ((CAT[x.ex] || {}).m); if (!MG.includes(g)) return; v[g] = (v[g] || 0) + x.sets; }));
  const L = MG.filter(g => v[g]).sort((a, b) => v[b] - v[a]); if (!L.length) return ''; const mx = Math.max(...L.map(g => v[g])); const pr = new Set(t.prio || []);
  return `<section class="card bq-vol"><span class="eyebrow">Séries por semana</span><div class="bq-bars">${L.map(g => `<div class="bq-bar${pr.has(g) ? ' pr' : ''}"><span>${MG_N[g]}</span><i><em style="width:${Math.round(v[g] / mx * 100)}%"></em></i><b class="num">${v[g]}</b></div>`).join('')}</div>${pr.size ? '<p class="tiny muted" style="margin:10px 0 0">Em laranja, as suas prioridades.</p>' : ''}</section>`; }
function vBuilderResult(b){
  const t = builderTpl(); const al = UI.bldAlt ? bldAlts(b, t) : null;
  const R = b.rot || {}; const TN = Object.fromEntries(TECH_Q.map(([k, , n]) => [k, n]));
  const rotTxt = [R.sono === '<6' ? 'Sono abaixo de 6 h' : R.sono === '6-7' ? 'Sono de 6 a 7 h' : R.sono === '7+' ? 'Sono de 7 h ou mais' : '', R.esporte && R.esporte !== 'nenhum' ? `${(SPORTS.find(x => x[0] === R.esporte) || [, ''])[1]}${(R.dias || []).length ? ' ' + R.dias.length + 'x' : ''}` : ''].filter(Boolean).join(' · ') || 'Rotina';
  const evN = (b.evitar || []).length;
  const ans = [['goal', GOAL_SHORT[b.goal]], ['dias', b.wd ? bldWdTxt(b.wd) : b.dias + ' dias'], ['local', LOCAIS[b.local].n], ...(b.local === 'academia' && b.gym ? [['gym', b.gym.tipo === 'nsei' ? 'Academia comum' : GYM_TIPOS[b.gym.tipo].n]] : []), ['nivel', `${(BLD_NIVEIS.find(x => x[0] === b.nivel) || [, b.nivel])[1]} · ${b.dur} min`], ...(b.nivel !== 'Começando' ? [['tecnica', Array.isArray(b.tech) ? (b.tech.length ? `Técnica: ${b.tech.length === 1 ? TN[b.tech[0]].toLowerCase() : b.tech.length + ' exercícios'}` : 'Técnica: começando') : 'Técnica']] : []), ['prefs', evN ? `${evN} fora do programa` : 'Faz todos os exercícios'], ['rotina', rotTxt], ['saude', (b.lim || []).length ? b.lim.map(k => LIMS[k].n).join(', ') : 'Sem limitações'], ['estilo', `${BLD_RITMO.find(x => x[0] === (b.ritmo || 'equil'))[1]} · ${FMT.find(x => x[0] === (t.fmt || bldFmt(b)))[1].toLowerCase()}`], ['foco', b.focos.length ? b.focos.map(k => FOCOS[k].n).join(', ') : 'Sem prioridade'], ['obs', b.obs ? 'Com observações' : 'Sem observações']];
  return `<section class="bq-res" style="--ac:${GOAL_COLOR[b.goal]}"><div class="eyebrow" style="color:var(--ac)">Seu programa</div><h1 class="display h1" style="margin-top:8px">${esc(t.nome)}</h1>
    <p class="ink2" style="margin:10px 0 0"><b style="color:var(--ink)">${esc(t.label)}.</b> ${esc(t.splitTxt)}</p>
    <div class="bq-ans">${ans.map(([k, v]) => `<button class="chip" data-act="bld-go" data-step="${k}">${esc(v)}</button>`).join('')}</div></section>
  ${t.why && t.why.length ? `<section class="card bq-why"><span class="eyebrow">Como montei</span>${t.clear ? `<div class="bq-safe warn">${I.info}<p>Antes de começar, peça a liberação do seu médico.</p></div>` : ''}<ul>${t.why.map((x, k) => `<li${k > 2 ? ' class="more" hidden' : ''}><b>${esc(x.t)}</b><span>${esc(x.d)}</span></li>`).join('')}</ul>${t.why.length > 3 ? `<button class="link bq-whymore" data-act="bld-why">Ver os ${t.why.length - 3} outros ajustes</button>` : ''}</section>` : ''}
  ${bldVol(t)}
  <section><div class="list bq-week">${t.workouts.map((w, i) => `<details class="bq-w"><summary><span class="plate" style="${pcs(w.cor)}">${i + 1}</span><span class="grow"><b>${esc(w.nome)}</b><span class="sub">${w.items.length} exercícios · ${wSets(w)} séries · ~${wMins(w)} min</span></span>${I.chev}</summary><div class="list">${w.items.map(bldExRow).join('')}</div></details>`).join('')}</div>
    <p class="tiny muted" style="margin:10px 4px 0">Toque em um treino para ver os exercícios. Depois de salvar, você pode trocar qualquer um.</p></section>
  <section class="card stack ob-card bq-obs"><div class="row between"><span class="eyebrow">Observações e preferências</span>${t.obsRes && t.obsRes.text ? `<span class="tiny muted">${t.obsRes.rules.length} ${t.obsRes.rules.length === 1 ? 'ajuste' : 'ajustes'}</span>` : ''}</div>
    ${bldObsField(b, 'res')}
    <div class="row between" style="gap:10px"><span class="tiny muted grow">Mude o texto e atualize: o programa acima é refeito com as suas preferências.</span><button class="btn sm primary" data-act="bld-obs-run">Atualizar programa</button></div>
    ${bldObsSummary(t.obsRes)}</section>
  <section class="stack" style="gap:10px"><button class="btn primary block" data-act="add-template" data-tid="_bld">${I.plus}Salvar programa</button>
    <div class="bq-links"><button class="link" data-act="bld-var">Gerar outra versão</button>${al ? '' : '<button class="link" data-act="bld-alt">Ver outras opções</button>'}</div></section>
  ${al ? `<section><div class="sec-head"><span class="eyebrow">Outras opções para você</span><button class="link" data-act="bld-alt">Ocultar</button></div>
    ${al.divs.length ? `<div class="stack" style="gap:10px;margin-bottom:12px">${al.divs.map(d => `<button class="choice" data-act="bld-div" data-v="${d.div}" ><span class="grow"><b>${esc(d.label)}</b><span>${d.div === 'auto' ? 'Volta para a divisão que pontuou melhor com as suas respostas.' : `Mesmos ${b.dias} dias, outra divisão. Os exercícios são escolhidos de novo para ela.`}</span></span>${I.chev}</button>`).join('')}</div>` : ''}
    ${al.lib.length ? `<div class="stack">${al.lib.map(pcard).join('')}</div>` : (al.divs.length ? '' : '<div class="empty"><b>Sem outras opções</b>Mude uma das respostas acima para ver mais programas.</div>')}</section>` : ''}
  <p class="tiny muted" style="margin:16px 4px 0">As séries de cada músculo saem do seu nível, objetivo, recuperação e tempo, com cada um treinado cerca de 2 vezes por semana${b.focos.length ? ' e mais séries para as prioridades que você escolheu' : ''}. Cada exercício é escolhido entre os mais recomendados que existem no seu local, respeitando técnica, preferências e limitações.</p>`;
}
PAGES.builder = {title: () => 'Montar meu programa', view: p => {
  const b = UI.bld || (UI.bld = {...BLD0, nivel: NIVEIS.includes(ST.profile.level) ? ST.profile.level : BLD0.nivel});
  return p.step && p.step !== 'res' ? vBuilderStep(b, p.step) : p.step === 'res' ? vBuilderResult(b) : vBuilderStep(b, 'goal');
}};
const bldWdTxt = wd => wd.slice().sort((x, y) => WEEK.indexOf(x) - WEEK.indexOf(y)).map(d => DIA3[d]).join(' · ');
const bldNext = step => { const cp = curPage(); if (cp && cp.ret){ UI.stack.pop(); render(); window.scrollTo({top: 0}); return; } const L = bSteps(); const i = L.indexOf(step); push({type: 'builder', step: i < L.length - 1 ? L[i + 1] : 'res'}); };
// ---------- ações ----------
A.rtab = el => { if (UI.rtab !== el.dataset.t) navMark(); UI.rtab = el.dataset.t; render(); };
A['xf-open'] = el => { const k = el.dataset.k, d = XF_KEYS[k];
  openSheet(`${sheetHead('Filtrar', d.n)}<div class="stack" style="gap:8px;margin-top:16px">${[['', 'Qualquer']].concat(d.opts()).map(([v, l]) => `<button class="btn ${String(UI.xf[k] || '') === v ? 'primary' : ''} block" style="justify-content:flex-start" data-act="xf-set" data-k="${k}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`); };
A['xf-set'] = el => { closeSheet(); navMark(); UI.xf[el.dataset.k] = el.dataset.v || ''; render(); };
A['xf-clear'] = () => { navMark(); UI.xf = {}; UI.xq = ''; render(); };
A['open-xlist'] = el => { let f = {}; try { f = JSON.parse(el.dataset.f); } catch (e) {} push({type: 'xlist', f, title: el.dataset.title}); };
A['open-builder'] = () => { UI.bld = bldFromProfile(); UI.bldAlt = false; push({type: 'builder', step: 'goal'}); };
A['tpl-opt'] = el => { const tid = el.dataset.tid, k = el.dataset.k; const o = UI.tplOpt[tid] = UI.tplOpt[tid] || {}; o[k] = k === 'dur' ? +el.dataset.v : el.dataset.v; render(); };
A.bld = el => { const k = el.dataset.k; UI.bld[k] = k === 'dias' || k === 'dur' ? +el.dataset.v : el.dataset.v; render(); };
A['bld-set'] = el => { const k = el.dataset.k; UI.bld[k] = k === 'dias' || k === 'dur' ? +el.dataset.v : el.dataset.v; if (k === 'dias') UI.bld.div = 'auto'; render(); Platform.haptic('light'); };
/* escolher avança sozinho depois de um instante, para a marcação aparecer */
A['bld-pick'] = el => { const k = el.dataset.k; if (k === 'goal' && UI.bld.goal !== el.dataset.v) UI.bld.g2 = null; UI.bld[k] = k === 'dias' ? +el.dataset.v : el.dataset.v; if (k === 'dias') UI.bld.div = 'auto'; UI.bldAlt = false; render(); Platform.haptic('light'); /* v4.51: nenhuma pergunta avança sozinha; todas seguem pelo botão Continuar */ };
A['bld-next'] = el => { const ta = $('#bld-obs'); if (ta) UI.bld.obs = ta.value.trim().slice(0, 400); if (el.dataset.step === 'tecnica' && !Array.isArray(UI.bld.tech)) UI.bld.tech = []; bldNext(el.dataset.step); };
/* v4.48: respostas das perguntas novas */
A['bld-g2'] = el => { const b = UI.bld; const v = el.dataset.v; const G = G2[b.goal]; if (!G) return;
  if (G.multi){ const cur = Array.isArray(b.g2) ? b.g2 : []; b.g2 = cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v]; } else b.g2 = b.g2 === v ? null : v; render(); Platform.haptic('light'); };
A['bld-tech'] = el => { const b = UI.bld; const v = el.dataset.v; const cur = Array.isArray(b.tech) ? b.tech : []; b.tech = !v ? [] : cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v]; render(); Platform.haptic('light'); };
A['bld-ev'] = el => { const b = UI.bld; const k = el.dataset.ex; if (!CAT[k]) return; const ev = b.evitar || (b.evitar = []); b.evitar = ev.includes(k) ? ev.filter(x => x !== k) : [...ev, k]; Platform.haptic('light'); bldEvRefresh(); };
document.addEventListener('input', ev => { const t = ev.target; if (!t || t.id !== 'bld-ev-q') return; UI.evq = t.value.slice(0, 60); const box = $('#bld-ev-res'); if (box) box.innerHTML = bldEvRes(UI.evq); });
A['bld-rot'] = el => { const b = UI.bld; const R = b.rot || (b.rot = {}); const k = el.dataset.k, v = el.dataset.v; R[k] = R[k] === v && k !== 'esporte' ? undefined : v; if (k === 'esporte' && v === 'nenhum') R.dias = []; render(); Platform.haptic('light'); };
A['bld-rotd'] = el => { const R = UI.bld.rot || (UI.bld.rot = {}); const d = +el.dataset.d; const D = R.dias || []; R.dias = D.includes(d) ? D.filter(x => x !== d) : [...D, d]; render(); Platform.haptic('light'); };
A['bld-obs-ex'] = el => { const ta = $('#bld-obs'); const cur = (ta ? ta.value : UI.bld.obs || '').trim(); const v = el.dataset.v; if (norm(cur).includes(norm(v))) return; UI.bld.obs = (cur ? cur.replace(/[.;,\s]+$/, '') + '. ' : '') + v; UI.bld.obsDraft = null; render(); const t = $('#bld-obs'); if (t){ t.focus({preventScroll: true}); t.setSelectionRange(t.value.length, t.value.length); } Platform.haptic('light'); };
A['bld-obs-run'] = () => { const ta = $('#bld-obs'); UI.bld.obs = ta ? ta.value.trim().slice(0, 400) : ''; UI.bld.obsDraft = null; render(); Platform.haptic('light'); const n = tplById('_bld').obsRes; toast(UI.bld.obs ? (n.rules.length ? `Programa refeito com ${n.rules.length} ${n.rules.length === 1 ? 'ajuste' : 'ajustes'}` : 'Nenhum ajuste reconhecido nessa anotação') : 'Observações removidas'); };
document.addEventListener('input', ev => { const t = ev.target; if (!t || t.id !== 'bld-obs' || !UI.bld) return; if (t.dataset.w === 'res') UI.bld.obsDraft = t.value.slice(0, 400); else UI.bld.obs = t.value.slice(0, 400); });
A['bld-wd'] = el => { const d = +el.dataset.d; const b = UI.bld; b.wd = b.wd.includes(d) ? b.wd.filter(x => x !== d) : [...b.wd, d]; b.dias = b.wd.length; b.div = 'auto'; render(); Platform.haptic('light'); };
A['bld-wdmode'] = el => { const b = UI.bld; if (el.dataset.v === '1'){ b.dias = Math.min(6, Math.max(2, b.dias)); b.wd = defaultDays(b.dias); } else { b.wd = null; b.dias = Math.min(6, Math.max(2, b.dias)); } render(); };
A['gym-more'] = (el, ev) => { if (ev) ev.preventDefault(); UI.gymMore = !UI.gymMore; render(); };
A['bld-gym'] = el => { const b = UI.bld; const k = el.dataset.v; b.gym = {tipo: k, inv: [...GYM_TIPOS[k].inv], pref: (b.gym && b.gym.pref) || 'equil'}; render(); Platform.haptic('light'); };
A['bld-inv'] = el => { const g = UI.bld.gym; const k = el.dataset.v; g.inv = g.inv.includes(k) ? g.inv.filter(x => x !== k) : [...g.inv, k]; render(); Platform.haptic('light'); };
A['bld-gpref'] = el => { UI.bld.gym.pref = el.dataset.v; render(); Platform.haptic('light'); };
A['bld-foco'] = el => { const b = UI.bld; const k = el.dataset.v; if (!k) b.focos = []; else if (b.focos.includes(k)) b.focos = b.focos.filter(x => x !== k); else if (b.focos.length >= FOCO_MAX){ toast(`Até ${FOCO_MAX} músculos. Com mais, a prioridade se dilui e os treinos ficam longos.`); return; } else b.focos = [...b.focos, k]; b.div = 'auto'; UI.bldAlt = false; render(); Platform.haptic('light'); };
A['bld-lim'] = el => { const b = UI.bld; const k = el.dataset.v; b.lim = !k ? [] : (b.lim || []).includes(k) ? b.lim.filter(x => x !== k) : [...(b.lim || []), k]; render(); Platform.haptic('light'); };
A['bld-var'] = () => { UI.bld.v = (UI.bld.v || 0) + 1; render(); Platform.haptic('light'); toast('Outra versão, com exercícios equivalentes'); };
A['bld-why'] = el => { document.querySelectorAll('.bq-why li.more').forEach(x => { x.hidden = false; }); el.remove(); };
A['bld-go'] = el => { const i = UI.stack.findIndex(p => p.type === 'builder' && p.step === el.dataset.step); if (i >= 0){ UI.stack = UI.stack.slice(0, i + 1); render(); window.scrollTo({top: 0}); } else { push({type: 'builder', step: el.dataset.step, ret: true}); } };
A['bld-alt'] = () => { UI.bldAlt = !UI.bldAlt; render(); if (UI.bldAlt) setTimeout(() => $('.bq-more, .bq-res ~ section .sec-head')?.scrollIntoView({behavior: 'smooth', block: 'start'}), 30); };
A['bld-div'] = el => { UI.bld.div = el.dataset.v; UI.bldAlt = false; render(); window.scrollTo({top: 0, behavior: 'smooth'}); toast('Divisão trocada'); };
A['add-template'] = el => {
  const t = effTpl(tplById(el.dataset.tid)); if (!t) return;
  if (t.id === '_bld' && UI.bld && UI.bld.local === 'academia' && UI.bld.gym){ ST.profile.gym = {...UI.bld.gym, inv: [...UI.bld.gym.inv]}; }
  if (t.id === '_bld' && UI.bld){ ST.profile.lim = (UI.bld.lim || []).slice(); ST.profile.ritmo = UI.bld.ritmo || 'equil'; if (UI.bld.nivel) ST.profile.level = UI.bld.nivel === 'Começando' ? 'Iniciante' : UI.bld.nivel;
    const b = UI.bld; ST.profile.bldAns = {g2: b.g2 || null, tech: Array.isArray(b.tech) ? b.tech.slice() : null, evitar: (b.evitar || []).slice(), rot: {...(b.rot || {})}, formato: b.formato || null}; }
  const r = routineFromTemplate(t); const wd = t.id === '_bld' && UI.bld && UI.bld.wd && UI.bld.wd.length === r.workouts.length ? UI.bld.wd : null;
  /* o motor já colocou cada treino num dia (sem perna na véspera do esporte); sem esses dias, a distribuição padrão */
  if (wd && t.workouts.every(w => w.wd != null && wd.includes(w.wd))) r.dias = Object.fromEntries(t.workouts.map((w, i) => [w.wd, r.workouts[i].id])); else if (wd) setDays(r, wd);
  ST.routines.push(r); if (!activeRoutine()) ST.active = r.id; saveState();
  navMark(); UI.tab = 'rotinas'; UI.rtab = 'minhas'; UI.stack = [{type: 'routine', rid: r.id}]; render(); window.scrollTo({top: 0}); Platform.haptic('success'); if (wd) toast(`${t.nome} salvo, com treinos em ${bldWdTxt(wd)}.`); else if (r.workouts.length) openDaysSheet(r.id, true); else toast(`${t.nome} salvo nas suas rotinas`);
};
A['add-tpl-workout'] = el => {
  const t = effTpl(tplById(el.dataset.tid)); const r = activeRoutine(); if (!t || !r) return;
  const w = t.workouts[0]; const wid = uid('w'); r.workouts.push({id: wid, nome: w.nome, cor: w.cor, items: w.items.map(x => ({uid: uid('i'), ...x}))}); saveState();
  navMark(); UI.tab = 'rotinas'; UI.rtab = 'minhas'; UI.stack = [{type: 'routine', rid: r.id}]; render(); window.scrollTo({top: 0}); toast(`${w.nome} adicionado a ${r.nome}`);
};
A.pics = el => { ST.prefs.pics = el.dataset.v; saveState(); render(); };
document.addEventListener('input', ev => { const t = ev.target; if (t.dataset && t.dataset.act === 'xq'){ const was = xActive(); UI.xq = t.value; if (was !== xActive()){ render(); const i = $('#x-q'); if (i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } else { const el = $('#x-results'); if (el) el.innerHTML = xResults(); } } });

/* ================= v4.31: primeiros passos =================
   Quatro perguntas obrigatórias (nome, sexo, idade, objetivo), com contagem e tempo à vista.
   Depois, o convite para montar o primeiro treino sob medida, ou entrar no app e fazer depois. */
const ONB_GOALS = [['hipertrofia', 'Ganhar massa muscular', 'Músculos maiores e mais definidos', 'Hipertrofia'], ['definicao', 'Perder gordura', 'Secar mantendo os músculos', 'Definição'], ['forca', 'Ficar mais forte', 'Levantar mais peso nos básicos', 'Força'], ['condicionamento', 'Melhorar o condicionamento', 'Mais fôlego e disposição', 'Condicionamento'], ['saude', 'Saúde e constância', 'Começar ou voltar a treinar bem', 'Saúde']];
const PF_GOAL_BLD = {'Hipertrofia': 'hipertrofia', 'Definição': 'definicao', 'Força': 'forca', 'Condicionamento': 'condicionamento', 'Saúde': 'saude'};
function bldFromProfile(){ const pf = ST.profile || {}; const A0 = pf.bldAns || {}; return {...BLD0, g2: A0.g2 || null, tech: Array.isArray(A0.tech) ? A0.tech.slice() : undefined, evitar: (A0.evitar || []).filter(k => CAT[k]), rot: {...(A0.rot || {})}, formato: A0.formato || null, goal: PF_GOAL_BLD[pf.goal] || BLD0.goal, nivel: NIVEIS.includes(pf.level) || pf.level === 'Começando' ? pf.level : BLD0.nivel, lim: (pf.lim || []).filter(k => LIMS[k]), ritmo: pf.ritmo || 'equil'}; }
const ONB_N = 4;
function needsOnb(){ const pf = ST.profile || {}; return !flagGet('onb') && !SESS.length && !ST.routines.length && !(pf.name && pf.sex && pf.birth && pf.goal); }
function maybeOnb(force){ if ((!force && !needsOnb()) || UI.stack.some(p => p.type === 'onb')) return false; const pf = ST.profile || {};
  UI.onb = {name: pf.name || (Auth.user && Auth.user.name ? String(Auth.user.name).split(' ')[0] : ''), sex: pf.sex || '', age: ageFrom(pf.birth) || '', goal: PF_GOAL_BLD[pf.goal] || ''};
  UI.stack = [{type: 'onb', step: 0, intro: true}]; return true; }
function onbHead(i){
  const bar = `<div class="onb-prog" aria-label="Pergunta ${i + 1} de ${ONB_N}">${Array.from({length: ONB_N}, (_, j) => `<i class="${j < i ? 'done' : j === i ? 'on' : ''}"></i>`).join('')}</div>`;
  return `<div class="onb-top"><button class="hbtn" data-act="onb-back" aria-label="Voltar">${I.back}</button><span class="onb-count">${i + 1} de ${ONB_N}</span></div>${bar}`;
}
/* v4.52: boas-vindas antes de nome, sexo e idade */
function vOnbHello(){
  return `<div class="onb onb-hello"><div class="onb-top"><span class="brand">${I.brand}Forja</span></div>
    <div class="oh-art" aria-hidden="true"><span class="oh-glow"></span>${I.brand.replace('id="fg"', 'id="fgh"').replace('url(#fg)', 'url(#fgh)')}${[18, 44, 70, 30, 60].map((x, k) => `<i class="oh-sp" style="left:${x}%;animation-delay:-${k * .55}s"></i>`).join('')}</div>
    <h1 class="display h1 oh-t">Boas-vindas ao Forja</h1>
    <p class="oh-p">Aqui você encontra treinos realmente personalizados para o seu objetivo, além de contar com cálculos de calorias e nutrição para chegar lá mais rápido.</p>
    <div class="oh-foot"><button class="btn primary block" data-act="onb-hello">Vamos começar</button><p class="tiny muted">4 perguntas rápidas e o app já começa do seu jeito.</p></div></div>`;
}
A['onb-hello'] = () => { const p = curPage(); if (!p || p.type !== 'onb') return; p.intro = false; render(); window.scrollTo({top: 0}); setTimeout(() => $('#onb-name')?.focus(), 80); };
function vOnb(p){
  if (p.intro) return vOnbHello();
  const o = UI.onb || (UI.onb = {name: '', sex: '', age: '', goal: ''}); const i = p.step; const nm = esc((o.name || '').trim().split(' ')[0]);
  const choice = (k, v, cur, t, sub) => `<button class="choice" data-act="onb-pick" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}"><span class="grow"><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</span><i class="tick">${I.check}</i></button>`;
  let q = '', sub = '', body = '';
  if (i === 0){
    q = 'Olá, como você quer ser chamado?';
    body = `<div class="onb-intro"><span class="onb-pill">${I_SPARK}4 perguntas · 30 segundos</span><p>Com elas, treinos, cargas e metas já começam do seu jeito. Dá para mudar tudo depois no Perfil.</p></div>
      <input id="onb-name" class="field onb-in" maxlength="40" autocomplete="given-name" autocapitalize="words" placeholder="Seu nome" value="${esc(o.name || '')}" enterkeyhint="next">
      <button class="btn primary block onb-go" data-act="onb-next" ${(o.name || '').trim().length >= 2 ? '' : 'disabled'}>Continuar</button>`;
  } else if (i === 1){
    q = `Prazer, ${nm}. Qual é o seu sexo?`; sub = 'Usamos nas fórmulas de calorias e nas demonstrações dos exercícios.';
    body = `<div class="stack" style="gap:10px">${choice('sex', 'Masculino', o.sex, 'Masculino')}${choice('sex', 'Feminino', o.sex, 'Feminino')}</div>`;
  } else if (i === 2){
    q = 'Quantos anos você tem?'; sub = 'Entra no cálculo do seu gasto de energia e no ritmo do treino.';
    const a = +o.age || '';
    body = `<div class="onb-age"><button class="onb-st" data-act="onb-age" data-d="-1" aria-label="Menos um ano">−</button><input id="onb-age" class="onb-num mono" inputmode="numeric" maxlength="2" placeholder="--" value="${a}" aria-label="Idade"><button class="onb-st" data-act="onb-age" data-d="1" aria-label="Mais um ano">+</button></div><p class="onb-unit">anos</p>
      <button class="btn primary block onb-go" data-act="onb-next" ${a >= 13 && a <= 90 ? '' : 'disabled'}>Continuar</button>`;
  } else if (i === 3){
    q = `Qual é o seu objetivo principal, ${nm}?`; sub = 'É por ele que o app escolhe treinos, séries e metas.';
    body = `<div class="stack" style="gap:10px">${ONB_GOALS.map(([k, t, d]) => choice('goal', k, o.goal, t, d)).join('')}</div>`;
  } else return vOnbReady();
  return `<div class="onb">${onbHead(i)}<h1 class="display h2 onb-q">${q}</h1>${sub ? `<p class="onb-sub">${sub}</p>` : ''}${body}</div>`;
}
function vOnbReady(){
  const pf = ST.profile; const g = ONB_GOALS.find(x => x[0] === PF_GOAL_BLD[pf.goal]) || ONB_GOALS[0]; const nm = esc((pf.name || '').split(' ')[0]); const age = ageFrom(pf.birth);
  const n = BSTEPS.filter(x => x !== 'goal' && (x !== 'gym' || BLD0.local === 'academia')).length;
  const L = [[`Perfil de ${nm}`, `${pf.sex === 'Feminino' ? 'Feminino' : 'Masculino'}${age ? `, ${age} anos` : ''}`], [`Foco em ${g[1].toLowerCase()}`, 'Treinos, séries e metas partem daqui'], [pf.sex === 'Feminino' ? 'Demonstrações com modelo feminino' : 'Calorias calculadas para você', pf.sex === 'Feminino' ? 'Nas animações e capas dos exercícios' : 'Com seu sexo e idade, ao abrir a Nutrição']];
  return `<div class="onb onb-ready"><div class="onb-top"><span class="brand">${I.brand}Forja</span><span class="onb-count">Pronto</span></div>
    <div class="onb-badge">${I.check}</div>
    <h1 class="display h2 onb-q">Seu Forja já está com a sua cara, ${nm}</h1>
    <ul class="onb-done">${L.map(([t, d], k) => `<li style="--d:${k * 140}ms"><i>${I.check}</i><span><b>${t}</b><small>${d}</small></span></li>`).join('')}</ul>
    <section class="onb-next"><span class="eyebrow">Próximo passo</span><h2>Seu primeiro treino sob medida</h2><p>Mais ${n} perguntas rápidas sobre rotina, local, experiência e saúde, e o app cria um programa só seu. Cerca de 2 minutos.</p>
      <button class="btn block ai-btn" data-act="onb-build"><span>Montar meu treino</span></button>
      <button class="link onb-later" data-act="onb-later">Ver o app primeiro e montar depois</button></section></div>`;
}
PAGES.onb = {title: () => '', view: p => vOnb(p)};
function onbKeep(){ const o = UI.onb; const n = $('#onb-name'), a = $('#onb-age'); if (n) o.name = n.value.slice(0, 40); if (a) o.age = a.value.replace(/\D/g, '').slice(0, 2); }
function onbStep(d){ const p = curPage(); if (!p || p.type !== 'onb') return; onbKeep(); if (d < 0 && p.step === 0){ p.intro = true; render(); window.scrollTo({top: 0}); return; } p.step = Math.max(0, Math.min(ONB_N, p.step + d)); render(); window.scrollTo({top: 0}); if (p.step === 0) setTimeout(() => $('#onb-name')?.focus(), 80); }
function onbSave(){ const o = UI.onb; const pf = ST.profile; pf.name = o.name.trim(); pf.sex = o.sex;
  const a = +o.age; if (a && ageFrom(pf.birth) !== a){ const d = new Date(); d.setFullYear(d.getFullYear() - a); d.setMonth(d.getMonth() - 6); pf.birth = d.toISOString().slice(0, 10); pf.birthApprox = true; }
  const g = ONB_GOALS.find(x => x[0] === o.goal); if (g) pf.goal = g[3]; saveState(); }
A['onb-next'] = () => { onbKeep(); const o = UI.onb; const i = curPage().step; if (i === 0 && o.name.trim().length < 2) return; if (i === 2 && !(+o.age >= 13 && +o.age <= 90)) return; onbStep(1); };
A['onb-back'] = () => onbStep(-1);
A['onb-pick'] = el => { onbKeep(); const k = el.dataset.k; UI.onb[k] = el.dataset.v; render(); Platform.haptic('light'); clearTimeout(A._ot);
  A._ot = setTimeout(() => { const p = curPage(); if (!p || p.type !== 'onb') return; if (p.step === ONB_N - 1){ onbSave(); flagSet('onb', 1); } onbStep(1); }, 240); };
A['onb-age'] = el => { onbKeep(); const o = UI.onb; const v = (+o.age || 25) + +el.dataset.d; o.age = String(Math.max(13, Math.min(90, v))); render(); };
A['onb-build'] = () => { UI.bld = {...bldFromProfile(), skipGoal: true}; UI.bldAlt = false; UI.stack = [{type: 'builder', step: bSteps()[0]}]; render(); window.scrollTo({top: 0}); };
A['onb-later'] = () => { UI.stack = []; UI.tab = 'inicio'; render(); window.scrollTo({top: 0}); toast('Tudo certo. Monte seu treino quando quiser pela aba Treinar.'); };
document.addEventListener('input', ev => { const t = ev.target; if (!t || !UI.onb || curPage()?.type !== 'onb') return;
  if (t.id === 'onb-name'){ UI.onb.name = t.value.slice(0, 40); const b = $('.onb-go'); if (b) b.disabled = t.value.trim().length < 2; }
  if (t.id === 'onb-age'){ const v = t.value.replace(/\D/g, '').slice(0, 2); if (v !== t.value) t.value = v; UI.onb.age = v; const b = $('.onb-go'); if (b) b.disabled = !(+v >= 13 && +v <= 90); } });
document.addEventListener('keydown', ev => { if (ev.key !== 'Enter' || curPage()?.type !== 'onb') return; const t = ev.target; if (t && (t.id === 'onb-name' || t.id === 'onb-age')){ ev.preventDefault(); A['onb-next'](); } });
