'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {calculate}=require('./birth-years.cjs');
const {spawnSync}=require('node:child_process');
const html=fs.readFileSync(path.join(__dirname,'dist/birth-years.html'),'utf8');
for(const tag of ['script','style']){
 const code=html.split('<'+tag+'>')[1].split('</'+tag+'>')[0].replace(/\r\n?/g,'\n');
 const hash=require('node:crypto').createHash('sha256').update(code).digest('base64');
 assert(html.includes(tag+"-src 'sha256-"+hash+"'"),'Check offline '+tag+' integrity');
}
const lib=fs.readFileSync(path.join(__dirname,'birth-years.cjs'),'utf8');
for(const [start,end] of [['function lengthOf(','// Compare complete ages'],['// Compare complete ages','function calculate(']]){
 assert(html.includes(lib.slice(lib.indexOf(start),lib.indexOf(end)).trim()),'Offline and CLI arithmetic must match');
}
const doc={calendar:'new',document:1938,age:27,story:1908,record:1911,recordCalendar:'old'};
const answer=calculate(doc);
assert.equal(answer.primary,'02.01.1910 — 31.12.1911 · новый стиль');
assert.equal(answer.secondary,'20.12.1909 — 18.12.1911 · старый стиль');
assert.deepEqual(answer.checks.map(c=>c.fits),[false,true]);
for(const [record,fits] of [['19.12.1909',false],['20.12.1909',true],['18.12.1911',true],['19.12.1911',false]]){
 assert.equal(calculate({...doc,record}).checks[1].fits,fits);
}
assert.equal(calculate({calendar:'old',document:'28.04.1913',age:18}).primary,'29.04.1894 — 28.04.1895 · старый стиль');
for(const bad of [{age:''},{age:131},{death:1938},{born:1911},{story:'PRIVATE'},{record:'30.02.1900'},{recordCalendar:'x'}]){
 assert.throws(()=>calculate({...doc,...bad}));
}
const example={born:'28.12.1919',registered:'02.01.1920',father:25,mother:30,calendar:'new'};
const [dad,mom]=calculate(example);
assert.equal(dad.intervals[1].primary,'03.01.1894 — 02.01.1895');
assert.equal(dad.intervals[1].secondary,'22.12.1893 — 21.12.1894');
assert.equal(mom.intervals[0].secondary,'17.12.1888 — 16.12.1889');
assert.equal(calculate({calendar:'new',born:1919,registered:'05.01.1919',father:25})[0].intervals[0].primary,'02.01.1893 — 05.01.1894');
assert.equal(calculate({calendar:'old',death:'03.01.1917',age:55}).interval,'04.01.1861 — 03.01.1862');
assert.equal(calculate({calendar:'old',death:'01.03.1900',age:1,unit:'days'}).interval,'29.02.1900');
assert.equal(calculate({calendar:'new',death:'28.02.1900',age:1,unit:'months'}).interval,'01.01.1900 — 31.01.1900');
for(const row of [{},{born:1919},{registered:1918,born:1919,father:25},{born:1920,mother:-1},
 {death:'29.02.1900',age:40},{death:1900,age:10,unit:'year'},{death:1920,age:true},
 {death:1919,age:55,mother:25},{calendar:'mixed',born:1900,mother:20}]){
 assert.throws(()=>calculate({calendar:'new',...row}));
}
function dayNumber([y,m,d],old){
 const a=Math.floor((14-m)/12),b=y+4800-a,c=m+12*a-3;
 return d+Math.floor((153*c+2)/5)+365*b+Math.floor(b/4)+(old?-32083:Math.floor(b/400)-Math.floor(b/100)-32045);
}
const parse=s=>s.split('.').reverse().map(Number);
const leap=(y,old)=>y%4===0&&(old||y%100!==0||y%400===0);
function anniversary([y,m,d],yr,old){
 return dayNumber([yr,m,(m===2&&d===29&&!leap(yr,old))?28:d],old);
}
let n=0;
for(const old of [true,false])for(let year=1582;year<=2026;year++){
 for(const [month,day] of [[1,1],[2,28],[2,leap(year,old)?29:27],[3,1],[12,31]]){
  const born=day+'.'+month+'.'+year,observation=dayNumber([year,month,day],old);
  for(const father of [1,25,100]){
   const row=calculate({calendar:old?'old':'new',born,father})[0].intervals[0];
   const bounds=row.primary.split(' — ').map(parse);
   const other=row.secondary.split(' — ').map(parse);
   for(const i of [0,1]){
    assert.equal(dayNumber(bounds[i],old),dayNumber(other[i],!old));
    assert.equal(bounds[i][0]+father+(1-i),year+(i===0&&month===12?1:0));
   }
   // The boundary is the last candidate whose anniversary has passed, plus
   // one day on the earlier side. Find it by enumerating the source month.
   const last=nAge=>{
    const candidates=[31,leap(year-nAge,old)?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
    let lastDay;
    for(let d=1;d<=candidates;d++){
     const date=[year-nAge,month,d];
     if(anniversary(date,year,old)<=observation)lastDay=dayNumber(date,old);
    }
    return lastDay;
   };
   assert.equal(dayNumber(bounds[0],old),last(father+1)+1);
   assert.equal(dayNumber(bounds[1],old),last(father));
   n++;
  }
 }
}
const run=input=>spawnSync(process.execPath,[path.join(__dirname,'birth-years.cjs')],{input,encoding:'utf8'});
const ok=run(JSON.stringify([example,{calendar:'old',death:1917,age:55}]));
assert.equal(ok.status,0);assert.deepEqual(JSON.parse(ok.stdout)[0],[dad,mom]);
for(const raw of ['PRIVATE',[example,{name:'PRIVATE'}],[]]){
 const bad=run(typeof raw==='string'?raw:JSON.stringify(raw));
 assert.equal(bad.status,1);assert.equal(bad.stdout,'');assert(!bad.stderr.includes('PRIVATE'));
}
console.log('PASS',n,'age windows, both styles, missing dates, two events, months, days, CLI and offline parity');
