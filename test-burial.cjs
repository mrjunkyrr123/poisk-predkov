'use strict';
const assert=require('node:assert/strict');
const {compare,md,demo:[a,b]}=require('./burial.js');
const {find}=require('./burial.js');
const {missing:[report,park,cemetery]}=require('./burial.js');
const p=compare(report,park),c=compare(report,cemetery);
assert(p.example&&p.variant===1&&!p.matched&&p.title.includes('пропажа'));
assert(c.example&&c.variant===2&&!c.matched&&c.title.includes('расходятся'));
assert.equal(find(report).name,'Винокуров Вячеслав Петрович');
for(const id of ['52609151','89408321','89450460','1372755561'])assert(md(c).includes(id));
const altered=compare(report.replace('Винокуров','Винокурова'),park);
assert(!altered.example&&!md(altered).includes('89408321'));
assert(!compare(a+'\nПричина выбытия: пропал без вести',b).matched);
assert.throws(()=>compare(report.replace('пропал без вести','убит'),park));
assert.throws(()=>compare(report,report));
const search=new URL(find(a).url);
assert.equal(search.origin,'https://pamyat-naroda.ru');
assert.deepEqual([...search.searchParams.values()],['y','Трошин','Иван','Григорьевич','all']);
assert.equal(find(b),null);
assert.equal(find(a.replace('Иван Григорьевич','И. Г.')),null);
assert.throws(()=>compare(a.replace('Донесение о безвозвратных потерях','Печатная Книга Памяти'),b));
const changed=compare(a,b+'\nГод рождения: 1917');
assert(!changed.matched&&changed.title.includes('Годы рождения'));
const result=compare(a,b);
assert(result.example&&result.matched);
for(const value of ['Корнево','Дидерсдорф','4548442','260423522','1365','стр. 3','ф. 58','Задание для ИИ'])
  assert(md(result).includes(value));
const x='Трошин Иван Григорьевич Донесение о безвозвратных потерях Дата рождения: __.__.1919 Место рождения: Пензенская обл. Воинское звание: ст. сержант Последнее место службы: 120 тбр Воинская часть: 120 тбр Дата выбытия: 19.03.1945 Причина выбытия: убит Первичное место захоронения: Восточная Пруссия, Хайлигенбайльский р-н, фольв. Дидерсдорф Место призыва: Бессоновский РВК';
const y='Трошин Иван Григорьевич Поименный список захоронения Воинское звание: ст. сержант Дата выбытия: 19.03.1945 Страна захоронения: Россия Регион захоронения: Калининградская обл. Место захоронения: Багратионовский р-н, п. Корнево, в/ч 35795 Страница захоронения → Могила: Братская могила Откуда перезахоронен: п. Дидерсдорф';
assert(compare(x,y).matched);
assert(!md(compare(x,y)).includes('Бессоновский'));
assert(!compare(x,y).example);
assert(!md(compare(x,y)).includes('4548442'));
const short='Трошин И. Г.\nДата выбытия: __.__.1945\nМесто захоронения: Корнево-1';
assert(!compare(a,short).matched);
for(const [before,after] of [
  ['Трошин','Трошкин'],['Иван Григорьевич','И. Г.'],['Иван','Семён'],['19.03.1945','20.03.1945'],
  ['19.03.1945','__.__.1945'],['Дата выбытия','Дата смерти'],['ст. сержант','рядовой'],
  ['п. Дидерсдорф','п. Дидерсдорф-1'],['п. Дидерсдорф','Старый Дидерсдорф'],['Откуда перезахоронен: п. Дидерсдорф',''],
  ['п. Дидерсдорф','неизвестно']
])assert.equal(compare(a,b.replace(before,after)).matched,false,after);
for(const bad of ['31.02.1945','00.03.1945','19.13.1945','__.__.1945']){
 const change=s=>s.replace('19.03.1945',bad);
 assert(!compare(change(a),change(b)).matched);
}
for(const pair of [[b,a],[a,a],[b,b],[a,b+'\n'+b],[a,''],['A'.repeat(12001),b],
 [a.replace('Первичное место захоронения','Место гибели'),b],[a,b+'\nДата выбытия: 02.03.1945'],
 [a.replace('Дидерсдорф','<img src=x>'),b]])assert.throws(()=>compare(...pair));
console.log('PASS two source cards, incomplete names, changed place, date, rank, duplicates and privacy');

const born='Дата рождения/Возраст __.__.1913';
const who='Фамилия Винокуров\nИмя Вячеслав\nОтчество Петрович\n'+born+'\nВоинское звание подполковник';
const rep=who+'\nПричина выбытия пропал без вести\nДата выбытия 30.11.1942\nМесто выбытия Смоленская обл., Сычевский р-н, д. Никишкино\nНазвание источника донесения ЦАМО\nНомер фонда источника информации 58\nНомер описи источника информации 818883\nНомер дела источника информации 2018';
const inPark=who+'\nДата смерти 30.11.1942\nСтрана захоронения Россия\nРегион захоронения Смоленская обл.\nМесто захоронения Сычевский р-н, г. Сычевка, городской парк, центр, братская могила 21-1';
const inCemetery=inPark.replace('1942','1943').replace('городской парк, центр','городское кладбище').replace('21-1','21-2');
const tro='Фамилия Трошин\nИмя Иван\nОтчество Григорьевич\nВоинское звание ст. сержант\n';
const west=tro+'Дата рождения/Возраст __.__.1919\nДата и место призыва Бессоновский РВК, Пензенская обл., Бессоновский р-н\nПоследнее место службы 120 тбр\nПричина выбытия убит\nДата выбытия 19.03.1945\nПервичное место захоронения Восточная Пруссия, Кенигсбергский окр., Хайлигенбайльский р-н, фольв. Дидерсдорф\nНазвание источника донесения ЦАМО';
const east=tro+'Дата смерти 19.03.1945\nСтрана захоронения Россия\nРегион захоронения Калининградская обл.\nМесто захоронения Багратионовский р-н, п. Корнево, в/ч 35795\nОткуда перезахоронен п. Дидерсдорф\nМогила Братская могила';
const source=id=>'https://obd-memorial.ru/html/info.htm?id='+id;
for(const format of [s=>s,s=>s.replaceAll('\n','\r\n'),s=>s.replaceAll('\n',' ')]){
 const x=compare(format(rep),format(inPark)),y=compare(format(rep),format(inCemetery));
 assert(!x.matched&&x.title.includes('пропажа')&&!x.example);
 assert(!y.matched&&y.title.includes('расходятся')&&!y.example);
 assert(md(x).includes('1913 / 1913')&&md(y).includes('30.11.1942 / 30.11.1943'));
 assert.equal(find(format(rep)).name,'Винокуров Вячеслав Петрович');
 assert(!md(x).includes('ЦАМО')&&!md(x).includes('источника донесения'));
}
const ok=compare(west,east);
assert(ok.matched&&!ok.example&&ok.obdFields);
assert(md(ok).includes('Дата выбытия / дата смерти'));
assert(!compare(west.replace('убит','попал в плен'),east).matched);
assert(!compare(west,east.replace('Отчество Григорьевич','')).matched);
assert(!compare(west,east.replace('Иван','Семён')).matched);
assert(!compare(west,east.replace('19.03.1945','__.03.1945')).matched);
assert(!compare(west,east.replace('19.03.1945','31.02.1945')).matched);
assert(!compare(west,east.replace('19.03.1945','20.03.1945')).matched);
assert.throws(()=>compare(rep,inPark+'\nДата выбытия 30.11.1942'));
assert.throws(()=>compare(rep,inPark+'\nФамилия Винокуров'));
assert.throws(()=>compare(rep,inPark+'\nФИО Винокуров Вячеслав Петрович'));
assert.throws(()=>compare(source(52609151),source(77777777)));
assert.throws(()=>compare(source(52609151),source(89408321)+'&extra=1'));
assert.throws(()=>compare(source(52609151),source(89408321).replace('obd-memorial.ru','obd-memorial.ru.example')));
assert.equal(compare(source(52609151),'ID 89450460').variant,2);
assert.equal(compare('ID 52609151',source(89408321)).variant,1);
assert(compare(source(4548442),source(260423522)).matched);
assert(md(p).includes('608')&&md(p).includes(source(89408321)));
assert(md(ok).includes('Дидерсдорф')&&!md(ok).includes('PRIVATE'));
console.log('PASS OBD excerpts, birth years, distinct labels, links, incomplete entries and swapped dates');
