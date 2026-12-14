"""v4.45: alimentos do dia a dia que faltavam e variações de preparo (patinho moído, ovo frito, frango desfiado...).
Composição por 100 g: TACO 4ª ed. (NEPA/UNICAMP, 2011), pelo número do alimento na tabela (t).
Medidas caseiras: IBGE, POF 2008-2009, Tabela de Medidas Referidas para os Alimentos Consumidos no Brasil.
Os números da TACO e das medidas foram lidos da extração em JSON do projeto LocalDiet (github.com/Gabriel08dev/LocalDiet,
assets/data/taco.jsonl e measures.jsonl), conferida antes: os 86 alimentos que o MalhAí já tinha batem com ela nos
quatro números (kcal, proteína, carboidrato, gordura), e as medidas de arroz, batata-doce, mandioca, cará, brócolis e
chuchu batem com o PDF do IBGE.
Aproximação declarada: a TACO não tem patinho moído; usamos "patinho sem gordura, grelhado" (t 377), o mesmo corte
preparado no calor seco, como é feito o moído refogado sem óleo extra.
Uso: python3 tools/alimentos_v445.py /caminho/para/taco.jsonl   (reescreve www/js/foods.js)"""
import json, pathlib, sys
FJ = pathlib.Path(__file__).resolve().parent.parent / 'www' / 'js' / 'foods.js'
TACO = {o['n']: o for o in (json.loads(l) for l in open(sys.argv[1]))}
num = lambda z: 0 if z in (None, 'Tr', '*', 'NA', '') else round(float(z), 1)
# chave: (depois de, taco, nome, papéis, etiquetas, medida [g, singular, plural] | None, q, lo, hi, palavras-chave, família)
NEW = [
  ('ovo', 'ovofrito', 490, 'Ovo frito', ['prot', 'bprot'], ['ovo', 'barato', 'pratico'], [50, 'ovo', 'ovos'], 50, 50, 150, ['ovo frito', 'ovo estrelado', 'ovos fritos', 'ovo'], 'ovo'),
  ('moida', 'moidap', 377, 'Carne moída de patinho', ['prot'], ['carne', 'magro', 'pratico'], [25, 'colher de sopa', 'colheres de sopa'], 12.5, 25, 250, ['carne moída', 'patinho moído', 'moída', 'patinho', 'carne', 'carne vermelha', 'boi'], 'moida'),
  ('frango', 'frangod', 408, 'Frango desfiado', ['prot', 'bprot'], ['frango', 'barato', 'magro', 'pratico'], [40, 'colher de servir', 'colheres de servir'], 20, 40, 300, ['frango desfiado', 'frango cozido', 'frango', 'galinha'], 'frango'),
  ('coxa', 'sobrecoxa', 413, 'Sobrecoxa sem pele assada', ['prot'], ['frango', 'barato'], [65, 'sobrecoxa', 'sobrecoxas'], 32.5, 65, 260, ['sobrecoxa', 'frango'], None),
  ('lagarto', 'acem', 328, 'Carne de panela (acém)', ['prot'], ['carne', 'barato'], [35, 'pedaço', 'pedaços'], 17.5, 70, 280, ['carne de panela', 'acém', 'carne', 'carne vermelha', 'boi'], None),
  ('acem', 'figado', 356, 'Bife de fígado', ['prot'], ['carne', 'barato'], [100, 'bife', 'bifes'], 50, 80, 200, ['fígado', 'figado', 'bife de fígado'], None),
  ('sardinha', 'sardlata', 319, 'Sardinha em lata', ['prot'], ['peixe', 'barato', 'pratico'], [41.5, 'sardinha', 'sardinhas'], 41.5, 83, 166, ['sardinha', 'sardinha em lata', 'peixe'], None),
  ('pintado', 'pescada', 308, 'Pescada frita', ['prot'], ['peixe'], [120, 'filé', 'filés'], 60, 60, 360, ['peixe frito', 'pescada', 'peixe'], None),
  ('mussarela', 'prato', 467, 'Queijo prato', ['bprot'], ['lac', 'pratico'], [15, 'fatia', 'fatias'], 15, 15, 60, ['queijo prato', 'queijo'], None),
  ('torrada', 'paoqueijo', 140, 'Pão de queijo', ['bcarb'], ['lac'], [20, 'pão de queijo', 'pães de queijo'], 20, 40, 120, ['pão de queijo', 'pao de queijo'], None),
  ('banana', 'bananan', 179, 'Banana-nanica', ['fruit'], ['barato', 'pre', 'denso'], [75, 'banana', 'bananas'], 37.5, 37.5, 150, ['banana nanica', 'banana-nanica', 'banana d\'água', 'banana'], 'banana'),
  ('mamao', 'mamaop', 226, 'Mamão papaia', ['fruit'], [], [310, 'papaia', 'papaias'], 155, 155, 310, ['mamão papaia', 'papaia', 'mamão'], 'mamao'),
  ('repolho', 'milho', 45, 'Milho verde', ['salad'], ['barato'], [24, 'colher de sopa', 'colheres de sopa'], 12, 24, 96, ['milho', 'milho verde'], None),
  ('berinjela', 'ervilha', 560, 'Ervilha', ['cooked'], ['barato'], [27, 'colher de sopa', 'colheres de sopa'], 13.5, 27, 108, ['ervilha', 'ervilhas'], None),
]
src = FJ.read_text(); a = src.index('{'); b = src.rindex('}') + 1; F = json.loads(src[a:b])
for (after, k, t, n, r, tg, m, q, lo, hi, kw, fam) in NEW:
    if k in F: del F[k]
    x = TACO[t]
    o = {'n': n, 't': t, 'r': r, 'tg': tg, 'k': num(x['energy_kcal']), 'p': num(x['protein_g']), 'c': num(x['carb_g']), 'f': num(x['lipid_g']), 'fb': num(x['fiber_g']),
         'q': q, 'lo': lo, 'hi': hi, 'kw': kw, 'm': m}
    if fam: o['fam'] = fam
    if k == 'ovofrito': o['prep'] = 1  # o nome já diz o preparo: observações como "mexido ou cozido" não valem
    items = list(F.items()); i = [kk for kk, _ in items].index(after) + 1
    F = dict(items[:i] + [(k, o)] + items[i:])
    print(f"{k:10} t{t:<4} {x['name'][:48]:48} {o['k']}k {o['p']}p {o['c']}c {o['f']}g fb{o['fb']}")
FJ.write_text(src[:a] + json.dumps(F, ensure_ascii=False, separators=(',', ':')) + src[b:])
print(len(F), 'alimentos')
