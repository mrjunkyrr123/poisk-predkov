'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const k=require('./branch-impact.js');
const demo=fs.readFileSync(path.join(__dirname,'branch-example.csv'),'utf8').replace(/\r\n/g,'\n');
const run=(s=demo,p='P-01',single=false)=>k.run(k.read(s),p,single);
// A single card appears as a direct biological parent of both co-parents.
const shared=fs.readFileSync(path.join(__dirname,'branch-shared.csv'),'utf8').replace(/\r\n/g,'\n');
const check=s=>run(s).shared.hits;
assert.equal(check(demo).length,0); // common ancestor is farther away
assert.equal(run(shared).links.length,0); // all statuses say corroborated
assert.deepEqual(check(shared),[{child:'P-02',common:'P-06',left:'P-04',right:'P-05',lines:[4,6,5,7]}]);
assert.deepEqual(run(shared,'P-04').shared.hits,[]);
assert.match(k.markdown(run(shared)),/4 → 6.*5 → 7/);
assert(!/P-0|R-0/.test(k.markdown(run(shared))));
for(const role of ['legal','household','unknown','']){
 assert.equal(check(shared.replace('P-02,biological,corroborated\nR-05','P-02,'+role+',corroborated\nR-05')).length,0);
}
assert.equal(check(shared.trimEnd().replace(/corroborated$/,'contradicted')).length,0);
assert.equal(check(shared.replace('R-06,P-06','R-06,P-07')).length,0);
assert.equal(check(shared.replaceAll('corroborated','hypothesis')).length,1);
assert.equal(check(shared+'R-07,P-06,parent-of,P-05,biological,hypothesis\n').length,1);
assert.equal(check(shared.replace('P-04,biological,corroborated\nR-06','P-04,legal,corroborated\nR-06')+'R-07,P-06,parent-of,P-04,biological,unresolved\n')[0].lines[1],8);
const huge=shared+Array.from({length:60},(_,i)=>'n'+i+',p'+i+',parent-of,P-02,biological,hypothesis\nm'+i+',P-06,parent-of,p'+i+',biological,hypothesis\n').join('');
assert(run(huge).shared.partial);assert.equal(check(huge).length,50);
console.log('PASS shared biological paths, split IDs, legal rows, parallels, scope, limit, private Markdown');
const x=run();
assert.equal(x.ancestors,7);
assert.deepEqual(x.links.map(e=>[e.lines,e.count,e.people().sort()]),[[[4],3,['P-04','P-07','P-08']],[[5],1,['P-05']],[[7],0,[]]]);
assert.equal(x.links[2].supportedAlternative,false);
assert.equal(run(demo.replace('P-02,biological,hypothesis','P-02,biological,corroborated')).links.at(-1).supportedAlternative,true);
assert.deepEqual(run(demo,'P-01',true).links.map(e=>e.count),[3,2,1,0]);
assert.deepEqual(run(demo,'P-02').links.map(e=>e.count),[4]);
assert.equal(run(demo.replace('P-05,biological,hypothesis','P-05,biological,contradicted')).links[0].count,4);
assert(!/P-0|R-0/.test(k.markdown(x)));
const twice=demo.trimEnd()+'\nR-09,P-04,parent-of,P-02,legal,unresolved\n';
assert.equal(twice,fs.readFileSync(path.join(__dirname,'branch-parallel.csv'),'utf8').replace(/\r\n/g,'\n'));
for(const status of ['hypothesis','unresolved','corroborated','single-source','strongly-corroborated']){
 const g=k.read(twice.replace('legal,unresolved','legal,'+status));
 const byRow=k.run(g,'P-01');
 const edges=byRow.links.filter(e=>e.parent==='P-04');
 assert.deepEqual(edges.map(e=>e.lines),['hypothesis','unresolved'].includes(status)?[[4],[10]]:[[4]]);
 assert(edges.every(e=>!e.count&&e.people().length===0&&e.pairCount===3&&e.parallel===1));
 assert.equal(edges[0].supportedAlternative,status.endsWith('corroborated'));
 const byPair=k.run(g,'P-01',false,true);
 assert.deepEqual(byPair.links[0].lines,[4,10]);
 assert.deepEqual(byPair.links[0].people().sort(),['P-04','P-07','P-08']);
 assert(!/P-0|R-0/.test(k.markdown(byPair)+k.markdown(byRow)));
}
assert.equal(run(twice.replace('legal,unresolved','legal,contradicted')).links[0].count,3);
assert.throws(()=>run(demo.replace('P-04,parent-of',',parent-of')),/идентификаторы/);
const fsTmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'branch-read-'));
try{
 const file=path.join(fsTmp,'branches.csv');fs.writeFileSync(file,twice);
 const cli=(...opts)=>JSON.parse(require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'branch-impact.js'),file,'P-01',...opts],{encoding:'utf8'}));
 assert.deepEqual(cli('--line=4').people,[]);
 assert.equal(cli('--line=10').pairCount,3);
 assert.deepEqual(cli('--line=10','--pairs').people.sort(),['P-04','P-07','P-08']);
 assert.equal(fs.readFileSync(file,'utf8'),twice);
}finally{fs.unlinkSync(path.join(fsTmp,'branches.csv'));fs.rmdirSync(fsTmp)}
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
// Two distinct rows may lead from the same child to the same parent.
// Compare exact reachable ID sets for both units of removal.
let multigraphs=0,removals=0;
for(let mask=1;mask<729;mask++){
 const edges=[];let code=mask;
 for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){
  for(let n=code%3;n>0;n--)edges.push(['p'+a,'p'+b]);
  code=Math.floor(code/3);
 }
 const g=k.read(format(edges));
 for(const start of ['p0','p1','p2']){
  const all=slow(edges,start);
  if(all.size===1)continue;
  for(const grouped of [false,true]){
   const check=k.run(g,start,false,grouped);
   const reachable=edges.filter(([c])=>all.has(c));
   assert.equal(check.links.length,grouped?new Set(reachable.map(e=>e.join('/'))).size:reachable.length);
   for(const link of check.links){
    const cuts=new Set(link.lines.map(i=>edges[i-2]));
    const hits=edges.filter(([c,p])=>c===link.child&&p===link.parent);
    assert.equal(cuts.size,grouped?hits.length:1);
    const lost=set=>{const left=slow(edges.filter(e=>!set.has(e)),start);return [...all].filter(n=>!left.has(n)).sort()};
    assert.deepEqual(link.people().sort(),lost(cuts));
    assert.equal(link.pairCount,lost(new Set(hits)).length);
    removals++;
   }
   multigraphs++;
  }
 }
}
console.log('PASS',multigraphs,'multigraph cases and',removals,'row or pair removals');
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
