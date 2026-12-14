'use strict';
/* Ferramentas do servidor MCP do MalhAí. Todas só leem dados da própria pessoa logada.
   Descrições em inglês (é o que os modelos usam para escolher a ferramenta), títulos em português (é o que a pessoa vê).
   Cada resposta vai como texto JSON (compatível com qualquer cliente) e como structuredContent. */
const D = require('./data');
const {period, isDate, addDays, daysBetween, weekday, r1, num, norm, setTxt} = D;

const RO = {readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false};
const DATE = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const RANGE = {
  from: {...DATE, description: 'Start date (YYYY-MM-DD, inclusive). Optional.'},
  to: {...DATE, description: 'End date (YYYY-MM-DD, inclusive). Defaults to today.'},
  period_days: {type: 'integer', minimum: 1, maximum: 3650, description: 'Alternative to from/to: the last N days up to today.'}
};

class ToolError extends Error {}
const clamp = (v, lo, hi, d) => { const n = Math.round(num(v)); return n ? Math.max(lo, Math.min(hi, n)) : d; };
function checkDates(a){ for (const k of ['from', 'to', 'date']) if (a[k] != null && !isDate(a[k])) throw new ToolError(`"${k}" precisa estar no formato AAAA-MM-DD.`); }
function pct(a, b){ return a ? r1((b - a) / a * 100) : null; }
function ageFrom(b, today){ if (!isDate(b)) return null; const [y, m, d] = b.split('-').map(Number); const [Y, M, Dd] = today.split('-').map(Number); return Y - y - (M < m || (M === m && Dd < d) ? 1 : 0); }

/* ---------- agregados de um período ---------- */
function aggregate(m, from, to){
  const S = m.inRange(from, to); let mins = 0, nm = 0, sets = 0, vol = 0; const mus = {}; const exc = {};
  for (const s of S){
    const t = D.sessMins(s); if (t){ mins += t; nm++; }
    const seen = new Set();
    for (const e of s.items){
      const st = e && e.ex ? D.itemStats(e) : null; if (!st) continue;
      sets += st.sets.length; vol += st.vol;
      const x = m.ex(e.ex); if (x.muscle) mus[x.muscle] = (mus[x.muscle] || 0) + st.sets.length;
      if (!seen.has(e.ex)){ seen.add(e.ex); exc[e.ex] = (exc[e.ex] || 0) + 1; }
    }
  }
  const prs = S.reduce((a, s) => a + (m.hist().prs.get(s.id) || []).length, 0);
  const weeks = Math.max(1, daysBetween(from, to) + 1) / 7;
  return {S, mus, exc, out: {workouts: S.length, workouts_per_week: r1(S.length / weeks), total_minutes: mins, avg_minutes: nm ? Math.round(mins / nm) : null, work_sets: sets, volume_kg: Math.round(vol), records: prs}};
}

/* variação de um exercício no período: do último treino antes do período (ou do primeiro dentro) até o último */
function exDelta(H, from, to){
  const inP = H.filter(h => h.date >= from && h.date <= to); if (!inP.length) return null;
  const before = H.filter(h => h.date < from); const a = before.length ? before[before.length - 1] : inP[0]; const b = inP[inP.length - 1];
  if (a === b) return null;
  const metric = a.rm && b.rm ? 'est_1rm_kg' : 'max_reps';
  const va = metric === 'est_1rm_kg' ? a.rm : a.maxReps, vb = metric === 'est_1rm_kg' ? b.rm : b.maxReps;
  return {metric, from: r1(va), to: r1(vb), change: r1(vb - va), change_pct: pct(va, vb), from_set: setTxt(a.best || a.top), to_set: setTxt(b.best || b.top), from_date: a.date, to_date: b.date};
}

/* ---------- ferramentas ---------- */
const TOOLS = [
  {
    name: 'get_profile', title: 'Perfil e visão geral',
    description: 'Get the user\'s MalhAí profile and an overview: name, sex, age, height, training goal and level, latest body weight, active routine, total workouts logged and first/last workout dates. Call this first to get context. All weights are in kg; exercise names are in Brazilian Portuguese.',
    inputSchema: {type: 'object', properties: {}, additionalProperties: false},
    run(m){
      const p = m.profile; const bw = m.latestBody(); const r = m.routines.find(x => x.id === m.active);
      const S = m.sessions;
      return {
        name: p.name || null, sex: p.sex || null, age: ageFrom(p.birth, m.today), height_cm: p.height ? num(p.height) : null,
        goal: p.goal || null, level: p.level || null,
        body_weight_kg: bw.weight_kg ? bw.weight_kg.value : null, body_weight_date: bw.weight_kg ? bw.weight_kg.date : null,
        active_routine: r ? {id: r.id, name: r.nome, workouts: (r.workouts || []).map(w => w.nome)} : null,
        totals: {workouts: S.length, first_workout: S.length ? S[S.length - 1].date : null, last_workout: S.length ? S[0].date : null, exercises_logged: m.logged().length, routines: m.routines.length, body_measurements: m.bw.length},
        today: m.today, units: {weight: 'kg', length: 'cm', duration: 'minutes', rest: 'seconds'}
      };
    }
  },
  {
    name: 'get_training_summary', title: 'Resumo do período',
    description: 'Summarize training over a period (default: last 30 days) compared with the previous period of the same length: number of workouts, workouts per week, minutes, work sets, total volume (kg × reps), personal records, sets per muscle group, weekly breakdown, the most trained exercises and the biggest strength changes. Use for questions like "how was my month?" or "am I progressing?".',
    inputSchema: {type: 'object', properties: {...RANGE}, additionalProperties: false},
    run(m, a){
      checkDates(a); const P = period(m, a, 30); const prevTo = addDays(P.from, -1), prevFrom = addDays(P.from, -P.days);
      const cur = aggregate(m, P.from, P.to), prev = aggregate(m, prevFrom, prevTo);
      const change = {}; for (const k of ['workouts', 'total_minutes', 'work_sets', 'volume_kg', 'records']) change[k] = cur.out[k] - prev.out[k];
      const weeks = [];
      for (let ws = P.from; ws <= P.to; ws = addDays(ws, 7)){ const we = addDays(ws, 6) > P.to ? P.to : addDays(ws, 6); const S = m.inRange(ws, we); weeks.push({from: ws, to: we, workouts: S.length, work_sets: S.reduce((x, s) => x + m.sessionStats(s).work_sets, 0)}); }
      const H = m.hist().H; const deltas = [];
      for (const id of Object.keys(cur.exc)){ const d = exDelta(H.get(id) || [], P.from, P.to); if (d) deltas.push({exercise_id: id, exercise: m.ex(id).name, ...d}); }
      const ups = deltas.filter(d => d.change > 0).sort((x, y) => (y.change_pct || 0) - (x.change_pct || 0)).slice(0, 6);
      const downs = deltas.filter(d => d.change < 0).sort((x, y) => (x.change_pct || 0) - (y.change_pct || 0)).slice(0, 4);
      const recs = cur.S.flatMap(s => m.hist().prs.get(s.id) || []).slice(0, 15);
      return {
        period: P, previous_period: {from: prevFrom, to: prevTo},
        current: cur.out, previous: prev.out, change,
        sets_by_muscle: Object.entries(cur.mus).sort((x, y) => y[1] - x[1]).map(([mu, n]) => ({muscle: mu, sets: n, sets_per_week: r1(n / (P.days / 7))})),
        weekly: weeks,
        most_trained_exercises: Object.entries(cur.exc).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([id, n]) => ({exercise_id: id, exercise: m.ex(id).name, workouts: n})),
        biggest_gains: ups, biggest_drops: downs, records: recs,
        notes: 'volume_kg = sum of kg × reps of completed working sets (warm-ups excluded). est_1rm_kg uses the Epley formula. Reference for muscle growth: about 10 to 20 sets per muscle per week.'
      };
    }
  },
  {
    name: 'list_workouts', title: 'Treinos registrados',
    description: 'List completed workouts, newest first, with date, name, duration, number of work sets, volume, the exercises done (best set of each) and records set. Filter by date range and/or by an exercise name. Supports pagination with "cursor". Use get_workout for every set of one workout.',
    inputSchema: {type: 'object', properties: {...RANGE, exercise: {type: 'string', description: 'Only workouts that include this exercise (name or id).'}, limit: {type: 'integer', minimum: 1, maximum: 100, default: 20}, cursor: {type: 'string', description: 'Value of next_cursor from a previous call.'}}, additionalProperties: false},
    run(m, a){
      checkDates(a); let S = m.sessions;
      if (a.from || a.to || a.period_days){ const P = period(m, a, 30); S = S.filter(s => s.date >= P.from && s.date <= P.to); }
      let exNote = null;
      if (a.exercise){ const r = m.resolve(a.exercise); if (!r.id) return {workouts: [], total: 0, exercise_matches: r.matches, message: r.ambiguous ? 'Mais de um exercício combina com o nome. Repita com o exercise_id de um deles.' : 'Nenhum exercício encontrado com esse nome.'}; S = S.filter(s => s.items.some(e => e && e.ex === r.id)); exNote = m.exBrief(r.id); }
      const lim = clamp(a.limit, 1, 100, 20); const off = Math.max(0, parseInt(a.cursor, 10) || 0);
      const page = S.slice(off, off + lim);
      return {total: S.length, exercise: exNote, workouts: page.map(s => m.sessionSummary(s)), next_cursor: off + lim < S.length ? String(off + lim) : null};
    }
  },
  {
    name: 'get_workout', title: 'Detalhes de um treino',
    description: 'Get one completed workout with every exercise and every set (kg, reps, set type, done), best set, estimated 1RM, volume, notes and records. Pass "id" (from list_workouts) or a "date" (YYYY-MM-DD) to get all workouts of that day; without both, returns the most recent workout.',
    inputSchema: {type: 'object', properties: {id: {type: 'string'}, date: {...DATE}}, additionalProperties: false},
    run(m, a){
      checkDates(a);
      if (a.id){ const s = m.sessions.find(x => x.id === a.id); if (!s) throw new ToolError('Treino não encontrado. Use list_workouts para ver os ids.'); return {workouts: [m.sessionDetail(s)]}; }
      if (a.date){ const S = m.sessions.filter(x => x.date === a.date); return {date: a.date, workouts: S.map(s => m.sessionDetail(s)), message: S.length ? null : 'Nenhum treino concluído nesta data.'}; }
      return {workouts: m.sessions.length ? [m.sessionDetail(m.sessions[0])] : [], message: m.sessions.length ? null : 'Ainda não há treinos concluídos.'};
    }
  },
  {
    name: 'list_exercises', title: 'Exercícios registrados',
    description: 'List the exercises the user has logged, with muscle group, equipment, number of workouts, first and last dates, last best set, best estimated 1RM, heaviest weight and max reps. Optional text query (Portuguese names, partial words are fine) and muscle filter. Use the returned id with get_exercise_progress.',
    inputSchema: {type: 'object', properties: {query: {type: 'string'}, muscle: {type: 'string', description: 'Muscle group in Portuguese, e.g. Peito, Costas, Ombros, Bíceps, Tríceps, Quadríceps, Posteriores, Glúteos, Panturrilha, Abdômen.'}, limit: {type: 'integer', minimum: 1, maximum: 300, default: 100}}, additionalProperties: false},
    run(m, a){
      let ids = m.logged();
      if (a.muscle){ const q = norm(a.muscle); ids = ids.filter(id => norm(m.ex(id).muscle) === q || norm(m.ex(id).group) === q || norm(m.ex(id).muscle).startsWith(q)); }
      if (a.query){ const qt = norm(a.query).split(' ').filter(Boolean); ids = ids.filter(id => { const x = m.ex(id); const hay = norm(x.name + ' ' + x.alias + ' ' + x.muscle + ' ' + x.equipment); return qt.every(t => hay.includes(t)); }); }
      const rows = ids.map(id => m.exerciseRow(id)).sort((x, y) => (y.last_date || '').localeCompare(x.last_date || '') || y.sessions - x.sessions);
      const lim = clamp(a.limit, 1, 300, 100);
      return {total: rows.length, exercises: rows.slice(0, lim)};
    }
  },
  {
    name: 'get_exercise_progress', title: 'Progressão de um exercício',
    description: 'Get the progression of one exercise: every workout with its sets, top set, estimated 1RM and volume, plus all-time records, the change over the period and how it is prescribed in the active routine. "exercise" accepts the exercise id or its name in Portuguese (e.g. "supino reto", "puxada triângulo", "leg press"). If several exercises match, returns the candidates so you can ask or retry with an id.',
    inputSchema: {type: 'object', properties: {exercise: {type: 'string'}, ...RANGE, limit: {type: 'integer', minimum: 1, maximum: 300, default: 60, description: 'Max number of workouts in history (most recent kept).'}}, required: ['exercise'], additionalProperties: false},
    run(m, a){
      checkDates(a); const r = m.resolve(a.exercise);
      if (!r.id) return {found: false, ambiguous: !!r.ambiguous, matches: r.matches, message: r.ambiguous ? 'Mais de um exercício combina. Pergunte qual é ou repita com o id.' : 'Nenhum exercício encontrado com esse nome.'};
      const id = r.id; const H = m.hist().H.get(id) || [];
      const all = H; let list = H;
      const P = (a.from || a.to || a.period_days) ? period(m, a, 90) : null;
      if (P) list = H.filter(h => h.date >= P.from && h.date <= P.to);
      const lim = clamp(a.limit, 1, 300, 60);
      const shown = list.slice(-lim);
      const heavy = all.length ? all.reduce((x, h) => h.maxKg > x.maxKg ? h : x, all[0]) : null;
      const bestRm = all.length ? all.reduce((x, h) => h.rm > x.rm ? h : x, all[0]) : null;
      const mostReps = all.length ? all.reduce((x, h) => h.maxReps > x.maxReps ? h : x, all[0]) : null;
      const span = P || (all.length ? {from: all[0].date, to: all[all.length - 1].date} : null);
      return {
        found: true, exercise: m.ex(id).custom ? {...m.exBrief(id), custom: true} : {...m.exBrief(id), type: m.ex(id).type},
        workouts_total: all.length, workouts_in_range: list.length, range: P,
        first_date: all.length ? all[0].date : null, last_date: all.length ? all[all.length - 1].date : null,
        records: all.length ? {
          heaviest: heavy.maxKg ? {kg: heavy.maxKg, set: setTxt(heavy.top), date: heavy.date} : null,
          best_est_1rm: bestRm.rm ? {kg: r1(bestRm.rm), set: setTxt(bestRm.best), date: bestRm.date} : null,
          most_reps: {reps: mostReps.maxReps, date: mostReps.date}
        } : null,
        change: span ? exDelta(all, span.from, span.to) : null,
        prescription: m.prescription(id),
        history: shown.map(h => ({date: h.date, workout_id: h.sid, sets: h.sets.map(s => s.kg > 0 ? `${r1(s.kg)}×${s.reps}` : `${s.reps}`), top_set: setTxt(h.top), est_1rm_kg: h.rm ? r1(h.rm) : null, volume_kg: Math.round(h.vol), total_reps: h.reps})),
        truncated: list.length > shown.length,
        message: all.length ? null : 'Este exercício ainda não tem treinos registrados.'
      };
    }
  },
  {
    name: 'get_personal_records', title: 'Recordes pessoais',
    description: 'Get personal records: for each exercise the heaviest weight, best estimated 1RM and most reps, with dates; plus the latest records broken. Optional muscle filter and date range for "records broken in this period".',
    inputSchema: {type: 'object', properties: {muscle: {type: 'string'}, ...RANGE, limit: {type: 'integer', minimum: 1, maximum: 300, default: 50}}, additionalProperties: false},
    run(m, a){
      checkDates(a); const lim = clamp(a.limit, 1, 300, 50);
      let ids = m.logged(); if (a.muscle){ const q = norm(a.muscle); ids = ids.filter(id => norm(m.ex(id).muscle).startsWith(q) || norm(m.ex(id).group) === q); }
      const set = new Set(ids);
      const rows = ids.map(id => { const r = m.exerciseRow(id); return {exercise_id: id, exercise: r.name, muscle: r.muscle, heaviest_kg: r.heaviest_kg, best_est_1rm_kg: r.best_est_1rm_kg, max_reps: r.max_reps, workouts: r.sessions, last_date: r.last_date}; })
        .sort((x, y) => (y.best_est_1rm_kg || 0) - (x.best_est_1rm_kg || 0));
      let S = m.sessions; if (a.from || a.to || a.period_days){ const P = period(m, a, 30); S = S.filter(s => s.date >= P.from && s.date <= P.to); }
      const broken = S.flatMap(s => m.hist().prs.get(s.id) || []).filter(p => set.has(p.exercise_id)).slice(0, lim);
      return {exercises: rows.slice(0, lim), total: rows.length, recent_records: broken};
    }
  },
  {
    name: 'get_routines', title: 'Rotinas e plano de treino',
    description: 'Get the user\'s training plans (routines): which one is active, the weekly schedule, each workout with its exercises, sets, rep range, rest time and notes, and which workout comes next.',
    inputSchema: {type: 'object', properties: {}, additionalProperties: false},
    run(m){
      const out = m.routines.map(r => {
        const dias = {}; if (r.dias) for (const [d, wid] of Object.entries(r.dias)){ const w = (r.workouts || []).find(x => x.id === wid); if (w) dias[D.WEEKDAYS[+d] || d] = w.nome; }
        const last = m.sessions.find(s => s.routine === r.id && (r.workouts || []).some(w => w.id === s.workout));
        const i = last ? r.workouts.findIndex(w => w.id === last.workout) : -1; const next = r.workouts && r.workouts.length ? r.workouts[(i + 1) % r.workouts.length] : null;
        return {id: r.id, name: r.nome, description: r.desc || null, active: r.id === m.active, schedule: Object.keys(dias).length ? dias : null,
          next_workout: next ? next.nome : null, last_done: last ? {workout: last.wname, date: last.date} : null,
          workouts: (r.workouts || []).map(w => ({id: w.id, name: w.nome, exercises: (w.items || []).map(it => ({exercise_id: it.ex, name: m.ex(it.ex).name, muscle: m.ex(it.ex).muscle, sets: it.sets ?? null, reps: it.rmin != null ? (it.rmin === it.rmax ? `${it.rmin}` : `${it.rmin}-${it.rmax}`) : null, rest_s: it.rest != null ? num(it.rest) : null, note: it.nota || null}))}))};
      });
      return {active_routine_id: m.active, routines: out};
    }
  },
  {
    name: 'get_body_measurements', title: 'Peso e medidas',
    description: 'Get body weight and body measurements over time (weight kg, body fat %, waist, hip, chest, arm, thigh and neck in cm), the latest value of each and the change over the range. Default range: everything.',
    inputSchema: {type: 'object', properties: {...RANGE, limit: {type: 'integer', minimum: 1, maximum: 1000, default: 200}}, additionalProperties: false},
    run(m, a){
      checkDates(a); let L = m.bw;
      if (a.from || a.to || a.period_days){ const P = period(m, a, 90); L = L.filter(x => x.date >= P.from && x.date <= P.to); }
      const E = L.map(x => m.bodyEntry(x)); const change = {};
      for (const f of Object.values(D.BODY)){ const v = E.filter(e => e[f] != null); if (v.length >= 2){ const x = v[0], y = v[v.length - 1]; change[f] = {from: x[f], to: y[f], change: r1(y[f] - x[f]), from_date: x.date, to_date: y.date}; } }
      const lim = clamp(a.limit, 1, 1000, 200);
      return {latest: m.latestBody(), change, entries: E.slice(-lim), total: E.length, truncated: E.length > lim};
    }
  },
  {
    name: 'search', title: 'Buscar',
    description: 'Search the user\'s MalhAí data (workouts, exercises and routines) by free text, such as an exercise name, a workout name or a date (YYYY-MM-DD or YYYY-MM). Returns ids to pass to "fetch".',
    inputSchema: {type: 'object', properties: {query: {type: 'string'}}, required: ['query'], additionalProperties: false},
    run(m, a, ctx){
      const q = String(a.query || '').trim(); const qn = norm(q); const qt = qn.split(' ').filter(Boolean); const url = ctx.base + '/';
      const res = [];
      const r = m.resolve(q);
      const exIds = r.id ? [r.id] : (r.matches || []).filter(x => x.sessions).map(x => x.id);
      for (const id of exIds.slice(0, 5)){ const row = m.exerciseRow(id); res.push({id: 'exercise:' + id, title: `${row.name} · ${row.sessions || 0} treinos`, url}); }
      const dateQ = /^\d{4}-\d{2}(-\d{2})?$/.test(q) ? q : null;
      for (const s of m.sessions){
        if (res.length >= 20) break;
        const hay = norm([s.wname, s.note, ...s.items.map(e => e && e.ex ? m.ex(e.ex).name : '')].join(' '));
        if ((dateQ && s.date.startsWith(dateQ)) || (!dateQ && qt.length && qt.every(t => hay.includes(t)))) res.push({id: 'workout:' + s.id, title: `${s.wname || 'Treino'} · ${s.date}`, url});
      }
      for (const rt of m.routines) if (qt.length && qt.every(t => norm(rt.nome + ' ' + (rt.workouts || []).map(w => w.nome).join(' ')).includes(t))) res.push({id: 'routine:' + rt.id, title: `Rotina ${rt.nome}`, url});
      return {results: res.slice(0, 20)};
    }
  },
  {
    name: 'fetch', title: 'Abrir item',
    description: 'Fetch the full content of an item returned by "search" (ids like "workout:…", "exercise:…" or "routine:…").',
    inputSchema: {type: 'object', properties: {id: {type: 'string'}}, required: ['id'], additionalProperties: false},
    run(m, a, ctx){
      const [kind, ...rest] = String(a.id || '').split(':'); const id = rest.join(':'); const url = ctx.base + '/';
      let title, data;
      if (kind === 'workout'){ const s = m.sessions.find(x => x.id === id); if (!s) throw new ToolError('Item não encontrado.'); data = m.sessionDetail(s); title = `${data.name} · ${data.date}`; }
      else if (kind === 'exercise'){ data = TOOLS.find(t => t.name === 'get_exercise_progress').run(m, {exercise: id, limit: 300}); if (!data.found) throw new ToolError('Item não encontrado.'); title = data.exercise.name; }
      else if (kind === 'routine'){ const all = TOOLS.find(t => t.name === 'get_routines').run(m); data = all.routines.find(r => r.id === id); if (!data) throw new ToolError('Item não encontrado.'); title = 'Rotina ' + data.name; }
      else throw new ToolError('Id inválido. Use um id devolvido por search.');
      return {id: a.id, title, text: JSON.stringify(data), url, metadata: {type: kind}};
    }
  }
];

const BY_NAME = new Map(TOOLS.map(t => [t.name, t]));
const listed = TOOLS.map(({run, ...t}) => ({...t, annotations: {title: t.title, ...RO}}));

module.exports = {TOOLS, BY_NAME, listed, ToolError};
