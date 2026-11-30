'use strict';
/* Modelo de leitura: transforma os registros do Firestore nas mesmas contas que o app faz na tela de Progresso.
   - Séries válidas: marcadas como feitas, que não são aquecimento e com repetições (igual ao app).
   - Força estimada (1RM): fórmula de Epley, kg × (1 + reps/30), a mesma do app.
   - Recorde: o treino em que a força estimada ou a maior carga de um exercício superou todos os treinos anteriores. */
const CAT = require('./catalog.json');

const ISO_P = new Set(['quad-iso', 'fly', 'ombro-lat', 'ombro-front', 'ombro-post', 'biceps', 'martelo', 'triceps-over', 'triceps-push', 'flexora', 'pant', 'abd', 'abd-inf', 'obliquo', 'gluteo', 'adutor', 'antebraco', 'antebraco-flex', 'encolhimento']);
const SET_TYPE = {n: 'normal', w: 'aquecimento', d: 'drop set', f: 'até a falha'};
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const BODY = {kg: 'weight_kg', gordura: 'body_fat_pct', cintura: 'waist_cm', quadril: 'hip_cm', peito: 'chest_cm', braco: 'arm_cm', coxa: 'thigh_cm', pescoco: 'neck_cm'};

const r1 = x => Math.round(x * 10) / 10;
const num = x => { const n = Number(x); return Number.isFinite(n) ? n : 0; };
const e1rm = (kg, reps) => kg * (1 + reps / 30);
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const weekday = iso => WEEKDAYS[new Date(iso + 'T12:00:00Z').getUTCDay()];
function addDays(iso, n){ const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function daysBetween(a, b){ return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }
function todayIn(tz){
  try { return new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date()); }
  catch (e) { return new Date().toISOString().slice(0, 10); }
}
const setTxt = s => s ? (s.kg > 0 ? `${r1(s.kg)} kg × ${s.reps}` : `${s.reps} reps`) : null;
const workSets = e => (Array.isArray(e && e.sets) ? e.sets : []).filter(x => x && x.ok && x.t !== 'w' && num(x.reps) > 0).map(x => ({kg: Math.max(0, num(x.kg)), reps: num(x.reps), t: x.t || 'n'}));
const sessMins = s => s.dur != null ? num(s.dur) : s.startedAt && s.finishedAt ? Math.max(0, Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 60000)) : null;

/* números de um exercício dentro de um treino */
function itemStats(e){
  const sets = workSets(e); if (!sets.length) return null;
  const wk = sets.filter(x => x.kg > 0);
  let best = null; wk.forEach(x => { const v = e1rm(x.kg, x.reps); if (!best || v > best.v) best = {v, kg: x.kg, reps: x.reps}; });
  const top = wk.length ? wk.reduce((a, x) => x.kg > a.kg || (x.kg === a.kg && x.reps > a.reps) ? x : a) : sets.reduce((a, x) => x.reps > a.reps ? x : a);
  return {sets, top, best, maxKg: wk.length ? top.kg : 0, rm: best ? best.v : 0, vol: wk.reduce((a, x) => a + x.kg * x.reps, 0), maxReps: Math.max(...sets.map(x => x.reps)), reps: sets.reduce((a, x) => a + x.reps, 0)};
}

class Model {
  constructor(recs, tz){
    this.tz = tz; this.today = todayIn(tz);
    this.profile = {}; this.prefs = {}; this.active = null; this.routines = []; this.custom = {}; this.bw = []; this.sessions = [];
    for (const r of recs){
      const d = r.data || {};
      if (r.type === 'profile') this.profile = d;
      else if (r.type === 'prefs'){ this.prefs = d.prefs || {}; this.active = d.active || null; }
      else if (r.type === 'routine' && Array.isArray(d.workouts)) this.routines.push(d);
      else if (r.type === 'exercise') this.custom[r.id] = d;
      else if (r.type === 'measurement' && isDate(d.date)) this.bw.push(d);
      else if (r.type === 'session' && d.status === 'done' && isDate(d.date) && Array.isArray(d.items)) this.sessions.push(d);
    }
    this.routines.sort((a, b) => num(a.ord) - num(b.ord));
    this.bw.sort((a, b) => a.date.localeCompare(b.date));
    this.sessions.sort((a, b) => (b.date + (b.finishedAt || '')).localeCompare(a.date + (a.finishedAt || '')));   // mais recente primeiro
    this._ex = new Map(); this._hist = null;
  }
  /* geração de conexões: "Desconectar apps de IA" no app aumenta este número e derruba os tokens antigos */
  get gen(){ return num(this.prefs.mcpGen); }

  ex(id){
    if (this._ex.has(id)) return this._ex.get(id);
    const c = CAT.ex[id], u = this.custom[id]; let o;
    if (c) o = {id, name: c[0], group: c[1], muscle: CAT.muscles[c[1]] || c[1], equipment: CAT.equipment[c[2]] || c[2], type: c[1] === 'cardio' ? 'cardio' : ISO_P.has(c[3]) ? 'isolado' : 'composto', alias: c[6] || '', custom: false};
    else if (u) o = {id, name: u.n || 'Exercício', group: u.m || '', muscle: CAT.muscles[u.m] || u.m || '', equipment: CAT.equipment[u.e] || u.e || '', type: u.m === 'cardio' ? 'cardio' : ISO_P.has(u.p) ? 'isolado' : 'composto', alias: '', custom: true};
    else o = {id, name: 'Exercício removido', group: '', muscle: '', equipment: '', type: '', alias: '', custom: false};
    this._ex.set(id, o); return o;
  }
  exBrief(id){ const e = this.ex(id); return {id: e.id, name: e.name, muscle: e.muscle, equipment: e.equipment}; }
  routineName(id){ const r = this.routines.find(x => x.id === id); return r ? r.nome : null; }

  /* histórico por exercício (mais antigo → mais recente) e recordes de cada treino, calculados uma vez */
  hist(){
    if (this._hist) return this._hist;
    const H = new Map(), prs = new Map(), best = new Map();
    for (const s of [...this.sessions].reverse()){
      const seen = new Set();
      for (const e of s.items){
        if (!e || !e.ex || seen.has(e.ex)) continue;
        const st = itemStats(e); if (!st) continue; seen.add(e.ex);
        const h = {sid: s.id, date: s.date, ...st}; (H.get(e.ex) || H.set(e.ex, []).get(e.ex)).push(h);
        const b = best.get(e.ex);
        if (b){
          const kinds = [];
          if (st.rm > b.rm + 0.05) kinds.push({kind: 'força estimada', value: r1(st.rm), previous: r1(b.rm)});
          if (st.maxKg > b.maxKg) kinds.push({kind: 'maior carga', value: r1(st.maxKg), previous: r1(b.maxKg)});
          if (!b.maxKg && !st.maxKg && st.maxReps > b.maxReps) kinds.push({kind: 'mais repetições', value: st.maxReps, previous: b.maxReps});
          if (kinds.length) (prs.get(s.id) || prs.set(s.id, []).get(s.id)).push({exercise_id: e.ex, exercise: this.ex(e.ex).name, date: s.date, records: kinds, set: setTxt(st.best || st.top)});
          b.rm = Math.max(b.rm, st.rm); b.maxKg = Math.max(b.maxKg, st.maxKg); b.maxReps = Math.max(b.maxReps, st.maxReps);
        } else best.set(e.ex, {rm: st.rm, maxKg: st.maxKg, maxReps: st.maxReps});
      }
    }
    return (this._hist = {H, prs});
  }

  inRange(from, to){ return this.sessions.filter(s => s.date >= from && s.date <= to); }

  sessionStats(s){
    let sets = 0, vol = 0, ex = 0;
    for (const e of s.items){ const st = itemStats(e); if (!st) continue; ex++; sets += st.sets.length; vol += st.vol; }
    return {exercises: ex, work_sets: sets, volume_kg: Math.round(vol)};
  }

  sessionSummary(s){
    const st = this.sessionStats(s); const pr = this.hist().prs.get(s.id) || [];
    return {
      id: s.id, date: s.date, weekday: weekday(s.date), name: s.wname || (s.free ? 'Treino livre' : 'Treino'),
      routine: s.routine ? this.routineName(s.routine) : null, duration_min: sessMins(s), ...st,
      exercises_done: s.items.map(e => { const t = itemStats(e); return t ? {name: this.ex(e.ex).name, sets: t.sets.length, best_set: setTxt(t.best || t.top)} : null; }).filter(Boolean),
      records: pr.map(p => p.exercise), note: s.note || null
    };
  }

  sessionDetail(s){
    const pr = this.hist().prs.get(s.id) || [];
    return {
      id: s.id, date: s.date, weekday: weekday(s.date), name: s.wname || (s.free ? 'Treino livre' : 'Treino'),
      routine: s.routine ? this.routineName(s.routine) : null, started_at: s.startedAt || null, finished_at: s.finishedAt || null,
      duration_min: sessMins(s), ...this.sessionStats(s), note: s.note || null,
      exercises: s.items.filter(e => e && e.ex).map(e => {
        const t = itemStats(e); const x = this.ex(e.ex);
        return {
          exercise_id: e.ex, name: x.name, muscle: x.muscle, equipment: x.equipment,
          sets: (e.sets || []).map((z, i) => ({n: i + 1, kg: z.kg == null ? null : num(z.kg), reps: z.reps == null ? null : num(z.reps), type: SET_TYPE[z.t] || 'normal', done: !!z.ok})),
          best_set: t ? setTxt(t.best || t.top) : null, est_1rm_kg: t && t.rm ? r1(t.rm) : null, volume_kg: t ? Math.round(t.vol) : 0,
          note: e.note || null, swapped_from: e.planned && e.planned !== e.ex ? this.ex(e.planned).name : null
        };
      }),
      records: pr
    };
  }

  /* ---------- exercícios ---------- */
  logged(){ return [...this.hist().H.keys()]; }

  exerciseRow(id){
    const H = this.hist().H.get(id) || []; const x = this.ex(id); if (!H.length) return {...this.exBrief(id), sessions: 0};
    const last = H[H.length - 1]; const bestRm = H.reduce((a, h) => h.rm > a.rm ? h : a, H[0]); const heavy = H.reduce((a, h) => h.maxKg > a.maxKg ? h : a, H[0]);
    return {id, name: x.name, muscle: x.muscle, equipment: x.equipment, type: x.type, sessions: H.length, first_date: H[0].date, last_date: last.date,
      last_best_set: setTxt(last.best || last.top), best_est_1rm_kg: bestRm.rm ? r1(bestRm.rm) : null, heaviest_kg: heavy.maxKg || null, max_reps: Math.max(...H.map(h => h.maxReps))};
  }

  /* acha o exercício pelo id ou pelo nome, do jeito que a pessoa escreveria ("supino reto", "puxada triângulo") */
  resolve(q){
    q = String(q || '').trim(); if (!q) return {matches: []};
    const H = this.hist().H;
    if (CAT.ex[q] || this.custom[q] || H.has(q)) return {id: q};
    const qn = norm(q), qt = qn.split(' ').filter(Boolean);
    const ids = new Set([...H.keys(), ...Object.keys(this.custom), ...Object.keys(CAT.ex)]);
    const scored = [];
    for (const id of ids){
      const x = this.ex(id); const nn = norm(x.name); const hay = (nn + ' ' + norm(x.alias) + ' ' + norm(id.replace(/-/g, ' '))).split(' ');
      let sc = 0;
      if (nn === qn) sc = 100;
      else if (nn.startsWith(qn)) sc = 80;
      else { const hit = qt.filter(t => hay.some(w => w === t || (t.length >= 4 && w.startsWith(t)))).length; if (hit === qt.length) sc = 60 + Math.min(10, hit); else if (hit) sc = 30 * hit / qt.length; }
      if (!sc) continue;
      if (H.has(id)) sc += 15;
      scored.push({id, sc, logged: H.has(id)});
    }
    scored.sort((a, b) => b.sc - a.sc || (H.get(b.id) || []).length - (H.get(a.id) || []).length);
    if (!scored.length || scored[0].sc < 45) return {matches: scored.slice(0, 8).map(s => this.exerciseRow(s.id))};
    const top = scored.filter(s => s.sc === scored[0].sc);
    if (top.length === 1) return {id: top[0].id};
    return {ambiguous: true, matches: scored.filter(s => s.sc >= scored[0].sc - 5).slice(0, 10).map(s => this.exerciseRow(s.id))};
  }

  /* prescrição do exercício no plano ativo */
  prescription(id){
    const r = this.routines.find(x => x.id === this.active) || this.routines[0]; if (!r) return [];
    const out = [];
    for (const w of r.workouts || []) for (const it of w.items || []) if (it.ex === id) out.push({routine: r.nome, workout: w.nome, sets: it.sets, reps: it.rmin != null ? (it.rmin === it.rmax ? `${it.rmin}` : `${it.rmin}-${it.rmax}`) : null, rest_s: it.rest != null ? num(it.rest) : null, note: it.nota || null});
    return out;
  }

  /* ---------- medidas ---------- */
  bodyEntry(m){ const o = {date: m.date}; for (const [k, n] of Object.entries(BODY)) if (m[k] != null && m[k] !== '') o[n] = num(m[k]); return o; }
  latestBody(){
    const o = {}; for (const m of this.bw) for (const [k, n] of Object.entries(BODY)) if (m[k] != null && m[k] !== '') o[n] = {value: num(m[k]), date: m.date};
    return o;
  }
}

/* período: from/to explícitos ou os últimos N dias até hoje */
function period(m, a, defDays = 30){
  let to = isDate(a.to) ? a.to : m.today;
  let from = isDate(a.from) ? a.from : addDays(to, -(Math.max(1, Math.min(3650, Math.round(num(a.period_days) || defDays))) - 1));
  if (from > to) [from, to] = [to, from];
  return {from, to, days: daysBetween(from, to) + 1};
}

module.exports = {Model, itemStats, sessMins, period, isDate, addDays, daysBetween, weekday, r1, num, norm, setTxt, e1rm, BODY, WEEKDAYS};
