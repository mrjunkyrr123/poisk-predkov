'use strict';
// Тобольская губерния, 1909. Номера мест и годы дел проверены по печатным таблицам и описи.
const tugPlaces=['Александровский','Бочкарева','Брюханова','Верховина','Вновь-Скородум','Журавлева','Золотова','Колобова','Лучинкина','Меседова','Ошкукова','Пискулина','2-я ремонтная казарма № 140','3-я ремонтная казарма','Соколова','Тугулымское','станция Тугулым','Филина','Цепошникова','Юшкова','Ядрышникова'];
// Первый год, последний год, номер дела, номер в просмотрщике, кадр описи.
const tugBooks=[
 [1867,1872,278,1527,51],[1873,1876,282,1543,51],[1877,1880,285,1521,52],
 [1881,1883,290,1520,52],[1884,1887,292,1544,52],[1888,1890,298,1511,53],
 [1891,1893,302,1513,53],[1894,1895,305,1557,53],[1896,1898,308,1597,54],
 [1899,1901,314,1593,54],[1902,1904,319,1580,54],[1905,1906,322,1585,55],
 [1907,1909,324,1586,55],[1910,1911,329,1560,55],[1912,1913,330,1584,55],
 [1914,1915,335,1572,56],[1916,1917,337,1578,56],[1918,1919,340,1611,56],[1920,1921,341,1590,56]
];
function tugulymGuide(input,year,through,kind){
 const last=through??year;
 if(!Number.isInteger(year)||!Number.isInteger(last)||year>last||year<1867||last>1921||!['birth','marriage','death'].includes(kind))return;
 const norm=t=>t.toLowerCase().replace(/ё/g,'е').replace(/ѣ/g,'е').replace(/і/g,'и').replace(/ъ(?=[\s,.]|$)/g,'').replace(/[.,‐‑–—-]+/g,' ').trim().replace(/\s+/g,' ');
 const key=norm(input),area='(?:свердловская (?:область|обл)|тюменский уезд|тобольская (?:губерния|губ)|тугулымский (?:район|р н)|тугулымская (?:волость|вол))';
 const loc=key.replace(new RegExp('^'+area+' | '+area+'$','g'),'').replace(new RegExp('^'+area+' | '+area+'$','g'),'');
 const unsure=/^(?:тугулым|п тугулым|поселок тугулым|рп тугулым)$/.test(loc);
 const village=/^(?:(?:с|село) тугулым|(?:(?:с|село) )?тугулымское)$/.test(loc);
 const station=/^(?:(?:станция|ст) тугулым|тугулым (?:станция|ст))$/.test(loc);
 const atDate=year===1909&&last===1909;
 const district=key==='тугулымская волость';
 let row=village?4125:station?4126:null;
 if(!unsure&&!village&&!station){
  if(!atDate)return;
  if(!district){
   if(!/(?:^| )тугулымск(?:ая (?:волость|вол)|ий (?:район|р н))(?: |$)/.test(key))return;
   const idx=tugPlaces.findIndex(name=>norm(name)===loc.replace(/^(?:д|деревня|пос|поселок) /,''));
   if(idx<0||idx===15||idx===16)return;
   row=4110+idx;
  }
 }
 const sources=[],add=(title,url)=>sources.push({title,url});
 const book='https://rusneb.ru/catalog/000200_000018_v19_rc_1935467/';
 const op='https://opisi.gaso-ural.ru/show/images/',met='https://metriki.gaso-ural.ru/show/';
 const pages=[3071970,3071977,3071982,3071957,3071951,3071944];
 const places=unsure?['Село Тугулымское','Станция Тугулым']:[];
 const census='По сведениям на 15 июля 1909 года — Тугулымская волость, Тюменский уезд, Тобольская губерния.';
 const when=atDate?'':' Для вашего периода проверьте границы и название отдельно.';
 const find='Список 1912 года · PDF, кадры 474 и 499–502, с. 496–499';
 if(unsure||district){
  add(find,book);
  if(district)places.push(...tugPlaces.map((n,i)=>i===15?'Село Тугулымское':i===16?'Станция Тугулым':n+', Тугулымская волость'));
  return {unsure:true,places,sources,advice:district?'В волости 21 пункт. Выберите строку из списка 1909 года.':'В документе село или станция? В списке 1909 года это две разные строки. Уточните по подписи к месту.',
   note:census+' Село Тугулымское — № 4125. Станция Тугулым Пермской железной дороги — № 4126.'+when,
   request:'Сначала уточните населённый пункт и его тип по семейному документу.',books:[]};
 }
 const entry='№ '+row+' · '+(village?'село ':row===4110?'посёлок ':station||[4122,4123].includes(row)?'':'деревня ')+tugPlaces[row-4110];
 const verified=row===4125||row===4115&&atDate;
 const books=station?[]:tugBooks.filter(([a,b])=>year<=b&&last>=a);
 const period=year===last?String(year):year+'–'+last;
 let advice=entry+'. '+census+when;
 let note,request;
 if(station){
  advice+=' Станция Пермской железной дороги указана в пяти верстах от приходской церкви.';
  note='Название прихода в этой строке не указано. Найдите в документе название церкви или сведения о службе на железной дороге. Сельскую книгу по одному названию выбирать рано.';
  request='Прошу уточнить, какой приход обслуживал станцию Тугулым в '+period+' г. и где хранится его книга. В справочнике это станция № 4126, рядом отдельно указано село № 4125.';
 }else{
  note=(village?'Проверьте книги села Тугулымского.':verified?'На листе за февраль 1909 года в графе родителей встречается эта деревня. Проверьте имена и даты.':'Приход деревни по списку не установлен. Книги села Тугулымского — направление для проверки.')+' Для села Тугулымского в списке указаны две церкви. Сверьте название прихода и наличие нужной части книги.';
  if(row===4122||row===4123)note='Уточните, к какой станции и приходу относилась казарма. Начните со сведений о службе и проверьте книги соседнего села.';
  const proof=atDate&&kind==='birth'&&verified;
  if(proof){
   add('Февраль 1909 · родители, л. 239 об.',met+'images/984032/');
   add('Тот же разворот · восприемники, л. 240',met+'images/983978/');
   note+=' На развороте две Антонины. Сравните село в женской записи № 22 с деревней Журавлевой в № 24. Родители слева, восприемники справа.';
  }
  for(const [a,b,id,viewer] of books)add('ГАСО, ф. 6, оп. 15, д. '+id+' · '+a+'–'+b,met+'cases/'+viewer+'/');
  for(const scan of new Set(books.map(x=>x[4])))add('Опись ГАСО · кадр '+scan,op+pages[scan-51]+'/');
  if(year<=1896&&last>=1895&&kind==='birth'){
   add('Дело 308 · начало 1896 года и декабрь 1895, л. 1 об.',met+'images/988816/');
   note+=' Для конца 1895 года посмотрите также первые строки книги на 1896 год.';
  }
  if(last>=1918)note+=' Для 1918 года и позже проверьте также гражданскую регистрацию.';
  request='Прошу проверить, к какому приходу относилось место «'+tugPlaces[row-4110]+'» в '+period+' г. Ориентир для проверки — ГАСО, ф. 6, оп. 15, '+books.map(x=>'д. '+x[2]).join(', ')+'. Сохранилась ли нужная часть книги?';
 }
 add(find,book);
 return {unsure:false,places,advice,note,sources,books,request,row};
}
module.exports={tugulymGuide};
if(require.main===module){
 const [place,year,kind='birth',end]=process.argv.slice(2);
 if(place==='--test'){
  const assert=require('node:assert/strict');
  const get=(p,y=1909,k='birth',last)=>tugulymGuide(p,y,last,k);
  assert.deepEqual(get('Тугулымъ').places,['Село Тугулымское','Станция Тугулым']);
  assert.equal(get('Тугулымская волость').places.length,21);
  get('Тугулымская волость').places.forEach((s,i)=>assert.equal(get(s)?.row,4110+i,s));
  for(let y=1867;y<=1921;y++)assert.equal(get('с. Тугулымское',y).books.length,1);
  assert.deepEqual(get('Тугулымское',1883,'death',1884).books.map(b=>b[2]),[290,292]);
  assert.deepEqual(get('Тугулымское',1909,'birth',1910).books.map(b=>b[2]),[324,329]);
  assert.equal(get('ст. Тугулым').books.length,0);
  assert.equal(get('Тугулымское, Тюменский уезд, Тобольская губерния').row,4125);
  for(const s of ['Тугулым, Томская область','Тугулымка','Соколова','Пермь','Станция Соколова','Верховина, другая волость'])assert(!get(s));
  assert(!get('Тугулымское',1922));assert(!get('Тугулымское',1866));assert(!get('Тугулым',1914,'war'));
  assert(!get('Тугулымская волость',1908));assert(!get('с. Тугулымское',1909,'birth',1908));
  assert(get('Тугулымское').sources.some(s=>s.url.endsWith('/984032/')));
  assert(!get('Тугулымское',1909,'death').sources.some(s=>s.url.endsWith('/984032/')));
  console.log('PASS 21 places, 55 years, mixed periods and exclusions');
 }else{
  const result=place&&tugulymGuide(place,Number(year),end?Number(end):null,kind);
  if(!result){console.error('Уточните место, год и тип записи. Пример: node tugulym.cjs "Тугулымское" 1909 birth');process.exitCode=1}
  else console.log(['# Тугулым · '+year+(end?'–'+end:''),result.advice,result.note,result.request,
   ...result.places.map(p=>'- '+p),...result.sources.map(s=>'- ['+s.title+']('+s.url+')')].join('\n\n'));
 }
}
