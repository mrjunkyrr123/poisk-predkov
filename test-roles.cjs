'use strict';
const assert=require('node:assert/strict');
const t=require('./transfer.js'),lookup=require('./sources.js'),L=require('./lineage.js');
const src=['0 HEAD','1 SOUR SYNTHETIC','1 CHAR UTF-8','0 @I1@ INDI','1 NAME Алексей','1 BIRT','2 DATE 19 FEB 1916','2 PLAC Верхние Серги','1 FAMC @F1@','0 @I2@ INDI','1 NAME Николай','1 FAMS @F1@','0 @I3@ INDI','1 NAME Анна','1 FAMS @F1@','0 @I4@ INDI','1 NAME Мария','1 FAMC @F1@','0 @F1@ FAM','1 HUSB @I2@','1 WIFE @I3@','1 CHIL @I1@','1 CHIL @I4@','0 TRLR'].join('\n');
const withFlag=s=>src.replace('1 FAMC @F1@','1 FAMC @F1@\n'+s);
const issues=[
 '2 NOTE Мария в переписи указана как падчерица. PRIVATE',
 '2 NOTE Пасынокъ','2 NOTE О приёмном отце','2 NOTE Из семьи приёмного отца','2 NOTE Речь о мачехе','2 NOTE Step-parent','2 NOTE Stepchild',
 '2 NOTE В списке\n3 CONT указан отчим','2 NOTE пасын\n3 CONC ок',
 '2 PEDI BIRTH\n3 PHRASE Падчерица','2 PEDI OTHER\n3 PHRASE stepchild',
 '2 PEDI foster','2 _PEDI step','2 _FREL step','2 STAT disputed','2 STAT PROVEN\n2 STAT CHALLENGED',
 '2 PEDI BIRTH\n2 PEDI BIRTH','1 ADOP N\n2 FAMC @F1@\n3 ADOP BOTH',
 '1 ADOP Y\n2 FAMC @F1@\n3 ADOP BOTH\n3 ADOP HUSB','1 ADOP Y\n2 FAMC @F1@\n3 ADOP WIFE'
].map(withFlag);
for(const tag of ['NOTE','SNOTE'])issues.push(withFlag('2 '+tag+' @N1@').replace('0 TRLR','0 @N1@ '+tag+' падчерица PRIVATE\n0 TRLR'));
for(const flag of ['2 _FREL step','2 NOTE падчерица'])issues.push(src.replace('1 CHIL @I1@','1 CHIL @I1@\n'+flag));
async function check(text,want,reader=t){
 const {changes,lineage,warnings,reviews}=await reader.convert(text,L.index);
 const links=n=>changes.links.filter(e=>e.b===changes.people[n-1].id).map(e=>e.type);
 assert.equal(changes.people.length,4);assert.deepEqual(links(4),['parent','parent']);
 assert.deepEqual(links(1),want?[want,want]:[]);
 assert.equal(changes.links.filter(e=>e.type==='partner').length,1);
 assert.equal(warnings.length,want?0:1);
 assert(!JSON.stringify(warnings).includes('PRIVATE'));
 if(!lineage)return;
 assert.equal(lineage.relations().filter(e=>e.child===1).length,want?2:0);
 if(!want){
   assert.equal(reviews.length,1);assert(!JSON.stringify(reviews).includes('PRIVATE'));
   assert.equal(text.split(/\r?\n/)[reviews[0].line-1],'1 CHIL @I1@');
 }
 const plans=lookup.outline(text).plans.flatMap(r=>r.book||[]);
 assert.equal(plans.length,2);
 assert(plans.every(r=>r.checks.length===(want==='parent'?2:0)));
}
(async()=>{
 for(const r of [t,...process.argv.slice(2).map(p=>require(require('node:path').resolve(p)))]){
   for(const text of issues)await check('\r\n\r\n'+text,undefined,r);
   for(const marker of ['2 NOTE Имя указано по справке','2 PEDI BIRTH','2 STAT PROVEN','2 NOTE Собрал документы в приёмном отделении'])await check(withFlag(marker),'parent',r);
   for(const marker of ['2 PEDI ADOPTED','1 ADOP Y\n2 FAMC @F1@\n3 ADOP BOTH'])await check(withFlag(marker),'adoptive',r);
 }
 console.log('PASS',issues.length,'role cases, sibling retained, no false book checks, adoption and notes');
})().catch(e=>{console.error(e);process.exitCode=1});
