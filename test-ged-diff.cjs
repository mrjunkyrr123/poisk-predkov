'use strict';
const assert=require('node:assert/strict'),T=require('./transfer.js'),D=require('./ged-diff.js');
const run=(a,b)=>D.compare(D.scan(a,T),D.scan(b,T));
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
