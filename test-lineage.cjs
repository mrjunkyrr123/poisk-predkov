'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const t=require('./transfer.js'),l=require('./lineage.js');
const s=fs.readFileSync(path.join(__dirname,'app.js'),'utf8').split('const branchExample='+String.fromCharCode(96))[1].split(String.fromCharCode(96))[0];
async function read(src){
 const {changes,lineage}=await t.convert(src,l.index);
 const id=n=>changes.people[n-1].id;
 return {changes,trace:n=>lineage.trace(id(n)),steps:(a,b)=>lineage.trace(id(a)).path(id(b))};
}
(async()=>{
 const r=await read(s),p=r.steps(1,4);
 assert.deepEqual(r.changes,(await t.convert(s)).changes);
 assert.equal(p.length,3);assert.equal(r.steps(4,1).length,0);
 assert.deepEqual(p.map(x=>x.hit?.event),['BIRT',undefined,'CHR']);
 assert.deepEqual(p.map(x=>x.hit?.line),[8,undefined,20]);
 assert.match(l.next(p),/шага 2/);
 assert(!/Лугов|Вера|Степан|1916|@|Учебная запись/.test(l.markdown(p)));
 assert.throws(()=>l.markdown([]));
 for(const ref of ['@missing@','@1@','@F1@','']){
   const steps=(await read(s.replace('2 SOUR @A@','2 SOUR '+ref))).steps(1,4);
   assert(steps[0].broken&&!steps[0].hit);assert.match(l.next(steps),/шага 1/);
 }
 for(const change of ['1 SOUR @A@','1 DEAT\n2 SOUR @A@','2 FAMC @F2@\n2 SOUR @A@']){
   assert(!(await read(s.replace('2 SOUR @A@',change))).steps(1,4)[0].hit);
 }
 const readQuality=src=>t.convert(src,l.index);
 const sample=s.replace('2 DATE 1888','2 DATE 1888\n2 SOUR Secret\n3 QUAY 1')
   .replace('2 SOUR @A@','2 SOUR @A@\n3 PAGE private\n3 QUAY 3')
   .replace('2 SOUR @B@','2 SOUR @B@\n3 QUAY 2');
 const graded=await readQuality('\n\n'+sample.replaceAll('\n','\r\n'));
 const ratings=graded.lineage.citations;
 assert.equal(ratings.length,graded.counts.sources);
 assert.deepEqual(ratings.map(c=>c.grade),[1,3,2]);
 assert.deepEqual(ratings.map(c=>c.line),[18,10,26]);
 const branch=(await read(sample)).steps(1,4);
 assert.match(l.next(branch),/шага 2/);
 assert.match(l.label(branch[1]),/QUAY 1/);
 assert(!/private|Луговая|Secret|@|Степан/.test(l.report(ratings)+l.markdown(branch)));
 assert.equal(l.report([]),'');
 for(const [text,grade] of [['0',0],['1',1],['2',2],['3',3],['4','invalid'],['1\n3 QUAY 2','invalid'],['','invalid'],['Secret','invalid']]){
   const src=sample.replace('3 QUAY 1','3 QUAY '+text);
   const one=(await read(src)).steps(1,4)[1];
   assert.equal(one.hit.grade,grade);
   assert.equal(l.attention(one),![2,3].includes(grade));
   assert(!l.report((await readQuality(src)).lineage.citations).includes('Secret'));
 }
 const mixed=sample.replace('2 SOUR @A@','2 SOUR @A@\n3 QUAY 3\n2 SOUR @B@\n3 QUAY 0\n2 SOUR @missing@');
 const first=(await read(mixed)).steps(1,4)[0];
 assert(first.broken&&first.hit.grade===0&&l.attention(first));
 assert.match(l.label(first),/ещё одна/);
 const plain=sample.replace('3 QUAY 1','3 PAGE private\n4 QUAY 0');
 assert.equal((await read(plain)).steps(1,4)[1].hit.grade,null);
 const fam=sample.replace('0 @F1@ FAM','0 @F1@ FAM\n1 MARR\n2 SOUR @missing@\n3 QUAY 3\n1 SOUR @A@\n2 QUAY 0');
 const listed=await readQuality(fam);
 assert.equal(listed.lineage.citations.length,listed.counts.sources);
 assert(listed.lineage.citations.some(x=>x.kind==='Семья'&&x.grade===0));
 assert(listed.lineage.citations.some(x=>x.kind==='Брак'&&x.broken));
 const clean=(await read(s.replace('2 DATE 1888','2 DATE 1888\n2 SOUR Личный_скан'))).steps(1,4);
 assert.match(l.next(clean),/первый документ/);
 assert(!l.markdown(clean).includes('Личный'));
 for(const ref of ['','1 FAMC @F1@\n2 STAT challenged','1 FAMC @F1@\n2 STAT disproven','1 FAMC @F1@\n2 PEDI foster']){
   assert.equal((await read(s.replace('1 FAMC @F1@',ref))).steps(1,4).length,0);
 }
 const a=(await read(s.replace('1 FAMC @F1@','1 FAMC @F1@\n2 PEDI adopted'))).steps(1,4);
 assert(a[0].adopted&&!a[0].hit);assert.match(l.markdown(a),/приёмный родитель/);
 const ad=(await read(s.replace('1 FAMC @F1@','1 FAMC @F1@\n2 PEDI adopted\n1 ADOP\n2 FAMC @F1@\n3 ADOP BOTH\n2 SOUR @B@'))).steps(1,4);
 assert.equal(ad[0].hit.event,'ADOP');
 const diamond=s.replace('0 @F1@ FAM','0 @5@ INDI\n1 NAME Андрей /Луговой/\n1 FAMC @F3@\n1 FAMS @F1@\n0 @F1@ FAM\n1 WIFE @5@').replace('1 CHIL @3@','1 CHIL @3@\n1 CHIL @5@');
 const two=await read(diamond);
 assert.equal(two.trace(1).ancestors.length,4);
 assert.deepEqual(two.steps(1,4).map(x=>x.parent.number),[5,4]);
 assert.equal(two.steps(2,5).length,0);
 const old=s.replace('1 FAMC @F1@','1 FAMC @F1@\n2 PEDI birth\n1 FAMC @F4@\n2 PEDI adopted').replace('0 TRLR','0 @F4@ FAM\n1 HUSB @4@\n1 CHIL @1@\n0 TRLR');
 assert.equal((await read(old)).steps(1,4).length,0);
 const lines=['0 HEAD','1 CHAR UTF-8'];
 for(let i=1;i<=2000;i++){
   lines.push('0 @'+i+'@ INDI','1 NAME Тёзка');
   if(i<2000)lines.push('1 FAMC @F'+i+'@','0 @F'+i+'@ FAM','1 HUSB @'+(i+1)+'@','1 CHIL @'+i+'@');
 }
 const max=await read([...lines,'0 TRLR'].join('\n'));
 assert.equal(max.steps(1,36).length,35);
 assert.equal(max.steps(1,2000).length,1999);
 console.log('PASS 4 generations, citations, adoption, missing and disputed links, duplicate names, shortest route, unchanged transfer, 2000 people');
})().catch(err=>{console.error(err);process.exitCode=1});
