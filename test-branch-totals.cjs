'use strict';
const assert=require('node:assert/strict');
const Shared=require('./common.js'),Totals=require('./branch-totals.js');
const Transfer=require('./transfer.js'),Lineage=require('./lineage.js');
async function load(text){
 let labels;
 const {lineage}=await Transfer.convert(text,s=>{labels=s.people.map(Totals.given);return Lineage.index(s)});
 return (x,y,adopt=false)=>Totals.count(lineage.relations(),x,y,labels,adopt);
}
const stats=t=>[t.left,t.right,t.shared,t.total,t.recognized];
(async()=>{
 const sample=Shared.example().replace('Нина','Анна').replace('Мария','Анна');
 const compare=await load(sample);
 const a=compare(1,2);
 assert.deepEqual(stats(a),[5,5,1,9,9]);
 assert.deepEqual(a.repeats,[{name:'Анна',a:1,b:2,cards:[3,6,8]}]);
 assert.deepEqual(a.gaps.map(e=>e.child),[6]);
 assert.deepEqual(stats(compare(1,3)),[5,4,4,5,5]);
 const masked=Totals.markdown(a,true);
 assert.match(masked,/3, 6, 8/);
 assert(!/Анна|Вера|Лидия|Ирина|Учебная|@I\d/.test(masked));
 const m148=await load(Shared.record());
 for(const [x,y] of [[1,4],[1,5],[4,5]]){
   const result=m148(x,y);
   assert.deepEqual(stats(result),[3,3,2,4,4]);
   assert.deepEqual(result.repeats,[]);
   assert(!/Никифор|Параскева|Михаил|Антонина|Павел/.test(Totals.markdown(result,true)));
 }
 const multiple=sample.replace('2 PEDI birth','2 PEDI adopted');
 const adopted=await load(multiple);
 assert.deepEqual(stats(adopted(1,2)),[1,5,0,6,6]);
 assert.deepEqual(stats(adopted(1,2,true)),[5,5,1,9,9]);
 const disputed=await load(sample.replace('2 PEDI birth','2 PEDI birth\n2 STAT challenged'));
 assert.deepEqual(stats(disputed(1,2,true)),[1,5,0,6,6]);
 const name=(value,...givens)=>Totals.given({kids:[{tag:'NAME',value,kids:givens.map(value=>({tag:'GIVN',value}))}]});
 for(const v of ['Иванов','/Иванов/','/Иванов/ Иван','И. /А/','НН /Б/','? /В/','<b> /В/','Private /Ф/','Без имени /Х/','Мария Петровна'])assert.equal(name(v),'');
 assert.equal(name('Анна-Мария Сергеевна /Соколова/'),'Анна-Мария');
 assert.equal(name('Имя /Фамилия/','Тамара Ивановна'),'Тамара');
 assert.equal(name('Имя /Фамилия/','Анна','Ольга'),'');
 const edges=[[1,3],[1,4],[2,5],[3,6],[4,6],[5,6],[6,7]].map(([child,parent])=>({child,parent}));
 const collapsed=Totals.count(edges,1,2,['','Алёна','Иван','ИОАНН','Алена','ИВАН','Иван']);
 assert.deepEqual(stats(collapsed),[5,4,2,7,6]);
 assert.deepEqual(collapsed.repeats,[{name:'Иван',a:3,b:2,cards:[3,6,7]}]);
 assert.deepEqual(collapsed.unread,[1]);
 const large=Totals.count(Array.from({length:1999},(_,i)=>({child:i+1,parent:i+2})),1,1000,Array(2000).fill('Алексей'));
 assert.deepEqual(stats(large),[2000,1001,1001,2000,2000]);
 assert.equal(large.repeats[0].cards.length,2000);
 let count=0;
 for(let mask=0;mask<1024;mask++){
   let bit=1;
   const graph=[];
   for(let c=1;c<=5;c++)for(let p=c+1;p<=5;p++,bit*=2)if(mask&bit)graph.push({child:c,parent:p});
   if([1,2,3].some(c=>graph.filter(e=>e.child===c).length>2))continue;
   const paths=n=>[n,...graph.filter(e=>e.child===n).flatMap(e=>paths(e.parent))];
   for(let a=1;a<5;a++)for(let b=a+1;b<=5;b++){
     const x=new Set(paths(a)),y=new Set(paths(b));
     const result=Totals.count(graph,a,b,Array(5).fill('Дарья'));
     assert.deepEqual(stats(result),[x.size,y.size,[...x].filter(k=>y.has(k)).length,new Set([...x,...y]).size,new Set([...x,...y]).size]);
     assert.equal(result.repeats[0].cards.length,result.total);count++;
   }
 }
 console.log('PASS',count,'paired counts, overlap, homonyms, private MD, adoption, disputed links, M148 and 2000 cards');
})().catch(err=>{console.error(err);process.exitCode=1});
