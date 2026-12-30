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
async function run(file){
 reset();
 const seq=serial;
 try{
   if(file&&file.size>Transfer.MAX)throw Error('Выберите файл до 6 МБ.');
   const raw=file?Transfer.decode(await file.arrayBuffer()):FamilySheet.example();
   if(seq!==serial)return;
   const {lineage,changes:{people,links},warnings,reviews}=await Transfer.convert(raw,Lineage.index);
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
   function changeCenter(id){
     byId('find').value='';byId('found').textContent='';
     fill(options);first.value=id;render();
     byId('fan-title').focus({preventScroll:true});byId('fan').scrollIntoView({block:'start'});
   }
   byId('kind').textContent=file?'Ваша роспись · только на устройстве':'Учебный пример · имена вымышлены';
   byId('limits').textContent=Register.tips;
   if(warnings.length||links.filter(e=>e.type!=='partner').length!==lineage.relations().length)
     byId('warnings').textContent='Есть особенности выгрузки. Сравните роспись с оригиналом и проверьте связи, которые могли быть пропущены.';
   if(reviews.length)byId('warnings').textContent=reviews.slice(0,3).map(r=>r.message).join(' ')+(reviews.length>3?' Всего отложено связей с семьями — '+reviews.length+'.':'');
   function render(){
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
     byId('fan-example').hidden=!!file;
     FanView.show(model,people,named,!file,number=>{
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
       const text=Register.markdown(model,people,named,!file);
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
   byId('headline').focus({preventScroll:true});byId('results').scrollIntoView();
 }catch(e){if(seq===serial){reset();byId('err').textContent=e.message;byId('file').focus()}}
}
byId('fan-own').onclick=()=>byId('file').click();
byId('file').onchange=e=>{const f=e.target.files[0];if(f)run(f)};
byId('demo').onclick=()=>run(null);
byId('clear').onclick=()=>{reset();byId('file').focus()};
window.addEventListener('pagehide',reset);
if(location.hash==='#example'||location.hash==='#fan'||(viaCatalog&&!location.hash))run(null).then(()=>{
 if((location.hash==='#fan'||viaCatalog)&&!byId('fan').hidden)byId('fan').scrollIntoView({block:'start'});
});
