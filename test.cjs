'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const t=require('./transfer.js'),l=require('./sources.js'),s=t.decode(fs.readFileSync(path.join(__dirname,'example.ged')));
(async()=>{
 const married=await t.convert(s.replace('1 NAME Варвара /Тестова/',
   '1 NAME Варвара /Тестова/\n2 _MARNM Полевая\n2 _MARNM Полевая\n1 _MARNM Садовая'));
 const first=married.changes.people[0];
 assert.equal(first.profile.name,'Варвара Тестова');
 assert.equal(first.profile.surname,'Тестова');
 assert.equal(married.marriages.size,1);
 assert.equal(married.marriages.get(first.id),'Полевая, Садовая');
 assert(first.profile.note.endsWith('Фамилия в браке по GEDCOM — Полевая, Садовая'));
 assert.deepEqual(married.warnings,[]);
 const legacy=await t.convert(s.replace('Варвара /Тестова/','Варвара /Тестова (Иванова)/'));
 assert.equal(legacy.marriages.size,0);
 assert.equal(legacy.changes.people[0].profile.name,'Варвара Тестова (Иванова)');
 const {changes:x}=await t.convert(s);
 assert.equal(x.people.length,5);assert.equal(x.links.length,5);
 assert.equal(x.people[0].profile.name,'Варвара Тестова');
 assert.equal(x.people[0].profile.dates,'13.01.1917');
 assert.equal(x.people[3].profile.status,'unknown');
 assert.equal(x.people[1].profile.dates,'ABT 1888');
 assert(!JSON.stringify(x).includes('Приватная заметка'));
 assert.deepEqual((await t.convert(s.replaceAll('\n','\r\n'))).changes,x);
 assert.deepEqual((await t.convert(t.decode(Buffer.from('\uFEFF'+s,'utf16le')))).changes,x);
 const g=l.outline(s);assert.equal(g.plans.length,4);assert.equal(g.priority.length,2);
 assert(g.plans[0].sources[0].url.endsWith('/1344143/'));
 const md=l.markdown(g,false);
 assert(!/Приватная заметка|Личный город|Примеров/.test(md));
 {
   const sample=['0 HEAD','1 SOUR SYNTHETIC','1 FILE Private.ged','1 CHAR UTF-8','0 @I1@ INDI',
    '1 NAME Секрет /Тест/','1 OBJE @P@','1 OBJE @missing@','0 @I2@ INDI','1 OBJE @P@',
    '0 @P@ OBJE','1 FILE https://example.invalid/Private.png?key=42','2 TRAN media/test.png',
    '1 FILE file:///sample/Private.pdf','1 FILE','1 FILE javascript:alert(77)','1 FILE portrait.png',
    '2 CONC secret','0 TRLR'].join('\r\n');
   const {counts,attachments,changes}=await t.convert('\r\n\r\n'+sample);
   assert.deepEqual(attachments.map(r=>[r.line,r.kind]),[[10,'review'],[14,'web'],[15,'path'],[16,'path'],[17,'review'],[18,'review'],[19,'review']]);
   assert.equal(counts.media,3);
   const report=t.mediaMarkdown(attachments);
   assert(!/Private|example|https|test\.png|Секрет|Тест|file:|alert|secret|key=42|@P@/i.test(report));
   assert.equal(report.split('- [ ]').length-1,7);
   assert.deepEqual(changes,(await t.convert(sample)).changes);
   const lone=await t.convert('0 HEAD\n1 FILE only.ged\n0 @I1@ INDI\n1 NAME A /B/\n0 TRLR');
   assert.equal(lone.counts.media,0);assert.equal(t.mediaMarkdown(lone.attachments),'');
   console.log('PASS attachment checklist, shared record, header, line numbers and redaction');
 }
 const withMedia=s.replace('1 NOTE Приватная заметка','1 OBJE\n2 FILE https://example.invalid/photo.jpg?private=42');
 const result=await t.convert(withMedia);assert.equal(result.counts.media,1);assert(!JSON.stringify(result).includes('photo.jpg'));
 for(const [ped,n,w] of [['adopted',2,0],['birth',0,0],['foster',0,1],['sealing',0,1]]){
   const r=await t.convert(s.replace('1 FAMC @F1@','1 FAMC @F1@\n2 PEDI '+ped));
   assert.equal(r.warnings.length,w);
   assert.equal(r.changes.links.filter(a=>a.type==='adoptive').length,n);
   if(w)assert.equal(r.changes.links.length,3);
 }
 const conflict=await t.convert(s.replace('1 FAMC @F1@','1 FAMC @F1@\n2 PEDI birth\n1 ADOP\n2 FAMC @F1@\n3 ADOP BOTH'));
 assert.equal(conflict.warnings.length,1);assert.equal(conflict.changes.links.length,3);
 await assert.rejects(t.convert(s.replace('1 CHIL @I1@','1 CHIL @I1@\n1 CHIL @I1@')));
 const cycle=s.replace('0 TRLR','0 @F2@ FAM\n1 HUSB @I1@\n1 CHIL @I2@\n0 TRLR');
 for(const broken of [cycle,s.replace('0 TRLR',''),s.replace('1 FAMS @F1@','1 FAMS @F9@'),s.replace('0 @I3@','0 @I2@'),s.replace('1 HUSB @I2@','1 HUSB @I1@'),s.replace('1 CHIL @I5@','1 CHIL @I8@'),s.replace('1 CHAR UTF-8','1 CHAR ANSEL'),'0 HEAD\n0 TRLR'])await assert.rejects(t.convert(broken));
 assert.throws(()=>t.decode(Buffer.alloc(t.MAX+1)));
 console.log('PASS 5 people, 5 links, 4 source matches, 2 priorities, adoption, media, encodings, 9 rejections');
})().catch(err=>{console.error(err);process.exitCode=1});

