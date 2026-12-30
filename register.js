'use strict';
// A person belongs to the nearest generation. All cross-links are retained.
const Register=(()=>{
 function list(index,root,down=false){
   const links=index.relations(),neighbors=new Map();
   for(const link of links){
     const key=down?link.parent:link.child;
     if(!neighbors.has(key))neighbors.set(key,[]);
     neighbors.get(key).push(link);
   }
   const first={...index.position(root),generation:1,links:[]};
   const rows=[first],seen=new Map([[first.number,first]]);
   for(const row of rows){
     for(const edge of neighbors.get(row.number)||[]){
       const number=down?edge.child:edge.parent;
       let next=seen.get(number);
       if(!next){
         next={number,line:down?edge.childLine:edge.parentLine,generation:row.generation+1,links:[]};
         seen.set(number,next);rows.push(next);
       }
       next.links.push({...edge,via:row.number});
     }
   }
   const gaps=new Map();
   for(const row of rows)for(const edge of row.links)if(edge.review){
     if(!gaps.has(edge.child))gaps.set(edge.child,{child:edge.child,adopted:edge.adopted,parents:[]});
     gaps.get(edge.child).parents.push(edge.parent);
   }
   return {rows,down,gaps:[...gaps.values()],total:rows.at(-1).generation};
 }
 function relation(edge,down){
   const kind=down?(edge.adopted?'приёмный ребёнок':'ребёнок'):(edge.adopted?'приёмный родитель':'родитель');
   const result=kind+' для № '+edge.via+' · '+(edge.review?'сверить':'есть ссылка');
   return result+(edge.refs.length?' · '+edge.refs.map(r=>r.kind.toLowerCase()+' · ссылка в строке '+r.line+(r.broken?' (ссылка не читается)':r.grade!==null?' (QUAY '+(r.grade==='invalid'?'неясно':r.grade)+')':'')).join(', '):' · нет ссылки при событии');
 }
 function interview(gap){
   const subject='Уточните у родных сведения о человеке № '+gap.child+'. ';
   return subject+(gap.adopted?
    'С кем можно наедине обсудить семейный документ и получить разрешение его посмотреть?':
    'Как называлось место, где прошло детство? Кто из братьев и сестёр был старше? У кого остались письма с адресом?');
 }
 function task(gap){
   return '№ '+gap.child+' → '+gap.parents.map(n=>'№ '+n).join(' и ')+'. '+(gap.adopted?
    'Проверьте акт об усыновлении и имена приёмных родителей.':
    'В записи о рождении или крещении проверьте графу родителей отдельно от восприемников.');
 }
 function name(person){return [person.name,person.dates].filter(Boolean).join(' · ').replace(/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069]/g,' ')}
 const safe=s=>s.replace(/([\\\x60*{}\[\]()#+.!_<>|~@&:$=-])/g,'\\$1');
 const ask='По предоставленному фрагменту выпиши имена и роли дословно. Для каждой связи укажи графу, строку и цитату. Отдели неразборчивое от отсутствующего. Не угадывай родство по фамилии. Какой второй документ поможет проверить вывод?';
 const tips='Каждый номер соответствует порядку карточек в исходном GEDCOM. Поколение определяется по кратчайшей цепочке. Если карточка встречается повторно, у неё перечислены все связи в этом направлении. Спорные или неоднозначные связи могли быть пропущены. Ссылка сама по себе не доказывает родство.';
 function markdown(model,people,details=false,example=false){
   const out=['# Поколенная роспись '+(model.down?'потомков':'предков'),'',
    (example?'Учебный пример. Имена вымышлены. ':'')+'Карточек — '+model.rows.length+'. Поколений — '+model.total+'.','',
    details?(example?'Имена в примере условные. Для настоящего дерева можно скачать роспись без имён.':'Личная копия с именами и датами. Перед пересылкой проверьте содержимое.'):'Копия без имён и дат.','',tips,''];
   let group=0;
   for(const row of model.rows){
     if(group!==row.generation){
       if(group)out.push('');
       group=row.generation;out.push('## Поколение '+group,'');
     }
     out.push('- **№ '+row.number+'**'+(details?' · '+safe(name(people[row.number-1].profile)):'')+' · карточка в строке '+row.line);
     for(const edge of row.links)out.push('  - '+relation(edge,model.down));
   }
   out.push('','## С чего начать сверку','');
   if(model.gaps.length)for(const gap of model.gaps)out.push('- [ ] '+task(gap));
   else out.push(model.rows.length>1?'Откройте указанные источники и сравните с оригиналом.':'В выбранном направлении доступна только начальная карточка. Проверьте связи в исходном файле.');
   if(model.gaps.length)out.push('','## Семейное интервью','',interview(model.gaps[0]),'',
    'С разрешения собеседника запишите его слова и дату разговора. Отметьте, что он помнит сам и что слышал от других. Сохраните разные версии отдельно. Место детства может отличаться от места рождения.');
   out.push('','## Вопрос для ИИ по обезличенному фрагменту','',ask,'','Для каждой находки запишите архив, фонд, опись, дело, лист, номер записи, ссылку и дату проверки.','');
   return out.join('\n');
 }
 return {list,relation,task,interview,name,markdown,tips,ask};
})();
if(typeof module!=='undefined')module.exports=Register;
