'use strict';
const assert=require('node:assert/strict');
const Shared=require('./common.js'),Transfer=require('./transfer.js'),Lineage=require('./lineage.js');
async function edges(s){return (await Transfer.convert(s,Lineage.index)).lineage.relations()}
(async()=>{
 const record=await edges(Shared.record());
 assert.deepEqual(record.map(e=>[e.child,e.parent]).sort(),[[1,2],[1,3],[4,2],[4,3],[5,2],[5,3]]);
 assert.deepEqual(record.filter(e=>!e.review).map(e=>e.child),[1,1]);
 for(const [x,y] of [[1,4],[1,5],[4,5]]){
   const roots=Shared.compare(record,x,y);
   assert.deepEqual(roots.map(p=>p.number),[2,3]);
   assert(roots.every(p=>p.paths.every(path=>path.length===1)));
 }
 const sample=Shared.example(),links=await edges(sample);
 const [pair]=Shared.compare(links,1,2);
 assert.equal(pair.number,9);
 assert.deepEqual(pair.paths.map(p=>p.map(e=>e.child)),[[1,3,5,7],[2,4,6,8]]);
 assert.deepEqual(pair.paths.flat().filter(e=>e.review).map(e=>e.child),[6]);
 assert.match(Shared.kind(pair),/Четвероюрод/);
 assert.match(Shared.kind(Shared.compare(links,5,6)[0]),/Двоюрод/);
 assert.match(Shared.kind(Shared.compare(links,1,3)[0]),/Прямая/);
 assert.match(Shared.kind(Shared.compare(links,1,4)[0]),/Разное/);
 assert.deepEqual(Shared.compare(links,1,1),[]);
 assert.deepEqual(Shared.compare(links.filter(e=>e.child!==6),1,2),[]);
 const md=Shared.markdown(pair,false,true);
 assert.equal((md.match(/- \[ \]/g)||[]).length,8);
 assert(!/Учебная|Лидия|Вера|@I\d|Ирина/.test(md));
 const disputed=await edges(sample.replace('2 PEDI birth','2 PEDI birth\n2 STAT challenged'));
 assert.deepEqual(Shared.compare(disputed,1,2),[]);
 const adopted=await edges(sample.replace('2 PEDI birth','2 PEDI adopted'));
 assert.deepEqual(Shared.compare(adopted,1,2),[]);
 assert.match(Shared.kind(Shared.compare(adopted,1,2,true)[0]),/приёмное/);
 const twins=await edges(['0 HEAD','1 SOUR SYNTHETIC','1 CHAR UTF-8','0 @A@ INDI','1 NAME А','1 FAMC @F@',
   '0 @B@ INDI','1 NAME Б','1 FAMC @F@','0 @C@ INDI','1 NAME В','1 FAMS @F@','0 @D@ INDI','1 NAME Г',
   '1 FAMS @F@','0 @F@ FAM','1 WIFE @C@','1 HUSB @D@','1 CHIL @A@','1 CHIL @B@','0 TRLR'].join('\n'));
 assert.deepEqual(Shared.compare(twins,1,2).map(p=>p.number),[3,4]);
 // Compare with full path enumeration on small directed acyclic pedigrees.
 let count=0;
 for(let mask=0;mask<1024;mask++){
   const edges=[];
   let bit=1;
   for(let c=1;c<=5;c++)for(let p=c+1;p<=5;p++,bit*=2)if(mask&bit)edges.push({child:c,parent:p});
   if([1,2,3].some(n=>edges.filter(e=>e.child===n).length>2))continue;
   function paths(n){return [[n],...edges.filter(e=>e.child===n).flatMap(e=>paths(e.parent).map(t=>[n,...t]))]}
   const all=[[],...Array.from({length:5},(_,i)=>paths(i+1))];
   const up=n=>new Set(all[n].map(p=>p.at(-1)));
   for(let a=1;a<5;a++)for(let b=a+1;b<=5;b++){
     const shared=[...up(a)].filter(n=>up(b).has(n));
     const roots=shared.filter(n=>!shared.some(o=>o!==n&&up(o).has(n)));
     const result=Shared.compare(edges,a,b);
     assert.deepEqual(result.map(p=>p.number).sort(),roots.sort());
     for(const pair of result)for(const [i,p] of pair.paths.entries()){
       const n=i?b:a;
       const routes=all[n].filter(t=>t.at(-1)===pair.number);
       assert.equal(p.length+1,Math.min(...routes.map(r=>r.length)));
       assert(routes.some(r=>r.join()===p.map(e=>e.child).concat(pair.number).join()));
     }
     count++;
   }
 }
 console.log('PASS',count,'independent pair checks, adoption, disputed link, two joint parents, hidden names and eight steps');
})().catch(err=>{console.error(err);process.exitCode=1});
