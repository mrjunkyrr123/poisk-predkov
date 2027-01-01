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
