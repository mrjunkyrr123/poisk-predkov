'use strict';
// A source on an event is a lead. It never authenticates the parent.
const Lineage=(()=>{
 const fields=(r,tag)=>r.kids.filter(t=>t.tag===tag);
 const ratingText=['ненадёжные или расчётные данные','надёжность под вопросом','вторичное свидетельство','высокая оценка по документам'];
 const eventNames=new Map(Object.entries({BIRT:'Рождение',CHR:'Крещение',BAPM:'Крещение',ADOP:'Усыновление',DEAT:'Смерть',MARR:'Брак',NAME:'Имя',EVEN:'Событие'}));
 function assess(s,ids,offset){
   const marks=fields(s,'QUAY');
   const grade=!marks.length?null:marks.length===1&&/^[0-3]$/.test(marks[0].value)?Number(marks[0].value):'invalid';
   const broken=!s.value||(s.value.startsWith('@')&&ids.get(s.value)?.tag!=='SOUR');
   return {line:s.line+offset,broken,grade};
 }
 const needsReview=r=>r.broken||r.grade==='invalid'||r.grade===0||r.grade===1;
 function description(r){
   const grade=r.grade===null?'оценка не указана':r.grade==='invalid'?'проверьте поле QUAY':
     'QUAY '+r.grade+' · '+ratingText[r.grade];
   return (r.broken?'источник не найден в файле · ':'')+grade;
 }
 function reviewText(r){
   return 'Строка '+r.line+' · '+r.kind+' · '+description(r);
 }
 function overview(rows){
   const missing=rows.filter(r=>r.grade===null).length,invalid=rows.filter(r=>r.grade==='invalid').length;
   return 'Ссылок на источники — '+rows.length+'. Для сверки в первую очередь — '+rows.filter(needsReview).length+
    '. Без оценки — '+missing+'.'+(invalid?' Ошибок в оценках — '+invalid+'.':'');
 }
 const caveat='QUAY отражает оценку составителя файла. Даже высокая оценка не подтверждает родство сама по себе. Повторные ссылки на один документ считаются по отдельности.';
 function report(rows){
   if(!rows.length)return '';
   return ['# Источники в GEDCOM','',overview(rows),'',caveat,'',
     'Откройте копию исходного .ged в редакторе с нумерацией строк. У каждой ссылки сверьте название источника, шифр и лист с оригиналом. Отметьте, какие сведения подтверждены и какие им противоречат.','',
     ...rows.map(r=>'- [ ] '+reviewText(r)), ''].join('\n');
 }
 // The three-generation sketch keeps each explicitly confirmed birth parent
 // in a separate family to avoid adding a spouse. Accept only that simple
 // structure, never infer a second parent from competing family records.
 function sketchParents(child,all,ids,fromJSON){
   // A parent can have several children in separate single-parent families.
   const simple=k=>['NAME','SEX','FAMC','FAMS'].includes(k.tag)||
      (fromJSON&&['BIRT','DEAT'].includes(k.tag)&&!k.value&&k.kids.length===1&&k.kids[0].tag==='DATE'&&
       !k.kids[0].kids.length&&/^[1-9][0-9]{3}$/.test(k.kids[0].value));
   if(all?.size!==2||child.childRefs.size!==2||child.special||child.adoptions.size||
     child.kids.some(k=>!simple(k)))return null;
   const byParent=new Map(),roles=new Set();
   for(const fid of all){
     const refs=child.childRefs.get(fid),f=ids.get(fid);
     if(refs?.length!==1||refs[0].kids.length!==1||f?.tag!=='FAM'||f.kids.length!==2)return null;
     const ped=refs[0].kids[0];
     if(ped.tag!=='PEDI'||ped.value!=='birth'||ped.kids.length)return null;
     const [parent,link]=f.kids;
     if(!['HUSB','WIFE'].includes(parent.tag)||parent.kids.length||link.tag!=='CHIL'||link.value!==child.id||link.kids.length)return null;
     const adult=ids.get(parent.value);
     if(adult?.tag!=='INDI'||adult.special||adult.kids.some(k=>!simple(k)))return null;
     const back=fields(adult,'FAMS').filter(k=>!fromJSON||k.value===fid);
     if(back.length!==1||back[0].value!==fid||back[0].kids.length)return null;
     byParent.set(parent.value,fid);roles.add(parent.tag);
   }
   return roles.size===2&&byParent.size===2?byParent:null;
 }
 function index({people,ids,changes,byId,childFamilies,offset=0,source=''}){
   const citations=[],citationsByNode=new Map();
   for(const record of ids.values()){
     if(!['INDI','FAM'].includes(record.tag))continue;
     const add=(s,kind)=>{
       const item={...assess(s,ids,offset),kind};
       citations.push(item);citationsByNode.set(s,item);
     };
     for(const field of record.kids){
       if(field.tag==='SOUR')add(field,record.tag==='FAM'?'Семья':'Карточка');
       for(const s of fields(field,'SOUR'))add(s,eventNames.get(field.tag)||'Поле записи');
     }
   }
   citations.sort((a,b)=>Number(needsReview(b))-Number(needsReview(a))||a.line-b.line);
   const info=new Map(),edges=new Map();
   for(const [i,p] of people.entries()){
     const id=byId.get(p.id);
     info.set(id,{record:p,number:i+1,line:p.line+offset});
   }
   for(const {a,b,type} of changes.links){
     if(type==='partner')continue;
     const child=info.get(b).record,adult=info.get(a).record;
     // Only consider unambiguous families with reciprocal child pointers.
     const all=childFamilies.get(child.id);
     let fid;
     if(all?.size===1&&child.childRefs.size===1)fid=child.childRefs.keys().next().value;
     else if((source==='MOYAROD'||source==='MOYAJ')&&type==='parent')fid=sketchParents(child,all,ids,source==='MOYAJ')?.get(adult.id);
     if(!fid)continue;
     const refs=child.childRefs.get(fid);
     if(refs.length!==1||!ids.get(fid).adults.has(adult.id))continue;
     const states=fields(refs[0],'STAT');
     if(states.length>1||states.some(x=>x.value.toLowerCase()!=='proven'))continue;
     const adopted=type==='adoptive';
     const events=child.kids.filter(x=>(adopted?['ADOP']:['BIRT','CHR','BAPM']).includes(x.tag));
     const refsAtEvent=[];
     let broken=false,hit=null;
     for(const event of events){
       const family=fields(event,'FAMC');
       if(family.length>1||family.some(f=>f.value!==fid)||event.value.toUpperCase()==='N')continue;
       for(const s of fields(event,'SOUR')){
         const ref=citationsByNode.get(s);
         refsAtEvent.push(ref);
         if(ref.broken){broken=true;continue}
         const candidate={line:ref.line,event:event.tag,grade:ref.grade};
         if(!hit||(!needsReview(hit)&&needsReview(candidate)))hit=candidate;
       }
     }
     if(!edges.has(b))edges.set(b,[]);
     edges.get(b).push({from:b,to:a,adopted,hit,broken,refsAtEvent});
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
   function sheet(id,depth=0,edge=null){
     const parents=depth<3?(edges.get(id)||[]).map(e=>sheet(e.to,depth+1,e)):[];
     return {number:info.get(id).number,parents,adopted:!!edge?.adopted,review:!!edge&&attention(edge)};
   }
   function relations(){
     return [...edges.values()].flat().map(e=>{
       const a=position(e.from),b=position(e.to);
       return {child:a.number,parent:b.number,childLine:a.line,parentLine:b.line,
         review:attention(e),adopted:e.adopted,refs:e.refsAtEvent};
     });
   }
   return {citations,sheet,position,relations,starts:[...info.keys()].filter(id=>edges.has(id)),trace};
 }
 function label(e){
   if(e.hit)return eventNames.get(e.hit.event)+' · источник в строке '+e.hit.line+
     (e.hit.grade===null?'':' · '+description(e.hit))+(e.broken?' · ещё одна ссылка не читается':'');
   if(e.broken)return 'Проверьте ссылку на источник в файле';
   return 'Нет ссылки у '+(e.adopted?'усыновления':'рождения или крещения');
 }
 function attention(e){return !e.hit||e.broken||needsReview(e.hit)}
 function next(path){
   const i=path.findIndex(attention),e=path[Math.max(0,i)];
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
 return {index,label,next,markdown,attention,needsReview,overview,reviewText,report,caveat};
})();
if(typeof module!=='undefined')module.exports=Lineage;
