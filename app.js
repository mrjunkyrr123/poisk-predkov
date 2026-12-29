'use strict';
const el=id=>document.getElementById(id);
// Preserve a single public referral tag. Never propagate free-form URL values.
const repoLink=new URLSearchParams(location.search).get('from')==='github';
const tagged=s=>repoLink?s.replaceAll('https://moya-rodoslovnaya.ru/poisk-predkov.html?from=move#','https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#'):s;
const offerLink=document.querySelector('.offer a');
offerLink.href=tagged(offerLink.href);
let ticket=0;
function reset(){
 ++ticket;
 el('matches').hidden=true;el('matches').replaceChildren();
 el('file').value='';el('result').hidden=el('clear').hidden=el('plan').hidden=true;
 for(const id of ['status','preview','lookup','warnings','counts','loss','error'])el(id).replaceChildren();
 el('export').onclick=el('plan').onclick=null;
}
function append(box,tag,label){
 const node=document.createElement(tag);node.textContent=label;el(box).append(node);return node;
}
function download(name,data,type){
 const a=document.createElement('a');a.download=name;
 a.href=URL.createObjectURL(new Blob([data],{type}));a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function showRows(plan,pair){
 const rows=plan.plans.filter(r=>r.book);
 if(!rows.length)return;
 const box=el('matches');
 append('matches','h2','Возможные записи · Верхние Серги, 1916');
 append('matches','p',ArchiveLookup.bookNote);
 if(rows.length>5)append('matches','p','Первые пять событий показаны здесь. Все варианты есть в плане Markdown.');
 for(const r of rows.slice(0,5)){
   append('matches','h3',ArchiveLookup.title(r)+' · строка '+r.line);
   if(r.book.length>1)append('matches','p','Вариантов — '+r.book.length+'. Сравните их до выбора записи.');
   const list=append('matches','div','');list.className='cards';
   for(const hit of r.book){
     const card=document.createElement('article');
     list.append(card);
     const [title,...lines]=ArchiveLookup.bookText(hit);
     for(const [i,s] of [title,...lines].entries()){
       const node=document.createElement(i===0?'strong':'p');node.textContent=s;card.append(node);
     }
     for(const [label,url] of [['Скан ГАСО ↗',hit.scan],['Сверить запись '+hit.id+' ↗',hit.card]]){
       const a=document.createElement('a');a.textContent=label;a.href=tagged(url);
       a.target='_blank';a.rel='noopener noreferrer';card.append(a);
     }
   }
 }
 if(pair){
   append('matches','h3','Сначала проверьте М16');
   append('matches','p','В феврале 1916 года разница между календарями составляла 13 дней. Шестое февраля в книге соответствует 19 февраля по новому стилю. У обоих Алексеев совпадают и рождение, и крещение. Только в М16 родителей зовут Николай и Анна. В начале левой страницы проверьте фамилию отца и сравните её с другим семейным документом.');
 }
 box.hidden=false;
}
const comparison="0 HEAD\n1 SOUR TEST\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Алексей\n1 BIRT\n2 DATE 19 FEB 1916\n2 PLAC Верхние Серги\n1 FAMC @F1@\n0 @I2@ INDI\n1 NAME Николай\n1 FAMS @F1@\n0 @I3@ INDI\n1 NAME Анна\n1 FAMS @F1@\n0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@\n0 TRLR";
async function run(file,pair=false){
 reset();const current=ticket;
 try {
   if(file&&file.size>Transfer.MAX)throw Error('Выберите ветку до 6 МБ.');
   const text=file?Transfer.decode(await file.arrayBuffer()):pair?comparison:example;
   if(ticket!==current)return;
   const {changes,warnings,counts}=await Transfer.convert(text);
   if(ticket!==current)return;
   const {people,links}=changes;
   el('status').textContent=file?'Проверьте перенос':pair?'Два Алексея · учебная задача по подлинным записям':'Учебное дерево · данные вымышлены';
   el('counts').textContent='Людей — '+people.length+' · Семей — '+counts.families+' · Связей — '+links.length;
   const names=new Map(people.map(({profile:p,id},i)=>[id,(i+1)+'. '+p.name]));
   for(const {profile:p,id} of people)append('preview','p',[names.get(id),p.dates,p.place].filter(Boolean).join(' · '));
   for(const {a,b,type} of links)append('preview','p',names.get(a)+({partner:' ↔ пара ↔ ',parent:' → родитель для → ',adoptive:' → приёмный родитель для → '})[type]+names.get(b));
   el('loss').textContent='В файле отмечено ссылок на файлы — '+counts.media+', полей заметок — '+counts.notes+', ссылок на источники у людей, семей и их событий — '+counts.sources+'.';
   for(const msg of warnings.slice(0,12))append('warnings','p',msg);
   if(warnings.length>12)append('warnings','p','Ещё замечаний — '+(warnings.length-12)+'.');
   el('export').hidden=el('personal').hidden=!file;
   if(file)el('export').onclick=()=>download('Перенос дерева.json',JSON.stringify(changes,null,2),'application/json');
   try{
     const plan=ArchiveLookup.outline(text);
     showRows(plan,pair);
     if(plan.plans.length)append('lookup','p','Событий с подсказками — '+plan.plans.length+'. Подбор по месту и дате не подтверждает родство.');
     for(const r of plan.plans.slice(0,3)){
       const link=append('lookup','a',ArchiveLookup.title(r)+' ↗');
       link.href=r.sources[0].url;link.target='_blank';link.rel='noopener noreferrer';
       append('lookup','p',r.note);
     }
     if(plan.unclear.size)append('lookup','p','Нужно уточнить место для поиска. Подробности в плане.');
     if(plan.priority.length)append('lookup','p','Сначала проверьте связь. '+ArchiveLookup.proofLabel(plan.priority[0]));
     if(!plan.plans.length&&!plan.unclear.size)append('lookup','p','Для подбора нужны дата и место события до 1918 года. Перенос карточек доступен и без них.');
     const md=tagged(ArchiveLookup.markdown(plan,!file,pair).replaceAll('?from=gedcom','?from=move'));
     el('plan').hidden=false;
     el('plan').onclick=()=>download('План поиска.md',md,'text/markdown;charset=utf-8');
   }catch{el('matches').hidden=true;el('lookup').replaceChildren();append('lookup','p','Подбор источников для этого файла недоступен. Проверьте кодировку и количество событий. Карточки можно перенести отдельно.')}
   el('result').hidden=el('clear').hidden=false;
   el('status').focus();
 }catch(e){if(ticket===current)el('error').textContent=e.message}
}
el('file').onchange=e=>{const f=e.target.files[0];if(f)run(f)};
el('demo').onclick=()=>run(null);
el('alexey').onclick=()=>run(null,true);
if(location.hash==='#alexey')run(null,true);
el('clear').onclick=()=>{reset();el('file').focus()};
window.addEventListener('pagehide',reset);
