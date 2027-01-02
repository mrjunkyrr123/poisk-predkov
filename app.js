'use strict';
const el=id=>document.getElementById(id);
// Only fixed public channels. No requests, persistent tracking, URLs or names.
const sourceChannel=(()=>{
 const tag=new URLSearchParams(location.search).get('from');
 if(['github','home','vk','vk_alex','google','yandex','web','ai'].includes(tag))return tag;
 if(tag||location.origin!=='https://moya-rodoslovnaya.ru'||!document.referrer)return 'move';
 try{
   const url=new URL(document.referrer);
   if(!['http:','https:'].includes(url.protocol))return 'move';
   const host=url.hostname.replace(/^www\./,'');
   const groups={
     github:['github.com'],
     ai:['chatgpt.com','chat.openai.com','perplexity.ai','claude.ai','gemini.google.com'],
     vk:['vk.com','vk.ru','m.vk.com','m.vk.ru','away.vk.com','vkvideo.ru'],
     yandex:['yandex.ru','ya.ru','yandex.com','yandex.kz','yandex.by'],
     google:['google.ru','google.com','google.kz','google.by','google.de','google.co.uk'],
     web:['bing.com','duckduckgo.com','search.yahoo.com','search.mail.ru','nova.rambler.ru']
   };
   return Object.keys(groups).find(k=>groups[k].includes(host))||'move';
 }catch{return 'move'}
})();
const tagged=s=>s.replaceAll('https://moya-rodoslovnaya.ru/poisk-predkov.html?from=move#','https://moya-rodoslovnaya.ru/poisk-predkov.html?from='+sourceChannel+'#');
const offerLink=document.querySelector('.offer a');
offerLink.href=tagged(offerLink.href);
el('line-price').href=tagged(el('line-price').href).replace('#sverka','&via=branch#sverka');
el('source-price').href=el('line-price').href;
for(const [id,via] of [['without-file','gedname'],['before-price','gedprice'],['role-price','gedrole']]){
 const link=el(id),dest=new URL(tagged(link.href));
 dest.searchParams.set('via',via);link.href=dest.href;
}
let ticket=0;
function reset(){
 clearPersonalPlan();
 el('unpacked').hidden=true;el('save-ged').onclick=null;
 el('note-again').hidden=true;el('note-again').onclick=null;
 el('note-fix').hidden=true;el('note-lines').textContent='';
 el('note-check').onclick=el('note-save').onclick=null;
 clearMediaFiles();
 el('media-only').hidden=true;
 if(el('media-only').contains(el('media')))el('matches').before(el('media'));
 CompareView.clear();
 PeopleView.clear();
 ++ticket;
 el('sergey-task').hidden=el('sergey-next').hidden=true;
 el('sergey-options').replaceChildren();el('sergey-verdict').textContent='';
 for(const id of ['sergey-scan','sergey-record'])el(id).removeAttribute('href');
 el('crosscheck').hidden=false;
 el('expected').value='';el('expected').oninput=el('audit-save').onclick=null;
 el('marriages').replaceChildren();el('difference').textContent='';
 el('marriages').hidden=el('drevo-task').hidden=true;
 el('roles-review').hidden=el('role-story').hidden=true;el('role-list').replaceChildren();el('role-save').onclick=null;
 el('media').hidden=true;el('media-list').replaceChildren();el('media-save').onclick=null;
 el('quality').hidden=true;
 for(const id of ['source-summary','source-explain','source-list'])el(id).replaceChildren();
 el('save-sources').onclick=null;el('quality').querySelector('details').open=false;
 el('sheet-panel').hidden=true;
 for(const id of ['sheet-art','sheet-root','sheet-hint','sheet-intro'])el(id).replaceChildren();
 for(const id of ['sheet-svg','sheet-own','sheet-names','sheet-print'])el(id).onclick=null;
 el('sheet-root').onchange=null;
 el('line').hidden=true;
 for(const id of ['start','end','advice','steps'])el(id).replaceChildren();
 el('start').onchange=el('end').onchange=el('save-line').onclick=null;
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
function showSergey(rows){
 const set=rows[0]?.book;
 if(!set||set.length!==3||!['М124','М125','М126'].every(id=>set.some(x=>x.id===id)))return;
 const box=el('sergey-task');
 box.hidden=false;
 const pick=el('sergey-options');
 for(const hit of set){
   const b=document.createElement('button');
   b.type='button';b.setAttribute('aria-pressed','false');
   const title=document.createElement('strong');title.textContent=hit.id;
   const people=document.createElement('span');
   people.textContent=[hit.father,hit.surname].filter(Boolean).join(' ')+' и '+hit.mother;
   b.append(title,people);pick.append(b);
   b.onclick=()=>{
     for(const e of pick.children)e.setAttribute('aria-pressed',String(e===b));
     const exact=['имя отца совпадает','имя матери совпадает','фамилия отца совпадает'].every(check=>hit.checks.includes(check));
     el('sergey-verdict').textContent=exact?
      'В '+hit.id+' совпадают оба имени родителей и фамилия отца. Проверьте последнюю строку на левом листе и найдите второй семейный документ. Совпадение само по себе не доказывает родство.':
      'В '+hit.id+' имена родителей отличаются. Посмотрите, в какой строке указаны Николай и Мария. Пустая фамилия в указателе не исключает семью.';
     el('sergey-scan').href=hit.scan;
     el('sergey-record').href=tagged(hit.card);
     el('sergey-record').textContent='Открыть '+hit.id+' и узнать цену сверки ↗';
     el('sergey-next').hidden=false;
   };
 }
}
// Join by GEDCOM event line. Names and dates can repeat, including within a family.
function indexEvents({people,ids,byId,offset}){
 const owners=new Map();
 for(const p of people){
   for(const e of p.kids)if(['BIRT','CHR','BAPM','DEAT'].includes(e.tag))owners.set(e.line+offset,[byId.get(p.id)]);
 }
 for(const f of ids.values())if(f.tag==='FAM'){
   const spouses=f.kids.filter(a=>a.tag==='HUSB'||a.tag==='WIFE').map(a=>byId.get(a.value)).filter(Boolean);
   for(const e of f.kids)if(e.tag==='MARR')owners.set(e.line+offset,spouses);
 }
 return owners;
}
function clearPersonalPlan(){
 el('for-one').hidden=true;el('for-one').open=false;
 el('one-find').value='';el('one-find').oninput=null;
 el('one-person').onchange=null;el('one-person').replaceChildren();
 el('one-count').textContent='';
 clearChoice();
}
function clearChoice(){
 el('one-out').hidden=true;el('one-events').replaceChildren();
 el('one-save').onclick=null;el('one-price').removeAttribute('href');
}
function personalPlan(plan,owners,people,marriages){
 const grouped=new Map();
 for(const row of plan.plans)for(const id of owners.get(row.line)||[]){
   if(!grouped.has(id))grouped.set(id,[]);
   grouped.get(id).push(row);
 }
 if(!grouped.size)return;
 const normal=s=>s.toLowerCase().replace(/ё/g,'е').trim();
 const items=[];
 for(const [i,{id,profile:p}] of people.entries()){
   if(!grouped.has(id))continue;
   const married=marriages.get(id);
   const name=['№ '+(i+1),p.name,married?'в браке '+married:'',p.dates,p.place].filter(Boolean).join(' · ');
   const title=['№ '+(i+1),p.name,married?'в браке '+married:''].filter(Boolean).join(' · ');
   items.push({n:i+1,name,title,key:normal(name+' '+p.surname),rows:grouped.get(id)});
 }
 const menu=el('one-person'),find=el('one-find');
 const price=via=>{
   const url=new URL(el('before-price').href);
   url.searchParams.set('via',via);
   return url.href;
 };
 function choose(){
   clearChoice();
   const item=items.find(a=>a.n===Number(menu.value));
   if(!item)return;
   append('one-events','strong',item.title);
   const link=(text,url)=>{
     const a=append('one-events','a',text+' ↗');
     a.href=tagged(url);a.target='_blank';a.rel='noopener noreferrer';
   };
   const show=row=>{
     append('one-events','h3',ArchiveLookup.title(row));
     append('one-events','small','Строка '+row.line+' в GEDCOM');
     if(row.book){
       append('one-events','p',ArchiveLookup.bookNote);
       for(const hit of row.book){
         append('one-events','p',ArchiveLookup.bookText(hit).join(' '));
         link('Скан ГАСО',hit.scan);link('Сверить запись '+hit.id,hit.card);
       }
     }
     append('one-events','p',row.note);
     for(const source of row.sources)link(source.title,source.url);
   };
   item.rows.slice(0,3).forEach(show);
   if(item.rows.length>3){
     const more=append('one-events','button','Показать остальные события · '+(item.rows.length-3));
     more.type='button';
     more.onclick=()=>{more.remove();item.rows.slice(3).forEach(show)};
   }
   el('one-price').href=price('gedperson');
   el('one-save').onclick=()=>{
     const md=ArchiveLookup.markdown({plans:item.rows,priority:[],unclear:new Map()},false)
       .replace('# План поиска по дереву','# План поиска · карточка № '+item.n)
       .replace(/https:\/\/moya-rodoslovnaya\.ru\/poisk-predkov\.html\?(?:kit=10&)?from=\w+#sverka/,price('gedpersonfile'));
     download('План поиска '+item.n+'.md',tagged(md.replaceAll('?from=gedcom','?from=move')),'text/markdown;charset=utf-8');
   };
   el('one-out').hidden=false;
 }
 function filter(){
   clearChoice();
   const term=normal(find.value),number=/^№?\s*(\d+)$/.exec(term);
   const rows=items.filter(a=>number?a.n===Number(number[1]):term.split(/\s+/).every(t=>a.key.includes(t)));
   el('one-count').textContent='Карточек с источниками · '+rows.length+' из '+items.length;
   const fragment=document.createDocumentFragment();
   fragment.append(new Option('Выберите человека',''));
   for(const item of rows)fragment.append(new Option(item.name,String(item.n)));
   menu.replaceChildren(fragment);menu.disabled=!rows.length;
   if(rows.length===1){menu.selectedIndex=1;choose()}
 }
 el('for-one').hidden=false;find.oninput=filter;
 menu.onchange=()=>{
   choose();
   if(menu.value&&el('one-out').getBoundingClientRect().bottom>innerHeight)
     menu.scrollIntoView({block:'start',behavior:'instant'});
 };
 filter();
}
function showRows(plan,pair,trio){
 const rows=plan.plans.filter(r=>r.book);
 if(!rows.length)return;
 if(trio)showSergey(rows);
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
const sergeyExample=comparison.replace('Алексей','Сергей').replace('19 FEB 1916','@#DGREGORIAN@ 18 OCT 1916').replace('Николай','Николай /Сидоров/').replace('Анна','Мария');
const branchExample=`0 HEAD
1 SOUR TEST
1 CHAR UTF-8
0 @1@ INDI
1 NAME Вера /Луговая/
1 BIRT
2 DATE 1916
2 SOUR @A@
1 FAMC @F1@
0 @2@ INDI
1 NAME Андрей /Луговой/
1 BIRT
2 DATE 1888
1 FAMC @F2@
1 FAMS @F1@
0 @3@ INDI
1 NAME Мария /Речная/
1 CHR
2 DATE 1863
2 SOUR @B@
1 FAMS @F2@
1 FAMC @F3@
0 @4@ INDI
1 NAME Степан /Речной/
1 BIRT
2 DATE 1839
1 FAMS @F3@
0 @F1@ FAM
1 HUSB @2@
1 CHIL @1@
0 @F2@ FAM
1 WIFE @3@
1 CHIL @2@
0 @F3@ FAM
1 HUSB @4@
1 CHIL @3@
0 @A@ SOUR
1 TITL Учебная запись 1
0 @B@ SOUR
1 TITL Учебная запись 2
0 TRLR`;
const qualityExample=branchExample.replace('2 SOUR @A@','2 SOUR @A@\n3 QUAY 3')
 .replace('2 DATE 1888','2 DATE 1888\n2 SOUR Учебная выписка\n3 QUAY 1')
 .replace('2 SOUR @B@','2 SOUR @B@\n3 QUAY 2');
function showRatings(rows){
 if(!rows.length)return;
 el('quality').hidden=false;
 el('source-summary').textContent=Lineage.overview(rows);
 el('source-explain').textContent=Lineage.caveat;
 for(const row of rows.slice(0,5))append('source-list','li',Lineage.reviewText(row));
 if(rows.length>5)append('source-list','li','Ещё ссылок в отчёте — '+(rows.length-5)+'.');
 el('save-sources').onclick=()=>download('Источники GEDCOM.md',Lineage.report(rows),'text/markdown;charset=utf-8');
}
function showSheet(index,people,names,training){
 if(!index.starts.length)return;
 const root=el('sheet-root'),toggle=el('sheet-names'),panel=el('sheet-panel');
 let named=training;
 root.replaceChildren(...index.starts.map(id=>new Option(names.get(id),id)));
 el('sheet-own').hidden=!training;
 el('sheet-intro').textContent=training?'Учебные имена вымышлены. Выберите свою ветку из файла GEDCOM, чтобы распечатать её дома.':'В вашем файле имена на схеме изначально скрыты. Можно включить их перед печатью.';
 function redraw(){
   const {sheet,checks,shortened}=FamilySheet.draw(index.sheet(root.value),people,named,training);
   el('sheet-art').replaceChildren(sheet);
   const scroll=el('sheet-scroll');
   const left=Number(sheet.querySelector('[data-card]').getAttribute('x'));
   scroll.scrollLeft=Math.max(0,(left-30)*sheet.getBoundingClientRect().width/1120);
   toggle.textContent=named?'Скрыть имена':'Показать имена';
   toggle.setAttribute('aria-pressed',String(named));
   el('sheet-hint').textContent=(checks?'Связей для первичной сверки — '+checks+'. Начните с карточек «сверить».':'Ссылки на источники есть. Проверьте, кого в них назвали родителями.')+
     (shortened?' Длинные имена сокращены многоточием. Сверьте номер карточки с файлом.':'');
   el('sheet-svg').onclick=()=>download('Моя родословная.svg',new XMLSerializer().serializeToString(sheet),'image/svg+xml;charset=utf-8');
 }
 root.onchange=redraw;
 toggle.onclick=()=>{named=!named;redraw()};
 el('sheet-print').onclick=()=>window.print();
 el('sheet-own').onclick=()=>el('file').click();
 el('sheet-price').href=el('line-price').href;
 panel.hidden=false;
 redraw();

}
function showBranch(index,people,names){
 if(!index.starts.length)return;
 const start=el('start'),end=el('end');
 const counts=new Map();
 for(const {profile:{name}} of people)counts.set(name,1+(counts.get(name)||0));
 const option=id=>new Option(names.get(id),id);
 start.replaceChildren(...index.starts.map(option));
 start.onchange=()=>{
   const trace=index.trace(start.value);
   end.replaceChildren(...trace.ancestors.map(option));
   end.selectedIndex=end.options.length-1;
   end.onchange=()=>{
     const steps=trace.path(end.value);
     el('steps').replaceChildren();
     for(const e of steps){
       const name=ref=>{
         const value=people[ref.number-1].profile.name;
         return counts.get(value)>1?'№ '+ref.number+' '+value:value;
       };
       const li=append('steps','li',name(e.child)+' → '+(e.adopted?'приёмный родитель · ':'')+name(e.parent));
       const note=document.createElement('span');
       note.textContent=Lineage.label(e);if(Lineage.attention(e))note.className='gap';li.append(note);
     }
     el('advice').textContent=Lineage.next(steps);
     el('save-line').onclick=()=>download('Проверка ветки.md',Lineage.markdown(steps),'text/markdown;charset=utf-8');
   };
   end.onchange();
 };
 start.onchange();el('line').hidden=false;
}
const mediaDemo=example.replace('1 NOTE Приватная заметка','1 OBJE\n2 FILE https://example.invalid/snapshot.jpg\n1 OBJE\n2 FILE media/portrait.jpg\n1 OBJE @M1@');
function clearMediaFiles(){
 el('media-check').hidden=el('media-actions').hidden=el('media-copy').hidden=el('media-mode').hidden=true;
 el('media-report').replaceChildren();
 for(const id of ['media-pick','media-folder','media-second']){
   el(id).value='';el(id).onchange=null;
 }
 for(const id of ['media-md','media-test','media-forget','media-copy-test'])el(id).onclick=null;
}
function setupMediaFiles(rows,demo,text){
 if(!rows.some(r=>r.kind==='path'))return;
 const targets=MediaFiles.targets(text,rows);
 el('media-check').hidden=false;
 el('media-test').hidden=!demo;
 el('media-select').hidden=demo;
 el('media-directory').hidden=!('webkitdirectory' in el('media-folder'));
 el('media-hint').textContent=demo?
   'В учебной папке есть один портрет. Проверьте, совпадает ли путь к нему с записью в дереве.':
   'Если вы копировали фото из «Древа Жизни», выберите папку .files рядом с .ged. Браузер может запросить разрешение на загрузку. Сверка идёт на устройстве, без отправки и чтения содержимого. Сравним пути и размеры. Для отдельных файлов проверим имена и пустые файлы.';
 let original=null;
 const second=el('media-second');
 el('media-copy-test').hidden=!demo;
 second.hidden=demo;
 second.nextElementSibling.hidden=demo;
 function forget(){
   original=null;
   el('media-report').replaceChildren();
   el('media-mode').hidden=el('media-copy').hidden=true;
   el('media-actions').hidden=true;el('media-md').onclick=null;
 }
 function check(files,folder,backup=false){
   if(!files.length||backup&&!original)return;
   if(!backup)forget();
   el('media-report').replaceChildren();
   let checked;
   if(backup){
     checked=MediaFiles.compare(targets,files,original);
   }else{
     const rows=MediaFiles.snapshot(targets,files);
     if(folder)original=rows;
     checked=rows.map(({line,state})=>({line,state}));
   }
   el('media-copy').hidden=!original||!demo&&el('media-directory').hidden;
   el('media-mode').hidden=false;
   el('media-mode').textContent=backup?'Резервная копия · вторая папка':folder?'Исходная папка':'Отдельные файлы';
   for(const [state,title] of Object.entries(MediaFiles.status)){
     const list=checked.filter(r=>r.state===state);
     if(!list.length)continue;
     const item=append('media-report','li',title+' · '+list.length);
     if(['empty','emptyName','changed'].includes(state))item.className='media-risk';
     const line=document.createElement('span');
     line.textContent=(list.length>1?'Строки ':'Строка ')+list.slice(0,5).map(r=>r.line).join(', ')+(list.length>5?'…':'');
     item.append(line);
   }
   el('media-actions').hidden=false;
   el('media-md').onclick=()=>download(backup?'Проверка копии.md':'Сверка вложений.md',MediaFiles.markdown(checked,backup),'text/markdown;charset=utf-8');
 }
 el('media-forget').onclick=forget;
 if(demo){
   const portrait={name:'portrait.jpg',webkitRelativePath:'media/portrait.jpg'};
   el('media-test').onclick=()=>check([{...portrait,size:4560}],true);
   el('media-copy-test').onclick=()=>check([{...portrait,size:0}],true,true);
 }else for(const id of ['media-folder','media-pick','media-second'])el(id).onchange=e=>{
   try{check(e.target.files,id!=='media-pick',id==='media-second')}finally{e.target.value=''}
 };
}
function showMedia(rows,demo,text){
 setupMediaFiles(rows,demo,text);
 if(!rows.length)return;
 el('media').hidden=false;
 el('media-demo').hidden=!demo;
 const summary={web:'В интернете',path:'Пути к файлам',review:'Нужно уточнить'};
 for(const [kind,title] of Object.entries(summary)){
   const list=rows.filter(r=>r.kind===kind);
   if(!list.length)continue;
   const line=list.slice(0,4).map(r=>r.line).join(', ')+(list.length>4?'…':'');
   const card=append('media-list','div','');
   const head=document.createElement('b');
   head.textContent=title+' · '+list.length;
   const source=document.createElement('small');
   source.textContent=(list.length===1?'Строка ':'Строки ')+line;
   const body=document.createElement('p');
   body.textContent=Transfer.mediaLabels[kind].replace(/^(Ссылка в интернете|Путь к файлу)\. /,'');
   card.append(head,source,body);
 }
 el('media-save').onclick=()=>download('Вложения перед переносом.md',Transfer.mediaMarkdown(rows),'text/markdown;charset=utf-8');
}
const drevoExample=`0 HEAD
1 SOUR TEST_FAMILY
1 CHAR UTF-8
0 @I1@ INDI
1 NAME Анна /Полевая/
2 _MARNM Садовая
1 BIRT
2 DATE 19 FEB 1916
1 FAMS @F1@
1 OBJE
2 FILE example.files/photo.jpg
0 @I2@ INDI
1 NAME Пётр /Садовый/
1 FAMS @F1@
0 @I3@ INDI
1 NAME Нина /Садовая/
1 FAMC @F1@
0 @F1@ FAM
1 WIFE @I1@
1 HUSB @I2@
1 CHIL @I3@
0 TRLR`;
function compareCount(n){
 const input=el('expected'),s=input.value.trim();
 const valid=/^[1-9][0-9]{0,6}$/.test(s);
 const diff=n-Number(s);
 const message=!s?'':!valid?'Укажите целое число людей от 1.':!diff?
   'Число людей совпало. Проверьте имена и связи в нескольких семьях.':
   'В файле на '+Math.abs(diff)+(diff<0?' меньше':' больше')+', чем ожидалось. Проверьте выбранную ветку, фильтры и настройки экспорта.';
 el('difference').textContent=message;
 input.setAttribute('aria-invalid',String(!!s&&!valid));
 el('audit-save').disabled=!!s&&!valid;
 return valid?'Ожидалось людей — '+Number(s)+'. '+message:'';
}
const roleExample="0 HEAD\n1 SOUR ROD_SAMPLE\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Вера /Луговая/\n1 FAMC @F1@\n2 NOTE В списке двора Вера записана как падчерица.\n0 @I2@ INDI\n1 NAME Пётр /Луговой/\n1 FAMS @F1@\n0 @I3@ INDI\n1 NAME Елена /Луговая/\n1 FAMS @F1@\n0 @I4@ INDI\n1 NAME Фёдор /Луговой/\n1 FAMC @F1@\n2 PEDI birth\n0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I3@\n1 CHIL @I1@\n1 CHIL @I4@\n0 TRLR";
function showRoles(reviews,demo){
 if(!reviews.length)return;
 el('roles-review').hidden=false;
 el('role-story').hidden=el('role-own').hidden=!demo;
 const messages=reviews.map(r=>r.message);
 for(const msg of messages.slice(0,6))append('role-list','p',msg);
 if(messages.length>6)append('role-list','p','В полном списке для проверки — '+messages.length+'.');
 el('role-save').onclick=()=>{
   const rows=['# Сверка ролей в семье'+(demo?' · вымышленный пример':''),'',
     'Откройте копию исходного GEDCOM с нумерацией строк. Исходные имена и текст примечаний здесь не сохранены.','',
     ...messages.map(m=>'- [ ] '+m),'','## Что проверить','',
     'Для каждого взрослого отдельно выпишите роль из документа, номер записи, лист и источник. Для проверки родства сопоставьте запись о рождении, браке и, если есть, акт усыновления.','',
     '## Вопрос для ИИ по обезличенному фрагменту','',
     'Какая связь прямо названа в каждой строке? Раздели роли родителей, опекунов, отчимов и мачех. Не выводи родство из общей фамилии или совместного проживания. Укажи пробелы, противоречия и следующий документ для проверки.','',
     '[Узнать цену сверки одной записи]('+el('role-price').href+')',''];
   download('Проверка родства.md',rows.join('\n'),'text/markdown;charset=utf-8');
 };
}
function showCheck(people,links,counts,marriages,demo,training,reviews){
 const n=people.length;
 el('drevo-task').hidden=!demo;
 el('marriages').hidden=!marriages.size;
 if(marriages.size){
   append('marriages','b','Карточек с фамилией в браке — '+marriages.size);
   for(const [id,value] of Array.from(marriages).slice(0,3)){
     const p=people.find(row=>row.id===id).profile;
     append('marriages','p',p.name+' · в браке — '+value);
   }
   append('marriages','p','Основное имя остаётся как в файле. Фамилия из _MARNM сохранится в тексте карточки. Сравните с записью о браке.');
 }
 const input=el('expected');
 input.value=demo?'4':'';
 input.oninput=()=>compareCount(n);
 compareCount(n);
 el('audit-save').onclick=()=>{
   const expected=compareCount(n);
   if(el('audit-save').disabled)return;
   const md=['# Проверка переноса GEDCOM'+(training?' · учебный пример':''),'',
     'Людей — '+n+'. Семей — '+counts.families+'. Связей — '+links.length+'.',
     ...(expected?[expected]:[]),'',
     '- [ ] Сверить состав ветки и фильтры выгрузки с исходным деревом.',
     '- [ ] Сравнить карточки и связи в нескольких поколениях.',
     '- [ ] Сверить даты рождения. Проверить, менялся ли календарный стиль при экспорте.',
     ...reviews.map(r=>'- [ ] '+r.message),
     ...(marriages.size?['- [ ] Сверить фамилии в браке с документами. Карточек с полем _MARNM — '+marriages.size+'.']:[]),
     ...(counts.media?['- [ ] Сохранить вложения отдельно. Ссылок и путей к файлам — '+counts.media+'.']:[]),
     '- [ ] Сохранить исходную базу до проверки нового архива.',''].join('\n');
   download('Проверка переноса.md',md,'text/markdown;charset=utf-8');
 };
}
function noteFix(info,example){
 const describe=a=>a.slice(0,8).join(', ')+(a.length>8?' и ещё '+(a.length-8):'');
 const lines=[];
 if(info.characters.length)lines.push('Восстановлены буквы на стыках перед строками CONC · '+describe(info.characters)+'.');
 if(info.paragraphs.length)lines.push('Добавлена метка нового абзаца CONT в строках · '+describe(info.paragraphs)+'.');
 lines.push('Карточек в копии — '+info.people+', семей — '+info.families+'. Исходник не менялся.');
 el('note-title').textContent=example?'Учебный пример · два разрыва в примечании':'Можно проверить копию';
 el('note-lines').textContent=lines.join(' ');
 el('note-fix').hidden=el('clear').hidden=false;
 el('note-save').onclick=()=>download('Проверка примечаний.ged',info.copy,'application/octet-stream');
 el('note-check').onclick=()=>run(new File([info.copy],'copy.ged'),false,false,false,false,example?'sample':'copy');
 el('note-title').focus({preventScroll:true});el('note-fix').scrollIntoView({block:'center'});
}
el('note-demo').onclick=()=>{
 const base='0 HEAD\n1 SOUR TEST\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Вера /Луговая/\n1 FAMC @F1@\n2 NOTE <p>Домовая книга</p>\n<p>Вера в доме — падчерица';
 const bin=new TextEncoder(),start=bin.encode(base);
 const file=new File([start.slice(0,-1),bin.encode('\n3 CONC '),start.slice(-1),bin.encode('</p>\n0 @I2@ INDI\n1 NAME Павел /Луговой/\n1 FAMS @F1@\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@\n0 TRLR\n')],'example.ged');
 run(file,false,false,false,false,'broken');
};
if(location.hash==='#note-repair')el('note-repair').open=true;
async function run(file,pair=false,branch=false,demo=false,trio=false,repair=''){
 const sheetMode=location.hash==='#sheet'||!el('sheet-panel').hidden;
 reset();const current=ticket;
 let buffer;
 try {
   const input=file?await GedInput.read(file,Transfer.MAX):null;
   buffer=input?.buffer;
   if(ticket!==current)return;
   const text=file?Transfer.decode(buffer):trio?sergeyExample:demo?drevoExample:pair?comparison:branch==='roles'?roleExample:branch==='sheet'?FamilySheet.example():branch==='quay'?qualityExample:branch?branchExample:
     mediaDemo;
   if(ticket!==current)return;
   let owners;
   const {changes,warnings,counts,lineage,attachments,marriages,reviews}=await Transfer.convert(text,index=>{
     if(file)owners=indexEvents(index);
     return Lineage.index(index);
   });
   if(ticket!==current)return;
   const {people,links}=changes;
   const sample=repair==='sample',own=!!file&&!sample;
   if(input?.zipped){
     el('unpacked').hidden=false;
     el('save-ged').onclick=()=>download('Исходное дерево.ged',buffer,'application/octet-stream');
   }
   if(sample||repair==='copy'){
     el('note-again').hidden=false;
     el('note-again').onclick=()=>download('Проверка примечаний.ged',buffer,'application/octet-stream');
   }
   el('status').textContent=repair==='sample'?'Учебная копия · проверьте роль Веры':repair==='copy'?'Копия после восстановления примечаний':file?'Проверьте перенос':trio?'Сергей в дереве, Сергий в книге':pair?'Два Алексея · учебная задача по подлинным записям':'Учебное дерево · данные вымышлены';
   el('counts').textContent='Людей — '+people.length+' · Семей — '+counts.families+' · Связей — '+links.length;
   if(trio)el('crosscheck').hidden=true;else showCheck(people,links,counts,marriages,demo,!own,reviews);
   showRoles(reviews,branch==='roles'||sample);
   if(sample)el('role-story').hidden=true;
   const names=new Map(people.map(({profile:p,id},i)=>[id,(i+1)+'. '+p.name]));
   for(const {profile:p,id} of people)append('preview','p',[names.get(id),marriages.has(id)?'в браке — '+marriages.get(id):'',p.dates,p.place].filter(Boolean).join(' · '));
   for(const {a,b,type} of links)append('preview','p',names.get(a)+({partner:' ↔ пара ↔ ',parent:' → родитель для → ',adoptive:' → приёмный родитель для → '})[type]+names.get(b));
   el('own-line').hidden=!!file;
   showMedia(attachments,!file&&!demo,text);
   showBranch(lineage,people,names);
   if(own||branch==='sheet')showSheet(lineage,people,names,!own);
   if(own&&!lineage.starts.length)append('warnings','p','Для схемы на А4 нужна хотя бы одна однозначная связь с родителем. Проверьте записи семьи и ребёнка в GEDCOM.');
   showRatings(lineage.citations);
   el('source-own').hidden=!!file;
   el('loss').textContent='Распознано адресов вложений — '+counts.media+', полей заметок — '+counts.notes+', ссылок на источники у людей, семей и их событий — '+counts.sources+'.';
   for(const msg of warnings.slice(0,12))append('warnings','p',msg);
   if(warnings.length>12)append('warnings','p','Ещё замечаний — '+(warnings.length-12)+'.');
   el('export').hidden=el('personal').hidden=!own;
   if(own)el('export').onclick=()=>download('Перенос дерева.json',JSON.stringify(changes,null,2),'application/json');
   try{
     const plan=ArchiveLookup.outline(text);
     showRows(plan,pair,trio);
     if(own)personalPlan(plan,owners,people,marriages);
     if(plan.plans.length)append('lookup','p','Событий с подсказками — '+plan.plans.length+'. Подбор по месту и дате не подтверждает родство.');
     for(const r of plan.plans.slice(0,3)){
       const link=append('lookup','a',ArchiveLookup.title(r)+' ↗');
       link.href=r.sources[0].url;link.target='_blank';link.rel='noopener noreferrer';
       append('lookup','p',r.note);
     }
     if(plan.unclear.size)append('lookup','p','Нужно уточнить место для поиска. Подробности в плане.');
     if(plan.priority.length)append('lookup','p','Сначала проверьте связь. '+ArchiveLookup.proofLabel(plan.priority[0]));
     if(!plan.plans.length&&!plan.unclear.size)append('lookup','p','Для подбора нужны дата и место события до 1918 года. Перенос карточек доступен и без них.');
     const md=tagged(ArchiveLookup.markdown(plan,!own,pair||trio).replaceAll('?from=gedcom','?from=move'));
     el('plan').hidden=false;
     el('plan').onclick=()=>download('План поиска.md',md,'text/markdown;charset=utf-8');
   }catch{el('matches').hidden=true;el('lookup').replaceChildren();append('lookup','p','Подбор источников для этого файла недоступен. Проверьте кодировку и количество событий. Карточки можно перенести отдельно.')}
   el('result').hidden=el('clear').hidden=false;
   if(branch==='sheet'||file&&sheetMode&&lineage.starts.length){
     el('sheet-title').focus();el('sheet-title').scrollIntoView();
   }else if(location.hash==='#media'&&attachments.length){
     el('media-title').focus();el('media').scrollIntoView();
   }else{
     el('status').focus();
     if(reviews.length||!el('for-one').hidden)el('status').scrollIntoView({block:'start'});
   }
 }catch(e){
   if(ticket!==current)return;
   if(buffer&&(!repair||repair==='broken')){
     const info=GedNotes.inspect(buffer,Transfer);
     if(info){noteFix(info,repair==='broken');return}
   }
   el('error').textContent=e.message;
   if(file&&buffer&&!repair&&el('result').hidden){
     let text,rows;
     try{
       text=Transfer.decode(buffer);
       rows=Transfer.attachmentRows(text);
     }catch{return}
     if(!rows.length)return;
     // Keep the transfer controls hidden and clear any prior document.
     reset();
     el('error').textContent=e.message;
     el('media-only').append(el('media'));
     el('media-only').hidden=el('clear').hidden=false;
     showMedia(rows,false,text);
   }
 }
}
// Read the JSON locally. Do not retain file names, ids or personal fields in the checklist.
const PeopleView=(()=>{
 const $=key=>el('pj-'+key);
 const show=(box,tag,label)=>{
   const node=document.createElement(tag);node.textContent=label;box.append(node);return node;
 };
 let model=null,selected=new Set(),shown=false,visible=20,seq=0;
 function clear(){
   seq++;model=null;selected=new Set();shown=false;visible=20;
   $('file').value='';$('result').hidden=true;
   for(const k of ['cards','list','count','status','error'])$(k).replaceChildren();
   $('cards').parentNode.open=false;
 }
 function count(){
   $('count').textContent=selected.size?'Связей для переноса — '+selected.size+' из '+model.edges.length+'.':'Пока выбраны только карточки без связей.';
   $('error').textContent='';
 }
 function draw(){
   $('names').textContent=shown?'Скрыть личные данные':'Показать имена и источники';
   $('names').setAttribute('aria-pressed',String(shown));
   const person=n=>'№\u00a0'+(n+1)+(shown?' '+model.people[n].name:'');
   $('cards').replaceChildren();$('list').replaceChildren();
   for(const [i,p] of model.people.entries()){
     show($('cards'),'p',person(i)+(shown&&p.years?' · '+p.years:'')+(p.unparsed?' · годы не перенесутся':''));
   }
   for(const [i,e] of model.edges.slice(0,visible).entries()){
     const box=document.createElement('article');
     show(box,'b',person(e.child)+' · '+e.role+' '+person(e.parent));
     show(box,'p','Оценка в файле — '+e.level+'. '+e.note);
     if(shown){
       if(e.why)show(box,'p',e.why);
       if(e.source)show(box,'p','Источник · '+e.source);
     }
     const label=document.createElement('label'),check=document.createElement('input');
     check.type='checkbox';check.checked=selected.has(i);
     check.onchange=()=>{if(check.checked)selected.add(i);else selected.delete(i);count()};
     label.append(check,'Подтверждаю родство по рождению');
     box.append(label);$('list').append(box);
   }
   $('note').hidden=!model.edges.length;
   $('more').hidden=visible>=model.edges.length;
   count();
 }
 function present(raw,demo){
   model=PeopleJSON.parse(raw);shown=demo;
   const skipped=model.people.filter(p=>p.unparsed).length;
   $('status').textContent=(demo?'Вымышленный пример. ':'')+'Карточек — '+model.people.length+'. Связей — '+model.edges.length+'.'+
    (skipped?' Без переноса неточных или неполных годов — '+skipped+'.':'');
   $('result').hidden=false;draw();
 }
 $('file').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   clear();const current=seq;
   if(f.size>PeopleJSON.limit){$('status').textContent='Выберите JSON до 6 МБ.';return}
   let raw;
   try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())}
   catch{if(current===seq)$('status').textContent='Сохраните файл в UTF-8 и повторите выбор.';return}
   if(current!==seq)return;
   try{present(raw,false)}catch(err){$('status').textContent=err.message}
 };
 $('demo').onclick=()=>{clear();present(PeopleJSON.example(),true);$('status').scrollIntoView()};
 $('clear').onclick=()=>{clear();$('file').focus()};
 $('names').onclick=()=>{shown=!shown;draw()};
 $('more').onclick=()=>{visible+=20;draw()};
 $('md').onclick=()=>{if(model)download('Проверка родства.md',PeopleJSON.review(model,selected),'text/markdown;charset=utf-8')};
 $('save').onclick=async()=>{
   if(!model)return;
   const current=seq,choice=new Set(selected),file=PeopleJSON.gedcom(model,choice);
   try{
     const {changes,warnings}=await Transfer.convert(file);
     if(current!==seq)return;
     if(choice.size!==selected.size||[...choice].some(i=>!selected.has(i)))return;
     if(warnings.length||changes.people.length!==model.people.length||changes.links.length!==choice.size||changes.links.some(x=>x.type!=='parent'))
       throw Error('Несовпадение при проверке связей. Оставьте исходный JSON.');
     download('Дерево из JSON.ged',file,'application/octet-stream');
   }catch{if(current===seq)$('error').textContent='Не удалось проверить перенос. Сохраните исходный JSON и проверьте связи.'}
 };
 $('price').href=el('role-price').href;
 if(location.hash==='#people-json'||location.hash==='#people-example'){
   el('people-json').open=true;
   if(location.hash==='#people-example')$('demo').click();
   else el('people-json').scrollIntoView();
 }
 return {clear};
})();
el('file').onchange=e=>{const f=e.target.files[0];if(f)run(f)};
el('demo').onclick=()=>run(null);
el('role-demo').onclick=()=>run(null,false,'roles');
el('role-own').onclick=()=>el('file').click();
if(location.hash==='#compare'||location.hash==='#compare-demo')CompareView.open(location.hash==='#compare-demo');
if(location.hash==='#compare-family')CompareView.open('family');
if(location.hash==='#compare-style')CompareView.open('style');
if(location.hash==='#step')el('role-demo').click();
el('media-source').onclick=()=>download('Учебные вложения.ged',mediaDemo,'text/plain;charset=utf-8');
el('media-own').onclick=()=>el('file').click();
el('alexey').onclick=()=>run(null,true);
el('own-line').onclick=()=>el('file').click();
el('branch').onclick=()=>run(null,false,true);
el('sheet-demo').onclick=()=>run(null,false,'sheet');
if(location.hash==='#sheet')el('sheet-demo').click();
el('source-own').onclick=()=>el('file').click();
el('quay').onclick=()=>run(null,false,'quay');
if(location.hash==='#quay')el('quay').click();
el('sergey').onclick=()=>run(null,false,false,false,true);
el('sergey-own').onclick=()=>el('file').click();
el('sergey-save').onclick=()=>el('plan').click();
if(location.hash==='#sergey')el('sergey').click();
el('drevo-demo').onclick=()=>run(null,false,false,true);
el('drevo-own').onclick=()=>el('file').click();
if(location.hash==='#drevo')el('drevo').open=true;
if(location.hash==='#media')run(null);
if(location.hash==='#branch')run(null,false,true);
if(location.hash==='#alexey')run(null,true);
el('clear').onclick=()=>{reset();el('file').focus()};
window.addEventListener('pagehide',reset);
