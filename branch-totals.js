'use strict';
// A and B are two starting cards in one file. No identity matching by name.
const BranchTotals=(()=>{
 const Shared=typeof module!=='undefined'&&module.exports?require('./common.js'):SharedRoots;
 function given(record){
   const names=record.kids.filter(t=>t.tag==='NAME');
   if(!names.length)return '';
   const n=names[0],parts=n.kids.filter(t=>t.tag==='GIVN');
   if(parts.length>1)return '';
   const raw=parts.length?parts[0].value:/^([^/]*)\/[^/]*\//.exec(n.value)?.[1];
   if(!raw)return '';
   const word=raw.normalize('NFC').trim().split(/\s+/)[0];
   if(!/^\p{L}[\p{L}\p{M}]*(?:[-’']\p{L}[\p{L}\p{M}]*)*$/u.test(word)||
      word.length<2||word.length>60||/^(?:неизвестн\p{L}*|без|имя|нет|скрыт\p{L}*|unknown|private|living|nn|нн|infant|mr|mrs|господин|отец|мать|сын|дочь)$/iu.test(word))return '';
   return word;
 }
 function count(edges,a,b,labels,adopt=false){
   const up=new Map();
   for(const e of edges){
     if(!adopt&&e.adopted)continue;
     if(!up.has(e.child))up.set(e.child,[]);
     up.get(e.child).push(e);
   }
   function walk(start){
     const ids=new Set([start]);
     let firstGap=null;
     for(const id of ids)for(const edge of up.get(id)||[]){
       if(edge.review&&!firstGap)firstGap=edge;
       ids.add(edge.parent);
     }
     return {ids,firstGap};
   }
   const x=walk(a),y=walk(b),both=new Set([...x.ids,...y.ids]);
   const rows=new Map(),unread=[];
   for(const id of both){
     const name=labels[id-1];
     if(!name){unread.push(id);continue}
     const key=name.toLowerCase();
     if(!rows.has(key))rows.set(key,{name,a:0,b:0,cards:[]});
     const row=rows.get(key);
     if(x.ids.has(id))row.a++;
     if(y.ids.has(id))row.b++;
     row.cards.push(id);
   }
   const repeats=Array.from(rows.values()).filter(r=>r.cards.length>1)
     .sort((l,r)=>r.cards.length-l.cards.length||l.name.localeCompare(r.name,'ru'));
   return {a,b,left:x.ids.size,right:y.ids.size,total:both.size,shared:x.ids.size+y.ids.size-both.size,
           recognized:both.size-unread.length,unread,repeats,adopt,gaps:[...new Set([x.firstGap,y.firstGap].filter(Boolean))]};
 }
 function markdown(t,demo){
   const text=['# Сравнение двух веток','',demo?'Учебный пример.':'По данным одного файла GEDCOM.',
     'В каждой ветке учтены выбранная карточка и её предки. Повторные пути к одной карточке не увеличивают счёт.',
     t.adopt?'Включены приёмные связи.':'Явно указанные приёмные связи исключены.','',
     '- Ветка А от № '+t.a+' — '+t.left,'- Ветка Б от № '+t.b+' — '+t.right,
     '- Общих карточек — '+t.shared,'- Разных карточек — '+t.total,'',
     'Для сравнения имён подходят '+t.recognized+' из '+t.total+' карточек. Берём первое слово из GIVN или перед фамилией в косых чертах. Сходство имён не доказывает родство. Имена в файл не включены.'];
   if(t.repeats.length){
     text.push('','## Повторяющиеся имена','','| Группа | А | Б | Разных карточек | Номера |','|---|---:|---:|---:|---|');
     t.repeats.forEach((r,i)=>text.push('| '+(i+1)+' | '+r.a+' | '+r.b+' | '+r.cards.length+' | '+r.cards.join(', ')+' |'));
   }
   if(t.unread.length)text.push('','Проверьте поле имени в карточках № '+t.unread.join(', ')+'.');
   if(t.gaps.length){
     text.push('','## Первые связи для проверки','');
     for(const edge of t.gaps)text.push('- [ ] '+Shared.hint(edge));
   }
   text.push('','## Задание для ИИ','',
     'Работай только с переданными фрагментами документов. Для каждой связи найди дословное указание родства, назови источник, лист и графу. Сравни место, возраст и членов семьи у тёзок. Не объединяй людей по имени. Если данных мало, перечисли недостающие записи.','');
   return text.join('\n');
 }
 function show(t,box,named,demo,openFile){
   const el=(parent,tag,text,cls)=>{
     const node=document.createElement(tag);node.textContent=text;
     if(cls)node.className=cls;parent.append(node);return node;
   };
   const head=el(box,'div','','bt-head');
   el(head,'strong','Две ветки');
   el(head,'span','Разных карточек · '+t.total);
   const nums=el(box,'div','','bt-numbers');
   for(const [caption,n] of [['Ветка А',t.left],['Ветка Б',t.right],['Общих',t.shared]]){
     const part=el(nums,'div','');el(part,'b',n);el(part,'span',caption);
   }
    el(box,'p',t.left+' + '+t.right+' − '+t.shared+' = '+t.total+'. Считаем каждого человека и его предков. Общие карточки учитываем один раз.','fine');
    if(demo&&openFile){
      const own=el(el(box,'div','','buttons'),'button','Сравнить свои ветки','primary');
      own.id='totals-own';own.type='button';
      own.onclick=()=>{
        const input=document.createElement('input');
        input.type='file';input.accept='.ged,.gedcom';
        input.onchange=()=>{if(input.files.length)openFile(input.files[0])};
        input.click();
      };
      el(box,'p','GEDCOM до 6 МБ и 2 000 человек. Файл остаётся на устройстве.','fine');
    }
   if(t.repeats.length){
     const table=el(box,'table','');
     el(table,'caption','Какие имена повторяются');
     const top=el(el(table,'thead',''),'tr','');
     const buttons=[];
     let sort='cards',all=false;
     const rowId=new Map(t.repeats.map((r,i)=>[r,i+1]));
     el(top,'th',named?'Имя':'Группа').scope='col';
     for(const [text,field,title] of [['А','a','ветке А'],['Б','b','ветке Б'],['Всего','cards','обеим веткам']]){
       const th=el(top,'th','');th.scope='col';
       const button=el(th,'button',text);
       button.type='button';button.title='Сортировать по '+title;
       button.setAttribute('aria-label',button.title);
       buttons.push({button,field});
       button.onclick=()=>{sort=field;draw()};
     }
     const body=el(table,'tbody','');
     const more=t.repeats.length>5?el(box,'button','','bt-more'):null;
     if(more){more.type='button';more.onclick=()=>{all=!all;draw()}}
     function draw(){
       for(const {button,field} of buttons)button.setAttribute('aria-pressed',String(field===sort));
       const ordered=sort==='cards'?t.repeats:[...t.repeats].sort((a,b)=>b[sort]-a[sort]);
       body.replaceChildren();
       for(const r of all?ordered:ordered.slice(0,5)){
         const tr=el(body,'tr','');
         const cell=el(tr,'th','');cell.scope='row';
         const open=el(cell,'details','');el(open,'summary',named?r.name:'№ '+rowId.get(r));
         el(open,'span','Карточки № '+r.cards.join(', '));
         for(const n of [r.a,r.b,r.cards.length])el(tr,'td',n);
       }
       if(more){
         more.textContent=all?'Показать первые пять':'Все группы · '+t.repeats.length;
         more.setAttribute('aria-expanded',String(all));
       }
     }
     draw();
     el(box,'p','Нажмите на заголовок, чтобы сравнить частоту по ветке. Раскройте '+(named?'имя':'группу')+', чтобы увидеть номера карточек. Тёзки остаются разными людьми.','fine');
   }
   const info=el(box,'details','');
   el(info,'summary','Как прочитаны имена · '+t.recognized+' из '+t.total);
   el(info,'p','Берём первое слово из GIVN или перед фамилией в косых чертах у первого NAME. Пропускаем неясные и недостающие значения. Регистр не важен, но «ё» и «е», Иван и Иоанн остаются разными. Для составных имён и титулов проверьте оригинал.','fine');
   if(t.unread.length)el(info,'p','Без разбора имени · № '+t.unread.join(', '),'fine');
   const actions=el(box,'div','','buttons');
   const save=el(actions,'button','Итоги без имён · MD');save.id='totals-save';save.type='button';
   save.onclick=()=>{
     const a=document.createElement('a');
     a.href=URL.createObjectURL(new Blob([markdown(t,demo)],{type:'text/markdown;charset=utf-8'}));
     a.download='Сравнение веток без имён.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
   };
   if(t.repeats.length){
     const toggle=el(actions,'button',named?'Скрыть имена':'Показать имена');toggle.type='button';
     toggle.id='totals-names';toggle.setAttribute('aria-pressed',String(named));
     toggle.onclick=()=>{box.replaceChildren();show(t,box,!named,demo,openFile);box.querySelector('#totals-names').focus({preventScroll:true})};
   }
 }
 return {given,count,markdown,show};
})();
if(typeof module!=='undefined')module.exports=BranchTotals;
