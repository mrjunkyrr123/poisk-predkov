'use strict';
const assert=require('node:assert/strict');
const lookup=require('./sources.js'), rows=require('./book.js');
const pair="0 HEAD\n1 SOUR TEST\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Алексей\n1 BIRT\n2 DATE 19 FEB 1916\n2 PLAC Верхние Серги\n1 FAMC @F1@\n0 @I2@ INDI\n1 NAME Николай\n1 FAMS @F1@\n0 @I3@ INDI\n1 NAME Анна\n1 FAMS @F1@\n0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@\n0 TRLR";
const select=text=>lookup.outline(text).plans.flatMap(r=>r.book||[]);
const result=select(pair);
assert.deepEqual(result.map(x=>[x.id,x.style,x.checks,x.scan.split('/').at(-2)]),[
 ['М15','new',['имя отца отличается','имя матери отличается'],'1343990'],
 ['М16','new',['имя отца совпадает','имя матери совпадает'],'1344079']
]);
for(const mod of ['Нижние Серги','Серги','Верхние Серги, Самарская область','Верхние Серги и Нижние Серги'])assert.equal(select(pair.replace('Верхние Серги',mod)).length,0);
for(const day of ['1916','ABT 19 FEB 1916','FEB 1916','@#DJULIAN@ 19 FEB 1916','19 FEB 2016'])assert.equal(select(pair.replace('19 FEB 1916',day)).length,0);
assert.deepEqual(select(pair.replace('Алексей','Другоеимя')),[]);
assert.deepEqual(select(pair.replace('19 FEB 1916','@#DJULIAN@ 6 FEB 1916')).map(x=>x.id),['М15','М16']);
assert.deepEqual(select(pair.replace('19 FEB 1916','@#DGREGORIAN@ 19 FEB 1916')).map(x=>x.id),['М15','М16']);
assert.deepEqual(select(pair.replace('Алексей','Александр').replace('19 FEB','23 AUG')).map(x=>[x.id,x.style]).sort(),[['М101','new'],['М106','old']]);
assert.deepEqual(select(pair.replace('Алексей','Александра').replace('19 FEB','2 NOV')).map(x=>x.id),['Ж170','Ж171']);
for(const extra of ['2 PEDI adopted','2 STAT disproven','1 ADOP']){
 const report=select(pair.replace('1 FAMC @F1@','1 FAMC @F1@\n'+extra));
 assert.equal(report.length,2);assert(report.every(x=>!x.checks.length));
}
const hidden=pair.replace('Алексей','Алексей /Тайный/').replace('Николай','Тестовыйотец /Приватный/').replace('1 FAMC','1 NOTE Записочка\n1 FAMC');
const md=lookup.markdown(lookup.outline(hidden),false);
assert(!/Тайный|Приватный|Тестовыйотец|Записочка/.test(md));
assert(md.includes('#zapis-m16')&&md.includes('#zapis-m15'));
// The father's surname must be explicit, unambiguous and linked. Do not copy
// the surname of the child or a married name into the comparison.
const trio=pair.replace('Алексей','Сергей /Тайный/').replace('19 FEB 1916','@#DGREGORIAN@ 18 OCT 1916').replace('Николай','Николай /Сидоров/').replace('Анна','Мария');
const variants=select(trio);
assert.deepEqual(variants.map(x=>x.id),['М124','М125','М126']);
assert(variants.every(x=>x.variant));
assert.deepEqual(variants[1].checks,['имя отца совпадает','имя матери совпадает','фамилия отца совпадает']);
assert(variants[0].checks.every(s=>!s.includes('фамилия')));
assert(select(trio.replace('Сергей','Сергий')).every(x=>!x.variant));
assert.deepEqual(select(trio.replace('Сергей','Серёжа')),[]);
assert(select(trio.replace(' /Сидоров/','\n2 SURN СИДОРОВ'))[1].checks.includes('фамилия отца совпадает'));
assert(select(trio.replace('Сидоров','Приватный'))[1].checks.includes('фамилия отца отличается'));
for(const edit of [
 'Николай','Николай /Сидоров/\n2 SURN Другой','Николай /Сидоров/\n1 NAME Николай /Другой/',
 'Николай\n2 _MARNM Сидоров','Николай /Сидоров/\n2 SURN Сидоров\n3 CONC ский',
 'Николай /Сидоров (Второй)/','Николай /Сидоров'
])assert(!select(trio.replace('Николай /Сидоров/',edit))[1].checks.some(x=>x.includes('фамилия')),edit);
for(const extra of ['2 PEDI adopted','2 STAT disproven','1 ADOP','1 _FREL adopted','2 PEDI birth\n2 PEDI birth','2 _MREL foster']){
 const report=select(trio.replace('1 FAMC @F1@','1 FAMC @F1@\n'+extra));
 assert.equal(report.length,3);assert(report.every(x=>!x.checks.length),extra);
}
const elizabeth=pair.replace('Алексей','Елизавета').replace('19 FEB 1916','@#DJULIAN@ 12 OCT 1916').replace('Николай','Степан /Карпов/').replace('Анна','Елена');
const eliz=select(elizabeth).find(x=>x.id==='Ж154');
assert(eliz.variant&&eliz.checks.includes('имя отца имеет вариант написания')&&eliz.checks.includes('фамилия отца совпадает'));
const report=lookup.markdown(lookup.outline(trio.replace('Сидоров','Приватный')),false);
assert(!/Тайный|Приватный/.test(report));
assert(report.includes('Возможный вариант имени ребёнка')&&report.includes('фамилия отца отличается'));
console.log('PASS three Sergeys, two Elizabeths, surname provenance, adoption, spelling and privacy');
assert.equal(rows.length,354);
let tests=0,ambiguous=0;
for(const [id,name,,,,birth,baptism,newBirth,newBaptism,,url] of rows){
 for(const [tag,style,date] of [['BIRT','JULIAN',birth],['BIRT','GREGORIAN',newBirth],['CHR','JULIAN',baptism],['BAPM','GREGORIAN',newBaptism]]){
   const [y,m,d]=date.split('-');
   const gedDate=+d+' '+'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[+m-1]+' '+y;
   const file=pair.replace('Алексей',name).replace('1 BIRT','1 '+tag).replace('19 FEB 1916','@#D'+style+'@ '+gedDate);
   const item=lookup.outline(file).plans[0];
   assert(item?.book?.some(x=>x.id===id&&x.scan===url),id+' '+gedDate+' '+tag);
   assert(item.sources.some(x=>x.url===url),id+' '+tag+' missing leaf');
   const expected=rows.filter(r=>(r[1]===name||(name==='Пелагия'&&r[0]==='Ж168'))&&r[(tag==='BIRT'?5:6)+(style==='GREGORIAN'?2:0)]===date).map(r=>r[0]);
   assert.deepEqual(item.book.map(x=>x.id),expected);
   if(expected.length>1)ambiguous++;
   tests++;
 }
}
for(const child of ['Клавдия','Пелагия']){
 const sample=pair.replace('Алексей',child).replace('19 FEB 1916','@#DJULIAN@ 30 OCT 1916').replace('1 BIRT','1 CHR');
 assert.deepEqual(select(sample).map(r=>[r.id,r.surname]),[['Ж168','Гаврилов']]);
 assert.match(lookup.markdown(lookup.outline(sample),false),/Клавдия.+Пелагия/);
}
console.log('PASS',tests,'lookups from public index, including',ambiguous,'ambiguous input cases, adoption, private fields, controls');

// Assert equality, not just inclusion. A stale date can point to an unrelated family.
let dayChecks=0;
for(const [tag,style,col] of [['BIRT','JULIAN',5],['CHR','JULIAN',6],['BIRT','GREGORIAN',7],['BAPM','GREGORIAN',8]]){
 for(let d=Date.UTC(1915,11,1);d<Date.UTC(1917,0,14);d+=86400000){
   const iso=new Date(d).toISOString().slice(0,10);
   const [y,m,day]=iso.split('-');
   const label='@#D'+style+'@ '+Number(day)+' '+'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[Number(m)-1]+' '+y;
   const file=pair.replace('1 NAME Алексей\n','').replace('1 BIRT','1 '+tag).replace('19 FEB 1916',label);
   const expected=[...new Set(rows.filter(r=>r[col]===iso).map(r=>r[10]))].sort();
   const links=lookup.outline(file).plans.flatMap(r=>r.sources.map(s=>s.url)).filter(s=>s.includes('/show/images/')).sort();
   assert.deepEqual(links,expected,tag+' '+label);
   dayChecks++;
 }
}
console.log('PASS',dayChecks,'date-only controls, exact sets of matching scans');
