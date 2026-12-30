'use strict';
const assert=require('node:assert/strict');
const t=require('./transfer.js'),l=require('./lineage.js'),sheet=require('./sheet.js');
function shapes(depth){
 const options=[{parents:[]}];
 if(depth){
   const below=shapes(depth-1);
   for(const a of below){
     options.push({parents:[a]});
     for(const b of below)options.push({parents:[a,b]});
   }
 }
 return options;
}
function verify(tree){
 const {rows}=sheet.layout(tree);
 for(const n of rows){
   assert(n.x>=145&&n.x<=975&&n.y-34>=115&&n.y+34<=723);
   if(n.parents.length)assert(Math.abs(n.y-n.parents.reduce((s,p)=>s+p.y,0)/n.parents.length)<0.001);
   for(const m of rows)if(n!==m&&m.depth===n.depth){
     assert(Math.abs(n.y-m.y)>68);
     if(n.y<m.y&&n.parents.length&&m.parents.length)assert(n.parents.at(-1).y<m.parents[0].y);
   }
 }
 return rows;
}
async function read(src,number=1){
 const {lineage,changes}=await t.convert(src,l.index);
 return verify(lineage.sheet(changes.people[number-1].id));
}
(async()=>{
 const trees=shapes(3);
 for(const tree of trees)verify(tree);
 const src=sheet.example(),full=await read(src);
 assert.equal(full.length,15);
 assert.deepEqual(full.filter(p=>p.review).map(n=>n.number),[6,7]);
 assert.equal((await read(src,2)).length,7);
 const ad=await read(src.replace('1 FAMC @F1@','1 FAMC @F1@\n2 PEDI adopted'));
 assert.deepEqual(ad.filter(n=>n.adopted&&n.review).map(n=>n.number),[2,3]);
 const broken=await read(src.replace('1 FAMC @F1@','1 FAMC @F1@\n2 STAT challenged'));
 assert.equal(broken.length,1);
 const repeated=await read(src.replace('1 FAMC @F3@','1 FAMC @F2@').replace('1 CHIL @I3@','').replace('1 CHIL @I2@','1 CHIL @I2@\n1 CHIL @I3@'));
 assert.equal(repeated.filter(n=>n.number===4).length,2);
 const big=['0 HEAD','1 CHAR UTF-8'];
 for(let i=1;i<=2000;i++){
   big.push('0 @'+i+'@ INDI','1 NAME Тёзка');
   if(i<2000)big.push('1 FAMC @F'+i+'@','0 @F'+i+'@ FAM','1 HUSB @'+(i+1)+'@','1 CHIL @'+i+'@');
 }
 const rows=await read(big.concat('0 TRLR').join('\n'),31);
 assert.deepEqual(rows.map(n=>n.number),[31,32,33,34]);
 assert.equal(new Set(rows.map(n=>n.y)).size,1);
 console.log('PASS',trees.length,'shapes, gaps, one parent, adoption, challenged link, repeated ancestor and 2,000 people');
})().catch(err=>{console.error(err);process.exitCode=1});
