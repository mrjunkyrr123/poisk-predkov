from pathlib import Path
import base64,hashlib,json,re,runpy
root=Path(__file__).resolve().parent
r=root
s=runpy.run_path(str(r/'archive-clues/scripts/find.py'))
data=[]
for row in s['rows']('sergi.tsv'):
 n=row['number']
 assert re.fullmatch('[МЖ][0-9]+',n) and re.fullmatch(r'https://metriki\.gaso-ural\.ru/show/images/\d+/',row['url'])
 fa,mo=row['father'],row['mother']
 names=[set(s['forms'](row[key])) if row[key] else set() for key in ('child','father','mother')]
 if n=='Ж168':names[0].add('пелагия')
 if n=='М31':
  names[1].update(['иоанн','иван','осип','иосиф'])
  fa=''
 if n in ('М6','Ж64'):mo=''
 if fa and row['father_surname']:fa+=' '+row['father_surname']
 if n=='Ж36':fa='Иоанн Василиев Округин'
 assert all(not x or re.fullmatch(r'[А-ЯЁ][а-яё]+(?:[- ][А-ЯЁ][а-яё]+)*',x)for x in [fa,mo,row['child']])
 note=list(s['date_lines'](row))
 if n in ('М6','Ж64'):note.append('Имя матери в указателе — '+row['mother']+'. До сверки оставлено за пределами схемы.')
 if n=='М56':note.append('Иоанн Округин в этой записи крёстный. Отец Стефана — Илия Карпов.')
 if n=='Ж36':note.append('В М56 Округин записан крёстным. Этого недостаточно, чтобы считать Стефана братом Антонины.')
 data.append(dict(id=n,child=row['child'],father=fa,mother=mo,names=[sorted(ns)for ns in names],leaf=row['leaf'],url=row['url'],ref=f"ГАСО, ф. 6, оп. 11, д. 403, л. {row['leaf']}. Верхние Серги. Введенская церковь, запись {n}.",dates=[x.isoformat() for x in s['readings'](row,'birth')],lines=[x.removeprefix('- ') for x in note]))
assert len(data)==len({x['id'] for x in data})==354
assert len({x['url']for x in data})==76
def literal(v):
 return json.dumps(v,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
t=(root/'book.template.html').read_text('utf8').replace('@ROWS@',literal(data)).replace('@EXAMPLE@',literal((r/'antonina.md').read_text('utf8')))
script=t.split('<script>')[1].split('</script>')[0]
t=t.replace('@HASH@',base64.b64encode(hashlib.sha256(script.encode()).digest()).decode())
(r/'book-tree.html').write_bytes(t.encode())
print('354 rows',len(t.encode()),'bytes')
