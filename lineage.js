'use strict';
// A source on an event is a lead. It never authenticates the parent.
const Lineage=(()=>{
 const fields=(r,tag)=>r.kids.filter(t=>t.tag===tag);
 function index({people,ids,changes,byId,childFamilies}){
   const info=new Map(),edges=new Map();
   for(const [i,p] of people.entries()){
     const id=byId.get(p.id);
     info.set(id,{record:p,number:i+1,line:p.line});
   }
   for(const {a,b,type} of changes.links){
     if(type==='partner')continue;
     const child=info.get(b).record,adult=info.get(a).record;
     // Only consider unambiguous families with reciprocal child pointers.
     if(childFamilies.get(child.id)?.size!==1||child.childRefs.size!==1)continue;
     const [fid,refs]=child.childRefs.entries().next().value;
     if(refs.length!==1||!ids.get(fid).adults.has(adult.id))continue;
     const states=fields(refs[0],'STAT');
     if(states.length>1||states.some(x=>x.value.toLowerCase()!=='proven'))continue;
     const adopted=type==='adoptive';
     const events=child.kids.filter(x=>(adopted?['ADOP']:['BIRT','CHR','BAPM']).includes(x.tag));
     let broken=false,hit=null;
     for(const event of events){
       const family=fields(event,'FAMC');
       if(family.length>1||family.some(f=>f.value!==fid)||event.value.toUpperCase()==='N')continue;
       for(const s of fields(event,'SOUR')){
         const v=s.value;
         if(!v||(v.startsWith('@')&&ids.get(v)?.tag!=='SOUR')){
           broken=true;continue;
         }
         hit={line:s.line,event:event.tag};break;
       }
       if(hit)break;
     }
     if(!edges.has(b))edges.set(b,[]);
     edges.get(b).push({from:b,to:a,adopted,hit,broken:!hit&&broken});
   }
   for(const entry of info.values())delete entry.record;
   const position=id=>({number:info.get(id).number,line:info.get(id).line});
   function trace(start){
     const queue=[start],via=new Map(),distance=new Map([[start,0]]);
     // Retain one shortest route, even with repeated ancestors.
     for(const id of queue)for(const edge of edges.get(id)||[]){
       if(distance.has(edge.to))continue;
       via.set(edge.to,edge);distance.set(edge.to,distance.get(id)+1);queue.push(edge.to);
     }
     function path(end){
       const result=[];
       while(via.has(end)){
         const e=via.get(end);
         result.push({child:position(e.from),parent:position(end),adopted:e.adopted,hit:e.hit,broken:e.broken});
         end=e.from;
       }
       return result.reverse();
     }
     return {distance,path,ancestors:queue.slice(1)};
   }
   return {starts:[...info.keys()].filter(id=>edges.has(id)),trace};
 }
 function label(e){
   if(e.hit)return ({ADOP:'Усыновление',BIRT:'Рождение',CHR:'Крещение',BAPM:'Крещение'})[e.hit.event]+' · источник в строке '+e.hit.line;
   if(e.broken)return 'Проверьте ссылку на источник в файле';
   return 'Нет ссылки у '+(e.adopted?'усыновления':'рождения или крещения');
 }
 function next(path){
   const i=path.findIndex(e=>!e.hit),e=path[Math.max(0,i)];
   const lead=i<0?'У каждого шага есть зацепка. Откройте первый документ.':'Начните с шага '+(i+1)+'.';
   return lead+' '+(e.adopted?'Сверьте ребёнка и приёмного родителя по акту об усыновлении.':'В записи о рождении или крещении проверьте, кто указан родителем. Сравните с другим документом этой семьи.');
 }
 function markdown(path){
   if(!path.length)throw Error('Выберите предка из списка.');
   const rows=['# Ветка по GEDCOM','',next(path),'',
     'Один из кратчайших путей в файле. Ссылки нужно открыть и проверить. Номера карточек соответствуют порядку в файле.',''];
   for(const [i,e] of path.entries())rows.push((i+1)+'. № '+e.child.number+' (строка '+e.child.line+') → '+(e.adopted?'приёмный родитель':'родитель')+' № '+e.parent.number+' (строка '+e.parent.line+'). '+label(e)+'.');
   rows.push('','## Вопрос для ИИ','','По предоставленному фрагменту выпиши отдельно ребёнка, родителей и свидетелей. Укажи графу и строку для каждого имени. Если документ не позволяет установить связь, назови недостающий факт. Не восстанавливай поколения по сходству фамилий.','');
   return rows.join('\n');
 }
 return {index,label,next,markdown};
})();
if(typeof module!=='undefined')module.exports=Lineage;
