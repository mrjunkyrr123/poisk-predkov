'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const {run}=require('./run.cjs'),{parse,compare}=require('./score.cjs'),pages=require('./pages.json');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
assert.equal(require('./build.cjs'),read('index.html'));
assert(!/fetch\(|sendBeacon|XMLHttpRequest|<script src=|localStorage|cgi-bin|__CORPUS__|__PROMPT__/.test(read('index.html')));
assert.deepEqual(pages.map(p=>p.leaf),[4,13,34,41,56,73]);
assert.deepEqual(pages.map(p=>p.ref.length),[5,5,3,5,6,5]);
const all=JSON.parse(run(['--json']));
assert.equal(all.comparisons.length,203);assert.deepEqual(all.totals,[175,6,20,2]);
assert.deepEqual(all.byField.map(x=>x.totals),[[28,0,1,0],[28,1,0,0],[29,0,0,0],[28,0,1,0],[25,2,1,1],[27,1,1,0],[10,2,16,1]]);
const one=read('january.txt').trim();
const single=JSON.parse(run(['--leaf','4',path.join(__dirname,'january.txt'),'--json']));
assert.deepEqual(single.totals,[30,1,4,0]);
const birth=report=>report.comparisons.find(x=>x.number==='Ж13'&&x.field==='Рождение');
assert.equal(birth(all).result,'Совпало');assert(birth(all).review);
assert.equal(birth(single).result,'Есть сомнение');
const p=pages[0];
assert(compare(p,p.ref).find(x=>x.id==='Ж13'&&x.k===1).disputed);
assert.deepEqual(parse(one.replaceAll('|','\t'),p),parse(one,p));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'reading-'));
try{
 for(const [which,totals] of [['a',[173,5,23,2]],['b',[184,0,17,2]]]){
  for(const page of pages){
   const lines=page[which].map(r=>r.join('|')).join('\n');
   assert.match(page.url,/^https:\/\/metriki\.gaso-ural\.ru\/show\/images\/\d+\/$/);
   fs.writeFileSync(path.join(tmp,page.leaf+'.txt'),lines);
  }
  const both=JSON.parse(run(['--all',tmp,'--json']));
  assert.deepEqual(both.totals,totals);
  assert.equal(both.comparisons.length,203);
 }
 fs.unlinkSync(path.join(tmp,'41.txt'));
 assert.throws(()=>run(['--all',tmp]),/41/);
}finally{
 for(const page of pages){
  const f=path.join(tmp,page.leaf+'.txt');
  if(fs.existsSync(f))fs.unlinkSync(f);
 }
 fs.rmdirSync(tmp);
}
for(const v of [one.split('\n').reverse().join('\n'),one.split('\n').slice(1).join('\n'),one.replace('13.01','31.02'),one.replace('13.01','[?](https://bad.example)'),one.replace('Трифонов','<img>'),one.replace('Стефан','')])assert.throws(()=>parse(v,p));
const pipe=input=>spawnSync(process.execPath,[path.join(__dirname,'run.cjs'),'--leaf','4','-','--json'],{encoding:'utf8',input});
assert.deepEqual(JSON.parse(pipe(one).stdout),single);
const bad=pipe('PRIVATE');assert(bad.status!==0&&bad.stdout===''&&!bad.stderr.includes('PRIVATE'));
assert(!run(['--prompt']).includes('Мария'));assert.equal(run(['--sources']).split('\n').length,6);
assert.match(run([]),/175 \| 6 \| 20 \| 2/);
console.log('PASS 6 scans, 29 records, 203 fields, January, both batch runs, invalid input and offline build');
