'use strict';
const fields=['Номер','Рождение','Крещение','Ребёнок','Имя отца','Имя матери','Фамилия отца'];
function normal(s){return s.trim().toLowerCase().replace(/ё/g,'е').replace(/^(\d+)([мж])$/,'$2$1')}
function parse(raw,page){
 const lines=raw.trim().split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('~~~')&&!x.startsWith('\x60\x60\x60'));
 if(lines.length!==page.ref.length)throw Error('На листе '+page.leaf+' ожидаем '+page.ref.length+' строк. Получено '+lines.length+'. Проверьте пропуски и уберите заголовки.');
 const rows=lines.map((l,i)=>{
  const cells=l.replace(/^\||\|$/g,'').split(/\||\t/).map(x=>x.trim().replace(/^[—–]$/,'-'));
  if(cells.length!==7||cells.some(x=>!x||x.length>64))throw Error('Строка '+(i+1)+'. Нужны семь значений через | или табуляцию. Для пустого поля поставьте дефис.');
  if(!/^(?:[мж]\d{1,3}|\d{1,3}[мж])\??$|^\?$/i.test(cells[0]))throw Error('Строка '+(i+1)+'. Поставьте букву М или Ж рядом с номером. Если не разобрать, поставьте ?.');
  for(let k=1;k<=2;k++){
   let x=cells[k];if(x==='-'||(/^[0-9.?]{1,10}$/.test(x)&&x.includes('?')))continue;
   const m=/^(\d\d?)\.(\d\d?)(?:\.1916)?$/.exec(x);
   if(!m||+m[2]<1||+m[2]>12||+m[1]<1||+m[1]>new Date(Date.UTC(1916,+m[2],0)).getUTCDate())throw Error('Строка '+(i+1)+'. Проверьте дату в графе «'+fields[k]+'». Нужен формат ДД.ММ.');
   cells[k]=m[1].padStart(2,'0')+'.'+m[2].padStart(2,'0');
  }
  if(cells.slice(3).some(x=>!/^[а-яёіѣѳ? -]+$/i.test(x)))throw Error('Строка '+(i+1)+'. Впишите имена кириллицей. Сомнительную букву обозначьте знаком вопроса.');
  return cells;
 });
 const keys=page.ref.map(r=>normal(r[0]));
 const positions=rows.map(r=>keys.indexOf(normal(r[0].replace('?',''))));
 if(positions.some((n,i)=>n>=0&&n!==i)||positions.filter(x=>x<0).length>1)
  throw Error('Номера не соответствуют порядку строк на листе. Проверьте выбранный скан, повторы и порядок сверху вниз.');
 return rows;
}
function compare(page,rows){
 const demo=!rows,items=[];
 page.ref.forEach((row,i)=>row.forEach((ref,k)=>{
  const a=demo?page.a[i][k]:rows[i][k],b=demo?page.b[i][k]:ref;
  const disputed=ref.includes('?')||row[0]==='Ж13'&&k===1;
  const index=(!demo&&disputed)||a.includes('?')||b.includes('?')?2:a==='-'&&b==='-'?3:normal(a)===normal(b)?0:1;
  const bothVsRef=demo&&index===0&&!disputed&&normal(a)!==normal(ref);
  items.push({page,id:row[0],pos:i+1,k,a,b,ref,index,disputed,bothVsRef});
 }));
 return items;
}
const names=['Совпало','Различается','Есть сомнение','Оба пусты'];
function surnameList(pages){
 const labels=new Map();
 for(const p of pages)for(const data of [p.ref,p.a,p.b])for(const line of data){
  const surname=line[6].replace(/\?+$/,'');
  if(surname&&surname!=='-'&&!surname.includes('?')&&!labels.has(normal(surname)))labels.set(normal(surname),surname);
 }
 return [...labels.values()].sort((a,b)=>a.localeCompare(b,'ru'));
}
function surnameReport(pages,query){
 const key=normal(query);
 const name=surnameList(pages).find(n=>normal(n)===key);
 if(!name)throw Error('Выберите фамилию из шести разворотов. Список доступен по команде --surnames.');
 const rows=[];
 for(const page of pages)page.ref.forEach((r,i)=>{
  const readings=[page.a[i][6],page.b[i][6],r[6]];
  const matches=readings.map(s=>normal(s)===key?'exact':normal(s.replace(/\?+$/,''))===key?'uncertain':'other');
  if(matches.every(x=>x==='other'))return;
  rows.push({leaf:page.leaf,row:i+1,number:r[0],child:r[3],baptism:r[2],url:page.url,
    first:readings[0],second:readings[1],reference:r[6],matches,
    review:matches.some(x=>x!=='exact')});
 });
 const labels=['Чтение А','Чтение Б','Указатель'];
 const totals=labels.map((source,i)=>({source,exact:rows.filter(r=>r.matches[i]==='exact').length,
   uncertain:rows.filter(r=>r.matches[i]==='uncertain').length}));
 const note='ГАСО, ф. 6, оп. 11, д. 403. Только графа фамилии отца на шести разворотах. Вопросительный знак означает сомнение. Совпадение не доказывает родство. Дата крещения и имя ребёнка взяты из рабочего указателя.';
 return {name,rows,totals,note};
}
function surnameMarkdown(report){
 const out=['# '+report.name+' · Верхние Серги, 1916','',report.note,'',
   'Строк для проверки — '+report.rows.length+'. Каждую строку учитываем один раз. Регистр и е/ё не различаем.',''];
 for(const t of report.totals)out.push('- '+t.source+' — без вопроса '+t.exact+', с вопросом '+t.uncertain);
 for(const r of report.rows)out.push('','## '+r.number+' · '+r.child+' · крещение '+r.baptism,'',
   '[Лист '+r.leaf+' об., строка '+r.row+']('+r.url+')','',
   'А — '+r.first+' · Б — '+r.second+' · указатель — '+r.reference,'',
   r.review?'Есть расхождение или сомнение.':'Все три написания совпали.',
   '- [ ] Сверить фамилию по оригиналу и соседним буквам.');
 return out.join('\n');
}
function scanSummary(data,name){
 const {names,thresholds,pages}=data;
 const idx=names.findIndex(n=>normal(n)===normal(name));
 if(idx===-1)throw Error('Для этого опыта выберите одну из фамилий из --scan-names.');
 const candidates=[],references=[];
 const pairIds=new Set();
 for(const p of pages){
  const evidence=p.marks.find(m=>m[0]===idx);
  const control=p.control.find(c=>c[0]===idx);
  const row={leaf:p.leaf,url:'https://metriki.gaso-ural.ru/show/images/'+p.scan+'/',number:control?.[1]||''};
  if(evidence){
   const [,side,y,score]=evidence;
   row.side=side==='L'?'слева':side==='R'?'справа':'на листе';
   row.percent=y;row.score=score;
   row.level=score>=thresholds.t2?'высокий':'возможный';
   const note=p.review?.find(c=>c[0]===idx);
   if(note){
    row.review=note[1];
    if(row.review==='added'){row.number=note[2];row.baptism=note[3]}
   }
   candidates.push(row);
   if(control)pairIds.add(p.scan);
  }
  if(control){
   row.check=control[2];
   references.push(row);
  }
 }
 return {name:names[idx],candidates,references,pairs:pairIds.size,located:references.filter(r=>r.check==='father').length};
}
function scanStats(data){
 const rows=data.names.map(n=>scanSummary(data,n));
 const sum=f=>rows.reduce((n,r)=>n+f(r),0);
 return {pages:data.pages.length,names:rows.length,checks:data.pages.length*rows.length,
   total:sum(r=>r.candidates.length),controls:sum(r=>r.references.length),
   pairs:sum(r=>r.pairs),located:sum(r=>r.located),other:sum(r=>r.candidates.length-r.pairs),
   reviewed:sum(r=>r.candidates.filter(x=>x.review).length),
   added:sum(r=>r.candidates.filter(x=>x.review==='added').length),
   unclear:sum(r=>r.candidates.filter(x=>x.review==='unclear').length),
   high:sum(r=>r.candidates.filter(x=>x.level==='высокий').length),
   highPairs:sum(r=>r.candidates.filter(x=>x.level==='высокий'&&x.check).length),
   highLocated:sum(r=>r.candidates.filter(x=>x.level==='высокий'&&x.check==='father').length)};
}
function scanPicks(s){
 // Keep every original score in JSON. Rejected and unclear rows are not search results.
 return s.candidates.filter(r=>!r.review||r.review==='added').sort((a,b)=>
   Number(b.review==='added')-Number(a.review==='added')||Number(!!b.number)-Number(!!a.number)||a.leaf-b.leaf);
}
function scanLabel(row){
 if(row.review==='added'){
  const caution=row.number==='Ж168'?' На скане читается Клавдия, в указателе — Пелагия.':row.number==='М6'||row.number==='Ж64'?' Имя матери требует сверки.':'';
  return 'Дополнение · '+row.number+'. Крещение '+row.baptism+'. Фамилия прочитана в строке отца.'+caution;
 }
 if(row.check==='father')return 'Рамка на строке отца в '+row.number+'.';
 if(row.check==='godparent')return 'В указателе '+row.number+', рамка у восприемников.';
 if(row.check==='other')return 'В указателе '+row.number+', рамка в другом месте.';
 if(row.check==='miss')return 'Отец указан в '+row.number+'. Проверьте вручную.';
 return 'Проверьте роль по заголовку графы.';
}
function scanMarkdown(data,s){
 const out=['# '+s.name+' · поиск по сканам, Верхние Серги, 1916','',
  'ГАСО, ф. 6, оп. 11, д. 403. Сверка готового прогона DeepHoard по '+data.pages.length+' разворотам. Для каждого разворота оставлено одно место с наибольшим баллом по этой фамилии, если оно достигло нижнего порога.','',
  'Процент показывает расстояние от верхнего края. Рамка может попасть на другую запись. Фамилии в указателе заполнены частично. Отсутствие отметки не исключает человека.',''];
 out.push('Крещение указано по старому стилю. Дополнения получены после проверки и не входят в исходный контроль.','');
 for(const r of scanPicks(s))out.push('- [ ] [Лист '+r.leaf+' об.]('+r.url+') · '+r.side+', около '+r.percent+'% сверху. '+scanLabel(r));
 const misses=s.references.filter(r=>r.check==='miss');
 if(misses.length){
  out.push('','## Дополнительно сверить по указателю','');
  for(const r of misses)out.push('- [ ] [Лист '+r.leaf+' об.]('+r.url+') · '+r.number+'.');
 }
 out.push('','[Как читать графы](https://moya-rodoslovnaya.ru/test-ii-metricheskie-knigi.html#deephoard)','','Не приписывайте родство по одному совпадению фамилии. Сверьте роль, имя ребёнка, родителей и даты.');
 return out.join('\n');
}
if(typeof module!=='undefined')module.exports={fields,names,normal,parse,compare,surnameList,surnameReport,surnameMarkdown,scanSummary,scanStats,scanMarkdown};
