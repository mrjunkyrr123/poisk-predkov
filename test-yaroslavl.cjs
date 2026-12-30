// Run with node test-yaroslavl.cjs. All example records are synthetic.
const assert=require('node:assert/strict');
const y=require('./yaroslavl.js');
const ids=s=>y.sections(s).map(a=>a.url.match(/-(\d+)\.htm$/)[1]);
assert.deepEqual(ids('Елисеев'),['0294','906']);
assert.deepEqual(ids('елисеевъ'),ids('ЁЛИСЕЕВ'));
assert.deepEqual(ids('Иванов'),['182','315','316','183','317','318','909']);
for(const [n,id] of Object.entries({Кочуев:'366',Морев:'445',Прохоров:'529',Асавин:'768',Прорвин:'528',Дронкин:'0862'}))assert.equal(ids(n)[0],id);
assert.deepEqual(ids(''),[]);
assert.deepEqual(ids('<>'),[]);
assert(!ids('Мимаков').includes('410'));
assert(y.notes(y.sections('Елисеев')).includes('-0294.htm'));
const sample=[
 'СЕМЁНОВ КАРП АЛЕКСЕЕВИЧ. Дата рождения - 1910. Дата - 1941. Лист 25',
 'СЕМЕНОВ КАРП АЛЕКСЕЕВИЧ. Дата рождения - 1911. Дата - 1942. Лист 32',
 'СЕМЕНОВ КАРП НИКИТИЧ. Место рождения - Пример. Лист 34',
 'СЕМЕНОВА ВЕРА. Дата рождения - 1910. Лист 36'
];
const lines=sample.join('\n');
assert.deepEqual(y.matches(lines,['Семенов','К.','','Алекс.','1911']),sample.slice(0,2));
assert.deepEqual(y.matches(lines,['Семёнов']),sample.slice(0,3));
assert.deepEqual(y.matches(lines,['Семенов','Карп','','Никитич']),[sample[2]]);
assert.deepEqual(y.matches(lines,['Семенов','Кар']),[]);
assert.deepEqual(y.matches(lines,['Семенов','Карп','','Иванович']),[]);
assert.deepEqual(y.matches(lines,['']),[]);
assert.deepEqual(y.matches('СЕМЕНОВ КАРП НИКИТИЧ. Без данных',['Семенов']),[]);
console.log('PASS Yaroslavl');
