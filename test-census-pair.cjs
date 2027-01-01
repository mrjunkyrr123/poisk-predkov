'use strict';
const assert=require('node:assert/strict');
const api=require('./census-pair.js'),[a,b]=api.example;
assert.equal(api.compare([a,b]).verdict,'Две записи о главах хозяйств');
assert.equal(api.compare([a,b]).facts.length,5);
assert(api.compare([a,b]).facts[2].startsWith('Шифры в карточках совпадают'));
assert(api.compare([a,a]).duplicate);
assert(!api.compare([a,b]).duplicate);
assert.equal(api.compare([a,b.replace('Соловьиха','Соловьёво')]).verdict,'Сначала проверьте место');
assert.equal(api.compare([a,b.replace('глава','сын')]).verdict,'Разные номера семей');
assert.equal(api.compare([a,b.replace('\n10\n','\n8\n')]).verdict,'Совпал номер семьи');
const own=[a.replace('Черкашин','Приватный'),b.replace('Алексеевская','Частная')];
for(const value of [false,true]){
 const md=api.markdown(api.compare(own),value);
 assert(!/Приватный|Частная|Егор|Даниил|Черкашин|Томск|Соловьиха|ГАТО|239|https/.test(md));
 assert(md.includes('Задание для ИИ'));
}
for(const x of [a.replaceAll('\n',' '),a.replaceAll('\n','\r\n'),a.replaceAll('\n','\t'),a.replace('ФИО','ФИО:').replace('Архивный код','Архивный код:')]){
 assert.deepEqual(api.parse(x),api.parse(a));
}
for(const x of ['',a.repeat(100),a+'\n'+b,a+'\nПолная запись переписи\n'+b,a.replace('1916','1917'),a.replace('Томская',''),a.replace('Номер семьи','Номер двора'),a.replace('Егор','<img>'),a.replace('Соловьиха','<div>'),a.slice(0,a.indexOf('Архивный код'))]){
 assert.throws(()=>api.compare([a,x]));
}
assert.throws(()=>api.compare([a]));
assert.throws(()=>api.compare([a,b,a]));
for(const link of api.sources)assert(api.markdown(api.compare([a,b]),true).includes(link));
console.log('PASS two heads, same number, duplicate, different places, invalid fields, whitespace, private Markdown and example links');
