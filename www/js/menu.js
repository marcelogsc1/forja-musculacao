/* ---------- Cardápios sugeridos (v4.18) ----------
   Monta cardápios de um dia inteiro a partir das metas do plano (calorias, proteína, carboidrato e gordura),
   com alimentos da TACO e medidas caseiras da POF/IBGE (foods.js). Tudo roda no aparelho, sem IA:
   modelos de refeição + escolha ponderada pelo perfil + ajuste de porções por busca local.
   Sugestões educativas; não substituem nutricionista. */

const MEALS = {
  cafe: {t: 'Café da manhã', sh: 'Café', kc: .24, pw: 1},
  lm: {t: 'Lanche da manhã', sh: 'Lanche manhã', kc: .10, pw: .7},
  alm: {t: 'Almoço', sh: 'Almoço', kc: .30, pw: 1.2},
  lt: {t: 'Lanche da tarde', sh: 'Lanche tarde', kc: .13, pw: .8},
  jan: {t: 'Jantar', sh: 'Jantar', kc: .25, pw: 1.2},
  ceia: {t: 'Ceia', sh: 'Ceia', kc: .08, pw: .8}
};
const MN_STYLES = [['trad', 'Tradicional', 'Arroz e feijão no almoço e no jantar'], ['prat', 'Prático', 'Pouco preparo, fácil de levar em marmita'], ['var', 'Variado', 'Mais alimentos diferentes ao longo da semana']];
const MN_DIETS = [['oni', 'Como de tudo'], ['semver', 'Sem carne vermelha'], ['pesc', 'Pescetariana'], ['veg', 'Vegetariana'], ['vegan', 'Vegana']];
const MN_TRAIN = [['manha', 'Manhã'], ['tarde', 'Tarde'], ['noite', 'Noite'], ['none', 'Varia']];
const DIET_EX = {oni: [], semver: ['carne', 'porco'], pesc: ['carne', 'porco', 'frango'], veg: ['carne', 'porco', 'frango', 'peixe', 'mar'], vegan: ['carne', 'porco', 'frango', 'peixe', 'mar', 'ovo', 'lac', 'mel']};
const MN_NOTE = {macarrao: 'peso cru', cafe: 'ou chá, sem açúcar'};
const MAIN = ['alm', 'jan'];
/* v4.28: alimentos que você gosta e que evita, escolhidos na lista, e o quanto variar */
const MN_GROUPS = [['Proteínas', ['prot', 'bprot']], ['Carboidratos', ['base', 'bcarb']], ['Feijões', ['leg']], ['Frutas', ['fruit']], ['Saladas e legumes', ['salad', 'cooked']], ['Gorduras, castanhas e outros', ['fat', 'sweet', 'drink']]];
const MN_RANGE = [['basic', 'Básicos', 'O que tem em qualquer mercado'], ['mid', 'Equilibrado', 'Básicos e alguns diferentes'], ['wide', 'Bem variado', 'Inclui os menos comuns']];
/* o básico do mercado brasileiro: fácil de achar e de preparar */
const VEG_BASIC = new Set(['tofu', 'sojapo', 'lentilha']);
const MN_COMMON = new Set(['ovofrito', 'moidap', 'frangod', 'sobrecoxa', 'acem', 'figado', 'sardlata', 'prato', 'bananan', 'mamaop', 'milho', 'ervilha', 'arroz', 'batata', 'batdoce', 'mandioca', 'macarrao', 'cuscuz', 'fcarioca', 'fpreto', 'frango', 'coxa', 'patinho', 'moida', 'musculo', 'ovo', 'atum', 'sardinha', 'paof', 'paoi', 'aveia', 'tapioca', 'torrada', 'iogurte', 'minas', 'mussarela', 'requeijao', 'presunto', 'leitepo', 'banana', 'maca', 'mamao', 'laranja', 'melancia', 'goiaba', 'tangerina', 'abacaxi', 'alface', 'tomate', 'pepino', 'cenoura', 'repolho', 'abobrinha', 'abobora', 'chuchu', 'beterraba', 'couve', 'cenourac', 'brocolis', 'azeite', 'amendoim', 'manteiga', 'mel', 'cafe']);

/* Modelos de refeição (v4.29): cada um é um prato ou lanche conhecido, com nome. Os alimentos de cada vaga combinam
   entre si; nada de juntar itens soltos. Cada vaga: r = papel do alimento, from = alimentos aceitos (sem from, qualquer um
   do papel), n = quantos diferentes, fix = porção fixa, opt = some se não houver opção, only = só nessas refeições,
   dg = porção padrão em gramas, nt = observação curta do item. pre = bom antes do treino. nm = nome do prato. */
const CAFE_FRUIT = ['mamao', 'banana', 'melao', 'abacaxi', 'laranja', 'maca', 'tangerina', 'melancia', 'pera', 'goiaba'];
const kw0 = k => !FOODS[k] ? '' : FOODS[k].fam && FOODS[k].r.includes('fruit') ? FOODS[FOODS[k].fam].kw[0] : FOODS[k].kw[0]; /* no nome do prato, banana-nanica é "banana"; já ovo frito e frango desfiado dizem o preparo */
/* v4.45: variações de preparo (ovo frito, patinho moído, frango desfiado, banana-nanica, mamão papaia) são alimentos
   próprios, com os números da TACO, ligados ao alimento de origem por fam. Entram onde o de origem entra, contam como
   o mesmo alimento para não repetir no dia, e o nome do prato acompanha ("Pão com ovo frito"). */
const famOf = k => (FOODS[k] && FOODS[k].fam) || k;
const FAMK = {}; for (const k of Object.keys(FOODS)) (FAMK[famOf(k)] = FAMK[famOf(k)] || []).push(k);
const famKeys = k => FAMK[famOf(k)] || [k];
const isEgg = k => famOf(k) === 'ovo';
const itF = (it, rs) => (it.find(i => rs.includes(i.r) || rs.includes(i.f) || rs.includes(famOf(i.f))) || {}).f;
const withCafe = (nm, it) => it.some(i => i.f === 'cafe') ? `${nm} e café${it.some(i => i.nt === 'no café') ? ' com leite' : ''}` : nm;
const CAFE = [{r: 'drink', fix: 1, only: ['cafe'], opt: 1}, {r: 'bprot', from: ['leitepo'], fix: 1, only: ['cafe'], opt: 1, dg: 20, nt: 'no café'}, {r: 'fruit', from: CAFE_FRUIT, only: ['cafe'], opt: 1, fix: 1}];
const TPL = [
  {id: 'paoovo', at: ['cafe', 'lm', 'lt'], pre: 1, s: [{r: 'bcarb', from: ['paof', 'paoi']}, {r: 'bprot', from: ['ovo'], nt: 'mexido ou cozido'}, {r: 'bprot', from: ['clara'], cut: 1, nt: 'junto com o ovo'}, ...CAFE], nm: it => withCafe(`Pão com ${kw0(itF(it, ['ovo']))}`, it)},
  {id: 'paoqj', at: ['cafe', 'lm', 'lt'], s: [{r: 'bcarb', from: ['paof', 'paoi']}, {r: 'bprot', from: ['minas', 'mussarela', 'prato', 'requeijao']}, ...CAFE], nm: it => withCafe(itF(it, ['requeijao']) ? 'Pão com requeijão' : 'Pão com queijo', it)},
  {id: 'misto', at: ['cafe', 'lm', 'lt'], s: [{r: 'bcarb', from: ['paof', 'paoi']}, {r: 'bprot', from: ['mussarela', 'prato']}, {r: 'bprot', from: ['presunto']}, ...CAFE], nm: it => withCafe('Misto quente', it)},
  {id: 'pqj', at: ['cafe', 'lt'], s: [{r: 'bcarb', from: ['paoqueijo']}, {r: 'bprot', from: ['iogurted', 'iogurte'], only: ['lt']}, ...CAFE], nm: it => withCafe(itF(it, ['iogurte', 'iogurted']) ? 'Pão de queijo com iogurte' : 'Pão de queijo', it)},
  {id: 'sandn', at: ['lm', 'lt'], pre: 1, s: [{r: 'bcarb', from: ['paoi', 'paof']}, {r: 'bprot', from: ['frango', 'atum']}, {r: 'salad', from: ['cenoura', 'alface', 'tomate'], fix: 1, dg: 30}], nm: it => `Sanduíche natural de ${kw0(itF(it, ['frango', 'atum']))}`},
  {id: 'tap', at: ['cafe', 'lm', 'lt'], pre: 1, s: [{r: 'bcarb', from: ['tapioca']}, {r: 'bprot', from: ['ovo', 'minas', 'mussarela', 'frango']}, ...CAFE], nm: it => { const f = itF(it, ['ovo', 'minas', 'mussarela', 'frango']); const b = famOf(f); return withCafe(b === 'ovo' ? 'Tapioca com ovo' : b === 'frango' ? `Tapioca de ${kw0(f)}` : 'Tapioca com queijo', it); }},
  {id: 'cuscuz', at: ['cafe', 'lt'], pre: 1, s: [{r: 'bcarb', from: ['cuscuz']}, {r: 'bprot', from: ['ovo']}, ...CAFE], nm: it => withCafe(`Cuscuz com ${kw0(itF(it, ['ovo']))}`, it)},
  {id: 'ovostor', at: ['cafe', 'lm'], s: [{r: 'bprot', from: ['ovo'], nt: 'mexidos'}, {r: 'bprot', from: ['clara'], cut: 1, nt: 'mexidas junto'}, {r: 'bcarb', from: ['torrada', 'paoi']}, ...CAFE], nm: it => withCafe('Ovos mexidos com torrada', it)},
  {id: 'iog', at: ['cafe', 'lm', 'lt', 'ceia'], s: [{r: 'bprot', from: ['iogurte', 'iogurted']}, {r: 'fruit', from: ['banana', 'morango', 'mamao', 'manga', 'kiwi', 'abacaxi', 'maca']}, {r: 'bcarb', from: ['aveia']}, {r: 'sweet', from: ['mel'], opt: 1, fix: 1, dg: 8}], nm: it => `Iogurte com ${kw0(itF(it, ['fruit']))} e aveia`},
  {id: 'vit', at: ['cafe', 'lm', 'lt', 'ceia'], pre: 1, s: [{r: 'bprot', from: ['leitepo', 'sojapo'], nt: 'batido com água ou gelo'}, {r: 'fruit', from: ['banana', 'morango', 'mamao', 'manga', 'abacate']}, {r: 'bcarb', from: ['aveia'], opt: 1}], nm: it => `Vitamina de ${kw0(itF(it, ['fruit']))}`},
  {id: 'mingau', at: ['cafe', 'lt', 'ceia'], s: [{r: 'bprot', from: ['leitepo', 'sojapo'], nt: 'com água, no fogo'}, {r: 'bcarb', from: ['aveia']}, {r: 'fruit', from: ['banana', 'maca'], opt: 1}], nm: () => 'Mingau de aveia'},
  {id: 'panq', at: ['cafe', 'lt'], pre: 1, s: [{r: 'fruit', from: ['banana']}, {r: 'bprot', from: ['ovo']}, {r: 'bcarb', from: ['aveia']}], nm: () => 'Panqueca de banana com aveia'},
  {id: 'fcast', at: ['lm', 'lt'], s: [{r: 'fruit'}, {r: 'fat', from: ['castpara', 'caju', 'nozes', 'amendoa', 'amendoim']}], nm: it => `${(kw0(itF(it, ['fruit'])) || 'Fruta').replace(/^./, c => c.toUpperCase())} com castanhas`},
  {id: 'batfr', at: ['lm', 'lt'], pre: 1, s: [{r: 'bcarb', from: ['batdoce']}, {r: 'bprot', from: ['frango', 'ovo']}], nm: it => `Batata-doce com ${kw0(itF(it, ['frango', 'ovo']))}`},
  {id: 'ricota', at: ['ceia', 'lm'], s: [{r: 'bcarb', from: ['torrada', 'paoi']}, {r: 'bprot', from: ['ricota', 'minas']}], nm: it => `Torrada com ${itF(it, ['ricota']) ? 'ricota' : 'queijo minas'}`},
  {id: 'pf', lbl: 'Prato feito', at: MAIN, main: 1, s: [{r: 'base', from: ['arroz', 'arrozi']}, {r: 'leg'}, {r: 'prot'}, {r: 'salad', n: 2, fix: 1}, {r: 'cooked', fix: 1}, {r: 'fat', from: ['azeite'], opt: 1, fix: 1, dg: 8, nt: 'na salada'}, {r: 'fruit', from: CAFE_FRUIT, only: ['alm'], opt: 1, fix: 1, nt: 'de sobremesa'}], nm: it => `Arroz, feijão e ${kw0(itF(it, ['prot']))}`},
  {id: 'tuber', at: MAIN, main: 1, s: [{r: 'base', from: ['batdoce', 'batata', 'mandioca', 'cara']}, {r: 'leg', opt: 1, vegOnly: 1}, {r: 'prot'}, {r: 'salad', fix: 1}, {r: 'cooked', n: 2, fix: 1}, {r: 'fat', from: ['azeite'], opt: 1, fix: 1, dg: 8, nt: 'na salada'}, {r: 'fruit', from: CAFE_FRUIT, only: ['alm'], opt: 1, fix: 1, nt: 'de sobremesa'}], nm: it => `${kw0(itF(it, ['prot'])).replace(/^./, c => c.toUpperCase())} com ${kw0(itF(it, ['base']))}`},
  {id: 'massa', at: MAIN, main: 1, s: [{r: 'base', from: ['macarrao']}, {r: 'prot', from: ['moida', 'frango', 'atum', 'camarao', 'tofu']}, {r: 'leg', opt: 1, vegOnly: 1}, {r: 'salad', fix: 1}, {r: 'cooked', from: ['abobrinha', 'brocolis', 'berinjela'], fix: 1}, {r: 'fruit', from: CAFE_FRUIT, only: ['alm'], opt: 1, fix: 1, nt: 'de sobremesa'}], nm: it => `Macarrão com ${kw0(itF(it, ['prot']))}`},
  {id: 'sand', lbl: 'Sanduíche', at: ['jan'], dn: 1, s: [{r: 'bcarb', from: ['paof', 'paoi']}, {r: 'bprot', from: ['frango', 'ovo', 'atum', 'moida', 'tofu']}, {r: 'bprot', from: ['minas', 'mussarela'], opt: 1}, {r: 'salad', from: ['alface', 'tomate', 'cenoura'], n: 2, fix: 1}], nm: it => `Sanduíche de ${kw0(itF(it, ['frango', 'ovo', 'atum', 'moida', 'tofu']))}`},
  {id: 'tapj', lbl: 'Tapioca recheada', at: ['jan'], dn: 1, s: [{r: 'bcarb', from: ['tapioca']}, {r: 'bprot', from: ['frango', 'ovo', 'moida', 'tofu']}, {r: 'bprot', from: ['minas', 'mussarela'], opt: 1}, {r: 'salad', from: ['alface', 'tomate', 'cenoura'], n: 2, fix: 1}], nm: it => `Tapioca de ${kw0(itF(it, ['frango', 'ovo', 'moida', 'tofu']))} com salada`},
  {id: 'omel', lbl: 'Omelete', at: ['jan'], dn: 1, s: [{r: 'bprot', from: ['ovo']}, {r: 'bprot', from: ['minas', 'mussarela', 'frango'], opt: 1}, {r: 'bcarb', from: ['paoi', 'torrada', 'paof']}, {r: 'salad', n: 2, fix: 1}], nm: () => 'Omelete com salada e pão'},
  {id: 'cuscj', lbl: 'Cuscuz recheado', at: ['jan'], dn: 1, s: [{r: 'bcarb', from: ['cuscuz']}, {r: 'bprot', from: ['ovo', 'frango', 'moida']}, {r: 'salad', from: ['alface', 'tomate', 'cenoura'], n: 2, fix: 1}], nm: it => `Cuscuz com ${kw0(itF(it, ['ovo', 'frango', 'moida']))} e salada`},
  {id: 'leve', lbl: 'Prato leve', at: ['jan'], main: 1, s: [{r: 'prot'}, {r: 'cooked', n: 2, fix: 1}, {r: 'salad', fix: 1}, {r: 'base', from: ['batdoce', 'arroz', 'arrozi', 'mandioca']}, {r: 'leg', opt: 1, vegOnly: 1}, {r: 'fat', from: ['azeite'], opt: 1, fix: 1, dg: 8, nt: 'na salada'}], nm: it => `${kw0(itF(it, ['prot'])).replace(/^./, c => c.toUpperCase())} com legumes`}
];
/* v4.45: as variações entram nas vagas que citam o alimento de origem. Ovo frito não entra onde o prato pede outro
   preparo (ovos mexidos, omelete, panqueca) nem na tapioca, que leva ovo mexido. */
const VAR_SKIP = {ovofrito: ['ovostor', 'panq', 'omel', 'tap', 'tapj']};
for (const t of TPL) for (const sl of t.s) if (sl.from) sl.from = [...new Set(sl.from.flatMap(k => famKeys(k).filter(v => v === k || !(VAR_SKIP[v] || []).includes(t.id))))];
/* v4.29: whey protein. Não está na TACO: usa os números do rótulo que a pessoa informa (proteína e calorias por dose).
   Entra como item fixo na refeição de depois do treino (e numa segunda refeição, com 2 doses), e o resto do dia se ajusta. */
const WHEY0 = {doses: 0, p: 21, k: 120}; // dose padrão de 30 g dos concentrados mais vendidos no Brasil (20 a 23 g de proteína, 118 a 122 kcal no rótulo)
function ensureWhey(w){ w = {...WHEY0, doses: w && w.doses ? 1 : 0}; const per = x => x / 30 * 100;
  FOODS.whey = {n: 'Whey protein', t: 0, r: ['supl'], tg: ['lac', 'pratico'], k: per(w.k), p: per(w.p), c: per(Math.max(0, w.k - w.p * 4) / 4), f: 0, fb: 0, q: 30, lo: 30, hi: 60, kw: ['whey'], m: [30, 'dose', 'doses']}; return w; }
ensureWhey();
function wheyMeals(keys, ts, w){ const d = w && w.doses ? 1 : 0; if (!d) return [];
  const first = ts.pos && keys.includes(ts.pos) ? ts.pos : keys.includes('lt') ? 'lt' : keys.includes('lm') ? 'lm' : keys[keys.length - 1];
  if (d < 2) return [first]; const second = ['lm', 'lt', 'cafe', 'ceia'].find(k => keys.includes(k) && k !== first) || keys.find(k => k !== first); return second ? [first, second] : [first]; }
/* nome do prato de uma refeição já montada */
function dishName(m){ const t = TPL.find(x => x.id === m.t); if (!t || !t.nm) return genericDish(m.it); try { return t.nm(m.it) || ''; } catch (e) { return ''; } }
/* v4.44: depois de trocar um item, o prato pode virar outro (tapioca com queijo → pão com queijo). Quando nenhum modelo
   descreve a combinação, o nome sai dos próprios itens. */
function genericDish(it){
  const f = rs => itF(it.filter(i => i.r !== 'supl'), rs); const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  const p = f(['prot']), b = f(['base']), l = f(['leg']), bc = f(['bcarb']), bp = it.find(i => i.r === 'bprot' && i.nt !== 'no café'), fr = f(['fruit']);
  let n = p && b ? `${kw0(p)} com ${kw0(b)}${l ? ` e ${kw0(l)}` : ''}` : bc && bp ? `${kw0(bc)} com ${kw0(bp.f)}` : bp && fr ? `${kw0(bp.f)} com ${kw0(fr)}` : bc && fr ? `${kw0(bc)} com ${kw0(fr)}` : '';
  return n ? withCafe(cap(n), it) : '';
}
/* qual modelo de prato descreve estes itens (o atual primeiro). Cada item precisa caber numa vaga (respeitando from e n),
   e as vagas centrais do modelo (carboidrato, proteína, feijão, fruta) precisam estar preenchidas.
   Itens que o montador acrescenta por fora (whey, o ovo de reforço no prato principal) não contam. */
const CORE_R = ['base', 'bcarb', 'prot', 'bprot', 'leg', 'fruit'];
function tplMatch(mk, items, cur){
  const fits = t => {
    if (!t.at.includes(mk)) return null;
    const sl = t.s.filter(x => !x.only || x.only.includes(mk)); const cap = sl.map(x => x.n || 1); const pos = [];
    const pr = items.filter(z => z.r === 'prot'); const last = pr[pr.length - 1]; /* o reforço é sempre a última proteína */
    const boost = t.main && pr.length > 1 && BOOST.main.includes(last.f) ? last : null;
    const its = items.filter(i => i.r !== 'supl' && i !== boost);
    const go = j => { if (j === its.length) return sl.every((x, q) => cap[q] < (x.n || 1) || x.opt || x.cut || x.vegOnly || x.fix || !CORE_R.includes(x.r));
      for (let q = 0; q < sl.length; q++){ const x = sl[q]; if (!cap[q] || x.r !== its[j].r || (x.from && !x.from.includes(its[j].f))) continue; cap[q]--; pos[j] = x; if (go(j + 1)) return true; cap[q]++; } return false; };
    return go(0) ? {t, slot: new Map(its.map((i, j) => [i, pos[j]]))} : null;
  };
  const c = cur && TPL.find(x => x.id === cur); const a = c && fits(c); if (a) return a;
  for (const t of TPL){ if (t === c) continue; const r = fits(t); if (r) return r; } return null;
}
const ROLE_D = {base: 140, leg: 140, prot: 120, bcarb: 50, bprot: 70, fruit: 120, salad: 40, cooked: 90, fat: 8, sweet: 10, drink: 200};
const LEVER = {base: 'c', bcarb: 'c', fruit: 'k', sweet: 'c', leg: 'k', prot: 'p', bprot: 'p', fat: 'f', salad: 'd', cooked: 'd', drink: 'd'};

/* ---------- utilidades ---------- */
function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const deacc = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const qnt = (f, g, hi, lo) => { const F = FOODS[f]; const L = Math.max(F.lo, lo || 0); const H = Math.max(L, Math.min(F.hi, hi || F.hi)); let v = Math.round(g / F.q) * F.q; if (v > H) v = Math.floor(H / F.q) * F.q || L; if (v < L) v = Math.ceil(L / F.q) * F.q; return Math.round(Math.min(v, Math.max(H, L)) * 10) / 10; };
/* teto por papel: porções que fazem sentido num prato */
/* v4.29: tetos de porção que parecem comida de verdade (2 pães, 4 fatias de pão de forma, 3 ovos num lanche) */
const SNACK_CAP = {paof: 100, paoi: 100, torrada: 40, tapioca: 100, cuscuz: 135, ovo: 135, ovofrito: 100, prato: 45, paoqueijo: 100, iogurte: 300, iogurted: 300, aveia: 45, batdoce: 210, mussarela: 40, presunto: 45, minas: 60, requeijao: 30, ricota: 70};
const SNACK_FLOOR = {frango: 60, frangod: 60, atum: 45, ovo: 90, ovofrito: 100, prato: 30, minas: 30, mussarela: 20, presunto: 30, ricota: 35, iogurte: 160, iogurted: 160};
/* planos com mais calorias aceitam porções um pouco maiores (até 1,5x), sem virar comida para três */
let MN_SCALE = 1;
let MN_GAIN = false;
function capOf(f, r, main, veg, dn){ const F = FOODS[f]; const sc = (isEgg(f) || ['mussarela', 'prato', 'presunto', 'requeijao', 'minas'].includes(f) ? 1 : MN_SCALE) * (dn && ['bcarb'].includes(r) ? 1.5 : 1); if (!main && SNACK_CAP[f]) return Math.round(SNACK_CAP[f] * sc); if (r === 'fruit') return main ? Math.max(F.lo, 260) : Math.max(F.lo, Math.min(220, F.m ? F.m[0] * 2 : 200)); if (r === 'base') return Math.min(F.hi, Math.round(220 * sc * (MN_GAIN ? 1.15 : 1))); if (isEgg(f) && !main) return 180; if (f === 'tofu') return 200; if (r === 'bcarb' && !main) return 200; if (r === 'fat' && f !== 'azeite') return 30; if (f === 'azeite') return MN_GAIN ? 13 : 10; if (r === 'bprot' && f === 'leitepo') return 40; if (r === 'leg' && !veg) return 210; return F.hi; }
function floorOf(f, r, main){ const F = FOODS[f]; if (!main && r === 'bprot' && SNACK_FLOOR[f]) return Math.max(F.lo, SNACK_FLOOR[f]); if (main && r === 'prot') return Math.max(F.lo, isEgg(f) ? 90 : f === 'tofu' ? 100 : 80); if (main && r === 'base') return Math.max(F.lo, 60); return F.lo; }
function dflt(f, r, goal){
  const F = FOODS[f]; let d = ROLE_D[r] || 60;
  if (r === 'fruit' && F.m) d = F.m[0] >= 200 ? F.m[0] / 2 : F.m[0] >= 60 ? F.m[0] : F.m[0] * 2; /* fruta grande (papaia): meia */
  if (r === 'salad' && F.m && F.m[0] >= 40) d = F.m[0];
  if ((r === 'salad' || r === 'cooked') && goal === 'cut') d *= 1.4;
  if ((r === 'salad' || r === 'cooked') && goal === 'gain') d *= .8;
  return qnt(f, d);
}
function macOf(items){ const s = {k: 0, p: 0, c: 0, f: 0, fb: 0}; for (const i of items){ const F = FOODS[i.f]; const r = i.g / 100; s.k += F.k * r; s.p += F.p * r; s.c += F.c * r; s.f += F.f * r; s.fb += F.fb * r; } return s; }

/* ---------- preferências em texto livre ----------
   Regras em português, sem IA. Devolve o que entendeu (log), o que não entendeu (unk) e os efeitos. */
const OBS_RULES = [
  {re: /\bvegan[oa]?s?\b/, set: o => { o.diet = 'vegan'; }, t: 'Alimentação vegana'},
  {re: /\bvegetarian[oa]s?\b|\bovolacto/, set: o => { if (o.diet !== 'vegan') o.diet = 'veg'; }, t: 'Alimentação vegetariana'},
  {re: /\bpesc[ae]tarian[oa]s?\b|\bso (como )?peixe/, set: o => { if (!o.diet) o.diet = 'pesc'; }, t: 'Pescetariana: peixe sim, outras carnes não'},
  {re: /\b(sem|nao como|nao gosto de|evito|odeio|detesto) carnes? vermelhas?\b/, set: o => { o.ex.add('carne'); o.ex.add('porco'); }, t: 'Sem carne vermelha'},
  {re: /\bnao (como|como mais) carnes?\b(?! vermelha)/, set: o => { o.ex.add('carne'); o.ex.add('porco'); }, t: 'Sem carne de boi e de porco', s: 'Se também não come frango e peixe, escreva "vegetariano".'},
  {re: /lactose|laticinio|\bsem leite\b|\bnao (tomo|bebo) leite\b|leite me faz mal/, neg: 1, set: o => { o.ex.add('lac'); }, t: 'Sem leite e derivados'},
  {re: /gluten|celiac|\btrigo\b/, neg: 1, set: o => { o.ex.add('glu'); }, t: 'Sem glúten', s: 'Aveia sai também, porque costuma ter contato com trigo.'},
  {re: /amendoim/, neg: 1, set: o => { o.ex.add('amend'); }, t: 'Sem amendoim'},
  {re: /castanhas?|oleaginosas?|\bnoz(es)?\b|amendoas?/, neg: 1, set: o => { o.ex.add('cast'); }, t: 'Sem castanhas e nozes'},
  {re: /frutos do mar|camarao|crustaceo|marisco/, neg: 1, set: o => { o.ex.add('mar'); }, t: 'Sem frutos do mar'},
  {re: /\bovos?\b/, neg: 1, set: o => { o.ex.add('ovo'); }, t: 'Sem ovo'},
  {re: /\bsoja\b|\btofu\b/, neg: 1, set: o => { o.ex.add('soja'); }, t: 'Sem soja'},
  {re: /\bporco\b|\bsuin[oa]s?\b/, neg: 1, set: o => { o.ex.add('porco'); }, t: 'Sem carne de porco'},
  {re: /\bpeixes?\b/, neg: 1, set: o => { o.ex.add('peixe'); }, t: 'Sem peixe'},
  {re: /\bfrango\b|\bgalinha\b/, neg: 1, set: o => { o.ex.add('frango'); }, t: 'Sem frango'},
  {re: /acucar|\bdoces?\b|\bmel\b/, neg: 1, set: o => { o.ex.add('mel'); }, t: 'Sem mel e sem açúcar'},
  {re: /\bcafe\b(?! da manha)|cafeina/, neg: 1, set: o => { o.ex.add('cafe'); }, t: 'Sem café'},
  {re: /(nao gosto de|sem|odeio|detesto|evito) (salada|folhas?|verduras?)/, set: o => { o.noSalad = true; }, t: 'Sem salada crua; os legumes vêm cozidos'},
  {re: /diabet|glicemia|resistencia a insulina|pre.?diabet/, set: o => { o.ex.add('mel'); o.health.push('diabetes'); }, t: 'Sem mel e sem açúcar', s: 'Diabetes pede um plano feito com nutricionista e médico.'},
  {re: /\brenal\b|\brins?\b|gestante|gravida|gestacao|amamenta|lactante|hipertens|pressao alta|colesterol|triglicer|gastrite|refluxo|anemia|tireoide|hipotireoid|cirurgia bariatrica|bariatrica|alergia alimentar grave|anafila/, set: (o, m) => { o.health.push(m[0]); }, t: 'Condição de saúde informada', s: 'Isso muda o que é seguro comer. Use os cardápios só como ideia e monte o seu com um nutricionista.'},
  {re: /\b([3-6]|tres|quatro|cinco|seis) refeic/, set: (o, m) => { o.meals = {tres: 3, quatro: 4, cinco: 5, seis: 6}[m[1]] || +m[1]; }, t: m => `${({tres: 3, quatro: 4, cinco: 5, seis: 6})[m[1]] || m[1]} refeições por dia`},
  {re: /trein\w* (em )?jejum|jejum antes do treino|trein\w* sem comer|trein\w* de estomago vazio/, set: o => { o.fastTrain = true; o.train = 'manha'; }, t: 'Treino em jejum, de manhã', s: 'O café da manhã vira a refeição de depois do treino.'},
  {re: /(alterna\w*|as vezes|de vez em quando|uns dias|alguns dias) (o )?(jant\w* )?(com )?(um )?lanche|lanche (as vezes|de vez em quando|alguns dias|uns dias)/, set: o => { o.din = 'misto'; }, t: 'Jantar: alterna prato e lanche'},
  {re: /(prefiro|gosto de|quero|pode ser|melhor) (um |uns )?lanches?|lanches? (a|de|na|pela) noite|lanches? no (lugar d[ao] )?jant\w*|jant\w* (tipo|como|estilo|de|em forma de|vira|virar|com|so) (um |uma )?(lanche|sanduiche|misto|tapioca|omelete|cuscuz|crepioca)|(sanduiche|tapioca|omelete|misto quente) (no|de|na hora do) jant\w*|\bsem jant\w*|nao janto|nao como (a )?jant\w*|nao faco (a )?jant\w*|sanduiches? (a|de|na) noite|(sem|nada de) (arroz e feijao|comida( de panela)?|prato( de comida)?) (a|de|na|pela|no) (noite|jant\w*)|(a|de) noite (so |prefiro )?(um )?lanche/, set: o => { o.din = 'lanche'; }, t: 'Jantar em formato de lanche', s: 'Sanduíche, tapioca, omelete ou cuscuz no lugar de arroz e feijão. Para tirar o jantar de vez, escolha menos refeições.'},
  {re: /(como|almoco|almoço) (fora|no restaurante|na rua|no trabalho)|restaurante|bandejao|self.?service|refeitorio|quentinha|\bpf\b|prato feito no/, set: o => { o.lunchOut = true; }, t: 'Almoço fora de casa', s: 'Use o almoço como guia de proporções para montar o prato no restaurante.'},
  {re: /almoco (leve|pequeno|rapido)|almoco tipo lanche|pouca fome no almoco/, set: o => { o.lightLunch = true; }, t: 'Almoço mais leve'},
  {re: /(sem|pouco|menos|nada de|evito|cortar) carbo\w* (a|de|na|pela|no) (noite|jant\w*)|carbo\w* so (de dia|ate o almoco)/, set: o => { o.lowCarbNight = true; }, t: 'Menos carboidrato à noite', s: 'O carboidrato passa para as refeições do dia; o total não muda.'},
  {re: /(sem|pouca|nao tenho) fome (de|pela|a|na) manha|acordo sem fome|como pouco (de|pela|a) manha|cafe da manha (leve|pequeno|rapido)/, set: o => { o.smallBf = true; }, t: 'Café da manhã leve'},
  {re: /(muita |mais )?fome (a|de|pela|na) noite|belisc\w* (a|de) noite|ataco a geladeira|como muito (a|de) noite/, set: o => { o.bigNight = true; }, t: 'Mais comida à noite'},
  {re: /(nao tomo|pulo|sem|nao como no|nao faco) (o )?cafe da manha|jejum|\bpulo o cafe\b/, set: o => { o.skipBf = true; }, t: 'Sem café da manhã: começa no almoço'},
  {re: /trein\w* (de|pela|a|na|logo de|bem) (manha|cedo|madrugada)|trein\w* (as|às) ([5-9]|10|11)\s*h?\b|trein\w* cedo/, set: o => { o.train = 'manha'; }, t: 'Treino de manhã'},
  {re: /trein\w* (de|pela|a|na|no fim da) tarde|trein\w* (as|às) (1[2-7])\s*h?\b|trein\w* depois do almoco/, set: o => { o.train = 'tarde'; }, t: 'Treino à tarde'},
  {re: /trein\w* (de|a|na|pela) noite|trein\w* (as|às) (1[89]|2[0-3])\s*h?\b|trein\w* depois do trabalho/, set: o => { o.train = 'noite'; }, t: 'Treino à noite'},
  {re: /pratic|rapid|pouco tempo|correria|marmita|nao sei cozinhar|cozinho pouco|nao cozinho|nao gosto de cozinhar|preguica de cozinhar|sem fogao|nao tenho tempo|sem tempo/, set: o => { o.prat = true; }, t: 'Mais prático: pouco preparo e marmita'},
  {re: /barat|econom|orcamento|grana|gastar pouco|apertad|caro\b/, set: o => { o.budget = true; }, t: 'Alimentos mais em conta'},
  {re: /low ?carb|menos carbo|pouco carbo|cortar carbo|reduzir carbo/, set: o => { o.lowcarb = true; }, t: 'Menos carboidrato, mesmas calorias'},
  {re: /mais proteina|proteina alta|bastante proteina|muita proteina|hiperproteic/, set: o => { o.hiprot = true; }, t: 'Proteína no topo da faixa'},
  {re: /jantar leve|janto pouco|jantar cedo|jantar pequeno|pouca fome a noite/, set: o => { o.light = true; }, t: 'Jantar mais leve'},
  {re: /mais (fome|apetite) (de|pela|a) manha|cafe da manha (grande|reforcado)/, set: o => { o.bigBf = true; }, t: 'Café da manhã reforçado'},
  {re: /frit/, set: () => {}, t: 'Sem frituras', s: 'Já é assim: tudo é cozido, assado ou grelhado.'},
  {re: /whey|albumina/, set: () => {}, t: 'Whey: use a opção acima', s: 'Marque "Toma whey protein?" acima e o cardápio desconta da meta do dia.'},
  {re: /suplement/, set: () => {}, t: 'Suplementos ficam a seu critério', s: 'Whey dá para marcar na opção acima.'},
  {re: /comida (caseira|simples|de casa|de verdade|brasileira)|trivial|arroz e feijao (todo dia|sempre)|(gosto|adoro) de arroz e feijao/, set: o => { o.style = 'trad'; }, t: 'Comida caseira: arroz, feijão e mistura'},
  {re: /variar|variedade|variado|enjoo|enjoei|nao gosto de repetir|diferente todo dia|nada repetido/, set: o => { o.style = 'var'; }, t: 'Mais variedade'},
  {re: /(sem|nao gosto de|odeio|detesto|evito|nao como) frutas?\b/, set: o => { o.noFruit = true; }, t: 'Sem frutas'},
  {re: /(sem|nao gosto de|odeio|detesto|evito|nao como) (legumes?|verduras? cozidas?|vegetais)/, set: o => { o.noCooked = true; }, t: 'Sem legumes cozidos', s: 'Fibras e vitaminas fazem falta: tente ao menos a salada crua.'},
  {re: /hala?l|kosher|casher|judaic|islam|muculman/, set: o => { o.ex.add('porco'); o.ex.add('mar'); }, t: 'Sem porco e sem frutos do mar', s: 'Outras regras religiosas, como separar carne e leite ou o abate, não são controladas aqui.'},
  {re: /cervej|alcool|bebida alcoolica|\bvinho|\bdrinks?\b|caipirinha/, set: () => {}, t: 'Bebida alcoólica fica fora do cardápio', s: 'Se beber, conte as calorias: o álcool tem 7 kcal por grama.'},
  {re: /emagrec|secar|perder (peso|gordura|barriga)|definir|definicao|ganhar (massa|peso|musculo)|hipertrofia|engordar|bulking|cutting|manter (o )?peso/, set: () => {}, t: 'Objetivo: vem do seu plano', s: 'Para mudar o objetivo, edite o plano de calorias.'},
  {re: /\bcomo (\d|tres|quatro|cinco|seis) vezes/, set: (o, m) => { o.meals = Math.max(3, Math.min(6, {tres: 3, quatro: 4, cinco: 5, seis: 6}[m[1]] || +m[1])); }, t: m => `${Math.max(3, Math.min(6, ({tres: 3, quatro: 4, cinco: 5, seis: 6})[m[1]] || +m[1]))} refeições por dia`},
  {re: /como de tudo|sem restric/, set: () => {}, t: 'Sem restrições'}
];
const NOT_IN_DB = [[/quinoa/, 'quinoa'], [/granola/, 'granola'], [/\bchia\b/, 'chia'], [/cottage/, 'queijo cottage'], [/pasta de amendoim|manteiga de amendoim/, 'pasta de amendoim'], [/peito de peru|blanquet/, 'peito de peru'], [/grao.?de.?bico/, 'grão-de-bico'], [/salsicha|linguica|bacon|salame/, 'embutidos'], [/pizza|hamburguer|lanche(s)? (de|da) rua|fast.?food/, 'fast-food'], [/refri|refrigerante/, 'refrigerante'], [/chocolate|sorvete|bolo|doces? de/, 'doces'], [/iogurte grego|kefir|skyr/, 'iogurte grego e kefir'], [/acai/, 'açaí'], [/whey|albumina|hipercalor/, 'suplementos'], [/tilapia/, 'tilápia'], [/frango desfiado/, 'frango desfiado (use peito de frango)'], [/batata frita|fritura/, 'frituras']];
/* pratos citados pelo nome ("adoro pão com ovo", "costumo comer cuscuz") */
const DISH_KW = [['paoovo', /pao com ovo/, 'pão com ovo'], ['misto', /misto( quente)?/, 'misto quente'], ['paoqj', /pao com (queijo|requeijao)/, 'pão com queijo'], ['tap', /tapioca/, 'tapioca'], ['cuscuz', /cuscuz/, 'cuscuz'], ['iog', /iogurte/, 'iogurte com fruta'], ['vit', /vitamina/, 'vitamina'], ['mingau', /mingau/, 'mingau'], ['panq', /panqueca/, 'panqueca de banana'], ['sandn', /sanduiche natural|lanche natural/, 'sanduíche natural'], ['batfr', /batata.?doce com frango/, 'batata-doce com frango'], ['ovostor', /ovos? mexidos?/, 'ovos mexidos'], ['pf', /arroz e feijao|prato feito/, 'arroz e feijão'], ['massa', /macarrao|macarronada|massa/, 'macarrão'], ['omel', /omelete/, 'omelete'], ['fcast', /fruta com castanha/, 'fruta com castanhas']];
const NEG_RE = /\b(nao|sem|odeio|detesto|evito|evitar|alergi\w*|intoleran\w*|nada de|nunca|tirar|tira|exceto|menos|nem|enjoei|enjoo)\b/;
let _kwIdx = null;
function kwIndex(){
  if (_kwIdx) return _kwIdx;
  const m = new Map();
  for (const [k, F] of Object.entries(FOODS)) for (const w of F.kw){ const n = deacc(w); if (!m.has(n)) m.set(n, {w, keys: []}); m.get(n).keys.push(k); }
  _kwIdx = [...m.entries()].map(([n, v]) => [n, v.keys, v.w]).sort((a, b) => b[0].length - a[0].length); return _kwIdx;
}
function parseMenuObs(text){
  const o = {likeDish: new Set(), noDish: new Set(), diet: null, ex: new Set(), no: new Set(), like: new Set(), meals: null, skipBf: false, train: null, prat: false, budget: false, lowcarb: false, hiprot: false, light: false, bigBf: false, noSalad: false, noFruit: false, noCooked: false, din: null, lunchOut: false, lightLunch: false, lowCarbNight: false, smallBf: false, bigNight: false, fastTrain: false, style: null, missing: [], health: [], log: [], unk: []};
  const raw = String(text || '').trim(); if (!raw) return o;
  const segs = raw.split(/[.;\n!?]+|,(?![^(]*\))|\b(?:mas|porem|porém)\b|\be(?=\s+(?:nao|não|sem|odeio|detesto|gosto|adoro|prefiro|amo|treino)\b)/i).map(s => s && s.trim()).filter(Boolean);
  const seen = new Set();
  const add = (t, s) => { if (seen.has(t)) return; seen.add(t); o.log.push({t, s}); };
  for (const seg of segs){
    let n = ' ' + deacc(seg).replace(/\s+/g, ' ') + ' '; const neg = NEG_RE.test(n); let hit = false;
    for (const R of OBS_RULES){
      const m = n.match(R.re); if (!m) continue;
      if (R.neg && !neg) continue;
      R.set(o, m); add(typeof R.t === 'function' ? R.t(m) : R.t, R.s); hit = true;
      n = n.replace(m[0], ' ');
    }
    // pratos citados
    for (const [id, re, nm] of DISH_KW){ if (!re.test(n)) continue; hit = true; if (neg){ o.noDish.add(id); add(`Sem ${nm}`); } else { o.likeDish.add(id); add(`Mais ${nm}`); } }
    // alimentos citados
    const found = [];
    for (const [w, keys, orig] of kwIndex()){
      const re = new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[^a-z]|$)`);
      if (re.test(n)){ found.push([orig, keys]); n = n.replace(re, '$1 '); }
    }
    if (found.length){
      hit = true;
      const isNeg = neg; const isLike = /\b(gosto|adoro|amo|prefiro|curto|quero|inclui\w*|coloca\w*|pode ter|mais)\b/.test(' ' + deacc(seg) + ' ');
      for (const [w, keys] of found){
        if (isNeg) keys.forEach(k => o.no.add(k)); else keys.forEach(k => o.like.add(k));
        add(isNeg ? `Sem ${w}` : `${isLike ? 'Mais' : 'Incluir'} ${w}`);
      }
    }
    if (!hit){ const miss = NOT_IN_DB.find(([re]) => re.test(n)); if (miss){ hit = true; o.missing.push(miss[1]); add(`Fora da lista: ${miss[1]}`, 'Os cardápios usam só alimentos da tabela TACO. Este não está nela, então não entra.'); } }
    if (!hit && seg.length > 2 && !/^(e|tambem|ok|obrigad\w*|so isso|nada|nenhuma?)$/.test(deacc(seg).trim())) o.unk.push(seg);
  }
  return o;
}

/* ---------- metas por refeição ---------- */
function mealKeys(n, skipBf){
  if (skipBf) return n <= 3 ? ['alm', 'lt', 'jan'] : ['alm', 'lt', 'jan', 'ceia'];
  return {3: ['cafe', 'alm', 'jan'], 4: ['cafe', 'alm', 'lt', 'jan'], 5: ['cafe', 'lm', 'alm', 'lt', 'jan'], 6: ['cafe', 'lm', 'alm', 'lt', 'jan', 'ceia']}[n] || ['cafe', 'alm', 'lt', 'jan'];
}
function trainSlots(keys, train, fast){
  const has = k => keys.includes(k);
  if (fast) return {pre: null, pos: keys[0]};
  if (train === 'manha') return {pre: has('cafe') ? 'cafe' : null, pos: has('lm') ? 'lm' : 'alm'};
  if (train === 'tarde') return {pre: 'alm', pos: has('lt') ? 'lt' : 'jan'};
  if (train === 'noite') return {pre: has('lt') ? 'lt' : 'alm', pos: 'jan'};
  return {pre: null, pos: null};
}
/* Horário de treino mais comum nos últimos treinos registrados (pela hora de início) */
function guessTrain(){
  const hs = done().filter(s => s.startedAt).slice(0, 12).map(s => new Date(s.startedAt).getHours()).sort((a, b) => a - b);
  if (hs.length < 3) return null; const h = hs[Math.floor(hs.length / 2)];
  return h < 11 ? 'manha' : h < 17 ? 'tarde' : 'noite';
}
function menuTargets(res, o){
  let p = res.p, c = res.c, f = res.f;
  if (o.hiprot && res.phi > p){ c = Math.max(0, c - (res.phi - p)); p = res.phi; }
  if (o.lowcarb){ const cut = c * .3; c -= cut; f += cut * 4 / 9; }
  return {p, c, f, k: p * 4 + c * 4 + f * 9};
}
function mealTargets(keys, T, ts, o){
  const w = keys.map(k => { const M = MEALS[k]; let kc = M.kc; if (k === 'jan' && o.light) kc *= .7; if (k === 'cafe' && o.bigBf) kc *= 1.3; if (k === 'cafe' && o.smallBf) kc *= .6; if (k === 'alm' && o.lightLunch) kc *= .75; if ((k === 'jan' || k === 'ceia') && o.bigNight) kc *= 1.25; const pre = ts.pre === k, pos = ts.pos === k;
    const cn = (k === 'jan' || k === 'ceia') && o.lowCarbNight ? .35 : 1;
    return {k, P: M.pw * (pos ? 1.1 : 1), C: kc * cn * (pre ? 1.3 : 1) * (pos ? 1.25 : 1), F: kc * (cn < 1 ? 1.3 : 1) * (pre ? .5 : 1) * (pos ? .8 : 1)}; });
  const sum = x => w.reduce((a, b) => a + b[x], 0); const sP = sum('P'), sC = sum('C'), sF = sum('F');
  return Object.fromEntries(w.map(x => { const p = T.p * x.P / sP, c = T.c * x.C / sC, f = T.f * x.F / sF; return [x.k, {p, c, f, k: p * 4 + c * 4 + f * 9}]; }));
}

/* ---------- porções: busca local sobre passos de medida caseira ---------- */
function solveMeal(items, t){
  const adj = items.filter(i => !i.x);
  const err = () => { const s = macOf(items); let e = 4 * ((s.p - t.p) / Math.max(6, t.p * .1)) ** 2 + ((s.c - t.c) / Math.max(10, t.c * .12)) ** 2 + (s.f > t.f ? 4 : 1.2) * ((s.f - t.f) / Math.max(4, t.f * .13)) ** 2 + 2 * ((s.k - t.k) / Math.max(40, t.k * .07)) ** 2;
    for (const i of adj) e += .06 * ((i.g - i.d) / i.d) ** 2; return e; };
  let cur = err();
  for (let it = 0; it < 500; it++){
    let best = null;
    for (const i of adj){ const q = FOODS[i.f].q; for (const m of [1, -1, 3, -3, 8, -8]){ const ng = qnt(i.f, i.g + m * q, i.hi, i.lo); if (ng === i.g) continue; const old = i.g; i.g = ng; const e = err(); i.g = old; if (e < cur - 1e-9 && (!best || e < best.e)) best = {i, g: ng, e}; } }
    if (!best) break; best.i.g = best.g; cur = best.e;
  }
  return items;
}

/* Ajuste fino do dia inteiro: as refeições ficam perto das suas metas, mas o que manda é o total do dia */
function solveDay(meals, T, MT){
  const adj = meals.flatMap(m => m.it.filter(i => !i.x).map(i => ({m, i})));
  const all = () => meals.flatMap(m => m.it);
  const err = () => { const s = macOf(all()); let e = 4 * ((s.p - T.p) / (T.p * .05)) ** 2 + ((s.c - T.c) / (T.c * .06)) ** 2 + (s.f > T.f ? 5 : 1.5) * ((s.f - T.f) / (T.f * .08)) ** 2 + 2 * ((s.k - T.k) / (T.k * .04)) ** 2;
    for (const m of meals){ const t = MT[m.k]; if (!t) continue; const q = macOf(m.it); e += .6 * ((q.k - t.k) / Math.max(60, t.k * .12)) ** 2 + 1.2 * ((q.p - t.p) / Math.max(8, t.p * .15)) ** 2; }
    for (const {i} of adj) e += .04 * ((i.g - i.d) / i.d) ** 2; return e; };
  let cur = err();
  for (let it = 0; it < 400; it++){
    let best = null;
    for (const {i} of adj){ const q = FOODS[i.f].q; for (const mv of [1, -1, 2, -2]){ const ng = qnt(i.f, i.g + mv * q, i.hi, i.lo); if (ng === i.g) continue; const old = i.g; i.g = ng; const e = err(); i.g = old; if (e < cur - 1e-9 && (!best || e < best.e)) best = {i, g: ng, e}; } }
    if (!best) break; best.i.g = best.g; cur = best.e;
  }
}
const slim = m => ({k: m.k, t: m.t, it: m.it.map(i => ({f: i.f, g: i.g, r: i.r, x: i.x, ...(i.nt ? {nt: i.nt} : {})}))});
function fatten(m, cx){ const main = MAIN.includes(m.k); return {...m, it: m.it.map(i => { const hi = capOf(i.f, i.r, main, cx.veg), lo = floorOf(i.f, i.r, main); return {...i, hi, lo, d: qnt(i.f, dflt(i.f, i.r, cx.goal), hi, lo)}; })}; }

/* ---------- escolha dos alimentos ---------- */
function menuCtx(cfg, o, res){
  const fp = cfg.fp || {}; (fp.like || []).forEach(k => FOODS[k] && o.like.add(k)); (fp.no || []).forEach(k => FOODS[k] && o.no.add(k)); const range = cfg.range || 'mid';
  const ex = new Set([...(DIET_EX[o.diet || cfg.diet] || []), ...o.ex]);
  const vg = ['veg', 'vegan'].includes(o.diet || cfg.diet);
  /* no vegetariano e no vegano, tofu, proteína de soja e lentilha são o básico: sem eles, a faixa "Básicos" deixava
     café, almoço e jantar sem nenhuma proteína possível (refeições vazias) */
  const basicExtra = vg ? VEG_BASIC : null;
  const ok = k => { const F = FOODS[k]; if (o.no.has(k)) return false; if (range === 'basic' && !MN_COMMON.has(k) && !o.like.has(k) && !(basicExtra && basicExtra.has(k))) return false; if (o.noFruit && F.r.includes('fruit')) return false; if (o.noCooked && F.r.includes('cooked')) return false; if (!vg && k === 'tofu' && !o.like.has(k)) return false; if (!vg && k === 'sojapo' && !o.like.has(k) && !ex.has('lac')) return false; if (F.tg.some(t => ex.has(t))) return false; if (ex.has('glu') && k === 'aveia') return false; if (ex.has('cafe') && k === 'cafe') return false; return true; };
  const diet = o.diet || cfg.diet; const goal = (ST.prefs.plan || {}).goal || 'maint';
  /* papéis com preferência marcada: nesses, o que a pessoa escolheu tem prioridade sobre o resto (v4.44) */
  const likeR = new Set(); o.like.forEach(k => FOODS[k] && ok(k) && FOODS[k].r.forEach(r => likeR.add(r)));
  const noNm = new Set(cfg.noNm || []); /* v4.45: pratos recusados pelo nome exato (o modelo "arroz, feijão e..." cobre muitos pratos) */
  return {cfg, o, res, ex, ok, diet, goal, range, likeR, noNm, style: o.prat ? 'prat' : o.style || cfg.style, din: o.din || cfg.din || 'prato', veg: diet === 'veg' || diet === 'vegan'};
}
/* v4.44: preferência pesa de verdade. O preferido vale 10 vezes mais e, no papel em que há preferência
   (proteína do almoço, carboidrato do lanche...), o que não foi marcado vale metade. A repetição também pesa
   menos para o preferido: ele pode voltar em vários dias, que é o que a pessoa pediu ao marcar. */
const LIKE_W = 10, LIKE_OTHERS = .3;
function weightOf(k, r, cx, used, mealUsed, dayU){
  const F = FOODS[k]; let w = 1; const liked = cx.o.like.has(k);
  if (liked) w *= LIKE_W; else if (cx.likeR && cx.likeR.has(r)) w *= LIKE_OTHERS;
  if (cx.goal === 'cut'){ if (F.tg.includes('magro')) w *= 1.8; if (r === 'prot' && F.p > 15 && F.f / F.p > .35) w *= .45; /* carnes gordas deixam pouco espaço para proteína no déficit */ if (F.tg.includes('denso')) w *= .6; if (r === 'fruit' && F.k < 50) w *= 1.5; }
  if (cx.goal === 'gain'){ if (F.tg.includes('denso')) w *= 1.8; if (F.tg.includes('magro')) w *= .8; }
  if (cx.style === 'prat' && F.tg.includes('pratico')) w *= 2;
  if (cx.o.budget){ if (F.tg.includes('barato')) w *= 2.4; else if (['salmao', 'camarao', 'nozes', 'amendoa', 'castpara', 'kiwi', 'morango', 'contra', 'maminha'].includes(k)) w *= .3; }
  if (cx.style === 'var') w *= 1;
  if (cx.range === 'wide' && !MN_COMMON.has(k)) w *= 1.9;
  if (cx.range === 'mid' && !MN_COMMON.has(k) && !cx.o.like.has(k)) w *= .7;
  if (k === 'arroz' && cx.style === 'trad') w *= 1.6;
  if ((k === 'tofu' || k === 'sojapo') && !cx.veg && !cx.o.like.has(k)) w *= .12;
  if (k === 'clara' && cx.goal !== 'cut') w *= .4;
  const u = used[k] || 0; w *= Math.pow(liked ? .85 : ['salad', 'cooked', 'drink', 'fat'].includes(r) ? .6 : ['base', 'leg'].includes(r) && cx.style === 'trad' ? .8 : .4, u);
  if (famKeys(k).some(x => mealUsed.has(x))) w *= .01;
  if (FOODS[k].fam && !liked) w *= .4; /* v4.45: sem preferência marcada, o preparo clássico aparece mais que a variação */
  const du = dayU ? famKeys(k).reduce((s, x) => s + (dayU.get(x) || 0), 0) : 0;
  if (du && (r === 'prot' || r === 'bprot' || r === 'fruit')) w *= Math.pow(liked ? (r === 'fruit' ? .5 : .12) : r === 'fruit' ? .2 : .06, du) * (liked && du > 1 && r !== 'fruit' ? .05 : 1); /* preferido: até duas vezes no dia; a terceira, só se não houver outro jeito */
  if (du && r === 'bcarb') w *= Math.pow(liked ? .3 : .5, du); /* o mesmo pão ou a mesma tapioca duas vezes no dia, só às vezes */
  return w;
}
function pickW(cands, R){ const tot = cands.reduce((a, b) => a + b[1], 0); if (!tot) return null; let x = R() * tot; for (const [k, w] of cands){ x -= w; if (x <= 0) return k; } return cands[cands.length - 1][0]; }
/* quanto um prato consegue entregar no máximo (kcal), com as porções no limite: evita sugerir um lanche pequeno para uma meta grande */
function tplCap(t, mk, cx){
  let k = 0;
  for (const sl of t.s){
    if (sl.only && !sl.only.includes(mk)) continue; if (sl.vegOnly && !cx.veg) continue; if (sl.cut && cx.goal !== 'cut') continue;
    const pool = slotPool(sl, cx); if (!pool.length) continue;
    const best = Math.max(...pool.map(f => FOODS[f].k * (sl.r === 'drink' || sl.fix ? qnt(f, sl.dg || dflt(f, sl.r, cx.goal), 9999, 0) : capOf(f, sl.r, !!t.main, cx.veg, !!t.dn)) / 100));
    k += best * (sl.n || 1);
  }
  return k;
}
function tplFor(mk, cx, R, used, ts, avoid, tk, dayU){
  let L = TPL.filter(t => t.at.includes(mk));
  if (mk === 'jan'){ if (cx.din === 'lanche') L = L.filter(t => t.dn); else if (cx.din !== 'misto') L = L.filter(t => !t.dn); }
  if (MAIN.includes(mk) && !(mk === 'jan' && cx.din === 'lanche')){
    if (cx.style === 'trad') L = L.filter(t => t.dn || t.id === 'pf' || (mk === 'jan' && (t.id === 'leve' || t.id === 'tuber')));
    if (cx.style === 'prat') L = L.filter(t => t.dn || t.id === 'pf' || t.id === 'massa');
    if (cx.ex.has('glu')) L = L.filter(t => t.id !== 'massa');
  } else {
  }
  L = L.filter(t => tplOk(t, mk, cx) && !cx.o.noDish.has(t.id) && !((t.id === 'vit' || t.id === 'mingau') && !cx.veg && !cx.ok('leitepo') && !cx.o.likeDish.has(t.id))); // sem leite em pó, o extrato de soja deixa a vitamina com pouca proteína e muita gordura
  const ws = L.map(t => { let w = 1;
    if (MAIN.includes(mk)){ if (cx.style === 'trad') w = t.id === 'pf' ? (mk === 'alm' ? 1 : 3) : 1; if (cx.style === 'var') w = t.id === 'pf' ? 1.6 : 1; if (mk === 'jan' && (cx.o.light || cx.goal === 'cut') && t.id === 'leve') w *= 2.5; if (t.dn) w = cx.din === 'misto' ? 2.2 : 1; if (t.id === 'sand' && cx.din === 'lanche') w *= 1.5; }
    else { if (mk === 'cafe' && ['paoovo', 'paoqj', 'tap', 'cuscuz'].includes(t.id)) w = 1.8; if (mk === 'ceia' && ['iog', 'ricota', 'mingau'].includes(t.id)) w = 1.6; if (ts.pre === mk) w *= t.pre ? 2 : .35; if (cx.style === 'prat' && ['cuscuz', 'tap', 'panq', 'mingau'].includes(t.id)) w *= .5; }
    if (cx.o.likeDish.has(t.id)) w *= 6;
    /* v4.44: prato que leva um alimento preferido numa vaga própria (tapioca na tapioca, cuscuz no cuscuz) ganha chance;
       vagas abertas (qualquer proteína) não contam, porque o preferido entra nelas pelo peso do alimento */
    const [lk, miss] = likedSlots(t, mk, cx, dayU); if (lk) w *= Math.min(24, Math.pow(6, lk)); if (miss) w *= Math.pow(.5, miss);
    if (tk){ const cap = tplCap(t, mk, cx); if (cap < tk) w *= Math.pow(Math.max(.05, cap / tk), 4); }
    const nU = used['tpl:' + t.id] || 0, fav = cx.o.likeDish.has(t.id);
    w *= Math.pow(fav || lk ? .8 : .5, nU);
    if (nU >= (fav ? 3 : 2)) w *= .01; /* v4.45: o mesmo prato em no máximo 2 dos cardápios (3 se a pessoa pediu para repetir); só passa disso sem outra opção */
    if (avoid && t.id === avoid) w *= .05; return [t, w]; });
  return pickW(ws, R);
}
/* vagas restritas do prato com algum alimento preferido (lk) e vagas restritas de um papel com preferência,
   mas sem nenhum preferido entre as opções (miss) */
function likedSlots(t, mk, cx, dayU){ let lk = 0, miss = 0; if (!cx.o.like.size) return [0, 0];
  for (const sl of t.s){ if (!sl.from || sl.opt || sl.fix || (sl.only && !sl.only.includes(mk))) continue;
    const L = sl.from.filter(k => cx.o.like.has(k) && cx.ok(k));
    if (L.some(k => !dayU || !dayU.get(k))) lk++; /* preferido ainda não usado hoje */
    else if (!L.length && cx.likeR.has(sl.r)) miss++; } /* preferidos já usados hoje: vaga neutra */
  return [lk, miss]; }
function slotPool(sl, cx){ return (sl.from || Object.keys(FOODS).filter(k => FOODS[k].r.includes(sl.r))).filter(k => FOODS[k] && cx.ok(k)); }
function tplOk(t, mk, cx){ return t.s.every(sl => sl.opt || (sl.only && !sl.only.includes(mk)) || (sl.vegOnly && !cx.veg) || (sl.r === 'salad' && cx.o.noSalad) || (sl.r === 'cooked' && cx.o.noCooked) || slotPool(sl, cx).length); }
/* v4.29: reforço de proteína só onde faz sentido no prato (um ovo no prato feito, tofu no vegetariano). Nos lanches, nada de item avulso:
   a proteína do próprio lanche aumenta, e o que faltar o dia compensa nas outras refeições. */
const BOOST = {main: ['ovo', 'tofu']};
function buildMeal(mk, cx, R, used, ts, tgt, avoid, dayU = new Map()){
  if (!cx.noNm || !cx.noNm.size) return buildMeal0(mk, cx, R, used, ts, tgt, avoid, dayU);
  const u0 = {...used}, d0 = new Map(dayU); let m;
  for (let t = 0; t < 5; t++){
    if (t){ for (const k in used) delete used[k]; Object.assign(used, u0); dayU.clear(); d0.forEach((v, k) => dayU.set(k, v)); }
    m = buildMeal0(mk, cx, R, used, ts, tgt, avoid, dayU); if (!cx.noNm.has(dishName(m))) break;
  }
  return m;
}
function buildMeal0(mk, cx, R, used, ts, tgt, avoid, dayU){
  const wh = (cx.wm || []).includes(mk); if (wh){ const W = macOf([{f: 'whey', g: 30}]); tgt = {p: Math.max(0, tgt.p - W.p), c: Math.max(0, tgt.c - W.c), f: tgt.f, k: Math.max(0, tgt.k - W.k)}; }
  const done = m => { if (wh) m.it.push({f: 'whey', g: 30, d: 30, r: 'supl', x: 1, hi: 30, lo: 30, nt: 'com água ou no leite'}); return m; };
  const tpl = tplFor(mk, cx, R, used, ts, avoid, tgt.k, dayU); if (!tpl) return done({k: mk, t: null, it: []});
  used['tpl:' + tpl.id] = (used['tpl:' + tpl.id] || 0) + 1;
  const items = []; const mu = new Set(); const pre = ts.pre === mk;
  for (const sl of tpl.s){
    if (sl.only && !sl.only.includes(mk)) continue;
    if (sl.vegOnly && !cx.veg) continue;
    if (sl.cut && cx.goal !== 'cut') continue; /* no déficit, claras completam a proteína sem somar gordura */
    if (sl.r === 'fat' && pre && !MAIN.includes(mk)) continue;
    if (sl.r === 'salad' && cx.o.noSalad) continue;
    if (sl.r === 'cooked' && cx.o.noCooked) continue;
    const n = sl.n || 1;
    for (let j = 0; j < n; j++){
      let pool = slotPool(sl, cx);
      if (!pool.length) continue;
      if (pre && sl.r !== 'drink') { const pp = pool.filter(k => !FOODS[k].tg.includes('cast')); if (pp.length) pool = pp; }
      const k = pickW(pool.map(k => [k, weightOf(k, sl.r, cx, used, mu, dayU)]), R); if (!k || famKeys(k).some(x => mu.has(x))) continue;
      mu.add(k); used[k] = (used[k] || 0) + 1; dayU.set(k, (dayU.get(k) || 0) + 1);
      const fix = (!!sl.fix && !(cx.goal === 'gain' && (sl.r === 'fruit' || k === 'azeite'))) || sl.r === 'drink'; /* no ganho, a fruta e o azeite também podem crescer */
      let hi = capOf(k, sl.r, !!tpl.main, cx.veg, !!tpl.dn), lo = floorOf(k, sl.r, !!tpl.main);
      if (wh){ if (sl.r === 'prot' || sl.r === 'bprot') lo = Math.min(lo, isEgg(k) ? FOODS[k].m[0] : FOODS[k].lo); if (sl.r === 'base' || sl.r === 'bcarb') hi = Math.round(hi * 1.3); } // com whey, a comida da refeição pode ter menos proteína e mais carboidrato
      const d = qnt(k, sl.dg || dflt(k, sl.r, cx.goal), hi, lo);
      items.push({f: k, g: d, d, r: sl.r, x: fix ? 1 : 0, hi, lo, ...(sl.nt && !FOODS[k].prep ? {nt: sl.nt} : {})});
    }
  }
  solveMeal(items, tgt);
  // proteína curta no prato principal: um ovo (ou tofu no vegetariano), como num prato feito com ovo
  if (tpl.main && tpl.id !== 'massa' && macOf(items).p < tgt.p * .82){
    const k = BOOST.main.find(k => FOODS[k] && cx.ok(k) && !famKeys(k).some(x => mu.has(x)) && (k !== 'tofu' || cx.veg) && famKeys(k).reduce((s, x) => s + (dayU.get(x) || 0), 0) < 2);
    if (k){ const r = 'prot'; const hi = Math.min(capOf(k, r, true, cx.veg), k === 'ovo' ? 90 : 150); mu.add(k); used[k] = (used[k] || 0) + 1; dayU.set(k, (dayU.get(k) || 0) + 1); const d = qnt(k, k === 'ovo' ? 45 : 100, hi); items.push({f: k, g: d, d, r, x: 0, hi, nt: ''}); solveMeal(items, tgt); }
  }
  return done({k: mk, t: tpl.id, it: items});
}
const MN_DAYS = 5;
function genMenu(cfg, res, seed, nDays = MN_DAYS, used0 = null){
  const o = parseMenuObs(cfg.obs); const cx = menuCtx(cfg, o, res); ensureWhey(cfg.whey);
  const keys = mealKeys(o.meals || cfg.n, o.skipBf); const ts = trainSlots(keys, o.train || cfg.train, o.fastTrain); cx.wm = wheyMeals(keys, ts, cfg.whey);
  const T = menuTargets(res, o); const MT = mealTargets(keys, T, ts, o); MN_SCALE = Math.min(1.7, Math.max(1, T.k / 2000)); MN_GAIN = cx.goal === 'gain';
  const R = rng(seed); const used = used0 ? {...used0} : {}; const days = []; /* used0: o que os outros cardápios já usam (refazer um só) */
  /* um dia de cardápio; como os sorteios às vezes juntam alimentos de pouca proteína (o tofu preferido de quem come
     de tudo, por exemplo), o dia é sorteado até 4 vezes e fica o que chega mais perto das metas (v4.44; v4.45: 4 tentativas e tolerância de 5% nas calorias) */
  const makeDay = () => {
    const meals = []; let lunchProt = null; const dayU = new Map();
    for (const mk of keys){
      let m = buildMeal(mk, cx, R, used, ts, MT[mk], null, dayU);
      if (mk === 'jan' && cx.style === 'prat' && lunchProt && !isEgg(lunchProt) && m.t && TPL.find(t => t.id === m.t).main){ // marmita: mesma proteína do almoço
        const p = m.it.find(i => i.r === 'prot'); if (p && p.f !== lunchProt && cx.ok(lunchProt) && !m.it.some(i => i.f === lunchProt)){ p.f = lunchProt; m = fatten(m, cx); solveMeal(m.it, MT[mk]); }
      }
      if (mk === 'alm'){ const p = m.it.find(i => i.r === 'prot'); lunchProt = p && m.t !== 'massa' ? p.f : null; } // molho do macarrão não vira a proteína da marmita
      meals.push(m);
    }
    solveDay(meals, T, MT); return meals;
  };
  const reset = src => { for (const k in used) delete used[k]; Object.assign(used, src); };
  for (let d = 0; d < nDays; d++){
    const u0 = {...used}; let best = null;
    for (let a = 0; a < 4 && !(best && best.ok); a++){
      reset(u0); const meals = makeDay(); const s = macOf(meals.flatMap(m => m.it));
      const pGap = Math.max(0, T.p - s.p) / T.p, kErr = Math.abs(s.k - T.k) / T.k;
      const sc = pGap + kErr / 2; if (!best || sc < best.sc) best = {meals, sc, ok: pGap < .08 && kErr < .05, used: {...used}};
    }
    reset(best.used); days.push({meals: best.meals.map(slim)});
  }
  return {days, keys, ts, T: {p: Math.round(T.p), c: Math.round(T.c), f: Math.round(T.f), k: Math.round(T.k)}};
}

/* ---------- estado ---------- */
const menuState = () => ST.prefs.menu || null;
function planRes(){ const pl = ST.prefs.plan; if (!pl) return null; const r = planCalc(planInput(pl)); return r.ok ? r : null; }
function makeMenu(keepSeed){
  const M = ST.prefs.menu; const res = planRes(); if (!M || !res) return false;
  if (!keepSeed) M.seed = Math.floor(Math.random() * 2 ** 31);
  const g = genMenu(M, res, M.seed); M.days = g.days; M.keys = g.keys; M.ts = g.ts; M.T = g.T; M.made = today(); delete M.day; if (!keepSeed) UI.mnDay = null; /* v4.45: o cardápio aberto é estado da tela (UI.mnDay), não vai para a conta */
  mnApplyRep(M);
  const o = parseMenuObs(M.obs); if (o.meals) M.n = o.meals; if (o.diet) M.diet = o.diet; if (o.train) M.train = o.train; if (o.din) M.din = o.din; if (o.style) M.style = o.style;
  saveState(); return true;
}
/* Re-ajusta só as porções, mantendo os alimentos (quando o plano muda) */
function resolveMenu(){
  const M = ST.prefs.menu; const res = planRes(); if (!M || !M.days || !res) return;
  const o = parseMenuObs(M.obs); const T = menuTargets(res, o); const MT = mealTargets(M.keys, T, M.ts || {}, o); const goal = (ST.prefs.plan || {}).goal; MN_SCALE = Math.min(1.7, Math.max(1, T.k / 2000)); MN_GAIN = goal === 'gain';
  const cx = menuCtx(M, o, res); ensureWhey(M.whey); cx.wm = wheyMeals(M.keys, M.ts || {}, M.whey);
  M.days.forEach(d => { const ms = d.meals.map(m => fatten(m, cx)); ms.forEach(m => { m.it.forEach(i => { if (!i.x) i.g = i.d; }); solveMeal(m.it, MT[m.k]); }); solveDay(ms, T, MT); d.meals = ms.map(slim); });
  M.T = {p: Math.round(T.p), c: Math.round(T.c), f: Math.round(T.f), k: Math.round(T.k)}; saveState();
}

/* ---------- apresentação ---------- */
const frTxt = u => u % 1 ? `${u >= 1 ? Math.floor(u) : ''}½` : String(u);
function amountTxt(f, g){
  const F = FOODS[f];
  if (f === 'whey'){ const d = Math.max(1, Math.round(g / 30)); return {q: `${d} ${d > 1 ? 'doses' : 'dose'}`, sub: `${Math.round(F.p * g / 100)} g de proteína`}; } const gR = g < 20 ? Math.round(g) : Math.round(g / 5) * 5;
  if (f === 'cafe') return {q: `${frTxt(Math.max(.5, Math.round(g / F.m[0] * 2) / 2))} ${g > F.m[0] ? F.m[2] : F.m[1]}`, sub: MN_NOTE[f]};
  if (!F.m) return {q: `${fmtInt(gR)} g`, sub: MN_NOTE[f] || ''};
  /* v4.28: colheres pequenas e unidades pequenas sempre inteiras; colher de servir, xícara, concha, prato, fatia e unidades grandes aceitam meio.
     v4.45: a medida e os gramas aparecem sempre juntos (saiu o seletor Medidas/Gramas). Mais de 8 medidas fica difícil
     de ler ("15 colheres de sopa"); aí vale o peso em gramas. */
  const [ug, s, p] = F.m; const whole = ug < 6 || /^colher de (sopa|chá)/.test(s) || ['ovo', 'tapioca', 'torrada', 'castanha', 'noz', 'amêndoa', 'coxa', 'uva', 'sardinha', 'pão de queijo'].includes(s); let u = g / ug; u = whole ? Math.max(1, Math.round(u)) : Math.max(.5, Math.round(u * 2) / 2);
  if (u > 8 && ug >= 6) return {q: `${fmtInt(gR)} g`, sub: MN_NOTE[f] || ''};
  const approx = Math.abs(u * ug - g) / g > .12;
  const num = frTxt(u);
  return {q: `${approx ? '≈ ' : ''}${num} ${u > 1 ? p : s}`, sub: `${fmtInt(gR)} g${MN_NOTE[f] ? ' · ' + MN_NOTE[f] : ''}`};
}
function dayMac(day){ return macOf(day.meals.flatMap(m => m.it)); }
function menuOptInCard(res){
  if (!res) return `<section class="mn-optin"><div class="eyebrow">Cardápios sugeridos</div><h3>Ideias de refeição para as suas metas</h3><p>Primeiro calcule suas calorias e proteína no assistente acima. Os cardápios são montados em cima desses números.</p><button class="btn primary sm" data-act="plan-open">Calcular minhas metas</button></section>`;
  return `<section class="mn-optin"><div class="eyebrow">Cardápios sugeridos · opcional</div><h3>Quer ideias de cardápio para ${fmtK(res.kcal)} kcal?</h3><p>O app monta cinco dias completos, com todas as refeições, porções em gramas ou medidas caseiras e trocas equivalentes. Você escolhe o estilo e conta o que gosta e o que evita.</p>
    <div class="mn-ex" aria-hidden="true"><span>Café da manhã</span><span>Almoço</span><span>Lanche</span><span>Jantar</span></div>
    <button class="btn primary" data-act="mn-setup">Montar meus cardápios</button></section>`;
}
/* ---------- v4.45: cartão de entrada e cardápio em tela própria ----------
   Na aba Nutrição fica só o essencial: um prato desenhado com as cores de proteína, carboidrato e gordura (na proporção
   das calorias da meta, as mesmas cores do cartão de cima), o nome e um botão. Tocar abre o cardápio de hoje numa tela
   própria, onde as setas, os pontos e o deslizar passam pelos 5. Os cardápios giram sozinhos: o de hoje é o dia do ciclo
   contado a partir da data em que foram montados. Fechada, cada refeição mostra só o nome do prato e as calorias. */
const I_REP = svg('M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3');
const I_REDO = svg('M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6');
const ucf = x => x ? x.charAt(0).toUpperCase() + x.slice(1) : '';
const lcf = x => x ? x.charAt(0).toLowerCase() + x.slice(1) : '';
function mnTodayIdx(M){ const n = M.days.length; const a = new Date((M.made || today()) + 'T12:00:00'), b = new Date(today() + 'T12:00:00'); const d = Math.round((b - a) / 864e5) || 0; return ((d % n) + n) % n; }
function mnDi(M){ const d = UI.mnDay; return d == null || d >= M.days.length ? mnTodayIdx(M) : d; }
function mnPlate(T){
  const k = [T.p * 4, T.c * 4, T.f * 9]; const tot = k.reduce((a, b) => a + b, 0) || 1; const C = 2 * Math.PI * 29; let off = 0;
  const seg = k.map((v, i) => { const len = Math.max(0, v / tot * C - 2); const h = `<circle cx="44" cy="44" r="29" fill="none" stroke="var(${['--c1', '--c2', '--c0'][i]})" stroke-width="12" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 44 44)"/>`; off += v / tot * C; return h; }).join('');
  return `<svg class="cd-plate" viewBox="0 0 88 88" aria-hidden="true"><circle class="cd-rim" cx="44" cy="44" r="40"/><circle class="cd-trk" cx="44" cy="44" r="29" fill="none" stroke-width="12"/>${seg}<circle class="cd-in" cx="44" cy="44" r="18"/><path class="cd-cut" d="M40 36v7a2 2 0 0 0 2 2v7M44 36v7a2 2 0 0 1-2 2M42 36v5M48 52V36c-1.6 1.2-2.4 3.2-2.4 5.6V44H48"/></svg>`;
}
/* o plano mudou depois que os cardápios foram montados: oferece reajustar as porções */
function mnUpd(M, res, o){ const T = menuTargets(res, o); const changed = Math.abs(T.k - (M.T ? M.T.k : 0)) > 40 || Math.abs(T.p - (M.T ? M.T.p : 0)) > 5;
  return changed ? `<button class="mn-upd" data-act="mn-resolve">${I.info}<span><b>Seu plano mudou.</b> Ajustar as porções para ${fmtK(T.k)} kcal</span>${I.chev}</button>` : ''; }
function menuView(){
  const M = menuState(); const res = planRes(); if (M) ensureWhey(M.whey);
  if (!M || !M.on || !M.days || !res) return menuOptInCard(res);
  const o = parseMenuObs(M.obs);
  /* v4.52: o cartão mostra as refeições do dia e o que dá para fazer ao abrir */
  /* v4.52: conta e nomes vêm das refeições do cardápio de hoje, as mesmas que a pessoa vê ao abrir */
  const dm = ((M.days[mnTodayIdx(M)] || M.days[0] || {}).meals || []).filter(m => m && MEALS[m.k]); const nM = dm.length || M.keys.length;
  const meals = (dm.length ? dm.map(m => m.k) : M.keys.filter(k => MEALS[k])).map(k => `<i>${esc(MEALS[k].sh)}</i>`).join('');
  const feats = [`${M.days.length} opções para variar`, 'Trocas de ingredientes', 'Porções em medida caseira'];
  return `<section class="cd-entry-w"><button class="cd-entry" data-act="cd-open"><span class="cd-entry-r">${mnPlate(M.T)}<span class="cd-entry-t"><b>Cardápio de hoje</b><span>${nM} refeições na medida da sua meta</span></span></span>
    <span class="cd-entry-m" aria-label="Refeições de hoje">${meals}</span>
    <span class="cd-entry-f">${feats.map(f => `<span>${I.check}${f}</span>`).join('')}</span>
    <span class="btn primary block">Ver cardápio</span></button>${mnUpd(M, res, o)}</section>`;
}
PAGES.cardapio = {title: () => 'Cardápios', view: () => vCardapio()};
function vCardapio(){
  const M = menuState(); const res = planRes();
  if (!M || !M.on || !M.days || !res) return `<div class="empty" style="margin-top:24px"><b>Os cardápios não estão ativos.</b><p>Monte seus cardápios na aba Nutrição.</p></div>`;
  ensureWhey(M.whey); const o = parseMenuObs(M.obs); const di = mnDi(M); const ti = mnTodayIdx(M); const day = M.days[di]; const ts = M.ts || {}; const T = M.T;
  const s = dayMac(day); const diff = s.k - T.k; const ok = Math.abs(diff) <= T.k * .05;
  const chip = `<span class="cd-chip${ok ? ' ok' : ''}">${ok ? 'Na meta' : diff < 0 ? `Faltam ${fmtK(-diff)} kcal` : `${fmtK(diff)} kcal acima`}</span>`;
  const pct = (v, t) => Math.max(0, Math.min(100, v / (t || 1) * 100)).toFixed(0);
  const mac = [['Proteína', s.p, T.p, 'var(--c1)'], ['Carboidrato', s.c, T.c, 'var(--c2)'], ['Gordura', s.f, T.f, 'var(--c0)']].map(([l, v, t, c]) => `<div style="--mc:${c}" aria-label="${l}: ${Math.round(v)} de ${t} gramas"><span>${l}</span><b>${Math.round(v)} g</b><i><u style="width:${pct(v, t)}%"></u></i></div>`).join('');
  const shortP = s.p < T.p * .9;
  let h = `<div class="cd-page">${mnUpd(M, res, o)}
    <div class="cd-nav"><button class="cd-arr" data-act="cd-go" data-v="prev" aria-label="Cardápio anterior">${I.back}</button>
      <div class="cd-ttl"><b>Cardápio ${di + 1}${di === ti ? '<span class="cd-hoje">Hoje</span>' : ''}</b><div class="cd-dots" role="tablist" aria-label="Cardápios">${M.days.map((_, j) => `<button role="tab" data-act="cd-go" data-v="${j}" aria-selected="${j === di}" aria-label="Cardápio ${j + 1}${j === ti ? ', o de hoje' : ''}"><i></i></button>`).join('')}</div></div>
      <button class="cd-arr" data-act="cd-go" data-v="next" aria-label="Próximo cardápio">${svg('M9 5l7 7-7 7')}</button></div>
    <section class="cd-sum"><div class="cd-sum-h"><div class="cd-k"><b class="mono">${fmtK(s.k)}</b><span>de ${fmtK(T.k)} kcal</span></div>${chip}</div><div class="cd-mac">${mac}</div></section>
    ${shortP ? `<p class="mn-warn">${o.diet === 'vegan' || M.diet === 'vegan' ? 'Com alimentos veganos da tabela, a proteína ficou abaixo da meta. Mais leguminosas e tofu ajudam; uma proteína vegetal em pó pode completar. Vale conversar com um nutricionista.' : 'A proteína ficou abaixo da meta com estas restrições. Mais uma refeição por dia ajuda a distribuir.'}</p>` : ''}
    <div class="cd-meals">`;
  day.meals.forEach((m, mi) => {
    const open = UI.mnMeal === mi; const ms = macOf(m.it); const tag = ts.pre === m.k ? 'pré-treino' : ts.pos === m.k ? 'pós-treino' : '';
    const lbl = [MEALS[m.k].t, tag, m.k === 'alm' && o.lunchOut ? 'fora de casa' : ''].filter(Boolean).join(' · ');
    h += `<article class="cd-meal${open ? ' open' : ''}"><button class="cd-mh" data-act="cd-meal" data-m="${mi}" aria-expanded="${open}"><span class="cd-ml"><small>${esc(lbl)}</small><b>${esc(dishName(m) || MEALS[m.k].t)}</b></span><span class="cd-mk mono">${fmtK(ms.k)} kcal</span>${I.down}</button>`;
    if (open){
      h += `<ul class="cd-it">${m.it.map((it, ii) => { const a = amountTxt(it.f, it.g); const sub = [a.q, a.sub, it.nt].filter(Boolean).join(' · '); const wh = it.f === 'whey';
        return `<li><span class="grow"><b>${esc(FOODS[it.f].n)}</b><small>${esc(sub)}</small></span><button class="cd-sw" data-act="${wh ? 'mn-setup' : 'mn-swap'}" data-m="${mi}" data-i="${ii}" aria-label="${wh ? 'Ajustar o whey' : 'Trocar ' + esc(FOODS[it.f].n.toLowerCase())}">${wh ? I.edit : I.swap}</button></li>`; }).join('')}</ul>
        <button class="cd-dish" data-act="mn-swap" data-m="${mi}" data-mode="prato">${I.swap}Trocar o prato</button>`;
    }
    h += `</article>`;
  });
  h += `</div>
    <div class="cd-acts"><button class="btn ghost sm" data-act="mn-redo1">${I_REDO}Refazer este cardápio</button><button class="btn ghost sm" data-act="mn-setup">${I.edit}Ajustar</button></div>
    <p class="mn-disc">Sugestões para inspirar, não uma dieta prescrita. Para um plano preciso e seguro para você, procure um nutricionista.</p>
    <p class="mn-src">Composição: TACO 4ª ed. (NEPA/UNICAMP). Medidas caseiras: POF 2008-2009 (IBGE).</p></div>`;
  return h;
}
A['cd-open'] = () => { const M = menuState(); if (!M || !M.days) return; UI.mnDay = mnTodayIdx(M); UI.mnMeal = -1; push({type: 'cardapio'}); };
A['cd-go'] = el => { const M = menuState(); if (!M || !M.days) return; const n = M.days.length; const v = el.dataset.v; const d = mnDi(M);
  const nx = v === 'prev' ? (d + n - 1) % n : v === 'next' ? (d + 1) % n : Math.max(0, Math.min(n - 1, +v)); if (nx === d) return;
  UI.mnDay = nx; UI.mnMeal = -1; render(); Platform.haptic('light'); };
A['cd-meal'] = el => { const i = +el.dataset.m; UI.mnMeal = UI.mnMeal === i ? -1 : i; render(); };
/* deslizar para o lado também passa de cardápio (fora da folha de troca e de áreas que rolam na horizontal) */
(() => { let x0 = null, y0 = 0;
  document.addEventListener('touchstart', e => { const p = typeof curPage === 'function' ? curPage() : null; const t = e.touches[0];
    x0 = p && p.type === 'cardapio' && t && e.target.closest && e.target.closest('.cd-page') && !e.target.closest('#sheet') ? t.clientX : null; y0 = t ? t.clientY : 0; }, {passive: true});
  document.addEventListener('touchend', e => { if (x0 == null) return; const t = e.changedTouches[0]; const dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 45) A['cd-go']({dataset: {v: dx < 0 ? 'next' : 'prev'}}); }, {passive: true});
})();

/* ---------- dicas com base científica ---------- */
function nutriTips(){
  const pl = ST.prefs.plan; const res = planRes(); const lw = lastWeight(); const kg = lw ? lw.kg : null; const goal = pl ? pl.goal : null; const o = parseMenuObs((ST.prefs.menu || {}).obs);
  const T = []; const n1 = v => fmtN(Math.round(v));
  T.push({ic: 'p', t: 'Proteína do dia', b: `Cerca de 1,6 g por kg por dia capta quase todo o ganho de massa com o treino; ir até 2,2 g/kg não atrapalha.${res ? ` Sua meta: ${res.p} g.` : kg ? ` Para você: ${n1(kg * 1.6)} a ${n1(kg * 2.2)} g.` : ''}`, r: 'Morton et al., Br J Sports Med, 2018'});
  T.push({ic: 'd', t: 'Divida a proteína', b: `Para hipertrofia, cerca de 0,4 g/kg por refeição em pelo menos 4 refeições.${kg ? ` Para você: uns ${n1(kg * 0.4)} g em cada.` : ''}`, r: 'Schoenfeld & Aragon, J Int Soc Sports Nutr, 2018'});
  if (goal === 'cut') T.push({ic: 'w', t: 'Ritmo de perda', b: 'Perder de 0,5% a 1% do peso por semana ajuda a preservar músculo. Mais rápido que isso, a perda de massa magra tende a aumentar.', r: 'Helms et al., J Int Soc Sports Nutr, 2014'});
  if (goal === 'gain') T.push({ic: 'w', t: 'Ritmo de ganho', b: 'Ganhar de 0,25% a 0,5% do peso por semana costuma bastar. Superávit maior soma mais gordura do que músculo.', r: 'Iraki et al., Sports, 2019'});
  T.push({ic: 'f', t: 'Fibras, frutas e vegetais', b: 'Pelo menos 25 g de fibras por dia, vindas da comida, e 400 g de frutas, verduras e legumes. Os cardápios já puxam nessa direção.', r: 'OMS, diretriz sobre carboidratos, 2023'});
  T.push({ic: 'g', t: 'Comida de verdade como base', b: 'Prefira alimentos in natura ou minimamente processados, e deixe ultraprocessados como exceção.', r: 'Guia Alimentar para a População Brasileira, Ministério da Saúde, 2014'});
  if (o.lowcarb) T.push({ic: 'c', t: 'Menos carboidrato', b: 'Com as mesmas calorias e a mesma proteína, cortar carboidrato não faz perder mais gordura. Vale pelo gosto e pela saciedade de cada um.', r: 'Hall & Guo, Gastroenterology, 2017'});
  T.push({ic: 'c', t: 'Creatina', b: 'O suplemento com mais evidência para força e massa. Depois de saturar, 3 a 5 g por dia mantêm os estoques, e é segura em adultos saudáveis.', r: 'Kreider et al., J Int Soc Sports Nutr, 2017'});
  T.push({ic: 'k', t: 'Cafeína antes do treino', b: `Doses de 3 a 6 mg por kg, em geral 60 min antes, melhoram o desempenho.${kg ? ` Para você: ${n1(kg * 3)} a ${n1(kg * 6)} mg (uma xícara de café passado tem bem menos que isso).` : ''} Evite à noite para não atrapalhar o sono.`, r: 'Guest et al., J Int Soc Sports Nutr, 2021'});
  return T;
}
function tipsView(){
  /* v4.30: um card resumido; o toque abre todas as dicas e a setinha recolhe de novo (como nos cardápios) */
  const T = nutriTips();
  /* v4.52: cartão maior, sem prévia dos itens: o título diz o que há dentro e o botão abre todas */
  if (!UI.tipsAll) return `<section class="mn-card tips tp-card"><button class="tp-b" data-act="tips-all" aria-expanded="false"><span class="tp-ic" aria-hidden="true">${svg('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z')}<b class="num">${T.length}</b></span>
    <span class="tp-t"><b>Preparamos ${T.length} dicas para você alcançar seu objetivo</b><span>Cálculos feitos a partir das suas características e baseados em estudos.</span></span>
    <span class="btn block tp-go">Ver todas as dicas</span></button></section>`;
  return `<section class="mn-card tips open"><button class="mn-min" data-act="tips-all" aria-expanded="true"><span class="eyebrow">Dicas com base científica</span>${I.down}</button>
    <div class="tips-l">${T.map(x => `<article class="tip"><b>${esc(x.t)}</b><p>${esc(x.b)}</p><cite>${esc(x.r)}</cite></article>`).join('')}</div></section>`;
}
/* ================= Aba Nutrição (v4.43) =================
   Tudo de comer e beber num lugar só, com aba própria no menu (antes ficava dentro de Corpo):
   o plano do dia (calorias e macros), a água, os cardápios e as dicas com base científica.
   Com plano: o cartão do dia abre a aba, porque é a referência para o resto. Sem plano: o assistente
   vem primeiro, já que cardápio e proteína dependem dele. Depois vêm os cardápios, a água e as dicas. */
function vNutri(){
  const res = planRes(); const pl = ST.prefs.plan; const now = new Date();
  /* o objetivo já aparece no cartão do plano; no topo fica a data, como em Metas */
  const head = `<section class="nt-head"><span class="eyebrow">${DIAS[now.getDay()]}, ${fmtD(today())}</span><h1 class="display h1">Nutrição</h1></section>`; /* v4.45: sem a frase de descrição, menos texto na aba */
  const plan = `<section class="nt-sec">${planSummaryRow(res ? 'profile' : pl ? 'body' : 'tab')}</section>`;
  /* v4.44: a água vem depois dos cardápios e em versão compacta; plano e cardápios são o centro da aba */
  const water = typeof waterCard === 'function' ? `<div class="nt-sec">${waterCard()}</div>` : '';
  return `${head}${plan}<section class="nt-sec">${menuView()}</section>${water}${tipsView()}`;
}

/* ---------- folha de configuração ---------- */
const MN_OBS_EX = ['adoro pão com ovo', 'costumo comer cuscuz', 'jantar tipo lanche', 'sem lactose', 'não gosto de peixe', 'levo marmita', 'orçamento apertado', 'como fora no almoço'];
const MN_HELP = [
  ['Restrições', ['sem lactose', 'sem glúten', 'alergia a amendoim', 'sem frutos do mar', 'vegetariano', 'vegano', 'sem carne vermelha', 'sem porco', 'halal']],
  ['Gostos', ['adoro ovos', 'não gosto de peixe', 'odeio brócolis', 'prefiro arroz integral', 'sem frutas', 'não gosto de salada']],
  ['Rotina', ['treino às 19h', 'treino em jejum', 'não tomo café da manhã', 'como fora no almoço', '5 refeições']],
  ['Jeito de comer', ['jantar tipo lanche', 'às vezes lanche no jantar', 'jantar leve', 'almoço leve', 'café da manhã reforçado', 'sem fome de manhã', 'fome à noite', 'sem carboidrato à noite', 'menos carboidrato', 'mais proteína']],
  ['Praticidade e bolso', ['levo marmita', 'não gosto de cozinhar', 'orçamento apertado', 'comida caseira', 'gosto de variar']],
  ['Saúde', ['diabetes', 'pressão alta', 'gestante']]
];
function obsPreview(text){
  const o = parseMenuObs(text); if (!String(text || '').trim()) return '<p class="tiny muted" style="margin:0">Escreva do seu jeito: restrições, gostos, rotina ou orçamento.</p>';
  return `${o.log.length ? `<div class="mn-got"><span class="tiny muted">Entendi:</span>${o.log.map(x => `<span class="mn-chip" title="${esc(x.s || '')}">${I.check}${esc(x.t)}</span>`).join('')}</div>` : ''}
    ${o.log.filter(x => x.s).map(x => `<p class="tiny ink2" style="margin:6px 0 0">${esc(x.s)}</p>`).join('')}
    ${o.unk.length ? `<p class="tiny mn-unk">Não entendi: ${o.unk.map(u => `"${esc(u)}"`).join(', ')}.</p>` : ''}`;
}
function openMenuSetup(){
  const M = ST.prefs.menu || {}; const pl = ST.prefs.plan || {}; const g = guessTrain();
  const c = UI.mnc = {whey: {...WHEY0, doses: M.whey && M.whey.doses ? 1 : 0}, n: M.n || pl.meals || 4, style: M.style || 'trad', diet: M.diet || 'oni', din: M.din || 'prato', train: M.train || g || 'none', obs: M.obs || '', range: M.range || 'mid', fp: {like: [...((M.fp || {}).like || [])], no: [...((M.fp || {}).no || [])]}};
  const chips = (act, opts, cur) => `<div class="pw-chips">${opts.map(([v, l]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
  openSheet(`${sheetHead('Cardápios', M.on ? 'Ajustar cardápios' : 'Montar cardápios')}
    <div class="stack" style="margin-top:14px;gap:16px">
    <div class="pw-f"><span class="pw-l">Refeições por dia</span>${chips('mnc-n', [3, 4, 5, 6].map(n => [n, n]), c.n)}</div>
    <div class="pw-f"><span class="pw-l">Estilo</span><div class="stack" style="gap:8px" id="mnc-style">${MN_STYLES.map(([v, t, s]) => `<button class="choice" data-act="mnc-style" data-v="${v}" aria-pressed="${c.style === v}"><span class="grow"><b>${t}</b><span>${s}</span></span><i class="tick">${I.check}</i></button>`).join('')}</div></div>
    <div class="pw-f"><span class="pw-l">Alimentação</span>${chips('mnc-diet', MN_DIETS, c.diet)}</div>
    <div class="pw-f"><span class="pw-l">Jantar</span>${chips('mnc-din', [['prato', 'Prato de comida'], ['lanche', 'Lanche'], ['misto', 'Alternar']], c.din)}<span class="tiny muted">Lanche: sanduíche, tapioca, omelete ou cuscuz no lugar de arroz e feijão.</span></div>
    <div class="pw-f"><span class="pw-l">Horário do treino ${g ? '<small>(sugerido pelo seu histórico)</small>' : ''}</span>${chips('mnc-train', MN_TRAIN, c.train)}<span class="tiny muted">O lanche antes do treino ganha carboidrato e menos gordura; o depois, proteína.</span></div>
    <div class="pw-f"><span class="pw-l">Toma whey protein?</span><div class="seg">${[[0, 'Não'], [1, 'Sim']].map(([v, t]) => `<button data-act="mnc-whey" data-v="${v}" aria-pressed="${c.whey.doses === v}">${t}</button>`).join('')}</div>
      <p class="tiny muted" id="mn-whey" style="margin:6px 0 0" ${c.whey.doses ? '' : 'hidden'}>1 dose por dia, depois do treino. A meta do dia já desconta.</p></div>
    <div class="pw-f"><span class="pw-l">Que alimentos usar</span><div class="seg">${MN_RANGE.map(([v, t]) => `<button data-act="mnc-range" data-v="${v}" aria-pressed="${c.range === v}">${t}</button>`).join('')}</div></div>
    <div class="pw-f"><span class="pw-l">Seus alimentos <small id="mnc-fp-n">${mnFpTxt(c.fp)}</small></span>
      <p class="tiny muted" style="margin:0 0 6px">1 toque: <b class="fp-lk">gosto</b> · 2 toques: <b class="fp-no">não como</b></p>
      ${MN_GROUPS.map(([t, rs], gi) => { const ks = Object.keys(FOODS).filter(k => FOODS[k].r.some(r => rs.includes(r))); return `<details class="fp-g"><summary>${t} <span class="tiny muted">${ks.length}</span>${I.down}</summary><div class="fp-l">${ks.map(k => { const st = c.fp.like.includes(k) ? 'like' : c.fp.no.includes(k) ? 'no' : ''; return `<button class="fp-c" data-act="mnc-fp" data-k="${k}" data-s="${st}" aria-label="${esc(FOODS[k].n)}">${esc(FOODS[k].n)}</button>`; }).join('')}</div></details>`; }).join('')}</div>
    <div class="pw-f"><span class="pw-l">Preferências e ajustes <small>o que gosta, costuma comer ou evita</small></span>
      <div class="adj-box mn-ai">${I_SPARK}<textarea id="mn-obs" class="adj-ta" rows="2" maxlength="500" placeholder="Ex.: adoro pão com ovo, costumo almoçar arroz e feijão, sem lactose" aria-label="Preferências e ajustes">${esc(c.obs)}</textarea></div>
      <div class="adj-chips" role="group" aria-label="Sugestões">${MN_OBS_EX.map(x => `<button data-act="mnc-ex" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <div id="mn-obs-prev" class="mn-prev">${obsPreview(c.obs)}</div>
      <details class="mn-help"><summary>Mais exemplos ${I.down}</summary>${MN_HELP.map(([t, L]) => `<div class="mn-hg"><b>${t}</b><div class="ob-ex">${L.map(x => `<button class="chip" data-act="mnc-ex" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`).join('')}</details>
</div>
    </div>
    <div class="sheet-foot"><button class="btn primary block" data-act="mn-create">${M.on ? 'Atualizar cardápios' : 'Criar cardápios'}</button>${M.on ? '<button class="link muted" style="width:100%;margin-top:4px" data-act="mn-off">Desligar sugestões de cardápio</button>' : ''}</div>`);
}
function mnFpTxt(fp){ const a = fp.like.length, b = fp.no.length; return a || b ? `${a ? a + ' gosto' : ''}${a && b ? ' · ' : ''}${b ? b + ' não como' : ''}` : ''; }
function mnKeepObs(){ const t = $('#mn-obs'); if (t && UI.mnc) UI.mnc.obs = t.value; }
function mnPress(act, v){ document.querySelectorAll(`[data-act="${act}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); }
A['mn-setup'] = () => openMenuSetup();
A['mnc-n'] = el => { UI.mnc.n = +el.dataset.v; mnPress('mnc-n', el.dataset.v); };
A['mnc-style'] = el => { UI.mnc.style = el.dataset.v; mnPress('mnc-style', el.dataset.v); };
A['mnc-diet'] = el => { UI.mnc.diet = el.dataset.v; mnPress('mnc-diet', el.dataset.v); };
A['mnc-din'] = el => { UI.mnc.din = el.dataset.v; mnPress('mnc-din', el.dataset.v); };
A['mnc-train'] = el => { UI.mnc.train = el.dataset.v; mnPress('mnc-train', el.dataset.v); };
A['mnc-whey'] = el => { UI.mnc.whey.doses = +el.dataset.v; mnPress('mnc-whey', el.dataset.v); const b = $('#mn-whey'); if (b) b.hidden = !UI.mnc.whey.doses; };
A['mnc-range'] = el => { UI.mnc.range = el.dataset.v; mnPress('mnc-range', el.dataset.v); };
A['mnc-fp'] = el => { const k = el.dataset.k; const fp = UI.mnc.fp; const st = el.dataset.s || ''; const nx = st === '' ? 'like' : st === 'like' ? 'no' : '';
  fp.like = fp.like.filter(x => x !== k); fp.no = fp.no.filter(x => x !== k); if (nx === 'like') fp.like.push(k); if (nx === 'no') fp.no.push(k);
  el.dataset.s = nx; const n = $('#mnc-fp-n'); if (n) n.textContent = mnFpTxt(fp); Platform.haptic('light'); };
A['mnc-ex'] = el => { const t = $('#mn-obs'); if (!t) return; const v = t.value.trim(); t.value = v ? `${v.replace(/[,;.]\s*$/, '')}, ${el.dataset.v}` : el.dataset.v; mnKeepObs(); $('#mn-obs-prev').innerHTML = obsPreview(t.value); };
A['mn-create'] = () => {
  mnKeepObs(); const c = UI.mnc; const old = ST.prefs.menu || {};
  const o = parseMenuObs(c.obs);
  ST.prefs.menu = {...old, on: true, n: o.meals || c.n, style: o.style || c.style, diet: o.diet || c.diet, din: o.din || c.din, train: o.train || c.train, obs: c.obs.trim().slice(0, 500), range: c.range, fp: {like: c.fp.like.slice(), no: c.fp.no.slice()}, whey: {...c.whey}};
  if (!makeMenu(false)){ toast('Calcule suas metas primeiro.'); return; }
  delete ST.prefs.menu.unit; /* v4.45: sem o seletor Medidas/Gramas */
  UI.mnMeal = -1; const p = curPage(); if (p && p.type === 'cardapio'){ closeSheet(); render(); } else push({type: 'cardapio'}); Platform.haptic('success'); toast('Cardápios prontos');
};
A['mn-off'] = () => { const M = ST.prefs.menu; if (M){ M.on = false; delete M.days; } saveState(); closeSheet(); const p = curPage(); if (p && p.type === 'cardapio') UI.stack.pop(); render(); toast('Sugestões de cardápio desligadas'); };
A['mn-resolve'] = () => { resolveMenu(); render(); toast('Porções ajustadas ao plano'); };
A['mn-toggle'] = () => A['cd-open'](); /* nome antigo (v4.44): abre a tela do cardápio */
A['tips-all'] = () => { const was = UI.tipsAll; UI.tipsAll = !UI.tipsAll; render(); const c = $('.tips'); if (was && c && c.getBoundingClientRect().top < 0) c.scrollIntoView({block: 'start'}); Platform.haptic('light'); };
/* Troca equivalente: mantém o que aquele alimento entrega (proteína, carboidrato, gordura ou calorias) */
function swapGrams(from, to, g, r){
  const A0 = FOODS[from], B = FOODS[to]; const lv = LEVER[r] || 'k';
  const hi = capOf(to, r, ['base', 'prot', 'leg', 'salad', 'cooked'].includes(r), true);
  if (lv === 'd') return Math.min(dflt(to, r, (ST.prefs.plan || {}).goal), hi);
  const key = lv === 'p' ? 'p' : lv === 'c' ? 'c' : lv === 'f' ? 'f' : 'k'; const a = A0[key], b = B[key];
  if (!a || !b || a / b > 6) return qnt(to, g * A0.k / (B.k || 1), hi);
  return qnt(to, g * a / b, hi);
}
/* ambiente de cálculo dos cardápios salvos (metas, contexto e escala), para trocas e reajustes */
function mnEnv(M){ const res = planRes(); if (!res) return null; const o = parseMenuObs(M.obs); const cx = menuCtx(M, o, res); const T = menuTargets(res, o); const MT = mealTargets(M.keys, T, M.ts || {}, o);
  ensureWhey(M.whey); cx.wm = wheyMeals(M.keys, M.ts || {}, M.whey); MN_SCALE = Math.min(1.7, Math.max(1, T.k / 2000)); MN_GAIN = cx.goal === 'gain'; return {res, o, cx, T, MT}; }
/* quantas vezes cada alimento e cada prato aparecem nos cardápios (menos o dia skip) */
function mnUsed(M, skip){ const u = {}; M.days.forEach((d, j) => { if (j === skip) return; d.meals.forEach(m => { if (m.t) u['tpl:' + m.t] = (u['tpl:' + m.t] || 0) + 1; m.it.forEach(i => { u[i.f] = (u[i.f] || 0) + 1; }); }); }); return u; }
/* reajusta as porções do dia para voltar à meta; o item que a pessoa acabou de escolher fica como está */
function mnRebalance(M, di, mi, ii){ const E = mnEnv(M); if (!E) return false; const day = M.days[di]; const ms = day.meals.map(m => fatten(m, E.cx));
  const hold = mi != null && ms[mi] ? ms[mi].it[ii] : null; const x0 = hold ? hold.x : 0; if (hold) hold.x = 1; solveDay(ms, E.T, E.MT); if (hold) hold.x = x0; day.meals = ms.map(slim); return true; }
/* folha de troca (v4.45): duas abas, Ingrediente e Prato. Na aba Ingrediente, as etiquetas escolhem o item sem fechar a
   folha; cada opção já vem na porção equivalente (mantém o que o item entrega: proteína, carboidrato, gordura ou calorias),
   com o nome do prato novo quando ele muda e a diferença de calorias. A diferença de proteína só aparece quando passa de
   5 g. Na aba Prato ficam o prato atual, o botão Repetir e outros pratos para o mesmo horário. Toda troca vale no toque e
   pode ser desfeita pelo aviso; quando ela mexe muito nas calorias ou na proteína, o resto do dia se reajusta. */
A['mn-swap'] = el => {
  const M = menuState(); if (!M || !M.days) return; const di = mnDi(M); const mi = +el.dataset.m; const meal = M.days[di] && M.days[di].meals[mi]; if (!meal) return;
  const first = meal.it.findIndex(x => x.f !== 'whey'); const ii = el.dataset.i != null ? +el.dataset.i : first;
  UI.sheet = {kind: 'mnswap', di, mi, ii, mode: el.dataset.mode === 'prato' || ii < 0 ? 'prato' : 'ing', alts: null}; drawSwap();
};
function drawSwap(){
  const s = UI.sheet; const M = menuState(); if (!s || s.kind !== 'mnswap' || !M || !M.days[s.di]) return; const meal = M.days[s.di].meals[s.mi]; if (!meal) return closeSheet();
  const res = planRes(); const o = parseMenuObs(M.obs); const cx = menuCtx(M, o, res || {}); const nm0 = dishName(meal);
  let h = `${sheetHead(`Cardápio ${s.di + 1}`, `Trocar ${meal.k === 'ceia' ? 'na' : 'no'} ${MEALS[meal.k].t.toLowerCase()}`)}
    <div class="seg cd-tabs" role="group" aria-label="O que trocar"><button data-act="sw-mode" data-v="ing" aria-pressed="${s.mode === 'ing'}"${s.ii < 0 ? ' disabled' : ''}>Ingrediente</button><button data-act="sw-mode" data-v="prato" aria-pressed="${s.mode === 'prato'}">Prato</button></div>`;
  if (s.mode === 'ing'){
    const it = meal.it[s.ii]; const cur = macOf([it]);
    const excl = new Set(meal.it.filter((x, j) => j !== s.ii).flatMap(x => famKeys(x.f))); excl.add(it.f); /* o ovo frito pode trocar o ovo cozido do item, mas não entra duas vezes no prato */
    const cands = Object.keys(FOODS).filter(k => !excl.has(k) && FOODS[k].r.includes(it.r) && cx.ok(k)).map(k => {
      const g = swapGrams(it.f, k, it.g, it.r); const m = macOf([{f: k, g}]); const its = meal.it.map((x, j) => j === s.ii ? {...x, f: k, g} : x);
      const mt = tplMatch(meal.k, its, meal.t); return {k, g, dk: Math.round(m.k - cur.k), dp: Math.round(m.p - cur.p), nm: dishName({t: mt ? mt.t.id : null, it: its}), same: !!mt && mt.t.id === meal.t}; })
      .sort((x, y) => (cx.o.like.has(y.k) - cx.o.like.has(x.k)) || (y.same - x.same) || Math.abs(x.dk) - Math.abs(y.dk));
    const row = c => { const a = amountTxt(c.k, c.g); const sg = v => v === 0 ? '=' : (v > 0 ? '+' : '−') + Math.abs(v);
      return `<button class="cd-opt" data-act="mn-swap-do" data-f="${c.k}" data-g="${c.g}"><span class="grow"><b>${esc(FOODS[c.k].n)}${cx.o.like.has(c.k) ? ' <i class="mn-lk">preferido</i>' : ''}</b><small>${esc([a.q, a.sub].filter(Boolean).join(' · '))}</small>${c.nm && c.nm !== nm0 ? `<small class="mn-vira">vira ${esc(lcf(c.nm))}</small>` : ''}</span><span class="cd-d mono">${sg(c.dk)} kcal${Math.abs(c.dp) >= 5 ? `<small>${sg(c.dp)} g prot.</small>` : ''}</span></button>`; };
    h += `<div class="cd-chips" role="group" aria-label="Ingrediente">${meal.it.map((x, j) => x.f === 'whey' ? '' : `<button class="cd-ch" data-act="sw-pick" data-i="${j}" aria-pressed="${j === s.ii}">${esc(ucf(kw0(x.f)))}</button>`).join('')}</div>
      ${cands.length ? `<div class="cd-opts">${cands.slice(0, 4).map(row).join('')}</div>${cands.length > 4 ? `<details class="mn-more"><summary>Mais ${cands.length - 4} ${cands.length - 4 === 1 ? 'opção' : 'opções'}</summary><div class="cd-opts">${cands.slice(4).map(row).join('')}</div></details>` : ''}`
        : `<p class="small muted cd-none">Com as suas preferências, não há outra opção para este item. Dá para trocar o prato inteiro.</p>`}
      <button class="link cd-no" data-act="mn-dislike">Não gosto de ${esc(kw0(it.f))}</button>`;
  } else {
    if (!s.alts && res) s.alts = mealAlts(M, s.di, s.mi, 4); const alts = s.alts || []; const q0 = macOf(meal.it); const n = M.days.length;
    const on = !!repOf(M, meal);
    h += `<div class="cd-now"><span class="grow"><small>Agora</small><b>${esc(nm0 || MEALS[meal.k].t)}</b><small class="${on ? 'ok' : ''}">${on ? `Aparece em ${Math.min(3, n)} dos ${n} cardápios` : `${fmtK(q0.k)} kcal`}</small></span>${nm0 ? `<button class="cd-rep" data-act="mn-rep" aria-pressed="${on}">${I_REP}Repetir</button>` : ''}</div>
      <div class="cd-opts">${alts.map((m, x) => { const q = macOf(m.it); const short = ucf([...new Set(m.it.filter(i => i.f !== 'whey').map(i => kw0(i.f)))].join(', '));
        return `<button class="cd-opt" data-act="mn-dish-do" data-x="${x}"><span class="grow"><b>${esc(dishName(m) || MEALS[m.k].t)}</b><small>${esc(short)}</small></span><span class="cd-d mono">${fmtK(q.k)} kcal${q.p < q0.p - 5 ? '<small>menos proteína</small>' : ''}</span></button>`; }).join('')}</div>
      ${alts.length ? '' : `<p class="small muted cd-none">Com as suas preferências, não há outro prato para este horário.</p>`}
      <button class="btn ghost block cd-more" data-act="sw-more">${I_REDO}Outros pratos</button>
      ${nm0 ? `<button class="link cd-no" data-act="mn-nodish">Não sugerir mais este prato</button>` : ''}`;
  }
  openSheet(h);
}
A['sw-mode'] = el => { const s = UI.sheet; if (!s || s.kind !== 'mnswap') return; s.mode = el.dataset.v === 'prato' || s.ii < 0 ? 'prato' : 'ing'; drawSwap(); };
A['sw-pick'] = el => { const s = UI.sheet; if (!s || s.kind !== 'mnswap') return; s.ii = +el.dataset.i; s.mode = 'ing'; drawSwap(); };
A['sw-more'] = () => { const s = UI.sheet; const M = menuState(); if (!s || s.kind !== 'mnswap' || !M) return; s.alts = mealAlts(M, s.di, s.mi, 4, (s.alts || []).map(dishName)); drawSwap(); };
/* pratos para o mesmo horário: sorteia outros modelos, sem repetir o atual nem os já mostrados (skip) */
function mealAlts(M, di, mi, n, skip = []){
  const E = mnEnv(M); if (!E) return []; const old = M.days[di].meals[mi];
  const used = mnUsed(M); const out = []; const seen = new Set([old.t]); const names = new Set([dishName(old), ...skip]);
  for (let t = 0; t < 20 && out.length < n; t++){
    const dayU = new Map(); M.days[di].meals.forEach((m, j) => { if (j !== mi) m.it.forEach(i => dayU.set(i.f, (dayU.get(i.f) || 0) + 1)); });
    const u = {...used}; [...seen].forEach(id => { u['tpl:' + id] = (u['tpl:' + id] || 0) + 3; }); old.it.forEach(i => { u[i.f] = (u[i.f] || 0) + 3; }); // prefere pratos e alimentos diferentes do atual
    const m = slim(buildMeal(old.k, E.cx, rng(Math.floor(Math.random() * 2 ** 31)), u, M.ts || {}, E.MT[old.k], null, dayU)); const nm = dishName(m);
    if (!m.t || !nm || names.has(nm)) continue; names.add(nm); seen.add(m.t); out.push(m);
  }
  return out;
}
A['mn-swap-do'] = el => {
  const s = UI.sheet; const M = menuState(); if (!s || s.kind !== 'mnswap' || !M) return; const f = el.dataset.f, g = +el.dataset.g; if (!FOODS[f] || !(g > 0)) return;
  const di = s.di; const prev = clone(M.days[di]); const meal = M.days[di].meals[s.mi]; const it = meal.it[s.ii]; const from = it.f; const b0 = macOf([it]);
  it.f = f; it.g = g;
  /* o prato pode ter mudado: assume o modelo que descreve a nova combinação, e a observação do item segue a vaga dele */
  const mt = tplMatch(meal.k, meal.it, meal.t); meal.t = mt ? mt.t.id : null;
  const sl = mt && mt.slot.get(it); if (sl && sl.nt && !FOODS[it.f].prep) it.nt = sl.nt; else delete it.nt;
  const b1 = macOf([it]); const adj = (Math.abs(b1.k - b0.k) > 60 || Math.abs(b1.p - b0.p) > 6) && mnRebalance(M, di, s.mi, s.ii);
  saveState(); closeSheet(); render(); Platform.haptic('light');
  toast(`Saiu ${kw0(from)}, entrou ${kw0(f)}.${adj ? ' As porções do dia foram ajustadas.' : ''}`, () => { M.days[di] = prev; saveState(); render(); });
};
A['mn-dish-do'] = el => {
  const s = UI.sheet; const M = menuState(); if (!s || s.kind !== 'mnswap' || !M || !s.alts) return; const m = s.alts[+el.dataset.x]; if (!m) return;
  const di = s.di; const prev = clone(M.days[di]); const dk = macOf(m.it).k - macOf(M.days[di].meals[s.mi].it).k;
  M.days[di].meals[s.mi] = clone(m); const adj = Math.abs(dk) > 60 && mnRebalance(M, di, null);
  saveState(); closeSheet(); render(); Platform.haptic('light');
  toast(`Novo prato: ${lcf(dishName(m))}.${adj ? ' As porções do dia foram ajustadas.' : ''}`, () => { M.days[di] = prev; saveState(); render(); });
};
/* "Repetir": guarda o prato exato (os alimentos da refeição) e o coloca em mais 2 cardápios, nos dias seguintes do ciclo
   e no mesmo horário. Ao refazer os cardápios, ele volta a entrar em até 3 dos 5. Não em todos, para não ficar igual todo dia. */
const REP_MAX = 3;
const repOf = (M, m) => (M.rep || []).find(r => r.k === m.k && r.nm === dishName(m));
function mnPlaceRep(M, r, from, E){ const n = M.days.length; const want = Math.min(REP_MAX, n); let has = 0, added = 0;
  if (!r.it.every(i => FOODS[i.f] && (i.f === 'whey' || E.cx.ok(i.f)))) return 0; /* um alimento do prato saiu das preferências: não repete */
  M.days.forEach(d => { if (d.meals.some(m => m.k === r.k && dishName(m) === r.nm)) has++; });
  for (let k = 0; k < n && has + added < want; k++){ const day = M.days[(from + k) % n]; const j = day.meals.findIndex(m => m.k === r.k); if (j < 0 || dishName(day.meals[j]) === r.nm) continue;
    const m = fatten({k: r.k, t: r.t, it: clone(r.it)}, E.cx); solveMeal(m.it, E.MT[r.k]); day.meals[j] = slim(m);
    const ms = day.meals.map(x => fatten(x, E.cx)); solveDay(ms, E.T, E.MT); day.meals = ms.map(slim); added++; }
  return added; }
/* depois de montar os cardápios de novo: os pratos marcados para repetir voltam, espalhados pelo ciclo */
function mnApplyRep(M){ if (!(M.rep || []).length || !M.days) return; const E = mnEnv(M); if (!E) return; M.rep.forEach((r, x) => mnPlaceRep(M, r, (x * 2) % M.days.length, E)); }
A['mn-rep'] = () => {
  const s = UI.sheet; const M = menuState(); if (!s || s.kind !== 'mnswap' || !M) return; const meal = M.days[s.di].meals[s.mi]; const nm = dishName(meal); if (!nm) return;
  const cur = repOf(M, meal);
  if (cur){ M.rep = M.rep.filter(r => r !== cur); saveState(); drawSwap(); Platform.haptic('light'); toast('Este prato volta a aparecer só de vez em quando.'); return; }
  const E = mnEnv(M); if (!E) return; const prev = {days: clone(M.days), rep: clone(M.rep || [])};
  const r = {k: meal.k, t: meal.t, nm, it: clone(meal.it)}; M.rep = [...(M.rep || []), r].slice(-8);
  const added = mnPlaceRep(M, r, (s.di + 1) % M.days.length, E);
  saveState(); render(); drawSwap(); Platform.haptic('success');
  toast(added ? `${nm} entrou em mais ${added} ${added === 1 ? 'cardápio' : 'cardápios'}.` : `${nm} vai aparecer com mais frequência.`, () => { M.days = prev.days; M.rep = prev.rep; saveState(); render(); if (UI.sheet && UI.sheet.kind === 'mnswap') drawSwap(); });
};
/* "Não sugerir mais este prato": o prato exato sai de todos os cardápios e não volta nas próximas montagens */
A['mn-nodish'] = () => {
  const s = UI.sheet; const M = menuState(); if (!s || s.kind !== 'mnswap' || !M) return; const meal = M.days[s.di].meals[s.mi]; const nm = dishName(meal); if (!nm) return;
  const prev = {days: clone(M.days), noNm: [...(M.noNm || [])], rep: clone(M.rep || [])};
  M.noNm = [...new Set([...(M.noNm || []), nm])].slice(-40); M.rep = (M.rep || []).filter(r => r.nm !== nm);
  const E = mnEnv(M); if (!E) return; const used = mnUsed(M); let n = 0;
  M.days.forEach(d => { const dayU = new Map(); d.meals.forEach(m => m.it.forEach(i => dayU.set(i.f, (dayU.get(i.f) || 0) + 1)));
    d.meals = d.meals.map(m => { if (dishName(m) !== nm) return m; n++; m.it.forEach(i => dayU.set(i.f, Math.max(0, (dayU.get(i.f) || 1) - 1)));
      return slim(buildMeal(m.k, E.cx, rng(Math.floor(Math.random() * 2 ** 31)), used, M.ts || {}, E.MT[m.k], null, dayU)); }); });
  saveState(); closeSheet(); render(); Platform.haptic('success');
  toast(`${nm} não aparece mais${n > 1 ? `; saiu de ${n} cardápios` : ''}.`, () => { M.days = prev.days; M.noNm = prev.noNm; M.rep = prev.rep; saveState(); render(); });
};
/* "Não gosto": o alimento sai de todos os cardápios e as refeições com ele são remontadas com outro prato que combine */
A['mn-dislike'] = () => {
  const s = UI.sheet; const M = menuState(); if (!s || s.kind !== 'mnswap' || !M) return; const k = M.days[s.di].meals[s.mi].it[s.ii].f;
  const prev = {days: clone(M.days), fp: clone(M.fp || {like: [], no: []})};
  M.fp = M.fp || {like: [], no: []}; M.fp.like = (M.fp.like || []).filter(x => x !== k); if (!(M.fp.no || []).includes(k)) M.fp.no = [...(M.fp.no || []), k];
  const E = mnEnv(M); if (!E) return; const used = mnUsed(M); let n = 0;
  M.days.forEach(d => { const dayU = new Map(); d.meals.forEach(m => m.it.forEach(i => dayU.set(i.f, (dayU.get(i.f) || 0) + 1)));
    d.meals = d.meals.map(m => { if (!m.it.some(i => i.f === k)) return m; n++; m.it.forEach(i => dayU.set(i.f, Math.max(0, (dayU.get(i.f) || 1) - 1)));
      return slim(buildMeal(m.k, E.cx, rng(Math.floor(Math.random() * 2 ** 31)), used, M.ts || {}, E.MT[m.k], null, dayU)); }); });
  saveState(); closeSheet(); render(); Platform.haptic('success');
  toast(`${ucf(kw0(k))} saiu de ${n} ${n === 1 ? 'refeição' : 'refeições'} e não aparece mais.`, () => { M.days = prev.days; M.fp = prev.fp; saveState(); render(); });
};
/* refaz só o cardápio aberto, sem repetir o que os outros quatro já usam */
A['mn-redo1'] = () => {
  const M = menuState(); const res = planRes(); if (!M || !M.days || !res) return; const di = mnDi(M); const prev = clone(M.days[di]);
  const g = genMenu(M, res, Math.floor(Math.random() * 2 ** 31), 1, mnUsed(M, di)); if (!g.days[0]) return; M.days[di] = g.days[0]; UI.mnMeal = -1;
  const E = (M.rep || []).length ? mnEnv(M) : null; if (E) M.rep.forEach(r => { if (Math.random() < .5) mnPlaceRep(M, r, di, E); }); /* às vezes o prato repetido entra no refeito também */
  saveState(); render(); Platform.haptic('light'); toast(`Cardápio ${di + 1} refeito.`, () => { M.days[di] = prev; saveState(); render(); });
};
document.addEventListener('input', ev => { const t = ev.target; if (t && t.id === 'mn-obs'){ if (UI.mnc) UI.mnc.obs = t.value; const p = $('#mn-obs-prev'); if (p) p.innerHTML = obsPreview(t.value); } });
A['plan-weigh-go'] = () => goTab('nutricao');
