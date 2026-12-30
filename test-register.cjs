'use strict';
const assert=require('node:assert/strict'),Transfer=require('./transfer.js'),Lineage=require('./lineage.js');
const R=require('./register.js'),src=require('./sheet.js').example();
async function check(text,n=1,down=false){
 const {changes:{people},lineage}=await Transfer.convert(text,Lineage.index);
 const model=R.list(lineage,people[n-1].id,down);
 const hidden=R.markdown(model,people),named=R.markdown(model,people,true);
 assert(!/Елена|Луговая|PRIVATE|Речн|Школа|https?:|@I\d/.test(hidden));
 assert(!/PRIVATE|Школа|<script>/.test(named));
 assert.equal(model.rows.length,new Set(model.rows.map(r=>r.number)).size);
 return {model,hidden,named,people};
}
(async()=>{
 const split=['0 HEAD','1 SOUR MOYAROD','1 CHAR UTF-8','0 @I1@ INDI','1 NAME Елена',
  '1 FAMC @A@','2 PEDI birth','1 FAMC @B@','2 PEDI birth',
  '0 @I2@ INDI','1 NAME Иван','1 FAMS @A@','0 @I3@ INDI','1 NAME Анна','1 FAMS @B@',
  '0 @A@ FAM','1 HUSB @I2@','1 CHIL @I1@','0 @B@ FAM','1 WIFE @I3@','1 CHIL @I1@','0 TRLR'].join('\n');
 const sketch=await check(split);
 assert.deepEqual(sketch.model.gaps,[{child:1,adopted:false,parents:[2,3]}]);
 assert.match(sketch.hidden,/Семейное интервью/);
 assert(!/Елена|Иван|Анна/.test(sketch.hidden));
 assert.equal((await check(split,3,true)).model.rows.length,2);
 for(const [a,b] of [['MOYAROD','OTHER'],['1 FAMS @A@',''],['1 WIFE','1 HUSB'],
  ['2 PEDI birth','2 PEDI adopted'],['2 PEDI birth','2 PEDI birth\n2 STAT challenged'],
  ['2 PEDI birth',''],['1 CHIL @I1@','1 CHIL @I1@\n2 NOTE отчим'],
  ['1 NAME Елена','1 NAME Елена\n1 BIRT\n2 SOUR документ'],['1 FAMC @A@','1 FAMC @A@\n1 FAMC @A@']]){
   const disputedPair=await check(split.replace(a,b));
   assert.equal(disputedPair.model.rows.length,1,a+' '+b);
   assert(!disputedPair.hidden.includes('Семейное интервью'));
 }
 const up=await check(src);
 assert.equal(up.model.rows.length,15);
 assert.equal(up.model.total,4);
 assert.deepEqual(up.model.gaps,[{child:3,adopted:false,parents:[6,7]}]);
 assert.equal((up.hidden.match(/- \[ \]/g)||[]).length,1);
 assert.equal((up.hidden.match(/  - родитель/g)||[]).length,14);
 assert.match(up.named,/Елена Речная/);
 const down=await check(src,6,true);
 assert.deepEqual(down.model.rows.map(r=>r.number),[6,3,1]);
 assert.deepEqual(down.model.gaps[0].parents,[6]);
 const notes=src.replace('1 NAME Елена /Речная/','1 NAME <script> [link](https://bad.example) /Речная/\n1 NOTE PRIVATE').replace('2 SOUR @S1@','2 DATE 19 FEB 1923\n2 PLAC Школа\n2 SOUR @S1@\n3 PAGE PRIVATE\n2 SOUR @S1@\n3 QUAY 1\n3 PAGE PRIVATE');
 const result=await check('\n\n'+notes);
 assert(!result.hidden.includes('1923'));
 assert(result.named.includes('1923')&&result.named.includes('\\<script\\>')&&!result.named.includes('](https'));
 const lines=notes.split('\n').flatMap((v,i)=>v==='2 SOUR @S1@'?[i+3]:[]);
 assert.deepEqual(result.model.rows[1].links[0].refs.map(r=>r.line),lines);
 assert.equal(result.model.rows[1].line,notes.split('\n').indexOf('0 @I2@ INDI')+3);
 assert.equal(result.model.gaps.length,2);
 const ad=await check(src.replace('1 FAMC @F1@','1 FAMC @F1@\n2 PEDI adopted'));
 assert.equal((ad.hidden.match(/приёмный родитель/g)||[]).length,2);
 assert.match(ad.hidden,/акт об усыновлении/);
 const disputed=await check(src.replace('1 FAMC @F1@','1 FAMC @F1@\n2 STAT disputed'));
 assert.equal(disputed.model.total,1);
 const shared=src.replace('1 FAMC @F3@','1 FAMC @F2@').replace('1 CHIL @I3@','').replace('1 CHIL @I2@','1 CHIL @I2@\n1 CHIL @I3@').replace('Дарья /Соснова/','Иван /Речной/');
 const both=await check(shared);
 assert.deepEqual(both.model.rows.find(r=>r.number===4).links.map(e=>e.via),[2,3]);
 assert.equal((both.named.match(/Иван Речной/g)||[]).length,2);
 const sharedDown=await check(shared,4,true);
 assert.deepEqual(sharedDown.model.rows.find(r=>r.number===1).links.map(e=>e.via),[2,3]);
 const cross=await check(src.replace('1 HUSB @I6@','1 HUSB @I8@').replace('1 FAMS @F3@','').replace('1 FAMS @F4@','1 FAMS @F4@\n1 FAMS @F3@'));
 const common=cross.model.rows.find(r=>r.number===8);
 assert.equal(common.generation,3);assert.deepEqual(common.links.map(e=>e.via),[3,4]);
 const big=['0 HEAD','1 CHAR UTF-8'];
 for(let i=1;i<=2000;i++){
   big.push('0 @'+i+'@ INDI','1 NAME Тёзка');
   if(i<2000)big.push('1 FAMC @F'+i+'@','0 @F'+i+'@ FAM','1 HUSB @'+(i+1)+'@','1 CHIL @'+i+'@');
 }
 const {model}=await check(big.concat('0 TRLR').join('\n'));
 assert.equal(model.total,2000);assert.equal(model.gaps.length,1999);
 console.log('PASS up, down, same name, duplicate paths and generations, two citations, status, adoption, redaction, 2,000 people');
})().catch(err=>{console.error(err);process.exitCode=1});
