'use strict';
const assert=require('node:assert/strict');
const {parse,compare,report,example,source,prompt}=require('./correction.cjs');
const [a,b]=example,rows=compare(a,b);
assert.equal(rows.length,6);
assert.equal(rows[3].state,'Различие и сомнение');
assert.equal(rows[4].state,'Различие и сомнение');
assert.equal(rows[5].state,'Есть сомнение');
assert.equal(compare(a,a)[3].state,'Есть сомнение');
assert.equal(compare(a,b.replace('Ж88','88 ж'))[0].state,'Совпало');
assert.equal(compare(a,b.replace(/Вписано:.*/,'Вписано: —'))[3].state,'Одно чтение');
assert.equal(compare(a.replace('Зачёркнуто','Зачеркнуто'),b)[1].state,'Совпало');
for(const change of [b.replace('Ж88','Ж89'),b.replace('Ж88','М88'),b.replace('№ 88','№ 89'),b.replace('№ 88','№ М88'),b.replace('Родители','Восприемники'),b+'\nВписано: а',b+'\nлишнее','',b.replace('Ж88','?')]){
 assert.throws(()=>compare(a,change));
}
assert.throws(()=>parse('Х'.repeat(12001),'А'));
assert(!/Васил|Анн|1344130/.test(prompt));
const md=report(a,b,source,'Сверить\n# Заголовок');
for(const text of [a,b,source,'Сверить\n# Заголовок'])assert(md.includes('    '+text.split('\n').join('\n    ')));
assert(md.includes('from=readzip&via=margin#sverka'));
console.log('PASS correction, conflicts, cross-record references, uncertain text, two intact transcripts and notes');
