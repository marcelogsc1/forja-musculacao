"""v4.45: medidas caseiras mais fáceis de ler nos cardápios.
Antes, arroz, batata-doce, mandioca e brócolis saíam em "colheres de sopa" e chegavam a 15 ou 16 colheres.
Agora cada um usa a medida que as pessoas de fato usam para servir esse alimento, com os gramas da mesma fonte de sempre:
IBGE, POF 2008-2009, Tabela de Medidas Referidas para os Alimentos Consumidos no Brasil (liv50000.pdf).
  6300101 arroz polido ........ COLHER DE ARROZ/SERVIR 45 g  (a medida mais citada para arroz no INA 2008-2009: 57%,
                                 Bezerra et al., Rev. Nutr. 25(5):645-655, 2012)
  6300201 arroz integral ...... COLHER DE ARROZ/SERVIR 63 g
  6400401 batata-doce cozida .. COLHER DE ARROZ/SERVIR 100 g
  6400601 mandioca cozida ..... PEDAÇO MÉDIO 100 g
  6400701 cará cozido ......... PEDAÇO MÉDIO 100 g
  6701704 brócolis cozido ..... COLHER DE ARROZ/SERVIR 20 g
  6704101 chuchu cozido ....... COLHER DE ARROZ/SERVIR 45 g
O máximo por refeição (hi) fica em até 8 medidas; o passo da porção (q) continua o mesmo, porque a medida
mostrada é arredondada para meia medida (com "≈" quando a diferença passa de 12%). Frutas, torradas e pão de forma ganham um teto por refeição mais realista.
Uso: python3 tools/medidas_v445.py   (reescreve www/js/foods.js)"""
import json, pathlib
FJ = pathlib.Path(__file__).resolve().parent.parent / 'www' / 'js' / 'foods.js'
CS = ('colher de servir', 'colheres de servir'); PD = ('pedaço', 'pedaços')
NEW = {  # alimento: (g por medida, singular, plural, máximo por refeição em g)
  'arroz': (45, *CS, 360), 'arrozi': (63, *CS, 441), 'batdoce': (100, *CS, 400),
  'mandioca': (100, *PD, 400), 'cara': (100, *PD, 400), 'brocolis': (20, *CS, 160), 'chuchu': (45, *CS, 180),
}
CAP = {'banana': 150, 'paoi': 100, 'torrada': 48, 'amendoa': 25}  # teto por refeição (g): 2 bananas, 4 fatias, 6 torradas
src = FJ.read_text(); a = src.index('{'); b = src.rindex('}') + 1; F = json.loads(src[a:b])
for k, (g, s, p, hi) in NEW.items():
    v = F[k]; v['m'] = [g, s, p]; v['hi'] = hi  # o passo (q) e o mínimo (lo) não mudam: a precisão do cálculo é a mesma; só a leitura muda
for k, hi in CAP.items(): F[k]['hi'] = hi; F[k]['lo'] = min(F[k]['lo'], hi)
head = src[:a]
FJ.write_text(head + json.dumps(F, ensure_ascii=False, separators=(',', ':')) + src[b:])
for k in [*NEW, *CAP]: print(k, F[k].get('m'), 'q', F[k]['q'], 'lo', F[k]['lo'], 'hi', F[k]['hi'])
