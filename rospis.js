'use strict';
const byId=id=>document.getElementById(id);
const originTag=new URLSearchParams(location.search).get('from');
const viaCatalog=originTag==='patronim'||(!originTag&&/^https?:\/\/(?:www\.)?patronim\.ru\//i.test(document.referrer));
const priceTag=viaCatalog?'patronim':originTag==='github'?'ghlist':originTag==='vk'?'vklist':'rospis';
byId('price').href='https://moya-rodoslovnaya.ru/poisk-predkov.html?from='+priceTag+'&via=branch#sverka';
byId('ask-document').href='https://moya-rodoslovnaya.ru/poisk-predkov.html?from='+priceTag+'#razgovor-5';
let serial=0;
function reset(){
 ++serial;FanView.clear();
 byId('common-source').hidden=true;byId('example-totals').hidden=false;
 byId('common').ontoggle=null;byId('common').open=false;
 for(const id of ['common-second','common-pick','common-first','common-result','branch-totals'])byId(id).replaceChildren();
 for(const id of ['common-second','common-pick','common-adopt'])byId(id).onchange=null;
 byId('common-search').oninput=null;byId('common-search').value='';
 byId('common-adopt').checked=false;byId('common-demo').hidden=false;
 byId('results').hidden=byId('clear').hidden=true;
 for(const id of ['kind','first','groups','headline','mode','todo','ask-memory','err','warnings'])byId(id).replaceChildren();
 byId('first').onchange=byId('way').onchange=byId('save').onclick=byId('names').onclick=null;
 byId('file').value='';
 byId('find').value='';byId('find').oninput=null;
 byId('found').textContent='';
 byId('find').parentElement.hidden=true;
 byId('way').value='up';
}
function add(parent,tag,text){
 const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
}
async function run(file,shared=false){
 reset();
 const seq=serial;
 try{
   if(file&&file.size>Transfer.MAX)throw Error('Выберите файл до 6 МБ.');
   const record=shared==='m148';
   const raw=file?Transfer.decode(await file.arrayBuffer()):record?SharedRoots.record():shared==='branches'?
     SharedRoots.example().replace('Нина','Анна').replace('Мария','Анна'):shared?SharedRoots.example():FamilySheet.example();
   if(seq!==serial)return;
   let names=[];
   const {lineage,changes:{people,links},warnings,reviews}=await Transfer.convert(raw,source=>{
     names=source.people.map(BranchTotals.given);
     return Lineage.index(source);
   });
   if(seq!==serial)return;
   if(!lineage.starts.length)throw Error(reviews.length?reviews[0].message+' Для росписи нужна хотя бы одна однозначная связь.':'Для росписи нужна хотя бы одна однозначная связь ребёнка с родителем. Проверьте разделы семьи и ребёнка в файле.');
   const first=byId('first'),way=byId('way'),groups=byId('groups');
   const norm=s=>s.toLowerCase().replaceAll('ё','е');
   const options=people.map((p,i)=>({text:(i+1)+'. '+Register.name(p.profile),key:norm(p.profile.name),id:p.id,number:String(i+1)}));
   const fill=items=>first.replaceChildren(...items.map(p=>new Option(p.text,p.id)));
   fill(options);
   byId('find').parentElement.hidden=people.length<10;
   byId('find').oninput=e=>{
     const needle=norm(e.target.value.trim()).replace(/^№\s*/,'');
     const terms=needle.split(/\s+/);
     const items=options.filter(p=>/^\d+$/.test(needle)?p.number===needle:terms.every(t=>p.key.includes(t)));
     const current=first.value;
     if(!items.length){
       byId('found').textContent='Совпадений нет. Предыдущий выбор сохранён.';return;
     }
     fill(items);
     if(items.some(p=>p.id===current))first.value=current;
     byId('found').textContent=needle?'Найдено карточек — '+items.length+'.':'';
     if(current!==first.value){history.length=0;render()}
   };
   first.value=lineage.starts[0];
   let named=!file,depth=4;
   const history=[];
   const second=byId('common-second'),pick=byId('common-pick'),adopt=byId('common-adopt');
   const result=byId('common-result'),compare=byId('common'),search=byId('common-search');
   const allEdges=lineage.relations();
   function suggest(){
       const next=add(result,'div','');next.className='common-next';
       add(next,'strong','Как проверить родство по документам');
       add(next,'p','Пока нет записи? Подберите архив по месту и году. Если есть фото, ссылка или архивный шифр, можно запросить платную сверку одной записи. Укажем, кто назван родителем и что остаётся под вопросом.');
       const links=add(next,'div','');links.className='buttons';
       for(const [id,title,action] of [['free','Подобрать архив бесплатно','commonfree#route-guide'],['price','Узнать цену сверки','common#sverka']]){
         const link=add(links,'a',title+' ↗');link.id='common-'+id;link.className=id==='free'?'button primary':'button';
         link.href='https://moya-rodoslovnaya.ru/poisk-predkov.html?from='+priceTag+'&via='+action;
         link.target='_blank';link.rel='noopener noreferrer';
       }
       add(next,'small','Цену и срок согласуем до работы. Проверка обеих веток целиком сюда не входит. Дерево остаётся в этой вкладке.');
   }
   function renderPair(){
     result.replaceChildren();
     const totals=byId('branch-totals');totals.replaceChildren();
     const choice=options.find(o=>o.id===second.value);
     const start=options.find(o=>o.id===first.value);
     byId('common-first').textContent='А · '+start.text;
     pick.onchange=null;
     pick.replaceChildren();pick.parentElement.hidden=true;
     if(!choice)return;
     const pairs=SharedRoots.compare(allEdges,Number(start.number),Number(choice.number),adopt.checked);
     const t=BranchTotals.count(allEdges,Number(start.number),Number(choice.number),names,adopt.checked);
     BranchTotals.show(t,totals,named,!file,f=>{if(seq===serial)run(f,'own')});
     if(!pairs.length){
       if(t.gaps.length){
         add(result,'strong','Где проверить родство');
         for(const edge of t.gaps)add(result,'p',SharedRoots.hint(edge)).className='fine';
       }
       add(result,'p','Сравнение ограничено связями из файла. Отсутствие общей карточки ещё не исключает родства.').className='fine';
       suggest();return;
     }
     pick.replaceChildren(...pairs.map(({number},i)=>new Option(named?options[number-1].text:'№ '+number,String(i))));
     pick.parentElement.hidden=pairs.length===1;
     const draw=()=>{
       const pair=pairs[Number(pick.value)];
       result.replaceChildren();
       add(result,'small','Общая карточка № '+pair.number);
       add(result,'h3',SharedRoots.kind(pair));
       const grid=add(result,'div','');grid.className='common-grid';
       for(const [i,path] of pair.paths.entries()){
         const col=add(grid,'div','');
         add(col,'b','Ветка '+(i?'Б':'А')+' · шагов '+path.length);
         const nums=path.map(e=>e.child).concat(pair.number);
         const line=add(col,'ol','');
         for(const n of nums)add(line,'li',named?options[n-1].text:'№ '+n);
       }
       add(result,'p',SharedRoots.note).className='fine';
       const edges=pair.paths.flat(),gaps=edges.filter(e=>e.review);
       add(result,'strong',gaps.length?'Сначала проверьте связь № '+gaps[0].child+' → № '+gaps[0].parent:'Сверьте обе стороны по источникам');
       const list=add(result,'details','');
       add(list,'summary','Строки GEDCOM по каждому шагу · '+edges.length);
       for(const [i,path] of pair.paths.entries())if(path.length){
         add(list,'b','Ветка '+(i?'Б':'А'));
         const ol=add(list,'ol','');
         for(const e of path)add(ol,'li',SharedRoots.hint(e));
       }
       const bar=add(result,'div','');bar.className='buttons';
       const save=add(bar,'button','Скачать обе ветки без имён · MD');save.id='common-save';
       save.onclick=()=>{
         const a=document.createElement('a');
         a.download='Две ветки без имён.md';
         a.href=URL.createObjectURL(new Blob([SharedRoots.markdown(pair,adopt.checked,record?'m148':!file)],{type:'text/markdown;charset=utf-8'}));
         a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
       };
       suggest();
     };
     pick.onchange=draw;draw();
   }
   function refreshPair(){
     const q=norm(search.value.trim()).replace(/^№\s*/,'');
     const terms=q.split(/\s+/),prev=second.value;
     const matches=options.filter(p=>p.id!==first.value&&(/^\d+$/.test(q)?p.number===q:terms.every(t=>p.key.includes(t))));
     second.replaceChildren(new Option(matches.length?'Выбрать второго человека':'Уточните имя или номер',''),...matches.map(p=>new Option(p.text,p.id)));
     if(matches.some(p=>p.id===prev))second.value=prev;
     else if(q&&matches.length===1)second.value=matches[0].id;
     renderPair();
   }
   search.oninput=refreshPair;
   search.parentElement.hidden=people.length<10;
   second.onchange=adopt.onchange=renderPair;
   compare.ontoggle=()=>{if(compare.open)refreshPair()};
   function changeCenter(id){
     byId('find').value='';byId('found').textContent='';
     fill(options);first.value=id;render();
     byId('fan-title').focus({preventScroll:true});byId('fan').scrollIntoView({block:'start'});
   }
   byId('kind').textContent=record?'Верхние Серги · разбор одной записи':file?'Ваша роспись · только на устройстве':'Учебный пример · имена вымышлены';
   byId('limits').textContent=Register.tips;
   if(warnings.length||links.filter(e=>e.type!=='partner').length!==lineage.relations().length)
     byId('warnings').textContent='Есть особенности выгрузки. Сравните роспись с оригиналом и проверьте связи, которые могли быть пропущены.';
   if(reviews.length)byId('warnings').textContent=reviews.slice(0,3).map(r=>r.message).join(' ')+(reviews.length>3?' Всего отложено связей с семьями — '+reviews.length+'.':'');
   function render(){
     if(compare.open||second.options.length)refreshPair();
     const model=Register.list(lineage,first.value,way.value==='down');
     byId('headline').textContent='Поколений — '+model.total+' · Карточек — '+model.rows.length;
     byId('names').textContent=named?'Скрыть имена и даты':'Показать имена и даты';
     byId('names').setAttribute('aria-pressed',String(named));
     byId('mode').textContent=named?'В списке и скачанном файле будут имена и даты.':'В росписи и файле только номера, связи и подсказки. В меню выбора остаются имена.';
     byId('todo').textContent=model.gaps.length?Register.task(model.gaps[0])+(model.gaps.length>1?' Все задания есть в файле Markdown.':''):
      model.rows.length===1?'Для этой карточки нет связей в выбранном направлении. Смените направление или выберите другого человека.':'Ссылки на источники есть. Откройте их и проверьте родство по тексту записи.';
     byId('ask-gap').hidden=!model.gaps.length;
     byId('ask-memory').textContent=model.gaps.length?Register.interview(model.gaps[0]):'';
     byId('open-order').hidden=model.rows.length===1;
     byId('fan-example').hidden=!!file||record;
     FanView.show(model,people,named,!file&&!record,number=>{
       history.push(first.value);changeCenter(people[number-1].id);
     },history.length,()=>{if(history.length)changeCenter(history.pop())},depth,n=>{depth=n;render()});
     groups.replaceChildren();
     const byGeneration=new Map();
     for(const row of model.rows){
       if(!byGeneration.has(row.generation))byGeneration.set(row.generation,[]);
       byGeneration.get(row.generation).push(row);
     }
     for(const [g,rows] of byGeneration){
       const box=add(groups,'details','');
       const priority=rows.filter(r=>r.links.some(e=>e.review)).length;
       add(box,'summary','Поколение '+g+' · '+rows.length+(priority?' · сверить '+priority:''));
       const populate=()=>{
         if(box.children.length>1)return;
         for(const row of rows){
           const item=add(box,'article','');
           if(row.links.some(e=>e.review))item.className='alert';
           add(item,'b','№ '+row.number+(named?' · '+Register.name(people[row.number-1].profile):''));
           add(item,'div','Карточка в строке '+row.line);
           for(const edge of row.links)add(item,'div',Register.relation(edge,model.down));
         }
       };
       box.ontoggle=()=>{if(box.open)populate()};
       if(g<=2&&rows.length<=15){populate();box.open=true}
     }
     byId('save').onclick=()=>{
       const text=Register.markdown(model,people,named,!file&&!record);
       const a=document.createElement('a');
       a.download='Поколенная роспись '+(model.down?'потомков':'предков')+(named?'':' без имён')+'.md';
       a.href=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}));
       a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
     };
   }
   first.onchange=way.onchange=()=>{history.length=0;render()};
   byId('names').onclick=()=>{named=!named;render()};
   render();
   byId('results').hidden=byId('clear').hidden=false;
   byId('common-demo').hidden=!!file;byId('example-totals').hidden=!!file;
   if(file&&shared==='own'){
     compare.open=true;refreshPair();
     byId('kind').textContent='Выберите двух человек · файл на устройстве';
     first.focus({preventScroll:true});byId('results').scrollIntoView();
   }else if(shared){
     byId('common-source').hidden=!record;
     compare.open=true;refreshPair();second.value=options[record?3:1].id;renderPair();
     const view=shared==='branches'?byId('branch-totals'):compare;
     (view===compare?compare.querySelector('summary'):view).focus({preventScroll:true});view.scrollIntoView();
   }else{byId('headline').focus({preventScroll:true});byId('results').scrollIntoView()}
 }catch(e){if(seq===serial){reset();byId('err').textContent=e.message;byId('file').focus()}}
}
byId('fan-own').onclick=()=>byId('file').click();
byId('file').onchange=e=>{const f=e.target.files[0];if(f)run(f)};
byId('demo').onclick=()=>run(null);
byId('common-demo').onclick=()=>run(null,true);
byId('example-totals').onclick=e=>{
 if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
 e.preventDefault();run(null,'branches');
};
byId('clear').onclick=()=>{reset();byId('file').focus()};
window.addEventListener('pagehide',reset);
byId('common-ged').onclick=()=>{
 const a=document.createElement('a');
 a.download='Верхние Серги М148.ged';
 a.href=URL.createObjectURL(new Blob([SharedRoots.record().replaceAll('\n','\r\n')+'\r\n'],{type:'text/plain;charset=utf-8'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
};
if(location.hash==='#branches')run(null,'branches');
else if(location.hash==='#m148')run(null,'m148');
else if(location.hash==='#common')run(null,true);
else if(location.hash==='#example'||location.hash==='#fan'||(viaCatalog&&!location.hash))run(null).then(()=>{
 if((location.hash==='#fan'||viaCatalog)&&!byId('fan').hidden)byId('fan').scrollIntoView({block:'start'});
});
