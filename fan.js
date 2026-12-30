'use strict';
// A register lists a repeated ancestor once. A fan keeps each place on each path.
const AncestorFan=(()=>{
 function index(model){
   if(model.down)throw Error('Для веера выберите предков.');
   const rows=new Map(model.rows.map(r=>[r.number,r])),root=model.rows[0].number;
   if(rows.size!==model.rows.length||model.rows[0].links.length)throw Error('Проверьте начало родословной.');
   const parents=new Map(),pending=new Map(),best=new Map();
   for(const r of model.rows){
     parents.set(r.number,[]);
     pending.set(r.number,r.links.length);
   }
   for(const r of model.rows)for(const edge of r.links){
     const pair=parents.get(edge.child);
     if(!pair||edge.parent!==r.number||pair.length===2)throw Error('Проверьте состав семьи в GEDCOM.');
     pair.push(edge);
   }
   // Longest chain in the reachable DAG, without expanding repeated generations.
   best.set(root,{depth:1,edge:null});
   const queue=[root];
   for(const id of queue){
     for(const edge of parents.get(id)){
       const n=edge.parent,depth=best.get(id).depth+1;
       if(!best.has(n)||best.get(n).depth<depth)best.set(n,{depth,edge});
       pending.set(n,pending.get(n)-1);
       if(!pending.get(n))queue.push(n);
     }
   }
   if(queue.length!==rows.size)throw Error('Проверьте цикл в родословной.');
   let last=root;
   for(const [id,v] of best)if(v.depth>best.get(last).depth)last=id;
   const longest=[];
   for(let id=last;id!==root;){
     const e=best.get(id).edge;
     longest.push(e);id=e.child;
   }
   longest.reverse();
   return {parents,root,rows,longest};
 }
 function layout(tree,count){
   if(!Number.isInteger(count)||count<2||count>6)throw Error('Выберите от двух до шести поколений.');
   const nodes=[{number:tree.root,level:0,slot:0,path:[]}];
   for(const item of nodes){
     if(item.level+1>=count)continue;
     const pair=tree.parents.get(item.number)||[];
     for(let i=0;i<2;i++){
       const edge=pair[i];
       nodes.push({number:edge?.parent||0,level:item.level+1,slot:2*item.slot+i,edge,
         path:edge?[...item.path,edge]:[]});
     }
   }
   const filled=nodes.filter(n=>n.number),unique=new Set(filled.map(n=>n.number)).size;
   return {nodes,filled:filled.length,unique,count};
 }
 function pathText(tree,edges,format=Register){
   const lines=['# Проверка ветви по GEDCOM','',
     'Первый человек считается первым поколением. Глубина этой цепочки — '+(edges.length+1)+'. Связей — '+edges.length+'. В первую очередь сверить — '+edges.filter(e=>e.review).length+'.',
     'Номера карточек соответствуют порядку в файле. Даже если при событии есть ссылка, нужно проверить сам документ. В цепочку могут входить приёмные родители.',''];
   for(const [i,e] of edges.entries()){
     lines.push((i+1)+'. № '+e.child+' (строка '+tree.rows.get(e.child).line+') → № '+e.parent+' (строка '+tree.rows.get(e.parent).line+'). '+format.relation({...e,via:e.child},false)+'.');
   }
   const first=edges.find(e=>e.review)||edges[0];
   if(first)lines.push('','## Что сверить первым','',format.task({child:first.child,adopted:first.adopted,parents:[first.parent]}),'','## Задание для ИИ','',format.ask);
   return lines.join('\n')+'\n';
 }
 return {index,layout,pathText};
})();
if(typeof module!=='undefined')module.exports=AncestorFan;
