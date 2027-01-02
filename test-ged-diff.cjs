'use strict';
const assert=require('node:assert/strict'),T=require('./transfer.js'),D=require('./ged-diff.js');
const run=(a,b)=>D.compare(D.scan(a,T),D.scan(b,T));
// Two independently maintained trees. Hints never become UID pairs or propagate.
{
 const a=D.familyExample(false),b=D.familyExample(true);
 const check=(l,r)=>run(l,r).rows.filter(row=>row.kind==='family');
 const result=run(a,b);
 assert.equal(result.paired,0);
 assert.equal(check(a,b).length,1);
 const [row]=check(a,b);
 assert.deepEqual([row.a.number,row.b.number,row.changes,row.other],[1,3,['дата рождения'],[0,1]]);
 assert.deepEqual(row.support,[{role:'ребёнок',a:2,b:2,uid:false}]);
 assert.match(D.line(row,true),/1878.*1879/);
 assert(!/Пробн|Степан|Анна|Нина|1878|1879|1908|1904|@N|@A/.test(D.line(row)+D.markdown(result)));
 assert(D.hasDate(result));assert.equal(check(b,a).length,1);
 const add=(s,lines)=>s.replace('0 TRLR',lines+'\n0 TRLR');
 const big=add(b,Array.from({length:129},(_,i)=>'0 @EXT'+i+'@ INDI\n1 NAME Имя'+i+' /Фамилия/').join('\n'));
 assert.equal(run(a,big).fresh,132);assert.equal(check(a,big).length,1);
 assert.equal(check(a,b.replace('1879','1878').replace('1908','1909'))[0].support[0].role,'взрослый');
 const uid=(s,n)=>s.replace('1 NAME Анна','1 UID '+n+'\n1 NAME Анна');
 assert.equal(check(uid(a,'T'),uid(b,'T').replace('1908','1909'))[0].support[0].uid,true);
 assert.equal(check(uid(a,'T'),add(uid(b,'T'),'0 @D@ INDI\n1 UID T')).length,0);
 assert.equal(check(a.replace('1 NAME Степан','1 SEX M\n1 NAME Степан'),b.replace('1 NAME Степан','1 SEX F\n1 NAME Степан')).length,0);
 assert.equal(check(a.replace('1908','ABT 1908'),b.replace('1908','ABT 1908')).length,0);
 for(const wrong of ['31 FEB 1900','1 XYZ 1900','0000']){
  assert.equal(check(a.replace('10 MAY 1908',wrong),b.replace('10 MAY 1908',wrong)).length,0);
 }
 for(const changed of [
   b.replace('1 CHIL @N2@\n','').replace('1 FAMC @F1@\n0 @N3@','0 @N3@'),
   b.replace('1908','1909'),b.replace('Анна','Мария'),
   b.replace('Степан','Стефан'),add(b,'0 @D@ INDI\n1 NAME Степан /Пробный/'),
   add(b,'0 @D@ INDI\n1 NAME Анна /Пробная/\n1 BIRT\n2 DATE 10 MAY 1908'),
   b.replace('1 NAME Степан','1 NAME Семён /Пробный/\n1 NAME Степан'),
   b.replace('2 DATE 1879','2 DATE 1879\n2 DATE 1878'),
   b.replace('1879','1878')
 ])assert.equal(check(a,changed).length,0);
 assert.equal(check(a.replace('Степан','Неизвестный'),b.replace('Степан','Неизвестный')).length,0);
 console.log('PASS family date, 132 people, both directions, conflicting UID, ambiguous names, dates, redaction');
}
const old=D.example(false),fresh=D.example(true);
const demo=run(old,fresh);
assert.deepEqual([demo.old,demo.fresh,demo.paired],[3,3,2]);
assert.deepEqual(demo.rows.map(r=>[r.kind,r.a?.number,r.b?.number]),[['changed',2,1],['old',3,undefined],['fresh',undefined,2]]);
assert.deepEqual(demo.rows[0].changes,['дата рождения']);
assert(!/Анна|Лесн|Нина|Иван|Вера|NOV|DEMO|@I/.test(D.markdown(demo)));
assert.match(D.line(demo.rows[0],true),/1911.*1910/);
const swap=old.replaceAll('@I1@','@I4@').replaceAll('@I2@','@I1@').replaceAll('_UID','UID');
assert.equal(run(old,swap).rows.length,0);
const missing=old.replace(/^1 _UID.*\n/gm,'');
assert.equal(run(missing,missing).paired,0);
const place=run(missing,missing.replace('2 DATE 1880','2 DATE 1880\n2 PLAC Секрет'));
assert.deepEqual(place.rows[0].changes,['место рождения']);
assert.equal(place.rows[0].kind,'hint');
assert(!D.markdown(place).includes('Секрет'));
assert.match(D.line(place.rows[0],true),/Секрет/);
assert.deepEqual(run(missing,missing).rows.map(r=>r.kind),['hint','hint','hint']);
assert.equal(run(old,old.replace('DEMO-B','DEMO-A')).paired,1);
assert.equal(run(old,old.replace('DEMO-A','DEMO-A\n1 UID DEMO-C')).paired,1);
assert.equal(run(old,old.replace('DEMO-A','demo-a')).paired,2);
const twins=missing.replace('Нина','Анна').replace('1906','04 NOV 1911');
assert.deepEqual(run(twins,twins).rows.map(r=>r.kind),['hint','manual','manual','manual','manual']);
const family=id=>old.replace('0 TRLR','0 @F1@ FAM\n1 HUSB @I'+id+'@\n1 CHIL @I2@\n0 TRLR');
assert.match(D.markdown(run(family(1),family(3))),/состав взрослых/);
assert.match(D.markdown(run(family(1),old)),/число взрослых/);
assert.match(D.markdown(run(family(1),family(1).replace('DEMO-A','DEMO-Z'))),/нужно сопоставить/);
assert.throws(()=>run(old,family(5)));
assert.throws(()=>run(old,'bad'));
assert.throws(()=>run(old,old.replace('@I2@','@I1@')));
const many=n=>['0 HEAD',...Array.from({length:n},(_,i)=>'0 @I'+i+'@ INDI\n1 UID UID-'+i+'\n1 NAME Секрет /Тест/'),'0 TRLR'].join('\n');
assert.equal(run(many(2000),many(2000)).paired,2000);
assert.throws(()=>run(old,many(2001)));
console.log('PASS equal totals, shuffled pointers, dates, duplicates, UID conflicts, twins, parent sets, anonymous checklist, invalid files, 2000');

const styleA=D.styleExample(false),styleB=D.styleExample(true);
const checkStyle=run(styleA,styleB);
assert(D.hasDate(checkStyle));
assert.match(D.line(checkStyle.rows[0],true),/ст\. ст\. · 30 декабря 1915.*н\. ст\. · 12 января 1916.*один день по явно/);
assert.match(D.markdown(checkStyle),/один день по явно.*|проверка даты/);
assert.match(D.markdown(checkStyle),/via=geddatefile#sverka/);
assert(!/1915|1916|Мария|Примерова|DEMO|JAN|DEC|@I/.test(D.markdown(checkStyle)));
const v7=(s)=>s.replace(/@#D(\w+)@/,'$1').replace('_UID','UID');
const plain=(s)=>s.replace(/@#D\w+@ /,'');
assert.match(D.markdown(run(v7(styleB),v7(styleA))),/один день по явно/);
assert.match(D.markdown(run(plain(styleA),plain(styleB))),/возможен пересчёт/);
assert.match(D.markdown(run(styleA,plain(styleB))),/если запись без метки/);
for(const event of ['DEAT','CHR','BAPM'])assert.match(D.markdown(run(styleA.replace('BIRT',event),styleB.replace('BIRT',event))),/один день по явно/);
for(const [a,b] of [
 [styleA.replace('JULIAN','GREGORIAN'),styleB],
 [styleA,styleB.replace('GREGORIAN','JULIAN')],
 [styleA.replace('BIRT','CHR'),styleB.replace('BIRT','BAPM')],
 [styleA.replace('BIRT','BIRT\n1 BIRT'),styleB],
 [styleA.replace('0 TRLR','3 PHRASE uncertain\n0 TRLR'),styleB],
 [styleA.replace('0 TRLR','2 DATE 30 DEC 1915\n0 TRLR'),styleB],
 ...['ABT 30 DEC 1915','BET 30 DEC 1915 AND 31 DEC 1915','BEF 30 DEC 1915','JAN 1900','32 DEC 1915','29 DEC 1915'].map(x=>[plain(styleA).replace('30 DEC 1915',x),styleB])
])assert(!/один день|возможен пересчёт/.test(D.markdown(run(a,b))));
for(const result of [run(styleA,styleA),run(styleA,styleB.replace('1 _UID DEMO-STYLE\n','')),run(styleA,styleA.replace('Мария','Ирина'))]){
 assert(!D.hasDate(result));assert(!D.markdown(result).includes('geddatefile'));
}
for(const [a,b] of [['1 FEB 1918','14 FEB 1918'],['29 FEB 1900','13 MAR 1900'],['31 DEC 1699','10 JAN 1700'],['JULIAN 31 APR 1910','14 MAY 1910']])assert.equal(D.calendar(a,b),'');
// Enumerate the two calendars independently from one known day.
const monthNames='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
const greg=t=>{const d=new Date(t);return 'GREGORIAN '+[d.getUTCDate(),monthNames[d.getUTCMonth()],d.getUTCFullYear()].join(' ')};
let epoch=Date.UTC(1700,0,11),tested=0;
for(let year=1700;year<=1918;year++)for(let m=0;m<(year===1918?1:12);m++){
 const days=[31,year%4===0?29:28,31,30,31,30,31,31,30,31,30,31][m];
 for(let day=1;day<=days;day++){
  const jul='JULIAN '+[day,monthNames[m],year].join(' ');
  assert(D.calendar(jul,greg(epoch)),jul);
  epoch+=86400000;
  assert.equal(D.calendar(jul,greg(epoch)),'',jul);tested++;
 }
}
assert.equal(greg(epoch),'GREGORIAN 14 FEB 1918');
console.log('PASS explicit calendars, uncertain dates, events, redacted Markdown and '+tested+' days plus negative controls');
