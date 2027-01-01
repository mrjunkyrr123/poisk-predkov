// Compare transcriptions, not identities. No network, storage or model calls.
(function(){
'use strict';
const labels=['Запись','Графа','Зачёркнуто','Вписано','На полях','Сомнения'];
const empty=labels.map(x=>x+': ').join('\n');
const price='https://moya-rodoslovnaya.ru/poisk-predkov.html?from=readzip&via=margin#sverka';
const original='https://metriki.gaso-ural.ru/show/images/1344130/';
const example=[
 ['Ж88','Родители','Верхне-Сергинскаго завода сол[датская?] …','Василій Стефановъ Мо[кѣ?]евъ и законная его','№ 88 · Зав. Утки [?] … Василій Стеф. Мо[…]евъ','Фамилия и название места'],
 ['Ж88','Родители','Верхне Сергинскаго завода сол[датская?] …','Василій Стефановъ Мо[к?]ѣевъ и законная его','№ 88 · Зав. Атига той же вол. … Василій Стеф. Мо[к?]ѣевъ','Фамилия и название места']
].map(row=>row.map((v,i)=>labels[i]+': '+v).join('\n'));
const source='ГАСО, ф. 6, оп. 11, д. 403, л. 34 об. — 35 · Анна · 1916 · '+original;
const prompt='Прочитай отмеченную запись целиком, включая поля листа. Не дополняй по смыслу. Дай ровно шесть строк по образцу ниже. В первой укажи номер и М или Ж, если в книге раздельные ряды. В графе укажи название исправленного столбца. Выпиши зачёркнутое отдельно от написанного поверх. У поправки на полях проверь номер записи, к которой она относится. Сомнительную букву пометь ?, пропуск — […]. Если текста нет, поставь прочерк. Если не разобрать, поставь ?. Не добавляй выводов о родстве.\n\n'+empty;
const normal=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
const number=s=>normal(s).replace(/^№\s*/,'').replace(/^(м|ж)\s+(\d+)$/,'$1$2').replace(/^(\d+)\s*([мж])$/,'$2$1');
const absent=s=>/^[-—–]?$/.test(s.trim());
const unsure=s=>/[?…\[\]]|\.{2,}|неразб|неясн|возможно|предполож|не чита|не уверен|сомнит/iu.test(s);
function parse(text,name){
 if(typeof text!=='string'||text.length>12000)throw Error('Чтение '+name+' превышает 12 000 знаков.');
 const out=labels.map(()=>''),seen=new Set();
 for(const line of text.split(/\r?\n/)){
   if(!line.trim())continue;
   const pos=line.indexOf(':'),key=normal(line.slice(0,pos)).replaceAll('ё','е');
   const i=labels.findIndex(k=>normal(k).replaceAll('ё','е')===key);
   if(pos<0||i<0)throw Error('Чтение '+name+'. Начинайте каждую строку с названия поля из задания. Продолжение поместите в ту же строку.');
   if(seen.has(i))throw Error('Чтение '+name+'. Повторяется поле «'+labels[i]+'». Сравнивайте одну поправку за раз.');
   seen.add(i);out[i]=line.slice(pos+1).trim();
 }
 for(const i of [0,1])if(absent(out[i])||unsure(out[i]))throw Error('Чтение '+name+'. Уточните поле «'+labels[i]+'», чтобы не смешать разные записи.');
 const no=number(out[0]).match(/^([мж]?)(\d+)$/u);
 if(no)for(const m of normal(out[4]).matchAll(/№\s*([мж]?)\s*(\d+)(?!\d)(?:\s*([мж])(?=$|[\s.,;]))?/gu)){
   const sex=m[1]||m[3];
   if(m[2]!==no[2]||(sex&&no[1]&&sex!==no[1]))throw Error('Чтение '+name+'. На полях указан другой номер или ряд. Проверьте принадлежность поправки.');
 }
 if(out.slice(2,5).every(absent))throw Error('Чтение '+name+'. Добавьте текст исправления или пометку на полях.');
 return out;
}
function compare(left,right){
 const a=parse(left,'А'),b=parse(right,'Б');
 if(number(a[0])!==number(b[0]))throw Error('Номера записей различаются. Проверьте номер и ряд М или Ж.');
 if(normal(a[1])!==normal(b[1]))throw Error('Названия граф различаются. Проверьте, что сравниваете один столбец.');
 return labels.map((label,i)=>{
   const x=a[i],y=b[i],fold=i===0?number:normal;
   const weak=unsure(x)||unsure(y);
   const state=absent(x)&&absent(y)?'Нет текста':absent(x)||absent(y)?'Одно чтение':
     fold(x)!==fold(y)?(weak?'Различие и сомнение':'Различие'):
     i===5||weak?'Есть сомнение':'Совпало';
   return {label,x,y,state};
 });
}
const title='# Сверка поправки в рукописи';
const conclusion='Совпадение чтений не подтверждает родство. Найдите номер на полях и сравните с номером строки. Если номера не совпадают, не переносите поправку. Сверьте спорные буквы с другими словами писаря. Ищите второй документ об этих людях.';
function report(left,right,cite,notes){
 const rows=compare(left,right);
 const indented=s=>s.split('\n').map(l=>'    '+l).join('\n');
 const parts=[title,'## Источник',indented(cite||'—'),'## По графам',rows.map(r=>'- '+r.label+' — '+r.state).join('\n'),
   '## Чтение А',indented(left),'## Чтение Б',indented(right),'## Мои заметки',indented(notes||'—'),
   '## Как проверить',conclusion,'[Узнать цену сверки своей записи по фото]('+price+')'];
 return parts.join('\n\n')+'\n';
}
if(typeof module!=='undefined')module.exports={parse,compare,report,example,source,prompt};
if(typeof document==='undefined')return;
const get=id=>document.getElementById(id);
const box=document.createElement('section');
box.id='correction';box.className='box';box.setAttribute('aria-labelledby','corr-title');
box.innerHTML=`
 <div class="meta">Сверка на этом устройстве</div>
 <h2 id="corr-title">Что вписали поверх строки?</h2>
 <p>Сравните два чтения одной поправки. Сомнительные буквы останутся в отчёте. Снимки и ответы никуда не отправляются.</p>
 <div class="actions"><button id="corr-demo">Пример Анны · № 88</button><button id="corr-own" class="ghost">Своя запись</button></div>
 <div id="corr-input">
  <details><summary>Как получить два чтения</summary>
   <p>Дайте один и тот же лист с заголовками в два отдельных диалога. Не показывайте второму читателю первый ответ. Отправляйте только разрешённые к передаче фрагменты. Можно заполнить обе колонки вручную.</p>
   <label for="corr-prompt">Задание для каждого чтения</label>
   <textarea id="corr-prompt" rows="8" readonly></textarea>
   <button id="corr-select" class="ghost">Выделить задание</button>
  </details>
  <label for="corr-source">Общий источник · архив, дело, лист или ссылка</label>
  <input id="corr-source" maxlength="800" placeholder="Сверьте лист и номер до сравнения" autocomplete="off" spellcheck="false">
  <div class="corr-pair">
   <div><label for="corr-a">Чтение А</label><textarea id="corr-a" maxlength="12000" autocomplete="off" spellcheck="false" rows="7"></textarea></div>
   <div><label for="corr-b">Чтение Б</label><textarea id="corr-b" maxlength="12000" autocomplete="off" spellcheck="false" rows="7"></textarea></div>
  </div>
  <small>После каждого заголовка впишите текст на той же строке. Пометьте сомнение знаком вопроса. В первой строке укажите один и тот же номер с рядом М или Ж, если он есть.</small>
  <div class="actions"><button id="corr-run">Сопоставить чтения</button></div>
 </div>
 <p id="corr-error" role="alert"></p>
 <div id="corr-result" hidden>
  <h3 id="corr-summary" tabindex="-1"></h3>
  <p id="corr-case" hidden>Два сокращённых чтения одной записи. В обоих видно имя Василий, фамилия не подтверждена. Место прочитано по-разному. <a target="_blank" rel="noopener noreferrer" href="${original}">Лист ГАСО ↗</a></p>
  <div id="corr-lines"></div>
  <p class="small" id="corr-guide"></p>
  <label for="corr-note">Что видно на оригинале и что проверить дальше</label>
  <textarea id="corr-note" rows="3" maxlength="3000" spellcheck="false" autocomplete="off"></textarea>
  <div class="actions"><button id="corr-save">Скачать оба чтения · MD</button><a id="corr-price" href="${price}" target="_blank" rel="noopener noreferrer">Узнать цену сверки по фото ↗</a></div>
  <small>В файле будут оба текста, источник и заметки. Вопрос о цене откроется на сайте без этих данных. Отправку письма и фото вы контролируете сами.</small>
 </div>`;
get('method').before(box);
const jump=document.createElement('a');jump.href='#correction';jump.textContent='Сравнить поправку на полях ↓';
get('demo').parentElement.append(jump);
get('corr-guide').textContent=conclusion;get('corr-prompt').value=prompt;
get('corr-select').onclick=()=>{get('corr-prompt').focus();get('corr-prompt').select()};
const first=get('corr-a'),second=get('corr-b'),cite=get('corr-source'),notes=get('corr-note'),result=get('corr-result'),error=get('corr-error');
first.value=second.value=empty;
const noteDrafts=['','Проверить фамилию по брачной записи Василия и Александры.'];
let demo=false;
const data=()=>demo?[...example,source]:[first.value,second.value,cite.value];
function invalidate(){error.textContent='';result.hidden=true;get('corr-lines').replaceChildren()}
for(const e of [first,second,cite])e.addEventListener('input',invalidate);
function add(parent,tag,text){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
function show(){
 invalidate();
 let rows;
 try{rows=compare(...data())}catch(e){error.textContent=e.message;return}
 for(const r of rows){
   const item=add(get('corr-lines'),'div','');item.className='corr-row';
   add(item,'strong',r.label);add(item,'span',r.state).className=r.state==='Совпало'?'same':'check';
   const cells=add(item,'div','');cells.className='corr-pair';
   for(const [letter,text] of [['А',r.x],['Б',r.y]])add(cells,'div',letter+' · '+(text||'—'));
 }
 const summary=get('corr-summary');
 summary.textContent=(demo?'Анна · ':'')+'Проверить по листу · '+rows.filter(r=>!['Совпало','Нет текста'].includes(r.state)).length+' из 6 полей';
 get('corr-case').hidden=!demo;
 result.hidden=false;summary.focus({preventScroll:true});
 if(!demo)summary.scrollIntoView({block:'start'});
}
function mode(next){
 noteDrafts[+demo]=notes.value;demo=next;notes.value=noteDrafts[+demo];invalidate();
 get('corr-demo').setAttribute('aria-pressed',String(demo));get('corr-own').setAttribute('aria-pressed',String(!demo));
 get('corr-input').hidden=demo;
 if(demo)show();
}
get('corr-demo').onclick=()=>mode(true);
get('corr-own').onclick=()=>{mode(false);box.scrollIntoView({block:'start'})};
get('corr-run').onclick=show;
get('corr-save').onclick=()=>{
 if(result.hidden)return;
 const md=report(...data(),notes.value);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown;charset=utf-8'}));
 a.download=demo?'Анна — поправка Ж88.md':'Сверка поправки.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
mode(false);
if(location.hash==='#correction')box.scrollIntoView({block:'start'});
})();

