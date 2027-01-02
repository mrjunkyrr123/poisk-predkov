'use strict';
// A self-contained copy of the historical place matcher used on the project site.
// It reads no files, uses no network and never writes to the family tree.
const assert=require('node:assert/strict');

// BEGIN Novosibirsk historical place guide
function siberiaGuide(input,year,through,kind){
 const last=through||year;
 if(!Number.isInteger(year)||!Number.isInteger(last)||last<year||year<1904||last>1930||!['birth','marriage','death','house'].includes(kind))return;
 const key=input.toLowerCase().replace(/ё/g,'е').replace(/ъ(?=[\s,.]|$)/g,'').replace(/[.,‐‑–—-]+/g,' ').trim().replace(/\s+/g,' ');
 const city='(?:(?:г|город) )?(?:новосибирск|ново ?николаевск)';
 const nsk='(?:'+city+'|новосибирская (?:область|обл)|томская (?:губерния|губ)|томский уезд)';
 const vert='(?:(?:д|деревня) )?вертково';
 const isCity=new RegExp('^(?:'+city+'(?: (?:новосибирская (?:область|обл)|томская (?:губерния|губ)))?|(?:новосибирская (?:область|обл)|томская (?:губерния|губ)) '+city+')$').test(key);
 const village=new RegExp('^(?:'+nsk+' '+vert+'|'+vert+' '+nsk+')$').test(key);
 const unsure=new RegExp('^'+vert+'$').test(key);
 const klin=new RegExp('^(?:'+vert+' (?:клин|клинский (?:район|уезд)|московская (?:обл|область|губерния))|(?:клин|московская область|клинский район) '+vert+')$').test(key);
 const ref=/^(?:гано )?(?:ф |фонд )?д ?156 (?:оп |опись )?1 (?:д |дело )?3474$/.test(key);
 if(!isCity&&!unsure&&!village&&!klin&&!ref)return;
 if(ref&&kind==='house')return;
 const places=[],sources=[];
 const add=(title,url)=>sources.push({title,url});
 const name='https://archives.nso.ru/sites/archives.nso.ru/wodby_files/files/page_1320/spravka.pdf#page=7', edge='https://novo-sibirsk.ru/upload/press/raion.pdf#page=6',town='https://klincity.ru/p/municipality/territorial-nye-okruga/yuzhnyy-territorial-nyy-okrug',book='https://elib.tomsk.ru/purl/1-1110/';
 const pre=last<1926,split=year<=1926&&last>=1926;
 const cityAt=pre?'Ищите город по названиям «Новониколаевск» и «Ново-Николаевск».':split?'Проверьте оба названия города. Постановление о переименовании Новониколаевска в Новосибирск датировано 12 февраля 1926 года.':'В указателях начните с названия «Новосибирск». До 1926 года город назывался Новониколаевском.';
 const metric=kind!=='house'&&year<=1917;
 const record=(isCity||ref)&&kind==='birth'&&year<=1913&&last>=1913;
 let advice,note,request;
 if(unsure){
   advice='О каком Вертково идёт речь? Встречаются как минимум два. Уточните область по соседнему селу, району или реке.';
   places.push('Вертково, Новосибирск','Вертково, Московская область');
   add('Вертково на Оби · карта 1930 года, стр. 6',edge);
   add('Вертково под Клином · перечень деревень',town);
   note='До уточнения места нельзя выбрать приход. Спросите у родных, упоминались ли Обь или Клин.';
 }else if(klin){
   advice='Вертково есть в перечне деревень городского округа Клин. Сверьте соседние сёла и границы на год события.';
   note='Современный перечень не устанавливает приход. Уточните исторический уезд и волость по документу.';
   request='Ищу Вертково в Подмосковье, ориентир — Клин. Ближайшее село — [впишите].';
   add('Муниципальный перечень · Вертково под Клином',town);
 }else if(village){
   advice=(last<1930?'Вертково тогда было отдельной деревней. ':'Для 1930 года уточните месяц. ')+'В городскую черту Новосибирска деревня вошла по постановлению от 20 октября 1930 года.';
   if(metric){
     advice+=' В справочнике 1914 года Вертково указано в Бугринском приходе Томского уезда. Начните с Николаевской церкви села Бугринского.';
     add('Справочная книга по Томской епархии, 1914 · стр. 108, пункт 6',book);
   }
   add('Карта Заобского района · Вертково, PDF, стр. 6',edge);
   note=metric?'Почтовый адрес через Ново-Николаевск не делает приход городским. Проверьте принадлежность деревни и наличие нужной части книги именно за год события.':'Сверьте название сельсовета или района и дату события. Уточните, где хранится книга за нужный год.';
   request=metric?'По справочнику Томской епархии 1914 года, стр. 108, деревня Вертково относилась к Бугринскому приходу. Прошу уточнить приход на год события.':'Ориентир — Вертково на левом берегу Оби. Прошу уточнить административную принадлежность на дату события.';
 }else{
   if(ref&&!record){
    advice='Из дела 3474 здесь проверен только фрагмент о рождении за март 1913 года. Для выбранного события или года проверьте опись.';
    note='Не переносите шифр фрагмента на другую запись без сверки.';
    request='Уточните, пожалуйста, какие годы и разделы включает ГАНО, ф. Д-156, оп. 1, д. 3474.';
   }else{
    advice=cityAt;
    if(metric)advice+=' В городе несколько приходов. Уточните улицу и вероисповедание.';
    if(record){
      advice+=' Пример за 1913 год — ГАНО, ф. Д-156, оп. 1, д. 3474, л. 74 об.–75. В мужской графе № 62 Александр Покрышкин родился 6 марта, крещён 10 марта по старому стилю.';
      add('ГАНО · Воскресенская церковь, дело 3474','https://archportal.nso.ru/dokumenty-i-fayly/metricheskaya-kniga-o-rozhdenii-brake-i-smerti-po-tomskoy-dukhovnoy-konsistorii-pokrovskoy-tserkvi-g/');
      add('ГАНО · Покровская церковь, тот же шифр и листы','https://archportal.nso.ru/dokumenty-i-fayly/fragment-iz-metricheskoy-knigi-pokrovskoy-tserkvi-novonikolaevska-za-1913-g-s-zapisyu-o-rozhdenii-al/');
      add('Разворот с записью № 62 · публикация ГАНО в ОК','https://ok.ru/group/59738001309753/topic/157943331176505');
      note='У одного шифра два названия церкви. На развороте заголовка прихода нет. В справочнике на стр. 107 А. И. Смычков указан на этом месте с 16 августа 1913 года, позже мартовской записи. Сверьте титул и начало раздела. Пример не подтверждает наличие вашей семьи в этой книге.';
    }else note=metric?'Состав приходов дан на 1914 год. Проверьте приход и сохранность книги на дату события.':'Уточните учреждение и место хранения записей за нужный год. Одного названия города недостаточно.';
    request='Место поиска — Новосибирск, прежнее название Новониколаевск. Улица или приход — [если известны].';
    if(metric)add('Томская епархия · справочник 1914 года, стр. 105–107',book);
    add('Переименование города · справка архива, PDF, стр. 7',name);
   }
 }
 return {advice,note,sources,request,places,record,klin,unsure,village,ref};
}

function test(){
  const birth=(name,year=1913,last=null)=>siberiaGuide(name,year,last,'birth');
  for(const name of ['Новосибирск','г. Ново-Николаевскъ','Новониколаевск','ГАНО, ф. Д-156, оп. 1, д. 3474']){
    const hit=birth(name);
    assert(hit.record && hit.advice.includes('№ 62'));
    assert(hit.note.includes('16 августа 1913'));
    assert(hit.sources.some(s=>s.title.includes('Покровская'))&&hit.sources.some(s=>s.title.includes('Воскресенская')));
  }
  assert(!birth('Новосибирск',1914).record);
  assert(!siberiaGuide('Новосибирск',1913,null,'marriage').record);
  assert(!birth('Новосибирск',1903));
  assert(birth('Новосибирск',1925).advice.includes('Ново-Николаевск'));
  assert(birth('Новосибирск',1925,1927).advice.includes('12 февраля 1926'));
  assert(birth('Новосибирск',1927).advice.includes('начните'));
  const v=birth('Вертково',1914);
  assert(v.unsure && v.places.length===2);
  assert(birth(v.places[0],1914).advice.includes('Бугринском'));
  assert(!birth(v.places[1],1914).advice.includes('Бугринском'));
  assert(birth('Вертково, Клин').klin);
  assert(birth('Новосибирск, д. Вертково',1930).advice.includes('уточните месяц'));
  assert(!birth('Вертково, Новосибирск',1931));
  assert(!birth('Новониколаевская')&&!birth('Вертково, другой район'));
  assert(!birth('ГАНО Д-156 1 3475'));
  console.log('Проверены старое и новое названия, даты, шифр, тёзки и границы района.');
}
module.exports={siberiaGuide};
if(require.main===module){
  const [place,period,kind='birth']=process.argv.slice(2);
  if(place==='--test')test();
  else{
    const hit=place&&period&&/^[0-9]{4}(-[0-9]{4})?$/.test(period)&&['birth','marriage','death','house'].includes(kind)?
      siberiaGuide(place,Number(period.slice(0,4)),period.length===4?null:Number(period.slice(-4)),kind):null;
    if(!hit){
      console.error('Уточните место, период в пределах 1904–1930 и событие. Пример: node novosibirsk.cjs "Вертково, Новосибирск" 1914 birth');
      process.exitCode=1;
    }else{
      const names={birth:'Рождение',marriage:'Брак',death:'Смерть',house:'Хозяйство'};
      console.log(['# '+names[kind]+' · '+period,'    '+place,hit.advice,...hit.places.map(s=>'– '+s),hit.note,
        '## Что проверить с ИИ','Раздели место события, почтовый адрес и место приписки семьи. Дай ссылку и год для каждого вывода. Не додумывай приход и номер дела. При расхождении назови недостающий документ.',
        ...hit.sources.map(s=>'- ['+s.title+']('+s.url+')'),
        '[Поиск с черновиком запроса в архив](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#route)'].join('\n\n'));
    }
  }
}
