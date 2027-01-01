'use strict';
const assert=require('node:assert/strict'),P=require('./people-json.js'),T=require('./transfer.js'),L=require('./lineage.js');
const parse=люди=>P.parse(JSON.stringify({люди}));
const person=(id,info={})=>({id,имя:'Учебный '+id,...info});
const ok=P.parse('\ufeff'+P.example());
assert.equal(ok.edges[1].level,'версия');
assert.match(ok.edges[1].note,/Уточните ссылку/);
const trial=parse([person('x',{отец:{id:'b',уровень:'Секрет',источник:'PRIVATE',почему:'PRIVATE'},годы:'1880–1810'}),person('b')]);
assert.equal(trial.people[0].dates,null);
assert.equal(trial.edges[0].level,'не указан или неизвестен');
assert.doesNotMatch(P.review(trial,new Set()),/PRIVATE|Секрет|Учебный|1880|1810/);
for(const raw of ['','not json','{}','[]','{"люди":[]}','{"люди":[{"id":"a","имя":"А","\\u0069d":"b"}]}',
 '{"люди":[{"id":"x","имя":"А","мать":{"id":"b","id":"c"}},{"id":"c","имя":"М"}]}'])
 assert.throws(()=>P.parse(raw));
for(const invalid of [
 [null],[person('a'),person('a')],[person('a',{отец:{id:'a'}})],[person('a',{мать:'b'})],
 [person('a',{отец:{id:'b'}})],[person('a',{мать:{id:'b'},отец:{id:'b'}}),person('b')],
 [person('a',{отец:{id:'b'}}),person('b',{мать:{id:'a'}})],
 [person('a',{мать:{id:'b'}}),person('b',{мать:{id:'c'}}),person('c',{мать:{id:'a'}})],
 [person('a',{имя:'X\n0 TRLR'})],[person('a',{имя:'@I1@'})],[person('a',{имя:'A/B/'})],
 [person('a',{имя:'\u202e'})],[person('a',{имя:'\u0000'})],[person('a',{имя:'x'.repeat(121)})],
 Array.from({length:2001},(_,i)=>person(String(i)))
])assert.throws(()=>parse(invalid));
assert.throws(()=>P.parse('я'.repeat(3200000)));
assert.throws(()=>P.gedcom(ok,new Set([5])));
const safe=parse([person('constructor',{отец:{id:'__proto__'}}),person('__proto__')]);
assert.equal(safe.edges.length,1);
async function verify(m,chosen){
 const file=P.gedcom(m,chosen);
 assert(!/PRIVATE|крёстной|ок\.|версия|там же|МАРКЕР|первая строка/.test(file));
 const {warnings,changes,lineage}=await T.convert(file,L.index);
 assert.deepEqual(warnings,[]);
 assert.equal(changes.links.length,chosen.size);
 assert.deepEqual(changes.people.map(x=>x.profile.name),m.people.map(p=>p.name));
 const parents=m.people.map(()=>[]);
 for(const i of chosen){
   const {parent,child}=m.edges[i];
   parents[child].push(parent);
 }
 const id=n=>changes.people[n].id;
 for(let i=0;i<Math.min(10,parents.length);i++){
   const all=new Set(parents[i]);
   for(const p of all)for(const grand of parents[p])all.add(grand);
   assert.deepEqual(new Set(lineage.trace(id(i)).ancestors),new Set([...all].map(id)));
 }
 assert(changes.links.every(l=>l.type==='parent'));
 assert.doesNotMatch(P.review(m,chosen).replace(/№ \d+/g,''),/Анна|Иван|Марфа|Примеров|1898|1971|Учебный лист|PRIVATE|ок\./);
 return {changes,file};
}
(async()=>{
 for(const a of [[],[0],[1],[0,1]]){
   const {changes}=await verify(ok,new Set(a));
   assert.equal(changes.people[0].profile.dates,'1898 — 1971');
   assert.equal(changes.people[1].profile.dates,'');
 }
 const relation=id=>({id,уровень:'твердо',источник:'МАРКЕР',почему:'первая строка'});
 const pair={отец:relation('f'),мать:relation('m'),годы:'1905–1979'};
 const k=parse([person('a',pair),person('b',pair),person('f',{отец:relation('g'),мать:relation('h')}),person('m'),person('g'),person('h')]);
 for(let mask=0;mask<64;mask++)await verify(k,new Set(k.edges.map((_,i)=>i).filter(i=>mask>>i&1)));
 const {file}=await verify(k,new Set([0,1,2,3,4,5]));
 // Two separate parent records from an unknown generator stay outside the proof diagram.
 const alt=await T.convert(file.replace('1 SOUR MOYAJ','1 SOUR OTHER'),L.index);
 assert.equal(alt.lineage.trace(alt.changes.people[0].id).ancestors.length,0);
 const huge=parse([person('f'),person('m'),...Array.from({length:1998},(_,i)=>person(String(i),pair))]);
 await verify(huge,new Set(huge.edges.map((_,i)=>i)));
 console.log('PASS JSON validation, anonymous review, explicit links, 64 sibling/grandparent selections, no partners, 2000 people / 3996 links');
})().catch(err=>{console.error(err);process.exitCode=1});
