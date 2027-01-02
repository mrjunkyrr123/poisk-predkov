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
// ГАСО, ф. 6, оп. 15. Примеры из графы родителей за 1909 г., не перечень членов прихода.
// Номер места: дело, лист (оборот), графа, номер, сканы родителей и восприемников.
const tugExamples={
 4111:[326,7,"мужская",12,989971,989832],
 4113:[324,266,"мужская",82,983925,984043],
 4114:[326,5,"женская",17,989912,989812],
 4115:[324,239,"женская",24,984032,983978],
 4116:[324,238,"женская",18,984288,983696],
 4117:[324,244,"женская",33,983894,983720],
 4118:[324,235,"мужская",5,983980,983878],
 4119:[324,235,"женская",13,983980,983878],
 4120:[324,257,"мужская",53,983943,984331],
 4121:[324,236,"мужская",7,983631,983935],
 4124:[324,266,"женская",76,983925,984043],
 4125:[324,239,"женская",22,984032,983978],
 4127:[324,251,"женская",46,984304,983929],
 4128:[326,11,"мужская",17,989889,990131],
 4129:[324,269,"мужская",92,983634,983940],
 4130:[324,238,"женская",19,984288,983696]
};
const tugZavod=[1909,1912,326,1599,55];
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
   const term=loc.replace(/^(?:д|деревня|пос|поселок) /,'').replace(/^вновь скородумская$/,'вновь скородум');
   const idx=tugPlaces.findIndex(name=>norm(name)===term);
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
 const map=unsure||station||village;
 const caution=' На карте местности 1981 года станция Тугулым западнее остановки «2083 км» у посёлка. Поздняя карта не устанавливает приход и границы 1909 года.';
 function addMap(){
  add('Схема · станция и остановка «2083 км»','https://moya-rodoslovnaya.ru/poisk-predkov.html#karta-tugulyma');
  add('Лист O-41-XXIX · местность на 1981 год, издание 1986 года','https://varvar.ru/top/o-41/o-41-XXIX.html');
 }
 const find='Список 1912 года · PDF, кадры 474 и 499–502, с. 496–499';
 if(unsure||district){
  add(find,book);
  if(unsure)addMap();
  if(district)places.push(...tugPlaces.map((n,i)=>i===15?'Село Тугулымское':i===16?'Станция Тугулым':n+', Тугулымская волость'));
  return {unsure:true,map,places,sources,advice:district?'В волости 21 пункт. Выберите строку из списка 1909 года.':'В документе село или станция? В списке 1909 года это две разные строки. Уточните по подписи к месту.',
   note:census+' Село Тугулымское — № 4125. Станция Тугулым Пермской железной дороги — № 4126.'+when+(map?caution:''),
   request:'Сначала уточните населённый пункт и его тип по семейному документу.',books:[]};
 }
 const entry='№ '+row+' · '+(village?'село ':row===4110?'посёлок ':station||[4122,4123].includes(row)?'':'деревня ')+tugPlaces[row-4110];
 const example=atDate?tugExamples[row]:undefined;
 const zavod=example?.[0]===326;
 const cross=row===4111;
 const books=station?[]:tugBooks.filter(([a,b])=>year<=b&&last>=a);
 if(zavod){
  if(!cross)books.length=0;
  books.unshift(tugZavod);
 }
 const period=year===last?String(year):year+'–'+last;
 let advice=entry+'. '+census+when;
 let note,request;
 if(station){
  advice+=' Станция Пермской железной дороги указана в пяти верстах от приходской церкви.';
  note='В справочнике 1913 года те же пять вёрст указаны от села до станции. Расстояние не доказывает принадлежность к приходу. Проверьте название церкви, должность и место службы в семейном документе.';
  request='Прошу уточнить по клировым ведомостям или списку приходских селений, какой приход обслуживал станцию Тугулым в '+period+' г. и где хранится его книга. В справочнике это станция № 4126, рядом отдельно указано село № 4125.';
  add('Село и станция · выдержка из справочника 1913 года','https://sobory.ru/article/?object=65146');
  add('Тюменский уезд · дороги и волости, карта 1907 года','https://etomesto.com/map-tumen_1907-uezd/');
 }else{
  note=village?'Начните с Христорождественской церкви села Тугулымского. Сверьте название прихода и наличие нужной части книги.':'Приход деревни по списку не установлен. Книги села Тугулымского — направление для проверки.';
  if(row===4122||row===4123)note='Уточните, к какой станции и приходу относилась казарма. Начните со сведений о службе и проверьте книги соседнего села.';
  if(example){
   const [id,leaf,gender,number,left,right]=example;
   const church=zavod?'Заводо-Успенского':'Тугулымского';
   const ref='Дело '+id+', л. '+leaf+' об., '+gender+' запись № '+number;
   const section=kind==='marriage'?'о бракосочетавшихся':'об умерших';
   if(!village)note='Начните с книги села '+church+'. '+ref+' — пример из графы родителей за 1909 год. Упоминание места не доказывает родство или принадлежность всей деревни к приходу.';
   if(cross)note='Начните с дела 326 по селу Заводо-Успенскому. В деле 324 по селу Тугулымскому у семьи из Бочкарёвой прямо указан Заводо-Успенский приход. '+(kind==='birth'?'Сравните разные семьи в двух книгах.':'Проверьте также вторую книгу.');
   if(kind==='birth'){
    add('Д. '+id+' · родители, л. '+leaf+' об. · '+gender+' № '+number,met+'images/'+left+'/');
    add('Д. '+id+' · восприемники, л. '+(leaf+1),met+'images/'+right+'/');
    if(cross){
     add('Д. 324 · приход родителей, л. 288 об. · женская № 113',met+'images/983688/');
     add('Д. 324 · приход восприемников, л. 289',met+'images/984123/');
    }
    if(village||row===4115)note+=' В феврале на развороте две Антонины. Сравните село в женской записи № 22 с деревней Журавлевой в № 24. Родители слева, восприемники справа.';
   }else note+=' Пример из раздела о рождениях. Для вашего события откройте часть «'+section+'».';
  }
  for(const [a,b,id,viewer] of books)add('ГАСО, ф. 6, оп. 15, д. '+id+' · '+(id===326?'Заводо-Успенское':'Тугулымское')+' · '+a+'–'+b,met+'cases/'+viewer+'/');
  for(const scan of new Set(books.map(x=>x[4])))add('Опись ГАСО · кадр '+scan,op+pages[scan-51]+'/');
  if(year<=1896&&last>=1895&&kind==='birth'){
   add('Дело 308 · начало 1896 года и декабрь 1895, л. 1 об.',met+'images/988816/');
   note+=' Для конца 1895 года посмотрите также первые строки книги на 1896 год.';
  }
  if(last>=1918)note+=' Для 1918 года и позже проверьте также гражданскую регистрацию.';
  request='Прошу проверить, к какому приходу относилось место «'+tugPlaces[row-4110]+'» в '+period+' г. Ориентир для проверки — ГАСО, ф. 6, оп. 15, '+books.map(x=>'д. '+x[2]).join(', ')+'. Сохранилась ли нужная часть книги?';
 }
 add(find,book);
 if(map){addMap();note+=caution}
 return {unsure:false,map,places,advice,note,sources,books,request,row,example};
}
module.exports={tugulymGuide};
if(require.main===module){
 const [place,year,kind='birth',end]=process.argv.slice(2);
 if(place==='--test'){
  const assert=require('node:assert/strict');
  const get=(p,y=1909,k='birth',last)=>tugulymGuide(p,y,last,k);
  assert.deepEqual(get('Тугулымъ').places,['Село Тугулымское','Станция Тугулым']);
  for(const key of ['Тугулым','ст. Тугулым','с. Тугулымское']){
   assert.match(get(key).note,/1981.*2083 км/);
   assert(get(key).sources.some(s=>s.url.endsWith('#karta-tugulyma')));
  }
  assert(!get('Тугулымская волость').map);
  assert(!get('Бочкарева, Тугулымская волость').map);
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
  const table=get('Тугулымская волость').places.map(place=>get(place));
  assert.equal(table.filter(g=>g.example).length,16);
  for(const g of table){
   if(!g.example){assert(!g.sources.some(s=>s.url.startsWith('https://metriki.gaso-ural.ru/show/images/')));continue}
   const [id,leaf,gender,number,left,right]=g.example;
   assert.equal(g.books[0][2],id);
   assert.equal(g.sources[0].url,'https://metriki.gaso-ural.ru/show/images/'+left+'/');
   assert.equal(g.sources[1].url,'https://metriki.gaso-ural.ru/show/images/'+right+'/');
   assert(g.sources[0].title.includes(gender+' № '+number)&&g.sources[1].title.includes('л. '+(leaf+1)));
  }
  for(const k of ['birth','marriage','death']){
   const pick=s=>get(s+', Тугулымская волость',1909,k);
   const b=pick('д. Бочкарёва');
   assert.deepEqual(b.books.map(x=>x[2]),[326,324]);
   assert.equal(b.sources.filter(x=>x.url.includes('/show/images/')&&x.url.includes('metriki.')).length,k==='birth'?4:0);
   assert.deepEqual(pick('Цѣпошникова').books.map(x=>x[2]),[326]);
   assert.deepEqual(pick('Вновь-Скородумская').books.map(x=>x[2]),[326]);
   assert.deepEqual(pick('Вновь Скородум').books.map(x=>x[2]),[326]);
   assert(!pick('Брюханова').example);
   assert(!get('Бочкарева, Тугулымская волость',1910,k));
   assert(!get('Бочкарёва',1909,k));
   assert(!get('станция Тугулым',1909,k).books.length);
  }
  console.log('PASS 16 places with evidence, 2 books and 5 unresolved locations');
  console.log('PASS 21 places, 55 years, mixed periods and exclusions');
 }else{
  const result=place&&tugulymGuide(place,Number(year),end?Number(end):null,kind);
  if(!result){console.error('Уточните место, год и тип записи. Пример: node tugulym.cjs "Тугулымское" 1909 birth');process.exitCode=1}
  else console.log(['# Тугулым · '+year+(end?'–'+end:''),result.advice,result.note,result.request,
   ...result.places.map(p=>'- '+p),...result.sources.map(s=>'- ['+s.title+']('+s.url+')')].join('\n\n'));
 }
}
