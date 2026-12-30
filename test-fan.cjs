'use strict';
const assert=require('node:assert/strict'),Transfer=require('./transfer.js'),Lineage=require('./lineage.js');
const R=require('./register.js'),fan=require('./fan.js');
function chain(n){
 const ged=['0 HEAD','1 SOUR SYNTHETIC','1 CHAR UTF-8'];
 for(let i=1;i<=n;i++){
   ged.push('0 @I'+i+'@ INDI','1 NAME Секрет /Тестовый/','1 NOTE PRIVATE');
   if(i<n)ged.push('1 FAMC @F'+i+'@');
   if(i>1)ged.push('1 FAMS @F'+(i-1)+'@');
 }
 for(let i=1;i<n;i++)ged.push('0 @F'+i+'@ FAM','1 HUSB @I'+(i+1)+'@','1 CHIL @I'+i+'@');
 return [...ged,'0 TRLR'].join('\n');
}
async function from(raw){
 const {changes:{people},lineage}=await Transfer.convert(raw,Lineage.index);
 return fan.index(R.list(lineage,people[0].id));
}
(async()=>{
 const demo=await from(require('./sheet.js').example());
 const view=fan.layout(demo,4);
 assert.deepEqual([view.filled,view.unique,view.nodes.length],[15,15,15]);
 assert.deepEqual(view.nodes.filter(n=>n.edge?.review).map(n=>n.number),[6,7]);
 assert.deepEqual(view.nodes[5].path.map(e=>e.child),[1,3]);
 for(const depth of [2,3,4,5,6])assert.equal(fan.layout(demo,depth).nodes.length,2**depth-1);
 for(const depth of [1,3.5,7])assert.throws(()=>fan.layout(demo,depth));
 const long=await from(chain(19)),six=fan.layout(long,6);
 assert.equal(long.longest.length,18);
 assert.deepEqual([six.filled,six.unique,six.nodes.length],[6,6,63]);
 const md=fan.pathText(long,long.longest,R);
 assert.equal((md.match(/^\d+\. № /gm)||[]).length,18);
 assert.match(md,/18\. № 18 .*→ № 19/);
 assert(!/Секрет|Тестовый|PRIVATE|@I/.test(md));
 const graph=pairs=>fan.index({rows:[1,2,3,4,5].map(number=>({number,line:number+1,
   links:pairs.filter(e=>e[1]===number).map(([child,parent])=>({child,parent,review:parent===4,adopted:child===5,refs:[]}))}))});
 const repeated=graph([[1,2],[1,3],[2,4],[3,5],[5,4]]);
 assert.deepEqual(repeated.longest.map(e=>e.parent),[3,5,4]);
 const slots=fan.layout(repeated,4);
 assert.deepEqual([slots.filled,slots.unique],[6,5]);
 assert.deepEqual(slots.nodes.filter(n=>n.number===4).map(n=>n.path.map(e=>e.child)),[[1,2],[1,3,5]]);
 assert.match(fan.pathText(repeated,repeated.longest,R),/приёмный родитель/);
 assert.throws(()=>graph([[1,2],[2,3],[3,4],[4,2],[4,5]]));
 assert.throws(()=>graph([[1,2],[1,3],[1,4],[2,5]]));
 assert.throws(()=>fan.index({down:true}));
 console.log('PASS fan, repeated ancestor, adoption, 19 generations, anonymous path, limits');
})().catch(err=>{console.error(err);process.exitCode=1});
