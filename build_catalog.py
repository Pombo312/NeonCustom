import json
from pathlib import Path
c={'tuning':[],'zt':[]}
def group(tab,name,rows,exclusive=False):
 g={'name':name,'exclusive':exclusive,'items':[]}
 for n,p in rows:g['items'].append({'id':f'{tab}-{len(c[tab])}-{len(g["items"])}','name':n,'price':p*1000})
 c[tab].append(g)
group('tuning','Pintura',[('Cor primária',10),('Cor secundária',8),('Perolado',5),('Decal',10)])
group('tuning','Rodas',[('Rodas importadas (a partir do nº 59)',18),('Rodas comuns',10),('Pneu custom',10),('Fumaça no pneu',10),('Cor da roda',10)])
group('tuning','Luzes',[('Neon + cor',15),('Apenas cor do neon',10),('Xenon + cor',20),('Apenas cor do xenon',10)])
group('tuning','Buzina',[('Buzina',20)])
group('tuning','Estética em geral',[(n,8 if n in ['Grelha / grade','Gaiola'] else 10) for n in ['Aerofólio','Para-choque dianteiro','Para-choque traseiro','Para-lamas','Capô','Grelha / grade','Gaiola','Escapamento','Saias']])
for n,ps in [('Motor',[35,45,55,65]),('Transmissão',[35,45,55,65]),('Freio',[25,40,60]),('Suspensão',[35,45,55,65]),('Blindagem',[30,45,55,80,100])]:group('tuning',n,[(f'{n} — nível {i+1}',p) for i,p in enumerate(ps)],True)
group('tuning','Turbo',[('Turbo — nível único',35)])
group('tuning','Pacotes',[(f'{n} — full tuning {b} blindagem',p) for n,ps in [('Carro',[250,320]),('Moto',[210,280]),('Helicóptero',[210,280])] for b,p in zip(['sem','com'],ps)],True)
group('zt','Pacotes ZT',[('Full sem remap',600),('Full com remap',800)],True)
group('zt','Serviços individuais',[(n,75) for n in ['Kit neon','Kit xenon','Suspensão a ar','Camber','Offset','Escapamento (POPS)','West gate','Purgador']]+[('REMAP',200)])
Path('public/catalog.js').write_text('const CATALOG = '+json.dumps(c,ensure_ascii=False)+';\nif(typeof module!=="undefined")module.exports=CATALOG;')
