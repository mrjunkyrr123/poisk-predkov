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
   const expected=rows.filter(r=>r[1]===name&&r[(tag==='BIRT'?5:6)+(style==='GREGORIAN'?2:0)]===date).map(r=>r[0]);
   assert.deepEqual(item.book.map(x=>x.id),expected);
   if(expected.length>1)ambiguous++;
   tests++;
 }
}
console.log('PASS',tests,'lookups from public index, including',ambiguous,'ambiguous input cases, adoption, private fields, controls');
