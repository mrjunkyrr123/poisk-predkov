'use strict';
const assert=require('node:assert/strict');
const {parse,compare,markdown,queries,link}=require('./awards.js');
const examples=[
  "Никулин Алексей Никитич 1923г.р.\nЗвание: мл. сержант\nМесто призыва: Дубьязский РВК, Татарская АССР, Дубьязский р-н\nМесто службы: 133 ап 32 сд\nДата подвига: 03.02.1944-07.02.1944\n№ записи: 21754056",
  "Никулин Алексей Никитович 1923г.р.\nЗвание: сержант\nв РККА с 03.1942 года Место призыва: Дубьязский РВК, Татарская АССР, Дубьязский р-н\nМесто службы: 133 ап 32 сд 43 А 1 ПрибФ\nДата подвига: 08.10.1944\n№ записи: 36246358",
  "Никулин Алексей Никитич 1923г.р.\nЗвание: гв. лейтенант\nв РККА с 11.1941 года Место призыва: Ширинский РВК, Красноярский край, Хакасская АО, Ширинский р-н\nМесто службы: 21 гв. сп 5 гв. сд\nДата подвига: 24.01.1945\n№ записи: 25969067"
];
const [a,b,c]=examples.map(parse);
assert.equal(link(a.id),'https://podvignaroda.ru/?#id=21754056&tab=navDetailManAward');
assert.deepEqual(a.values.slice(4,7),['Дубьязский РВК','133 ап','32 сд']);
assert.deepEqual(b.values.slice(4,7),a.values.slice(4,7));
assert.deepEqual(c.values.slice(4,7),['Ширинский РВК','21 гв. сп','5 гв. сд']);
for(const [x,y] of [[a,b],[b,a]]){
 const z=compare(x,y);
 assert.equal(z.rows[2].status,'различается');
 assert(z.warnings.some(s=>s.includes('Совпали военкомат')));
 assert(markdown(x,y).includes('21754056&tab=navDetailManAward'));
}
for(const [x,y] of [[a,c],[b,c],[c,b],[c,a]]){
 const z=compare(x,y);
 assert(z.warnings.some(s=>s.includes('Военкоматы различаются')));
 assert(!z.warnings.some(s=>s.includes('Совпали военкомат')));
}
for(const raw of [examples[0]+'\n'+examples[1], examples[0]+'\nНомер записи: 55555',examples[0]+'\nПеречень наград',examples[1]+'\n№ наградного документа: 84','Фамилия 1923',examples[0]+'\nМесто службы: 10 ап'])assert.throws(()=>parse(raw));
assert.throws(()=>compare(a,a));
const otherRegion=compare(a,parse(examples[1].replace('Татарская АССР','Другой регион')));
assert(!otherRegion.warnings.some(s=>s.includes('Совпали военкомат')));
assert(otherRegion.warnings.some(s=>s.includes('Проверьте регион')));
const empty=parse('Тестов Пётр Иванович 02.03.1920 г. р.\nМесто службы: 28 ап 133 ап 7 бригада');
assert.equal(empty.values[4]+empty.values[5]+empty.values[6],'');
assert.equal(compare(a,empty).rows[4].status,'нет пары');
assert(!markdown(a,parse(examples[1].replace('133 ап','<a>|[link](file)'))).includes('[link](file)'));
assert.deepEqual(queries(' Никулин  Алексей Никитич 1923 '),['Никулин Алексей Никитич 1923','Никулин Алексей 1923','Никулин Алексей Никитич']);
assert.deepEqual(queries('Орлов-Второй'),['Орлов-Второй']);
assert.deepEqual(queries('Иванов Пётр 1919'),['Иванов Пётр 1919','Иванов Пётр']);
for(const bad of ['','Никулин А.','1923','Имя 1','А Б В Г','Иванов 1944 1923','https://example.org'])assert.throws(()=>queries(bad));
console.log('PASS 3 cards, 6 directed pairs, missing data, mixed records, Markdown and queries');
const [j,k]=[
  "Никулин Алексей Никитич 1923г.р.\nГод рождения: __.__.1923\nМесто рождения: Татарская АССР, Дубьязский р-н, д. М. Алаты\n№ наградного документа: 84\nДата наградного документа: 06.04.1985\nНомер записи: 1512989604",
  "Никулин Алексей Никитович 1923г.р.\nГод рождения: __.__.1923\nМесто рождения: Волгоградская обл., Карабалинский р-н, с. Сосоколье\n№ наградного документа: 76\nДата наградного документа: 06.04.1985\nНомер записи: 1512989614"
].map(parse);
assert.throws(()=>compare(j,b));
assert.throws(()=>compare(k,k));
{
 const md=markdown(j,k);
 assert(md.includes('1512989604&tab=navDetailManUbil')&&md.includes('1512989614&tab=navDetailManUbil'));
 assert(md.includes('Волгоградская')&&!md.includes('Место службы')&&!md.includes('navDetailManAward'));
 const rows=compare(j,k).rows;
 assert.equal(rows[4].status,'различается');
 assert.equal(rows[5].status,'различается');
 assert.equal(rows[6].status,'совпадает');
}
console.log('PASS 1985 entries, separate birthplaces, correct links, mixed type rejection');
// Four public award entries with a shared line for enlistment and unit.
const pilots=[
  "Аверьянов Константин Антонович 1922г.р.\nЗвание: гв. лейтенант\nв РККА с 1940 года Место службы: 7 гв. шап\nДата подвига: 06.11.1943,12.12.1943,09.05.1944,26.06.1944\n№ записи: 150000208",
  "Аверьянов Константин Антонович 1922г.р.\nЗвание: гв. ст. лейтенант\nв РККА с 1940 года Место службы: 7 гв. шап 230 шад\nДата подвига: 04.09.1944,12.09.1944\n№ записи: 34998614",
  "Аверьянов Константин Антонович 1922г.р.\nЗвание: гв. лейтенант\nв РККА с 1940 года Место службы: 7 гв. шап 4 ВА\nДата подвига: 11.01.1944,12.04.1944,08.05.1944,09.05.1944\n№ записи: 30985076",
  "Аверьянов Константин Антонович 1922г.р.\nЗвание: гв. мл. лейтенант\nв РККА с 1940 года Место службы: 7 гв. шап 230 шад\nДата подвига: 23.07.1943,08.08.1943-09.08.1943,22.07.1943\n№ записи: 17125468"
];
const batch=[examples[0],examples[2],...pilots];
console.log(batch.filter(x=>{try{return !!parse(x)}catch{return false}}).length+'/6 accepted');
const air=pilots.map(parse);
assert(air.every(x=>x.values[5]==='7 гв. шап'&&!x.values[4]&&x.since==='1940'));
assert.equal(air[1].values[6],'230 шад');
const {request}=require('./awards.js');
assert(request(air[0]).includes('1940')&&!request(air[0]).includes('34998614'));
assert(!request(air[0]).includes('Кадр'));
assert(request(a).includes('Дубьязский РВК')&&!request(a).includes('Ширинский'));
assert(request(c).includes('Ширинский РВК')&&request(c).includes('11.1941')&&!request(c).includes('Дубьязский'));
assert.throws(()=>request(j));
assert.throws(()=>parse(pilots[0]+' Место службы: 15 сп'));
assert.throws(()=>parse(pilots[0].replace('шап','шап Место службы: 15 сп')));
assert.throws(()=>request(parse(pilots[0].replace('7 гв. шап','<script>'))));
const kadr=parse(pilots[0].replace('Место службы:', 'Место рождения: Дмитров Место призыва: Кадр. Место службы:'));
assert.equal(kadr.station,'Кадр.');
assert(!request(kadr).includes('Дмитров')&&request(kadr).includes('Кадр.'));
assert.equal(kadr.values[4],'');
assert.equal(parse(examples[1].replace('\nМесто службы',' Место службы')).station,b.station);
console.log('PASS service year, unit, separate enquiries and ambiguous evidence');
// Two independent entries with a day and a month respectively.
const ground=[
  "Абросимов Михаил Павлович 1921г.р.\nЗвание: гв. мл. сержант\nв РККА с 27.03.1939 года Место призыва: Красногвардейский РВК, Ленинградская обл., Красногвардейский р-н\n\nМесто службы: 95 гв. сп 31 гв. сд 11 гв. А\n\nДата подвига: 03.02.1944\n\n№ записи: 20316228",
  "Малыченко Вячеслав Васильевич 1922г.р.\nЗвание: мл. сержант\nв РККА с 09.1940 года Место призыва: Дзержинский РВК, Сталинградская обл., г. Сталинград, Дзержинский р-н\n\nМесто службы: 1781 зенап 60 зенад ОсМоскА ПВО СевФ ПВО\n\n№ записи: 35982762"
];
const [rifle,flak]=ground.map(parse);
assert.deepEqual([rifle.id,rifle.since,...rifle.values.slice(4,7)],['20316228','27.03.1939','Красногвардейский РВК','95 гв. сп','31 гв. сд']);
assert.deepEqual([flak.id,flak.since,...flak.values.slice(4,7)],['35982762','09.1940','Дзержинский РВК','1781 зенап','60 зенад']);
assert(request(flak).includes('09.1940')&&!request(flak).includes('01.09.1940'));
assert.equal(parse(ground[1].replace('1781 зенап','32 зенап 1781 зенап')).values[5],'');
assert.equal(parse(ground[1].replace('60 зенад','60 зенад 11 зенад')).values[6],'');
assert.equal(parse(ground[1].replace('1781 зенап','1781 зенапп')).values[5],'');
console.log('PASS 2 additional entries, date precision and ambiguous units');
