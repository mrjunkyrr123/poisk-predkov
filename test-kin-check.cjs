'use strict';
const assert=require('node:assert/strict');
const k=require('./kin-check.js');
const [a,r]=["artifact_id,independence_group,source_title\nA-0001,IG-K12,Запись о крещении № 12\nA-0002,IG-K12,Указатель к записи № 12\nA-0003,IG-C47,Отдельная перепись","relationship_id,relationship_type,supporting_artifact_ids,contradicting_artifact_ids,independence_groups,status\nR-0001,parent-of,A-0001;A-0002,,IG-K12;IG-INDEX,corroborated\nR-0002,parent-of,A-0001;A-0003,,IG-K12;IG-C47,corroborated"];
const base=k.run(r,a);
assert.deepEqual([base.total,base.flagged,base.repeat,base.over],[2,1,1,1]);
assert.deepEqual(base.findings[0].rows,[2,3]);
const honest=r.replace('IG-K12;IG-INDEX,corroborated','IG-K12,single-source');
assert.equal(k.run(a,honest).flagged,0);
assert.equal(k.run(a,honest.replace('single-source','strongly-corroborated')).over,1);
assert.equal(k.run(a,honest.replace('IG-K12,single','IG-OLD,single')).flagged,1);
assert.equal(k.run(a,honest.replace('A-0002,,','A-0002,A-0003,')).flagged,1);
assert.equal(k.run(a,honest.replace('A-0002,,','A-0001,,')).repeat,0);
assert.equal(k.run(a,honest.replace('A-0002,,','A-0001,,')).flagged,1);
assert.equal(k.run(a,honest.replace('A-0002,,','A-0099,,')).flagged,1);
assert.equal(k.run(a.replace('IG-C47','unknown'),honest).flagged,1);
assert.equal(k.run(a.replace('IG-C47','group;two'),honest).flagged,1);
assert.equal(k.run(a.replace('IG-C47','ig-k12'),honest).repeat,2);
assert.equal(k.run(a.split('\n').map((l,i)=>l+','+(i?'a'.repeat(64):'sha256')).join('\n'),honest).flagged,1);
assert.equal(k.run(a,honest.replace('A-0001;A-0003','"A-0001,A-0003"')).flagged,0);
const multi=k.run('\uFEFF'+a.replace('Запись о крещении № 12','"PRIVATE, ""abc""\r\nnote"'),r.replace('R-0001','<PRIVATE>').replace('R-0002','PRIVATE'));
assert.deepEqual(multi.findings[0].rows,[2,4]);
assert(!/PRIVATE|note|A-0001|IG-K12/.test(k.md(multi)));
for(const broken of [a.replace('A-0002','A-0001'),a+'bad,extra',a+'\n"open',a+'\nA,B,C"D',a+'\0',a.replace('artifact_id','bad'),a.replace('source_title','artifact_id'),r,''])assert.throws(()=>k.run(broken,r));
assert.throws(()=>k.run(a,r.replaceAll('parent-of','spouse-of')));
assert.throws(()=>k.run(a,r.replace('R-0001','R-0002')));
assert.throws(()=>k.decode(new Uint8Array([0xff])));
assert.throws(()=>k.decode(new Uint8Array(k.limit+1)));
console.log('PASS kin check, quoted and multiline CSV, status and provenance, private fields');

// A record, its index and a separate marriage in two Russian CSV registers.
const docs='\uFEFFid;что_за_документ;дата_документа;архив_шифр;сайт_и_кадр;вид;группа;читаемость;файл;что_говорит;найден\r\n'+
 'D1;М155;1916;403 М155;1343931;скан оригинала;Р1916;;;"PRIVATE;\nZZ";\r\n'+
 'D2;Указатель;;403 М155;1343931;индекс;Р1916;;;;\r\n'+
 'D3;№31;1913;386 №31;1309373;скан оригинала;В1913;;;;';
const ties='id;кто;кем_приходится;кому;статус;прямой_документ;подтверждения;против;что_проверить\nПРИМЕР1;xx;мать;yy;спорно;;;;\nS;P2;отец;P1;доказано;D1;D2;;PRIVATE';
const check=(src=docs,rel=ties)=>k.run(src,rel);
const x=check();
assert.deepEqual(x,check(ties,docs));
assert.deepEqual([x.total,x.flagged,x.repeat,x.over],[1,1,1,1]);
assert.equal(x.findings[0].line,3);
assert.deepEqual(x.findings[0].rows,[2,4]);
assert(!/PRIVATE|D1|М155|Р1916|1343931|ZZ/.test(k.md(x)));
assert(/svyazi\.csv/.test(k.md(x))&&/dokumenty\.csv/.test(k.md(x)));
assert(!k.md(x).includes('artifact-register'));
const replace=(a,b)=>ties.replace(a,b);
for(const role of ['сын','мать','дочь','Отец'])assert.deepEqual(check(docs,replace('отец',role)),x);
assert.equal(check(docs,replace('доказано','вероятно')).flagged,0);
assert.equal(check(docs,replace('D2','D3')).flagged,0);
const sameFile=docs.replace('Р1916;;;','Р1916;;PRIVATE.jpg;').replace('В1913;;;;','В1913;;PRIVATE.jpg;;');
assert.equal(check(sameFile,replace('D2','D3')).over,1);
for(const ids of ['"D2; D3"','D2 D3','D2, D3']){
 const both=check(docs,replace('D2',ids));
 assert.deepEqual([both.repeat,both.over,both.flagged],[1,0,0]);
}
for(const blank of ['', '?','неизвестно','—','Нет','не указано'])assert.equal(check(docs.replaceAll('Р1916',blank)).over,1);
for(const kind of ['индекс','копия','рассказ','дерево','выписка','']){
 const other=docs.replace('индекс;Р1916',kind+';ГРУППА2');
 assert.equal(check(other).over,1);
}
assert.equal(check(docs.replace('индекс;Р1916','скан оригинала;ГРУППА2')).over,1);
assert.equal(check(docs.replace('скан оригинала;Р1916','копия;Р1916'),replace('D2','D3')).over,1);
assert.equal(check(docs,replace('D2;','D3;D2')).flagged,1);
assert.equal(check(docs,replace('D2','D1')).flagged,1);
assert.equal(check(docs,replace('D1;D2',';D3')).over,1);
assert.equal(check(docs,replace('D2','MISSING')).over,1);
assert.equal(check(docs,replace('D2','D3').replace('P1','P2')).flagged,1);
assert.equal(check(docs.replaceAll(';',','),ties.replaceAll(';',',')).repeat,1);
assert.throws(()=>check(docs,replace('отец','муж')));
assert.throws(()=>check(docs,replace('D1;D2','D1,D3;D2')));
assert.throws(()=>check(docs.replace('D2;','D1;')));
assert.throws(()=>check(docs,r));
assert.throws(()=>check(docs.replace('группа','changed')));
console.log('PASS Russian registers, duplicate sources, separate record, mixed lists, objections, private fields');
