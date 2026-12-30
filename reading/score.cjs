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
if(typeof module!=='undefined')module.exports={fields,names,normal,parse,compare};
