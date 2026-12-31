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
const scans=require('./scan-results.json');
const scanNames=JSON.parse(run(['--scan-names','--json']));
assert.equal(new Set(scanNames).size,11);
assert.equal(new Set(scans.pages.map(p=>p.scan)).size,70);
assert(!scans.pages.some(s=>pages.some(p=>s.leaf===p.leaf)));
const tally=JSON.parse(run(['--scan-stats','--json']));
assert.deepEqual(tally,{"pages":70,"names":11,"checks":770,"total":133,"controls":27,"pairs":27,"located":23,"other":106,"reviewed":43,"added":9,"unclear":5,"high":78,"highPairs":26,"highLocated":22});
for(const n of scanNames){
 const result=JSON.parse(run(['--scans',n.toUpperCase(),'--json']));
 assert.equal(n,result.name);assert(result.candidates.length);
 for(const r of result.candidates){
  assert.match(r.url,/^https:\/\/metriki\.gaso-ural\.ru\/show\/images\/\d+\/$/);
  assert(r.percent>0&&r.percent<100);
  if(r.check==='father')assert.equal(r.side,'слева');
 }
}
assert.match(run(['--scans','Назаров']),/Ж116/);
const supplements=[];
for(const name of scanNames){
 const matches=JSON.parse(run(['--scans',name,'--json']));
 const md=run(['--scans',name]);
 for(const x of matches.candidates){
  if(x.review==='added'){
   assert.equal(x.side,'слева');assert.equal(x.level,'высокий');assert(!x.check);
   assert(md.includes(x.url)&&md.includes(x.baptism)&&md.includes(x.number));
   supplements.push(x.number);
  }else if(x.review)assert(!md.includes(x.url));
 }
}
assert.deepEqual(supplements.sort(),'М6 Ж55 Ж64 М46 М60 М121 Ж145 Ж168 М161'.split(' ').sort());
assert.match(run(['--scans','Гаврилов']),/Ж168.+Клавдия.+Пелагия/);
assert.match(run(['--scans','Округин']),/1343937.*справа.*Ж39.*восприемников/);
assert.throws(()=>run(['--scans','ЛичнаяФамилия']),e=>/--scan-names/.test(e.message)&&!e.message.includes('ЛичнаяФамилия'));
assert(!read('index.html').includes('__DEEP__'));console.log('PASS DeepHoard 70 pages, 770 checks, 27 references and 23 father lines');
const options=JSON.parse(run(['--surnames','--json']));
assert.equal(options.length,43);
const lookup=s=>JSON.parse(run(['--surname',s,'--json']));
const uniqueRows=new Set();
for(const name of options){
 const result=lookup(name);
 assert.equal(result.name,name);assert(result.rows.length);
 const ids=result.rows.map(x=>x.number);
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ids)uniqueRows.add(id);
 for(const r of result.rows){
   const source=pages.find(p=>p.url===r.url),i=r.row-1;
   assert.deepEqual([source.ref[i][0],source.a[i][6],source.b[i][6],source.ref[i][6]],[r.number,r.first,r.second,r.reference]);
   assert([r.first,r.second,r.reference].some(v=>v.replace(/\?$/,'').replace(/ё/g,'е')===name.replace(/ё/g,'е')));
 }
}
assert.equal(uniqueRows.size,28);assert(!uniqueRows.has('М24'));
assert.deepEqual(lookup('Округин').rows.map(x=>x.number),['Ж36','М84']);
assert.deepEqual(lookup('Щербаков').rows.map(x=>x.number),['М86','Ж176']);
assert.deepEqual(lookup('Быков').rows[0].matches,['exact','other','other']);
assert.deepEqual(lookup('бычков').rows[0].matches,['other','exact','exact']);
assert.deepEqual(lookup('МАЁРОВ').rows[0].matches,['uncertain','uncertain','uncertain']);
assert.equal(lookup('Порунов').rows[0].review,true);
assert.match(run(['--surname','Бычков']),/М85[\s\S]+1344086[\s\S]+А — Быков · Б — Бычков/);
for(const v of ['','-','?','PRIVATE','Скачков?<img>'])assert.throws(()=>lookup(v),err=>!err.message.includes('PRIVATE'));
console.log('PASS 43 surname forms, 28 distinct rows, alternate spellings, uncertainty, source and privacy');
assert.match(run([]),/175 \| 6 \| 20 \| 2/);
console.log('PASS 6 scans, 29 records, 203 fields, January, both batch runs, invalid input and offline build');
