'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const k=require('./branch-impact.js');
const demo=fs.readFileSync(path.join(__dirname,'branch-example.csv'),'utf8');
const run=(s=demo,p='P-01',single=false)=>k.run(k.read(s),p,single);
const x=run();
assert.equal(x.ancestors,7);
assert.deepEqual(x.links.map(e=>[e.lines,e.count,e.people().sort()]),[[[4],3,['P-04','P-07','P-08']],[[5],1,['P-05']],[[7],0,[]]]);
assert.equal(x.links[2].supportedAlternative,false);
assert.equal(run(demo.replace('P-02,biological,hypothesis','P-02,biological,corroborated')).links.at(-1).supportedAlternative,true);
assert.deepEqual(run(demo,'P-01',true).links.map(e=>e.count),[3,2,1,0]);
assert.deepEqual(run(demo,'P-02').links.map(e=>e.count),[4]);
assert.equal(run(demo.replace('P-05,biological,hypothesis','P-05,biological,contradicted')).links[0].count,4);
assert(!/P-0|R-0/.test(k.markdown(x)));
assert.deepEqual(run(demo+'R-09,P-04,parent-of,P-02,biological,hypothesis\n').links[0].lines,[4,10]);
assert.throws(()=>run(demo+'R-09,P-04,parent-of,P-02,biological,unresolved\n'),/разными/);
assert.throws(()=>run(demo+'R-09,P-01,parent-of,P-04,,hypothesis\n'),/цикл/);
assert.throws(()=>run(demo+'R-09,P-05,parent-of,P-05,,hypothesis\n'),/собственным/);
assert.throws(()=>run(demo,'P-09'),/точный/);
assert.throws(()=>run(demo.replace('corroborated','unknown')),/статус/);
assert.throws(()=>run(demo.replace('R-03','R-01')),/номер/);
assert.equal(run('\ufeff'+demo.replace('biological,','"note\nin,field",')).links[0].lines[0],5);
assert.equal(run(demo+'R-09,P-09,parent-of,P-08,,contradicted\nR-10,P-19,parent-of,P-12,,unresolved\nR-11,P-12,spouse-of,P-01,,hypothesis\n').ancestors,7);
const format=edges=>'relationship_id,person_a_id,relationship_type,person_b_id,status\n'+edges.map(([a,b],i)=>'r'+i+','+b+',parent-of,'+a+',hypothesis').join('\n');
function slow(edges,start,omit){
 const v=new Set([start]);
 for(const x of v)for(const e of edges)if(e!==omit&&e[0]===x)v.add(e[1]);
 return v;
}
let checked=0,cases=0;
function compare(edges,start){
 const all=slow(edges,start);
 if(all.size===1)return;
 const r=run(format(edges),start);
 assert.equal(r.ancestors,all.size-1);
 assert.equal(r.links.length,edges.filter(e=>all.has(e[0])).length);
 for(const l of r.links){
  const before=edges[l.lines[0]-2];
  const after=slow(edges,start,before);
  const lost=[...all].filter(n=>!after.has(n)).sort();
  assert.deepEqual(l.people().sort(),lost);assert.equal(l.count,lost.length);checked++;
 }
 cases++;
}
// Every subset of the edges of a five-person DAG, from each possible subject.
for(let mask=1;mask<1024;mask++){
 const edges=[];let k=0;
 for(let a=0;a<5;a++)for(let b=a+1;b<5;b++)if(mask&(1<<k++))edges.push(['p'+a,'p'+b]);
 for(let a=0;a<4;a++)compare(edges,'p'+a);
}
let state=90210;
function random(n){state=(Math.imul(1664525,state)+1013904223)>>>0;return state%n}
for(const n of [51,72,230]){
 const edges=[];
 for(let i=1;i<=n;i++)edges.push(['p'+random(i),'p'+i]);
 for(let i=0;i<n;i++){
  const parent=1+random(n),child=random(parent);
  if(!edges.some(([a,b])=>a==='p'+child&&b==='p'+parent))edges.push(['p'+child,'p'+parent]);
 }
 compare(edges.reverse(),'p0');
}
console.log('PASS',cases,'DAG cases and',checked,'single-link removals');
const chain=format(Array.from({length:15000},(_,i)=>['p'+i,'p'+(i+1)]));
const start=performance.now(),long=run(chain,'p0');
assert.equal(long.links.length,15000);
assert.equal(long.links[0].people().length,15000);
assert.equal(long.links.at(-1).count,1);
console.log('PASS 15000 links in',Math.round(performance.now()-start),'ms (local run, excludes export)');
