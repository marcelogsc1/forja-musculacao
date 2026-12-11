/* Motor de montagem (v4.48)
   Antes, a divisão saía quase toda da quantidade de dias e o objetivo só mudava séries e repetições. Agora cada resposta
   entra numa conta, em quatro passos:
   1. Séries por semana de cada músculo, calculadas para a pessoa: nível e objetivo dão a base (Schoenfeld e colegas, 2017;
      Pelland e colegas, 2026: mais séries semanais, mais músculo, com retorno menor no alto); o foco, o perfil, o sono, o
      trabalho, a idade e outro esporte ajustam; nenhum músculo cai abaixo de cerca de um terço da base, que basta para manter
      (Bickel e colegas, 2011); tudo cabe no tempo de treino da semana.
   2. Divisão escolhida por pontuação entre várias possíveis: frequência de 2 vezes por semana para os músculos que mais
      importam (Schoenfeld e colegas, 2016), carga parecida entre os dias, dias seguidos sem repetir a mesma região e nenhum
      treino de perna na véspera da corrida ou do jogo.
   3. Cada exercício escolhido por pontos: a qualidade de cada um (programs.js, QUAL), a técnica que a pessoa já tem
      (máquinas e pesos livres dão o mesmo músculo: Haugen e colegas, 2023), preferências, dor e condições (LIMS), idade,
      recuperação, tempo de montar o aparelho, músculo trabalhado alongado (Kassiano e colegas, 2023; Pedrosa e colegas, 2022;
      Maeo e colegas, 2021 e 2023) e variedade na semana.
   4. Prescrição pelo objetivo de verdade: força com os levantamentos escolhidos 2 vezes por semana e pesados (a força é
      específica do exercício treinado: Haugen e colegas, 2023); saúde depois dos 65 com potência e equilíbrio (NSCA,
      Fragala e colegas, 2019); bi-sets ou circuito para quem quer menos tempo (Iversen e colegas, 2021).
   O resultado traz o porquê: as decisões que cada resposta causou. */

const MG = ['quadriceps', 'gluteos', 'posteriores', 'costas', 'peito', 'ombros', 'triceps', 'biceps', 'panturrilha', 'abdomen'];
const MG_N = {peito: 'Peito', costas: 'Costas', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps', quadriceps: 'Quadríceps', posteriores: 'Posteriores', gluteos: 'Glúteos', panturrilha: 'Panturrilha', abdomen: 'Abdômen'};
const MG_LEG = new Set(['quadriceps', 'gluteos', 'posteriores', 'panturrilha']);
const MG_SMALL = {biceps: .7, triceps: .7, panturrilha: .6, abdomen: .6, ombros: .9};
/* grupos de cada tipo de dia */
const MK = {F: MG, U: ['costas', 'peito', 'ombros', 'triceps', 'biceps'], L: ['quadriceps', 'gluteos', 'posteriores', 'panturrilha', 'abdomen'],
  P: ['peito', 'ombros', 'triceps'], B: ['costas', 'biceps', 'ombros', 'abdomen']};
/* padrões de cada grupo: uma lista por vez que o grupo aparece na semana (a 2ª vez começa por outro movimento) */
const MPAT = {
  peito: [['pressH', 'fly', 'pressI'], ['pressI', 'pressH2', 'fly']], costas: [['pullV', 'rowH', 'rowH2'], ['rowH2', 'pullV2', 'rowH']],
  ombros: [['lat', 'rear', 'ohp'], ['lat', 'ohp', 'rear']], biceps: [['bi2', 'bi'], ['bi', 'bi3']], triceps: [['tri2', 'tri'], ['tri', 'tri3']],
  quadriceps: [['squat', 'legext', 'lunge'], ['squat3', 'lunge2', 'legext']], posteriores: [['hinge', 'legcurl'], ['legcurl', 'hinge2']],
  gluteos: [['glute', 'abduct', 'glute2'], ['glute2', 'abduct', 'glute']], panturrilha: [['calf']], abdomen: [['core', 'core2'], ['core2', 'core']],
};
const MAIN_P = new Set(['pressH', 'pressI', 'pullV', 'rowH', 'squat', 'squat3', 'hinge', 'glute', 'ohp']);
/* força: cada levantamento escolhido e o exercício dele */
const LIFT = {agachamento: {ex: 'agachamento', g: 'quadriceps', p: 'squat'}, supino: {ex: 'supino-reto-barra', g: 'peito', p: 'pressH'}, terra: {ex: 'levantamento-terra', g: 'posteriores', p: 'hinge'},
  desenvolvimento: {ex: 'desenv-barra', g: 'ombros', p: 'ohp'}, barra: {ex: 'barra-fixa', g: 'costas', p: 'pullV'}};
const LIFT_G = {agachamento: ['quadriceps', 'gluteos'], supino: ['peito', 'triceps'], terra: ['posteriores', 'gluteos'], desenvolvimento: ['ombros', 'triceps'], barra: ['costas', 'biceps']};
/* técnica: exercícios que pedem o movimento marcado na pergunta "o que você já faz com segurança" */
const TECH = {agachamento: ['agachamento', 'agachamento-frontal', 'afundo-barra', 'bom-dia'], terra: ['levantamento-terra', 'terra-sumo', 'terra-hexagonal', 'remada-pendlay'],
  supino: ['supino-reto-barra', 'supino-incl-barra', 'supino-decl-barra', 'supino-fechado'], desenvolvimento: ['desenv-barra'],
  barra: ['barra-fixa', 'barra-supinada', 'barra-neutra', 'barra-arqueiro', 'barra-fixa-peso', 'paralelas', 'paralelas-peito'],
  bulgaro: ['bulgaro', 'bulgaro-cadeira', 'afundo', 'afundo-barra', 'afundo-caminhando', 'afundo-reverso-halter', 'afundo-cruzado-halter', 'afundo-lateral-halter', 'agachamento-unilateral']};
const TECH_OF = (() => { const m = {}; Object.entries(TECH).forEach(([t, l]) => l.forEach(k => { m[k] = t; })); return m; })();
/* muito desgaste para o corpo todo: perdem pontos quando a recuperação está curta */
const FATIG = new Set(['levantamento-terra', 'terra-sumo', 'terra-hexagonal', 'agachamento', 'agachamento-frontal', 'bom-dia', 'remada-curvada', 'remada-pendlay', 'stiff-barra', 'afundo-barra', 'desenv-barra']);
/* com apoio: o corpo não precisa se estabilizar, sobra energia para o músculo */
const SUPPORTED = new Set(['remada-maquina', 'remada-apoiada-t', 'remada-incl-halter', 'remada-iso', 'leg-press', 'hack', 'agachamento-pendulo', 'agachamento-smith', 'hip-thrust-maquina', 'supino-reto-maquina', 'supino-incl-maquina', 'desenv-maquina']);
/* trabalham o músculo alongado (Kassiano 2023, Pedrosa 2022, Maeo 2021 e 2023) */
const LONG = new Set(['rosca-inclinada', 'rosca-scott', 'rosca-scott-halter', 'rosca-scott-cabo', 'triceps-frances-cabo', 'triceps-frances-halter', 'triceps-frances-pe', 'cadeira-flexora', 'flexora-unilateral',
  'stiff-barra', 'stiff-halter', 'stiff-smith', 'elev-lateral-cabo', 'pant-pe', 'agachamento-pendulo', 'hack', 'bulgaro', 'voador', 'crossover', 'crucifixo-incl-cabo', 'pullover-halter', 'pulldown-estendido']);
/* exigem equilíbrio com carga: menos pontos depois dos 60 */
const UNSTABLE = new Set(['bulgaro', 'bulgaro-cadeira', 'afundo', 'afundo-barra', 'afundo-caminhando', 'afundo-cruzado', 'afundo-cruzado-halter', 'afundo-lateral', 'afundo-lateral-halter', 'agachamento-unilateral', 'agachamento-cossaco', 'kb-snatch', 'kb-clean', 'desenv-barra']);
/* preferências "isto ou aquilo" */
const MPREF = {pernas: {agach: ['agachamento', 'agachamento-frontal'], leg: ['leg-press', 'leg-press-unilateral', 'leg-press-horizontal']},
  gluteo: {thrust: ['elevacao-pelvica', 'hip-thrust-maquina', 'elevacao-pelvica-smith', 'hip-thrust-halter', 'ponte-halter', 'ponte'], afundo: ['bulgaro', 'afundo', 'afundo-smith', 'afundo-reverso-halter', 'afundo-cruzado-halter', 'step-up', 'afundo-caminhando']},
  abd: {prancha: ['prancha', 'pallof', 'dead-bug', 'perdigueiro', 'prancha-lateral', 'hollow-hold', 'prancha-urso'], abd: ['abd-polia', 'abd-maquina', 'abd-reverso', 'elev-pernas', 'abd-solo', 'abd-bicicleta', 'sit-up']}};
/* equilíbrio para quem passou dos 65 ou pediu equilíbrio */
const BAL = ['subida-degrau', 'step-up', 'farmer', 'afundo-reverso', 'perdigueiro'];
const isMachine = k => ['maquina', 'cabo', 'smith'].includes(CAT[k].e);
const isFree = k => ['barra', 'halter', 'kettlebell'].includes(CAT[k].e);

/* ---------- 1. o perfil vira números ---------- */
function mtFeat(o){
  const pf = ST.profile || {}; const age = +o.age || ageFrom(pf.birth) || 0; const h = parseNum(pf.height); let kg = null;
  try { const lw = typeof lastWeight === 'function' ? lastWeight() : null; kg = lw ? lw.kg : null; } catch (e) { kg = null; }
  const bmi = h && kg ? kg / Math.pow(h / 100, 2) : null;
  const lv = o.novato ? 0 : {Iniciante: 1, 'Intermediário': 2, 'Avançado': 3}[o.nivel] ?? 2;
  const R0 = o.rot || {}; const sportDays = (R0.dias || []).slice(); const nS = sportDays.length || (R0.esporte && R0.esporte !== 'nenhum' ? R0.n || 2 : 0);
  return {o, age, bmi, fem: !!o.fem, lv, goal: o.goal, g2: o.g2 || null, tech: new Set(o.tech || []), techAsked: Array.isArray(o.tech), pref: o.pref || {}, lim: (o.lim || []).filter(k => LIMS[k]),
    sono: R0.sono || '7+', dia: R0.dia || 'sentado', sport: R0.esporte && R0.esporte !== 'nenhum' ? R0.esporte : null, nS, sportDays,
    formato: o.formato || (o.goal === 'condicionamento' ? 'circuito' : o.goal === 'definicao' ? 'biset' : 'trad'), seed: o.seed != null ? String(o.seed) : '', dur: o.dur || 60, dias: o.dias || (o.keys ? o.keys.length : 3), wd: o.wd && o.wd.length === o.dias ? o.wd : defaultDays(o.dias || 3),
    focos: (o.focos || []).filter(k => FOCOS[k]), local: o.local || 'academia', inv: o.local === 'academia' && o.gym && o.gym.inv ? new Set(o.gym.inv) : null, eqPref: o.gym && o.gym.pref || 'equil'};
}
const FOCO_G = {bracos: ['biceps', 'triceps'], peito: ['peito'], costas: ['costas'], ombros: ['ombros'], gluteos: ['gluteos'], pernas: ['quadriceps', 'posteriores', 'panturrilha'], abdomen: ['abdomen']};

/* ---------- 2. séries por semana de cada músculo ---------- */
function mtNeeds(F){
  const base = [6, 9, 12, 15][F.lv] * ({hipertrofia: 1, definicao: .9, forca: .85, saude: .7, condicionamento: .7}[F.goal] || 1);
  const n = {}, why = []; MG.forEach(g => { n[g] = base * (MG_SMALL[g] || 1); });
  const prio = new Set(); F.focos.forEach((fk, i) => FOCO_G[fk].forEach(g => { n[g] *= i === 0 ? 1.5 : 1.4; prio.add(g); }));
  const upF = F.focos.some(f => FOCO_UP.includes(f));
  /* perfil feminino: menos peito e braços, a não ser que sejam foco; sem foco em superiores, mais glúteos e pernas */
  if (F.fem){ const k = (g, m) => { if (!prio.has(g)) n[g] *= m; }; k('peito', .6); k('biceps', .8); k('triceps', .85);
    if (!upF){ k('gluteos', 1.3); k('quadriceps', 1.1); k('posteriores', 1.1); }
    /* sem focos escolhidos, glúteos lideram os dias de perna */
    if (!F.focos.length && F.goal !== 'condicionamento') prio.add('gluteos'); }
  if (F.goal === 'forca') (F.g2 || []).forEach(l => (LIFT_G[l] || []).forEach(g => { n[g] *= 1.1; }));
  if (F.goal === 'saude' && F.g2 === 'dores'){ n.costas *= 1.15; n.abdomen *= 1.3; n.posteriores *= 1.1; why.push({t: 'Dores e postura', d: 'Mais remadas, posteriores e core de estabilidade, que sustentam a coluna.'}); }
  if (F.goal === 'condicionamento' && F.g2){ const E = {corrida: {panturrilha: 1.3, gluteos: 1.2, abdomen: 1.2}, bola: {gluteos: 1.15, posteriores: 1.15, abdomen: 1.15}, luta: {costas: 1.15, abdomen: 1.3}}[F.g2];
    if (E) Object.entries(E).forEach(([g, k]) => { n[g] *= k; prio.add(g); }); }
  if (F.goal === 'saude' && F.g2 === 'ossos'){ n.quadriceps *= 1.1; n.gluteos *= 1.1; why.push({t: 'Ossos', d: 'Exercícios com carga nas pernas e no quadril, que são os que mais estimulam o osso.'}); }
  /* recuperação: sono, trabalho, idade e ritmo */
  let R = 1; const rw = [];
  if (F.sono === '<6'){ R *= .85; rw.push('sono abaixo de 6 h'); } else if (F.sono === '6-7') R *= .95;
  if (F.dia === 'pesado'){ R *= .92; rw.push('trabalho com esforço físico'); }
  if (F.age >= 65){ R *= .85; rw.push(`${F.age} anos`); } else if (F.age >= 50){ R *= .93; rw.push(`${F.age} anos`); }
  const rit = F.o.ritmo || 'equil'; if (rit === 'leve') R *= .9; else if (rit === 'forte') R *= 1.08;
  if (rw.length) why.push({t: 'Recuperação', d: `Com ${rw.join(' e ')}, o volume fica um pouco menor e os exercícios que mais cansam perdem a vez para os que rendem mais por série.`});
  /* piso de manutenção (cerca de um terço da base) */
  const floor = g => Math.max(2, base * (MG_SMALL[g] || 1) * .33);
  MG.forEach(g => { n[g] = Math.max(n[g], floor(g)); });
  /* tudo cabe no tempo da semana: o que não é prioridade cai mais rápido (até o piso); as prioridades cedem pouco e ficam acima da base */
  const rest = {hipertrofia: 95, forca: 140, definicao: 70, saude: 80, condicionamento: 30}[F.goal] || 90;
  const secSet = 45 + rest * (F.formato === 'biset' ? .55 : F.formato === 'circuito' ? .25 : 1);
  const cardioMin = F.o.cardio === 'leve' ? 12 : F.o.cardio === 'hiit' ? 9 : 0;
  const cap = F.dias * Math.max(12, F.dur - 6 - cardioMin) * 60 / secSet; const tot = () => MG.reduce((a, g) => a + n[g], 0);
  let cut = false;
  if (tot() > cap){ cut = true; let guard = 60;
    const pfl = g => base * (MG_SMALL[g] || 1) * 1.2;
    while (tot() > cap && guard--){ const free = MG.filter(g => !prio.has(g) && n[g] > floor(g) + .01), pf = MG.filter(g => prio.has(g) && n[g] > pfl(g) + .01); if (!free.length && !pf.length) break;
      free.forEach(g => { n[g] = Math.max(floor(g), n[g] * .93); }); pf.forEach(g => { n[g] = Math.max(pfl(g), n[g] * .975); }); }
    if (tot() > cap){ const k = cap / tot(); MG.forEach(g => { n[g] *= k; }); } }
  /* recuperação e esporte entram depois do tempo: valem mesmo quando o tempo já limitava o volume */
  MG.forEach(g => { n[g] *= R; }); if (F.dia === 'pesado') MG_LEG.forEach(g => { n[g] *= .9; });
  /* outro esporte: pernas com menos séries (corrida e jogos), ombros com menos (natação) */
  if (F.sport && F.nS){ const k = F.sport === 'corrida' ? Math.max(.72, 1 - .07 * F.nS) : F.sport === 'bola' ? Math.max(.7, 1 - .08 * F.nS) : F.sport === 'bike' ? Math.max(.8, 1 - .05 * F.nS) : 1;
    if (k < 1){ (F.sport === 'bike' ? ['quadriceps'] : ['quadriceps', 'posteriores', 'panturrilha']).forEach(g => { n[g] *= k; }); }
    if (F.sport === 'natacao') n.ombros *= .85; if (F.sport === 'luta') n.abdomen *= 1.15; }
  MG.forEach(g => { n[g] = Math.max(2, Math.round(Math.max(n[g], floor(g)))); });
  return {n, prio, why, cap: Math.round(cap), cut, secSet, base};
}

/* ---------- 3. a divisão, por pontuação ---------- */
const MSPLIT = {2: ['FF', 'UL'], 3: ['FFF', 'ULF', 'LUL', 'ULU', 'PBL'], 4: ['ULUL', 'FFFF', 'LULF', 'ULUF', 'LLUL', 'UUUL'], 5: ['ULPBL', 'LULUL', 'ULULU', 'ULULF', 'PBLPB'], 6: ['PBLPBL', 'ULULUL', 'LULULF', 'LULULL', 'ULULUF']};
const legHeavy = k => k === 'L' || k === 'F';
/* todas as ordens diferentes de uma sequência de tipos */
function mtPerms(s){ const out = new Set(); const go = (pre, rest) => { if (!rest.length){ out.add(pre); return; } [...new Set(rest)].forEach(c => { const i = rest.indexOf(c); go(pre + c, rest.slice(0, i) + rest.slice(i + 1)); }); }; go('', s); return [...out]; }
function mtSplit(F, N, all){
  const wd = F.wd.slice().sort((a, b) => a - b); const sport = new Set(F.sportDays);
  const isLegSport = F.sport === 'corrida' || F.sport === 'bola';
  const cands = (MSPLIT[F.dias] || MSPLIT[3]).slice(); let best = null; const ranked = [];
  const first = new Set((FOCO_G[F.focos[0]] || []).filter(g => g !== 'abdomen' && g !== 'panturrilha'));
  const secSet = N.secSet; const capDay = Math.max(12, F.dur - 6) * 60 / secSet;
  for (const c0 of cands){
    const freq = {}; MG.forEach(g => { freq[g] = [...c0].filter(k => MK[k].includes(g)).length; });
    /* frequência: 2 vezes por semana para quem tem mais séries; prioridades pesam o dobro */
    const f = x => x === 0 ? -3 : x === 1 ? .55 : x === 2 ? 1 : x === 3 ? 1.04 : 1;
    let sc = 0, wsum = 0; MG.forEach(g => { const w = N.n[g] * (N.prio.has(g) ? 2 : 1); sc += w * f(freq[g]); wsum += w; }); sc /= wsum;
    /* teto por sessão: passar de ~10 séries do mesmo músculo num treino rende menos por série, então volume alto pede mais dias */
    let over = 0; MG.forEach(g => { if (freq[g]) over += Math.max(0, N.n[g] / freq[g] - 10) * (first.has(g) ? 2 : N.prio.has(g) ? 1.4 : 1); }); sc -= over * .04;
    /* o foco principal nunca treina menos vezes que outro músculo */
    if (first.size && Math.min(...[...first].map(g => freq[g])) < Math.max(...MG.map(g => freq[g]))) sc -= .25;
    /* carga de cada dia contra o tempo da sessão */
    const load = [...c0].map(k => MK[k].reduce((a, g) => a + N.n[g] / Math.max(1, freq[g]), 0));
    sc -= load.reduce((a, l) => a + Math.max(0, l - capDay) / capDay, 0) * 1.2;
    const mean = load.reduce((a, b) => a + b, 0) / load.length; sc -= (Math.max(...load) - Math.min(...load)) / mean * .25;
    if (F.lv === 0 && F.dias <= 3 && /^F+$/.test(c0)) sc += .12;
    if (F.formato === 'circuito') sc += /^F+$/.test(c0) ? .3 : -.2;
    if (F.dias >= 5 && /F.*F.*F/.test(c0)) sc -= .1;
    if (F.lv >= 1 && F.dias >= 4) sc -= [...c0].filter(k => k === 'F').length * (F.lv >= 2 ? .1 : .07);
    if (F.goal === 'forca') (F.g2 || []).forEach(l => { const g = LIFT[l] && LIFT[l].g; if (g && freq[g] < 2) sc -= .4; });
    /* a melhor ordem nos dias escolhidos: sem a mesma região em dias seguidos e sem perna na véspera do esporte */
    let bp = null;
    for (const p of mtPerms(c0)){
      let pen = 0; for (let i = 0; i < p.length; i++){ const d = wd[i], k = p[i];
        const nd = wd[(i + 1) % p.length], nk = p[(i + 1) % p.length]; if ((d + 1) % 7 === nd){ if (k === nk) pen += k === 'F' ? .6 : 1; else if ((legHeavy(k) && legHeavy(nk)) || (k === 'U' && 'PB'.includes(nk)) || (nk === 'U' && 'PB'.includes(k))) pen += .45; }
        if (isLegSport && legHeavy(k)){ if (sport.has((d + 1) % 7)) pen += 1.2; if (sport.has(d)) pen += .5; } }
      if (!bp || pen < bp.pen) bp = {p, pen}; }
    sc -= bp.pen * .12;
    const r = {c: bp.p, c0, sc, freq, pen: bp.pen}; ranked.push(r);
    if (!best || sc > best.sc + 1e-9) best = r;
  }
  ranked.sort((a, b) => b.sc - a.sc);
  /* a pessoa escolheu outra divisão em "Ver outras opções" */
  const forced = F.o.div && F.o.div !== 'auto' ? ranked.find(r => r.c0 === F.o.div) : null;
  const out = forced || best; return all ? {...out, ranked} : out;
}

/* ---------- 4. cada exercício, por pontos ---------- */
/* músculo que conta para cada grupo (a barra supinada fica nas costas, não no bíceps) */
const MG_M = {posteriores: ['posteriores', 'gluteos'], triceps: ['triceps', 'peito'], gluteos: ['gluteos', 'quadriceps']};
function mtCands(slot, F, X, g){
  const L = (SLOTS[slot] || {}).c || [];
  return L.filter(k => CAT[k] && !CAT[k].hid && (!g || !MG.includes(g) || (MG_M[g] || [g]).includes(CAT[k].m)) && exOk(k, F.local) && (!F.inv || gymOk(k, F.inv)) && !X.ban.has(k) && !((F.lv <= 1 || F.age >= 60) && HARD.includes(k)));
}
function mtScore(k, slot, F, X, used, idx){
  const c = CAT[k]; const tags = []; let s = qualOf(k) * ({saude: 6, condicionamento: 6, forca: 9}[F.goal] || 10) - idx * .25;
  const role = (SLOTS[slot] || {}).r;
  if (F.goal === 'forca' && /main|comp/.test(role)){ if (c.e === 'barra') s += 5; if (isMachine(k)) s -= 2; }
  if (F.goal === 'saude'){ if (isMachine(k)) s += 4; if (c.e === 'barra') s -= 3; if (FATIG.has(k)) s -= 4; }
  if (F.goal === 'definicao' && !['barra', 'smith'].includes(c.e)) s += 1.5;
  const t = TECH_OF[k]; const liftOk = F.goal === 'forca' && (F.g2 || []).includes(t);
  if (t && !F.tech.has(t) && !liftOk) s -= F.techAsked || F.lv <= 1 ? 14 : F.lv === 2 ? 4 : 0;
  if (t && F.tech.has(t)) s += 2;
  if (F.lv <= 1){ if (isMachine(k)) s += 4; if (c.e === 'barra') s -= 3; }
  if (F.age >= 60){ if (isMachine(k)) s += 3; if (UNSTABLE.has(k)) s -= 5; }
  if (X.pre.has(k)){ s += 8; tags.push(X.preTag[k] || 'Mais seguro'); }
  /* dor lombar ou foco em dores: core de estabilidade no lugar dos abdominais de dobrar o tronco (Fragala 2019; LIMS.lombar) */
  if ((F.lim.includes('lombar') || F.g2 === 'dores') && c.m === 'abdomen'){ if (['core', 'obliquo'].includes(c.p) && !['lenhador', 'rotacao-tronco', 'abd-russo'].includes(k)) s += 6; else s -= 6; }
  const pr = F.pref; const pb = (grp, key) => pr[grp] && MPREF[grp][pr[grp]] && MPREF[grp][pr[grp]].includes(k);
  if (pb('pernas') || pb('gluteo') || pb('abd')){ s += 25; tags.push('Você prefere'); }
  if (X.like.has(k)){ s += 25; tags.push('Você pediu'); }
  if (F.eqPref === 'livre' && isFree(k)) s += 3; if (F.eqPref === 'maq' && isMachine(k)) s += 3;
  if (X.R < .92){ if (FATIG.has(k)) s -= 5; if (SUPPORTED.has(k)){ s += 2; } }
  if (F.dur <= 45 || F.formato !== 'trad'){ if (['barra', 'smith'].includes(c.e)) s -= 3; else if (isMachine(k) || c.e === 'halter') s += 1; }
  if ((F.goal === 'hipertrofia' || F.goal === 'definicao') && LONG.has(k)) s += 3;
  if (X.wk.has(k)) s -= X.keepLift.has(k) ? -4 : 8;
  /* "Gerar outra versão": um empurrão pequeno, que só troca opções quase iguais */
  s += (seedOf(F.seed + '|' + k) % 100) / 66;
  if (F.bmi && F.bmi >= 30 && ['barra-fixa', 'barra-supinada', 'barra-neutra', 'paralelas', 'paralelas-peito', 'flexao'].includes(k)) s -= 10;
  return {s, tags};
}
function mtPick(slot, F, X, used, items, g){
  const ok = k => !used.has(k) && !(UNI(k) && items.some(x => UNI(x.ex)));
  let L = mtCands(slot, F, X, g).filter(ok);
  /* o que a pessoa recusou levou as boas opções da vaga: procura nas outras vagas do mesmo músculo */
  if (X.ub.size && g && MPAT[g] && (!L.length || qualOf(L[0]) < 4) && ((SLOTS[slot] || {}).c || []).some(k => X.ub.has(k))){
    const more = [...new Set(MPAT[g].flat())].flatMap(s => mtCands(s, F, X, g)).filter(k => ok(k) && !L.includes(k) && CAT[k].m === (CAT[((SLOTS[slot] || {}).c || [])[0]] || {}).m);
    L = [...L, ...new Set(more)]; }
  if (!L.length) return null;
  const sc = L.map((k, i) => ({k, ...mtScore(k, slot, F, X, used, i)})).sort((a, b) => b.s - a.s); const best = sc[0];
  /* versão guiada: o melhor exercício da vaga pedia uma técnica que a pessoa ainda não marcou */
  const top = L[0]; if (TECH_OF[top] && !F.tech.has(TECH_OF[top]) && best.k !== top && !TECH_OF[best.k] && !best.tags.length && (F.techAsked || F.lv <= 1)) best.tags.push('Versão guiada');
  return best;
}

/* ---------- montagem ---------- */
/* v4.51: nome do treino pelo que ele tem de verdade. Até 2 grupos principais (3 em empurrar e puxar), o nome cita todos;
   com mais, fica o nome padrão do tipo de dia (Inferiores, Superiores, Corpo inteiro). Abdômen e panturrilha não entram no nome.
   A letra só aparece quando o mesmo nome se repete na semana. */
const MT_BASE = {L: 'Inferiores', U: 'Superiores', F: 'Corpo inteiro', P: 'Superiores', B: 'Superiores'};
function mtDayLabel(w){
  const s = {}; w.items.forEach(x => { const g = x._g; if (!MG_N[g] || g === 'abdomen' || g === 'panturrilha') return; s[g] = (s[g] || 0) + (x.sets || 0); });
  const G = Object.keys(s).sort((a, b) => s[b] - s[a]); const nm = g => MG_N[g].toLowerCase();
  if (G.length === 1) return MG_N[G[0]];
  if (G.length === 2) return `${MG_N[G[0]]} e ${nm(G[1])}`;
  if (G.length === 3 && (w.k === 'P' || w.k === 'B')) return `${MG_N[G[0]]}, ${nm(G[1])} e ${nm(G[2])}`;
  return MT_BASE[w.k] || 'Treino';
}
function mtNames(ws){
  const L = ws.map(mtDayLabel); const tot = {}, seen = {}; L.forEach(l => { tot[l] = (tot[l] || 0) + 1; });
  ws.forEach((w, i) => { const l = L[i]; seen[l] = (seen[l] || 0) + 1; w.nome = tot[l] > 1 ? `${l} ${'ABCDEF'[seen[l] - 1]}` : l; });
  return ws;
}
/* bi-sets: pares de grupos diferentes, nunca dois compostos de perna juntos nem um levantamento de força.
   Devolve cópias, para a estimativa de tempo usar exatamente o que vai para o treino. */
function mtPair(items, X){
  const ok2 = (a, b) => a._g !== b._g && a._g !== 'cardio' && b._g !== 'cardio' && !X.keepLift.has(a.ex) && !X.keepLift.has(b.ex) && !(a._c && b._c && MG_LEG.has(a._g) && MG_LEG.has(b._g));
  const out = []; const left = items.map(x => ({...x}));
  while (left.length){ const a = left.shift(); const j = left.findIndex(b => ok2(a, b));
    if (j < 0){ out.push(a); continue; } const b = left.splice(j, 1)[0]; a.rest = 0;
    a.nota = 'Bi-set: vá direto para o próximo.' + (a.nota && !/aproximação/.test(a.nota) ? ' ' + a.nota : ''); out.push(a, b); }
  return out; }
function genProgram5(o){
  const F = mtFeat(o); const N = mtNeeds(F); const sp = mtSplit(F, N, true);
  const sch = SCHEMES[F.goal] || SCHEMES.hipertrofia; const circuit = F.formato === 'circuito';
  /* proibidos e preferidos: limitações, idade, observações e "não faço" */
  const L0 = F.lim.map(k => LIMS[k]); const cond = L0.filter(l => l.cond);
  const sw = (o.xswap || []); const ub = new Set([...(o.xban || []), ...(o.evitar || []), ...sw.flatMap(w => w.from)]);
  const X = {ban: new Set([...L0.flatMap(l => l.ban || []), ...ub]), ub, pre: new Set(), preTag: {}, like: new Set([...(o.xlike || []).flat(), ...sw.flatMap(w => w.to)]), wk: new Set(), keepLift: new Set(), liftSeen: {}, R: 1};
  /* dor lombar: também sem barra nas costas no Smith */
  if (F.lim.includes('lombar')) ['agachamento-smith', 'afundo-smith'].forEach(k => X.ban.add(k));
  /* lombar em quem está começando ou passou dos 50: sem flexão de quadril com carga livre; ficam pull-through, ponte e flexora */
  const hingeOut = F.lim.includes('lombar') && (F.lv <= 1 || F.age >= 50); if (hingeOut) ['stiff-halter', 'stiff-smith', 'kb-stiff', 'terra-halter', 'stiff-unilateral', 'kettlebell-swing', 'bom-dia-solo'].forEach(k => X.ban.add(k));
  L0.forEach(l => (l.pre || []).forEach(k => { X.pre.add(k); X.preTag[k] = `Cuida do ${l.n.toLowerCase().split(' ')[0]}`; }));
  if (F.age >= 60 || F.lv === 0) HARD.forEach(k => X.ban.add(k));
  if (F.age >= 60 || (F.bmi && F.bmi >= 30) || cond.some(l => l.noHiit) || F.lim.includes('impacto')) (LIMS.impacto.ban || []).forEach(k => X.ban.add(k));
  X.R = (F.sono === '<6' ? .85 : F.sono === '6-7' ? .95 : 1) * (F.dia === 'pesado' ? .92 : 1) * (F.age >= 65 ? .85 : F.age >= 50 ? .93 : 1);
  const lifts = F.goal === 'forca' ? (F.g2 || []).filter(l => LIFT[l]) : []; lifts.forEach(l => { X.keepLift.add(LIFT[l].ex); });
  /* séries de cada grupo em cada dia que o treina: divididas por igual, nunca menos de 2 por dia */
  const days = [...sp.c]; const occ = {}; const plan = days.map(() => ({}));
  MG.forEach(g => { const ds = days.map((k, i) => MK[k].includes(g) ? i : -1).filter(i => i >= 0); if (!ds.length) return;
    let use = ds; if (N.n[g] / ds.length < 2){ const k = Math.max(1, Math.floor(N.n[g] / 2)); const lo = d => Object.values(plan[d]).reduce((a, b) => a + b, 0);
      use = ds.slice().sort((a, b) => lo(a) - lo(b) || a - b).slice(0, k).sort((a, b) => a - b); }
    const per = N.n[g] / use.length; let acc = 0; use.forEach((d, j) => { const v = Math.round(per * (j + 1)) - Math.round(acc); acc += v; plan[d][g] = Math.max(2, v); }); });
  /* nenhum dia com menos de 3 grupos: completa com o grupo daquele tipo de dia que mais precisa */
  plan.forEach((p, d) => { const fal = MK[days[d]].filter(g => !(g in p) && g !== 'abdomen').sort((a, b) => (N.prio.has(b) - N.prio.has(a)) || N.n[b] - N.n[a]);
    while (Object.keys(p).length < 3 && fal.length) p[fal.shift()] = 2; });
  const seenK = {}; const why = []; const rep2 = {};
  const workouts = days.map((k, di) => {
    const used = new Set(); const items = []; X.wi = di; const sk = seenK[k] = (seenK[k] ?? -1) + 1; rep2[k] = (rep2[k] || 0) + 1;
    /* lista de entradas: grupo, padrão e séries; prioridades e levantamentos de força primeiro */
    const ent = [];
    Object.entries(plan[di]).forEach(([g, sets]) => { const v = occ[g] = (occ[g] ?? -1) + 1; const pats = MPAT[g][v % MPAT[g].length];
      const max = ['biceps', 'triceps'].includes(g) ? 2 : ['panturrilha', 'abdomen'].includes(g) ? 1 : 3;
      /* perfil feminino: peito e braços fora do foco ficam num exercício só por treino (até 4 séries) */
      const one = sets <= 4 || (F.fem && !N.prio.has(g) && ['peito', 'biceps', 'triceps'].includes(g) && sets <= 6);
      const ne = Math.min(max, pats.length, one ? 1 : sets <= 8 ? 2 : 3); let left = sets;
      for (let j = 0; j < ne; j++){ const s = Math.max(2, Math.min(ne === 1 && sets > 4 ? 4 : 5, Math.round(left / (ne - j)))); left -= s; ent.push({g, slot: pats[j], sets: s, j}); } });
    const lift = l => ent.find(e => e.g === LIFT[l].g && e.j === 0);
    lifts.forEach(l => { const e = lift(l); if (e){ e.slot = LIFT[l].p; e.lift = l; } });
    const pri = [...N.prio].filter(g => ent.some(e => e.g === g)); const pool = (pri.length ? pri : Object.keys(plan[di])).filter(g => !['abdomen', 'panturrilha', 'biceps', 'triceps'].includes(g));
    const lead = pool.length ? pool[sk % pool.length] : null;
    const gi = g => (g === lead ? -1 : 0) + (k === 'U' || k === 'P' || k === 'B' ? ['costas', 'peito', 'ombros', 'triceps', 'biceps', 'abdomen'].indexOf(g) : MG.indexOf(g));
    const comp = e => MAIN_P.has(e.slot) || ['lunge', 'lunge2', 'squat2', 'glute2', 'hinge2', 'pressH2', 'pullV2', 'rowH2'].includes(e.slot);
    ent.sort((a, b) => (!!b.lift - !!a.lift) || ((b.g === lead && b.j === 0) - (a.g === lead && a.j === 0)) || (b.j === 0 && N.prio.has(b.g) && comp(b)) - (a.j === 0 && N.prio.has(a.g) && comp(a)) || (comp(b) - comp(a)) || (N.prio.has(b.g) - N.prio.has(a.g)) || (a.g === 'abdomen') - (b.g === 'abdomen') || gi(a.g) - gi(b.g) || a.j - b.j);
    for (const e of ent){
      let pick = e.lift ? {k: LIFT[e.lift].ex, tags: ['Seu levantamento']} : mtPick(e.slot, F, X, used, items, e.g);
      /* levantamento que a academia não tem, ou que a dor não permite: entra o melhor equivalente */
      if (e.lift && (!exOk(pick.k, F.local) || (F.inv && !gymOk(pick.k, F.inv)) || X.ban.has(pick.k))) pick = mtPick(e.slot, F, X, used, items, e.g);
      if (!pick) continue; const ex = pick.k; used.add(ex); X.wk.add(ex);
      const role = e.lift ? 'main' : SLOTS[e.slot].r === 'circ' || SLOTS[e.slot].r === 'cardio' ? 'comp' : SLOTS[e.slot].r;
      let [, rmin, rmax, rest] = sch[role] || sch.comp; let sets = e.sets;
      let liftNota = '';
      if (e.lift){ const seenL = X.liftSeen[e.lift] = (X.liftSeen[e.lift] || 0) + 1; sets = Math.max(4, sets); [rmin, rmax, rest] = [3, 5, 180];
        if (seenL > 1){ sets = 3; liftNota = 'Dia leve deste levantamento: cerca de 10% menos carga que no primeiro treino da semana.'; } }
      if (F.lv === 0 && F.goal !== 'forca'){ rmin = Math.max(rmin, 12); rmax = Math.max(rmax, 15); sets = Math.min(sets, 3); }
      else if (F.lv === 1 && F.goal !== 'forca'){ rmin = Math.max(rmin, 10); rmax = Math.max(rmax, 15); }
      if ((CAT[ex].e === 'peso' || CAT[ex].e === 'casa') && F.goal !== 'forca' && /comp|main/.test(role)){ rmin = Math.max(rmin, 8); rmax = Math.max(rmax, 20); rest = Math.min(rest, 90); }
      if (CAT[ex].e === 'elastico'){ rmin = Math.max(rmin, 12); rmax = Math.max(rmax, 20); }
      /* avançado: compostos mais pesados no primeiro treino de cada tipo */
      if (F.lv === 3 && !e.lift && rep2[k] === 1 && /main|comp/.test(role) && F.goal !== 'saude'){ rmin = Math.max(5, rmin - 1); rmax = Math.max(rmin + 3, rmax - 2); rest = Math.max(rest, 150); }
      if (F.lv >= 2 && rep2[k] > 1 && (F.goal === 'hipertrofia' || F.goal === 'definicao') && role === 'comp' && !circuit){ rmin = Math.max(rmin + 2, 10); rmax = Math.max(rmax + 3, 15); rest = Math.max(60, rest - 30); }
      if (F.age >= 60){ rmin = Math.max(rmin, 8); rmax = Math.max(rmax, 12); rest = Math.max(rest, 90); }
      if (F.age && F.age < 18 && rmin < 6){ rmin = 6; rmax = Math.max(rmax, 10); }
      cond.forEach(l => { rmin = Math.max(rmin, l.rmin); rmax = Math.max(rmax, l.rmax, rmin + 2); rest = circuit ? rest : Math.max(rest, l.rest); if (sets > 3) sets = 3; });
      let nota = '';
      if (L0.some(l => l.depth) && /agachamento|leg-press|hack|goblet|step|subida/.test(ex)) nota = 'Desça só até onde não doer, por volta de 90° de joelho.';
      if (F.lim.includes('lombar') && /stiff|terra|hip|elevacao|ponte/.test(ex)) nota = 'Carga moderada e coluna neutra. Pare se a dor aumentar.';
      if (liftNota) nota = liftNota;
      else if (e.lift && TECH_OF[ex] && !F.tech.has(TECH_OF[ex]) && F.techAsked) nota = 'Você ainda está aprendendo este: comece leve e suba a carga só com a técnica firme.';
      rmax = Math.min(rmax, 20);
      items.push({ex, sets, rmin, rmax, rest, nota, _g: e.g, _c: !!e.lift || comp(e), _tag: pick.tags[0] || (N.prio.has(e.g) && e.j === 0 ? 'Prioridade' : '')});
    }
    /* equilíbrio e potência depois dos 65, ou para quem pediu equilíbrio (NSCA, 2019) */
    if ((F.age >= 65 || (F.goal === 'saude' && F.g2 === 'equilibrio')) && !circuit){ const b = BAL.find(x => CAT[x] && !used.has(x) && !X.ban.has(x) && exOk(x, F.local) && (!F.inv || gymOk(x, F.inv)));
      if (b){ used.add(b); const ab = items.findIndex(x => (CAT[x.ex] || {}).m === 'abdomen'); items.splice(ab >= 0 ? ab : items.length, 0, {ex: b, sets: 2, rmin: 8, rmax: 10, rest: 60, nota: 'Devagar e com apoio por perto, se precisar.', _tag: 'Equilíbrio'}); }
      if (F.age >= 65) items.filter(x => x._c && !x.nota).slice(0, 2).forEach(x => { x.nota = 'Suba rápido e desça devagar: treina a potência do dia a dia.'; }); }
    /* condicionamento: intervalados entre os exercícios de força (sem saltos para quem não pode impacto) */
    if (F.goal === 'condicionamento'){ ['hiit', 'hiit2'].forEach((sl, j) => { const p = mtPick(sl, F, X, used, items, null); if (!p) return; used.add(p.k); items.splice(Math.min(items.length, 2 + j * 3), 0, {ex: p.k, sets: 3, rmin: 10, rmax: 20, rest: 0, nota: '', _g: 'cardio', _c: true, _tag: ''}); }); }
    /* tempo: corta séries e depois exercícios do que não é prioridade, até caber */
    const iso = x => !x._c;
    if (circuit) items.forEach(x => { x.sets = F.lv <= 1 ? 3 : 4; x.rest = 0; });
    const bis = !circuit && F.formato === 'biset' && !cond.length;
    const est = () => wMins({items: bis ? mtPair(items, X) : items}) + (o.cardio === 'leve' ? 12 : o.cardio === 'hiit' ? 9 : 0);
    let guard = 40; while (est() > F.dur + 3 && guard--){
      /* circuito: as voltas são iguais para todos, então sai uma estação inteira */
      const c1 = circuit ? null : items.filter(x => !N.prio.has(x._g) && iso(x) && x.sets > 2).pop() || items.filter(x => !N.prio.has(x._g) && x.sets > 2).pop() || items.filter(x => x.sets > 2).pop();
      if (c1){ c1.sets--; continue; }
      const dr = items.filter(x => !N.prio.has(x._g) && iso(x)).pop() || items.filter(x => iso(x) && x._g !== 'cardio').pop() || items.filter(x => !N.prio.has(x._g) && !X.keepLift.has(x.ex) && x._g !== 'cardio').slice(1).pop();
      if (!dr || items.length <= 4) break; items.splice(items.indexOf(dr), 1); }
    /* técnicas para quem já treina: drop-set no ritmo puxado; parciais na parte alongada para o avançado (Wolf 2023, Kassiano 2023) */
    if (!circuit && !cond.length && F.lv >= 2 && (F.goal === 'hipertrofia' || F.goal === 'definicao')){
      if ((o.ritmo || 'equil') === 'forte'){ const d = [...items].reverse().find(x => !x._c && !x.nota && x._g !== 'cardio'); if (d) d.nota = 'Na última série, faça um drop-set: tire cerca de 30% da carga e siga até perto da falha.'; }
      if (F.lv === 3){ const lp = items.find(x => LONG.has(x.ex) && !x.nota && !x._c); if (lp) lp.nota = 'Na última série, ao chegar perto da falha, faça mais algumas repetições parciais na parte em que o músculo está alongado.'; } }
    /* treino muito curto para o tempo que a pessoa tem: uma série a mais nos compostos e nas prioridades */
    if (circuit) while (items.length && est() < F.dur * .62 && items[0].sets < 5) items.forEach(x => { x.sets++; });
    guard = circuit ? 0 : 20; while (est() < F.dur * .62 && guard--){ const c2 = items.find(x => x._c && x.sets < 4 && !X.keepLift.has(x.ex)) || items.find(x => N.prio.has(x._g) && x.sets < 4) || items.find(x => x.sets < 3 && x._g !== 'cardio'); if (!c2) break; c2.sets++; }
    /* formato: bi-sets em pares de grupos diferentes, ou circuito */
    if (circuit && items.length){ items[items.length - 1].rest = 90; items[0].nota = 'Circuito: faça os exercícios em sequência e descanse 90 s ao fim de cada volta.'; }
    else if (bis) items.splice(0, items.length, ...mtPair(items, X));
    if (o.cardio && o.cardio !== 'nao' && !circuit){ const run = F.sport === 'corrida' || F.sport === 'bola';
      const cs = o.cardio === 'hiit' ? ['air-bike', 'bike', 'remo-ergometro', 'eliptico', 'corda-naval', 'corrida', 'pular-corda'] : run ? ['bike', 'eliptico', 'remo-ergometro', 'caminhada-inclinada'] : ['caminhada-inclinada', 'bike', 'eliptico', 'stepmill', 'remo-ergometro', 'corrida', 'marcha'];
      const cx = cs.find(x => CAT[x] && !CAT[x].hid && !X.ban.has(x) && !items.some(i => i.ex === x) && exOk(x, F.local) && (!F.inv || gymOk(x, F.inv)));
      if (cx) items.push(o.cardio === 'hiit' ? {ex: cx, sets: 1, rmin: 8, rmax: 10, rest: 0, nota: 'Intervalado: 30 s forte e 60 s leve, de 6 a 8 vezes. Anote os minutos no campo de repetições.', _tag: ''}
        : {ex: cx, sets: 1, rmin: F.goal === 'definicao' ? 15 : 10, rmax: F.goal === 'definicao' ? 20 : 15, rest: 0, nota: `Cardio moderado de ${F.goal === 'definicao' ? '15 a 20' : '10 a 15'} minutos, conseguindo conversar.`, _tag: run ? 'Sem impacto' : ''}); }
    if (items[0] && !circuit && !items[0].nota && items[0]._c) items[0].nota = 'Faça 1 a 2 séries leves de aproximação antes.';
    return {nome: '', cor: di % COLORS, k, wd: F.wd.slice().sort((a, b) => a - b)[di], items};
  });
  mtNames(workouts);
  /* o porquê, ligado às respostas */
  const cnt = {L: 0, U: 0, F: 0}; days.forEach(k => { cnt[k === 'L' ? 'L' : k === 'F' ? 'F' : 'U']++; });
  const freqTxt = g => `${sp.freq[g]} ${sp.freq[g] === 1 ? 'vez' : 'vezes'}`;
  const pr = [...N.prio]; const lab = mtLabel(days);
  const lst = a => { const n = a.map((g, i) => i ? MG_N[g].toLowerCase() : MG_N[g]); return n.length > 1 ? n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1] : n[0]; };
  why.push({t: 'Divisão', d: `${lab}. ${pr.length ? `${lst(pr)} ${pr.length > 1 ? 'treinam' : 'treina'} ${freqTxt(pr[0])} por semana, com mais séries que o resto.` : 'Cada músculo cerca de 2 vezes por semana, com a carga parecida entre os dias.'}${sp.pen === 0 && F.dias >= 4 ? ' Nos dias seguidos, a região muda.' : ''}`});
  if (F.sport && F.nS){ const sn = {corrida: 'Corrida', bola: 'Futebol ou quadra', bike: 'Bike', luta: 'Luta', natacao: 'Natação'}[F.sport];
    why.push({t: `${sn} ${F.nS}x por semana`, d: F.sport === 'corrida' || F.sport === 'bola' ? `Pernas com menos séries${F.sportDays.length ? ' e longe das vésperas do esporte' : ''}. O cardio do treino fica sem impacto.` : F.sport === 'natacao' ? 'Ombros com um pouco menos de volume, porque a natação já cansa essa região.' : F.sport === 'bike' ? 'Quadríceps com um pouco menos de volume.' : 'Mais core, que ajuda na luta.'}); }
  const guided = new Set(); workouts.forEach(w => w.items.forEach(x => { if (x._tag === 'Versão guiada'){ const t = Object.keys(TECH).find(t => !F.tech.has(t) && (SLOTS[Object.keys(SLOTS).find(s => SLOTS[s].c.includes(x.ex))] || {c: []}).c.some(k => TECH[t].includes(k))); if (t) guided.add(t); } }));
  if (guided.size){ const TN = {agachamento: 'agachamento livre', terra: 'levantamento terra', supino: 'supino com barra', desenvolvimento: 'desenvolvimento em pé', barra: 'barra fixa', bulgaro: 'búlgaro e afundo'};
    why.push({t: 'Técnica', d: `Ainda sem ${[...guided].map(t => TN[t]).join(', ')}: entram versões guiadas, que dão o mesmo resultado em músculo. Quando você marcar, eles voltam.`}); }
  const pf = F.pref; const pt = []; if (pf.pernas) pt.push(pf.pernas === 'leg' ? 'leg press' : 'agachamento livre'); if (pf.gluteo) pt.push(pf.gluteo === 'thrust' ? 'elevação pélvica' : 'afundos'); if (pf.abd) pt.push(pf.abd === 'prancha' ? 'prancha e core de estabilidade' : 'abdominais');
  if (pt.length) why.push({t: 'Suas preferências', d: `${pt.join(', ').replace(/^./, c => c.toUpperCase())} ${pt.length > 1 ? 'entram' : 'entra'} no lugar do exercício equivalente.`});
  if ((o.evitar || []).length) why.push({t: 'O que você não faz', d: `Fora do programa: ${o.evitar.map(k => exName(k).toLowerCase()).slice(0, 4).join(', ')}${o.evitar.length > 4 ? ' e outros' : ''}. Entram equivalentes.`});
  if (F.formato === 'biset') why.push({t: 'Bi-sets', d: 'Dois exercícios de músculos diferentes em sequência, com descanso no fim do par. O mesmo volume em menos tempo.'});
  const avg = workouts.reduce((a, w) => a + wMins(w), 0) / workouts.length;
  if (avg < F.dur * .7 && (X.R < .95 || (F.sport && F.nS >= 2) || F.lv === 0)) why.push({t: `Cerca de ${Math.round(avg / 5) * 5} minutos por treino`, d: `Menos que os ${F.dur} que você tem: ${[F.lv === 0 ? 'quem está começando evolui bem com pouco volume' : '', X.R < .95 ? 'a recuperação está mais curta' : '', F.sport && F.nS >= 2 ? 'o esporte já cansa as pernas' : ''].filter(Boolean).join(', ')}. Se sobrar tempo, estenda o cardio.`});
  if (N.cut) why.push({t: `${F.dur} minutos por treino`, d: 'O que não é prioridade ficou com menos séries para caber no tempo, sem cair abaixo do que mantém o músculo.'});
  if (lifts.length) why.push({t: 'Seus levantamentos', d: `${lifts.map(l => exName(LIFT[l].ex)).join(', ')}: ${lifts.length > 1 ? 'entram' : 'entra'} 2 vezes por semana, primeiro no treino, com 3 a 5 repetições e descanso longo.`});
  if (F.age >= 65 || (F.goal === 'saude' && F.g2 === 'equilibrio')) why.push({t: 'Equilíbrio e potência', d: 'Um exercício de equilíbrio por treino e, nos principais, subida rápida e descida devagar, como recomenda a NSCA para quem passou dos 65.'});
  const rirBase = cond.length ? Math.max(...cond.map(l => l.rir)) : F.lv <= 1 ? 3 : (o.ritmo || 'equil') === 'leve' ? 3 : (o.ritmo || 'equil') === 'forte' ? (F.lv === 3 ? 0 : 1) : (F.lv === 3 ? 1 : 2);
  const rirTxt = rirBase >= 3 ? 'com 3 repetições sobrando' : rirBase === 2 ? 'com 2 repetições sobrando' : rirBase === 1 ? 'com 1 ou 2 repetições sobrando' : 'perto da falha nos exercícios isolados';
  why.push({t: 'Esforço', d: `Termine cada série ${rirTxt}. ${F.goal === 'forca' ? 'Para força, não precisa ir à falha.' : rirBase <= 1 ? 'Chegar perto da falha ajuda no ganho de massa.' : 'Assim dá para aprender a técnica e progredir com segurança.'}`});
  L0.forEach(l => { const d = l.why.replace(/^[^:]{2,40}: /, ''); why.push({t: l.n, d: d.charAt(0).toUpperCase() + d.slice(1) + (l === LIMS.lombar && hingeOut ? ' Por enquanto, o stiff com halteres também fica de fora: o posterior entra pela flexora e pelo pull-through.' : '')}); });
  N.why.forEach(x => why.push(x));
  if (F.fem && !F.focos.length && F.goal !== 'condicionamento') why.splice(1, 0, {t: 'Seu perfil', d: 'Glúteos e pernas recebem mais séries, e os superiores focam costas e ombros. Se quiser outro equilíbrio, escolha seus focos no passo de prioridades.'});
  workouts.why = why; workouts.clear = L0.some(l => l.clear); workouts.needs = N.n; workouts.prio = [...N.prio]; workouts.label = lab; workouts.kinds = days;
  const seenL = new Set([lab]); workouts.alts = sp.ranked.filter(r => r.c0 !== sp.c0).map(r => ({div: r.c0, label: mtLabel([...r.c])})).filter(a => !seenL.has(a.label) && seenL.add(a.label)).slice(0, 3);
  return workouts;
}
function mtLabel(days){ const s = days.join(''); const c = {L: 0, U: 0, F: 0, P: 0, B: 0}; days.forEach(k => { c[k]++; });
  if (/^F+$/.test(s)) return 'Corpo inteiro';
  if (c.P && c.B) return c.U ? 'Superiores e inferiores com empurrar e puxar' : 'Empurrar, puxar e pernas';
  if (c.L > c.U + c.F) return `Inferiores ${c.L} vezes e superiores ${c.U}${c.F ? ', mais um de corpo inteiro' : ''}`;
  if (c.U > c.L + c.F) return `Superiores ${c.U} vezes e inferiores ${c.L}${c.F ? ', mais um de corpo inteiro' : ''}`;
  return c.F ? `Superiores e inferiores, mais ${c.F === 1 ? 'um de corpo inteiro' : c.F + ' de corpo inteiro'}` : 'Superiores e inferiores'; }

/* respostas do assistente → opções do motor */
function mtOpts(b, extra = {}){
  const pf = ST.profile || {}; const fem = typeof isFem === 'function' ? isFem() : pf.sex === 'Feminino';
  return {goal: b.goal, g2: b.g2 || null, dias: b.dias, wd: b.wd && b.wd.length === b.dias ? b.wd.slice() : null, local: b.local, gym: b.local === 'academia' ? b.gym : null,
    nivel: b.nivel === 'Começando' ? 'Iniciante' : b.nivel, novato: b.nivel === 'Começando', dur: b.dur, lim: (b.lim || []).slice(), ritmo: b.ritmo || 'equil', cardio: typeof bldCardio === 'function' ? bldCardio(b) : b.cardio || (b.goal === 'definicao' ? 'leve' : 'nao'),
    focos: (b.focos || []).slice(), fem, age: ageFrom(pf.birth) || 0, tech: Array.isArray(b.tech) ? b.tech.slice() : undefined, pref: {...(b.pref || {})}, evitar: (b.evitar || []).slice(), rot: {...(b.rot || {})},
    formato: typeof bldFmt === 'function' ? bldFmt(b) : b.formato || null, div: b.div || 'auto', seed: `${pf.name || ''}|${b.v || 0}`, ...extra};
}
/* só a divisão (rápido): para o rótulo do passo dos dias */
function mtSplitOf(b){ const F = mtFeat(mtOpts(b)); return mtSplit(F, mtNeeds(F)); }
