'use strict';
// A conservative comparison of two transcriptions. Never create an edge in a tree.
const CensusPair=(()=>{
 const sources=["https://familio.org/catalogs/perepis1916tomskaya/persons/809f3ba3-1af6-4db3-b92f-cc55709e3412","https://familio.org/catalogs/perepis1916tomskaya/persons/809f7b4e-36a5-4a9c-966a-a813df95f89f"];
 const example=['Черкашин Егор Даниилович','Черкашин Даниил Иванович'].map((name,i)=>
  ['ФИО',name,'Пол','муж','Родственная связь','глава','Номер семьи',String(i?10:8),'Номер в семье','1','Дата переписи','1916','Губерния','Томская','Уезд','Бийский','Волость','Алексеевская','Место','селение Соловьиха','Архивный код','ГАТО (Томск), ф. 239, оп. 16, д. 87, ч. 4, л. 1'].join('\n'));
 function parse(text){
  if(typeof text!=='string'||text.length>12000)throw Error('Для одной карточки можно вставить до 12 000 знаков.');
  const s=text.normalize('NFC').replace(/\s+/g,' ').trim();
  const keys=['ФИО','Пол','Родственная связь','Номер семьи','Номер в семье','Дата переписи','Губерния','Уезд','Волость','Место события','Место','Архивный код','Полная запись переписи'];
  const re=new RegExp('(?:^| )('+keys.join('|')+')(?:\\s*[:—]\\s*|(?= |$))','gi');
  const matches=[...s.matchAll(re)];
  if(matches.filter(m=>m[1].toUpperCase()==='ФИО').length>1)throw Error('Вставьте одну карточку, начиная с поля ФИО.');
  const fields={};
  for(let i=0;i<matches.length;i++){
   const m=matches[i],k=keys.find(k=>k.toLowerCase()===m[1].toLowerCase());
   if(k==='Полная запись переписи')break;
   if(Object.hasOwn(fields,k))throw Error('Проверьте, что здесь только одна карточка.');
   fields[k]=s.slice(m.index+m[0].length,matches[i+1]?.index).trim();
  }
  const check=(key,pattern)=>{
   const v=fields[key]||'';
   if(!pattern.test(v))throw Error('Проверьте поле «'+key+'». Скопируйте карточку от ФИО до архивного кода.');
   return v;
  };
  const person=check('ФИО',/^[А-ЯЁа-яё-]+(?: [А-ЯЁа-яё-]+){1,3}$/);
  const number=check('Номер семьи',/^[0-9]{1,7}$/);
  const year=check('Дата переписи',/^1916$/);
  const region=['Губерния','Уезд','Волость','Место'].map(k=>check(k,/^[А-ЯЁа-яё ().,\-0-9]{1,110}$/));
  const role=check('Родственная связь',/^[А-ЯЁа-яё -]{1,50}$/);
  const ref=check('Архивный код',/^.{4,240}$/);
  return {person,number,year,region,role,ref};
 }
 const lower=s=>s.trim().toLowerCase();
 function compare(texts){
  if(!Array.isArray(texts)||texts.length!==2)throw Error('Нужны две карточки.');
  const [a,b]=texts.map((text,i)=>{
   try{return parse(text)}catch(e){throw Error('Карточка '+(i+1)+'. '+e.message)}
  });
  const samePlace=a.region.every((v,i)=>lower(v)===lower(b.region[i]));
  const sameNum=a.number===b.number;
  const sameRef=lower(a.ref)===lower(b.ref);
  const heads=[a,b].every(v=>lower(v.role)==='глава');
  const samePersonText=lower(a.person)===lower(b.person);
  const sameSurname=lower(a.person).split(' ')[0]===lower(b.person).split(' ')[0];
  const duplicate=samePersonText&&samePlace&&sameNum&&sameRef&&lower(a.role)===lower(b.role);
  const verdict=duplicate?'Возможно, это повтор одной карточки':!samePlace?'Сначала проверьте место':!sameNum&&heads?'Две записи о главах хозяйств':!sameNum?'Разные номера семей':'Совпал номер семьи';
  const facts=[samePlace?'Место совпадает до селения.':'Губерния, уезд, волость или селение различаются. Сверьте написание и границы.',
    sameNum?'Номера семей совпали. В разных списках номера могут повторяться.':'Номера семей различаются. Это не исключает родства.',
    sameRef?'Шифры в карточках совпадают. Это не два независимых подтверждения.':'Архивные коды записаны по-разному. Сверьте дело и лист по оригиналу.',
    samePersonText?'ФИО совпадают. Проверьте, не тёзки ли это.':sameSurname?'Фамилии совпадают. Родство по фамилии установить нельзя.':'Фамилии в карточках записаны по-разному.'];
  if(heads)facts.push('Оба человека указаны главами. Это роль в хозяйстве. Кто из них чей отец, по этим полям установить нельзя.');
  const next='Проверьте скан переписи и запись о рождении или крещении предполагаемого ребёнка. Сопоставьте имя отца, мать, место и время. Даже совпадение имени отца с отчеством не выделяет нужного человека среди тёзок.';
  return {a,b,verdict,facts,next,duplicate};
 }
 function markdown(x,demo=false){
  demo=demo&&JSON.stringify(x)===JSON.stringify(compare(example));
  return ['# Сверка двух карточек переписи 1916 года','',demo?'Соловьиха, Томская губерния. По указателю Familio, без сверки оригинала.':'По двум вставленным выпискам. Оригиналы не проверены.',
   ...(demo?sources.map((url,i)=>{const a=i?x.b:x.a;return '- ['+a.person+' · № '+a.number+']('+url+')'}).concat([x.a.ref]):[]),
   '','## '+x.verdict,'',...x.facts.map(v=>'- '+v),'',x.next,'','## Задание для ИИ','',
   'Используй только предоставленные документы. Отдели сведения указателя от текста скана. Для каждой предполагаемой связи выпиши точные слова, роль человека, графу и лист. Не делай вывод о родстве по номеру, отчеству или фамилии. Покажи, что остаётся недоказанным и какую запись запросить следующей.',''].join('\n');
 }
 return {compare,markdown,parse,example,sources};
})();
if(typeof module!=='undefined')module.exports=CensusPair;
if(typeof process!=='undefined'&&typeof require!=='undefined'&&require.main===module){
 try{
  const args=process.argv.slice(2);
  if(args.length!==0&&args.length!==2)throw Error('Укажите два текстовых файла в UTF-8 или запустите без аргументов для примера.');
  const pair=args.length?args.map(p=>{const fs=require('node:fs');if(!fs.statSync(p).isFile()||fs.statSync(p).size>48000)throw Error('Выберите два небольших текстовых файла.');return fs.readFileSync(p,'utf8')}):CensusPair.example;
  process.stdout.write(CensusPair.markdown(CensusPair.compare(pair),!args.length));
 }catch(e){console.error(e.code?'Не удалось прочитать файл.':e.message);process.exitCode=1}
}
