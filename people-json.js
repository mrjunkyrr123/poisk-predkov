'use strict';
// Independent reader for the public people-file example in Roman Tetyurkin's
// rodoslovnaya-by-tetyurkin (see people-json.md). No model, network or file I/O.
const PeopleJSON=(()=>{
 const limit=6*1024*1024;
 const levels=new Set(['твёрдо','вероятно','версия','семья','отчество']);
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const text=x=>typeof x==='string'?x.trim():'';
 const unsafe=/[\x00-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u;
 const id=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x===x.trim()&&!unsafe.test(x);
 // JSON.parse alone silently keeps only the last repeated key. Walk validated
 // JSON tokens and reject duplicates, including escaped spellings of a key.
 function uniqueKeys(raw){
   const stack=[];
   for(const m of raw.matchAll(/"(?:[^"\\]|\\.)*"|[{}]/g)){
     const token=m[0];
     if(token==='{'){
       if(stack.length>=32)throw Error('Слишком много вложенных объектов.');
       stack.push(new Set());
     }else if(token==='}')stack.pop();
     else{
       let i=m.index+token.length;
       while(i<raw.length&&/\s/.test(raw[i]))i++;
       if(raw[i]!==':')continue;
       const name=JSON.parse(token),set=stack.at(-1);
       if(set.has(name))throw Error('В одном объекте JSON есть повторяющиеся поля. Проверьте копию файла.');
       set.add(name);
     }
   }
 }
 function parse(raw){
   if(typeof raw!=='string'||raw.length>limit||new TextEncoder().encode(raw).length>limit)throw Error('Выберите JSON до 6 МБ.');
   raw=raw.replace(/^\uFEFF/,'');
   let data;
   try{data=JSON.parse(raw)}catch{throw Error('Проверьте синтаксис JSON. Нужен файл из помощника без разметки чата.')}
   if(!obj(data)||!Array.isArray(data.люди)||!data.люди.length||data.люди.length>2000)
     throw Error('Нужен список «люди» из 1–2 000 карточек в формате люди.json.');
   uniqueKeys(raw);
   const ids=new Map(),edges=[];
   const people=data.люди.map((p,i)=>{
     const n=i+1,name=text(p?.имя);
     if(!obj(p)||!id(p.id)||ids.has(p.id))throw Error('Карточка № '+n+'. Нужен уникальный текстовый id.');
     if(!name||name.length>120||unsafe.test(p.имя)||/[/@]/.test(name)||new TextEncoder().encode(name).length>240)
       throw Error('Карточка № '+n+'. Проверьте имя. Нужна одна строка до 120 знаков без / и @.');
     ids.set(p.id,i);
     const years=text(p.годы);
     const m=/^([1-9]\d{3})\s*[–—-]\s*([1-9]\d{3})$/.exec(years);
     const pair=m&&+m[1]<=+m[2]?m.slice(1):null;
     return {name,years,dates:pair,unparsed:!pair&&p.годы!=null&&p.годы!==''};
   });
   const roles=new Map(),parents=people.map(()=>[]),degree=new Int32Array(people.length);
   for(const [child,p] of data.люди.entries())for(const role of ['отец','мать']){
     const r=p[role];if(r==null)continue;
     const at='Карточка № '+(child+1)+', поле «'+role+'». ';
     if(!obj(r)||!id(r.id)||!ids.has(r.id))throw Error(at+'Укажите id существующей карточки родителя.');
     const parent=ids.get(r.id);
     if(parent===child)throw Error(at+'Человек указан собственным родителем.');
     if(roles.has(parent)&&roles.get(parent)!==role)throw Error(at+'Одна карточка встречается и как отец, и как мать.');
     roles.set(parent,role);
     const token=text(r.уровень).toLowerCase().replace(/^твердо$/,'твёрдо');
     const level=levels.has(token)?token:'не указан или неизвестен';
     const why=text(r.почему),source=text(r.источник);
     const indirect=/^(?:там же|тот же|та же|см\.? выше|то же|выше|нет|неизвест[ае]н?|[-—?])[.!]?$/iu.test(source);
     const note=!source?'Добавьте источник.':indirect?'Уточните ссылку на документ и лист.':!why?'Укажите основание родства.':
       level==='твёрдо'?'Сверьте с оригиналом, даже если составитель уверен.':'Сначала проверьте родство по документу.';
     edges.push({child,parent,role,why,source,level,note});
     parents[child].push(parent);degree[parent]++;
   }
   const order=[];
   for(let i=0;i<people.length;i++)if(!degree[i])order.push(i);
   for(const c of order)for(const p of parents[c])if(--degree[p]===0)order.push(p);
   if(order.length!==people.length)throw Error('В списке есть цикл. Человек оказался своим предком. Проверьте ссылки на родителей.');
   return {people,edges};
 }
 function gedcom(model,selected){
   if(!(selected instanceof Set)||[...selected].some(k=>!Number.isInteger(k)||!model.edges[k]))throw Error('Проверьте номера выбранных связей.');
   const rows=['0 HEAD','1 SOUR MOYAJ','1 SUBM @S1@','1 GEDC','2 VERS 5.5.1','2 FORM LINEAGE-LINKED','1 CHAR UTF-8','0 @S1@ SUBM','1 NAME Составитель дерева'];
   const persons=model.people.map((p,i)=>{
     const r=['0 @I'+(i+1)+'@ INDI','1 NAME '+p.name];
     if(p.dates)r.push('1 BIRT','2 DATE '+p.dates[0],'1 DEAT','2 DATE '+p.dates[1]);
     return r;
   });
   const families=[];
   // One explicitly reviewed parent and child per family. No inferred spouses.
   for(const [i,e] of model.edges.entries())if(selected.has(i)){
     const fam='@F'+(families.length+1)+'@';
     persons[e.parent].push('1 FAMS '+fam);
     persons[e.child].push('1 FAMC '+fam,'2 PEDI birth');
     families.push(['0 '+fam+' FAM','1 '+(e.role==='отец'?'HUSB':'WIFE')+' @I'+(e.parent+1)+'@','1 CHIL @I'+(e.child+1)+'@']);
   }
   for(const group of [...persons,...families])rows.push(...group);
   return [...rows,'0 TRLR',''].join('\r\n');
 }
 function review(model,selected){
   const out=['# Проверка родительских связей из люди.json','',
    'Карточек — '+model.people.length+'. Из '+model.edges.length+' связей для GEDCOM отмечено '+selected.size+'.',
    'Номер — место в списке «люди», начиная с единицы. Сверяйте с исходной версией файла. Оценка составителя сама по себе родство не подтверждает.',''];
   for(const [i,e] of model.edges.entries()){
     out.push('- ['+(selected.has(i)?'x':' ')+'] № '+(e.child+1)+' · '+e.role+' № '+(e.parent+1)+' · '+e.level+'. '+(selected.has(i)?'Отмечено вручную для переноса.':e.note));
   }
   const skip=model.people.flatMap((p,i)=>p.unparsed?['№ '+(i+1)]:[]);
   if(skip.length)out.push('','Годы остались только в исходнике у карточек '+skip.join(', ')+'.');
   return [...out,'','## Что проверить по скану','',
    'Приложу обезличенный фрагмент. Выпиши номер записи, графу, слова о родстве, шифр и лист. Проверь соседние строки. Различай родителей, крёстных и других членов семьи. Если данных мало, оставь вопрос открытым и укажи следующий документ.',''].join('\n');
 }
 function example(){
   return JSON.stringify({люди:[
    {id:'a',имя:'Анна Примерова',годы:'1898–1971',отец:{id:'b',уровень:'твёрдо',источник:'Учебный лист 4, запись 12',почему:'Иван назван отцом в графе родителей.'},мать:{id:'c',уровень:'версия',источник:'там же',почему:'Марфа записана крёстной. Материнство не подтверждено.'}},
    {id:'b',имя:'Иван Примеров',годы:'ок. 1870 – ?'},
    {id:'c',имя:'Марфа Примерова'}]},null,2);
 }
 return {parse,gedcom,review,example,limit};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PeopleJSON;
