'use strict';
// Deliberately change one first name at a time in the released public index.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const L=require('./sources.js'),rows=require('./book.js');
const key=s=>s.toLowerCase().replaceAll('ё','е');
const pairs=L.namePairs;
assert.equal(pairs.length,16);
assert.equal(new Set(pairs.flat().map(key)).size,32);
function fixture(name,iso){
 const [y,m,d]=iso.split('-');
 const month='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[+m-1];
 return ['0 HEAD','1 CHAR UTF-8','0 @I@ INDI','1 NAME '+name,'1 BIRT',
   '2 DATE @#DJULIAN@ '+Number(d)+' '+month+' '+y,'2 PLAC Верхние Серги','0 TRLR'].join('\n');
}
const hits=s=>L.outline(s).plans.flatMap(r=>r.book||[]);
const groups=[],totals=[0,0,0,0,0];
for(const [a,b] of pairs){
 const tally=[0,0,0,0,0];
 const names=[key(a),key(b)];
 for(const [id,child,,,,day] of rows){
   if(!names.includes(key(child)))continue;
   const name=names.indexOf(key(child))?a:b;
   const simple=rows.filter(x=>key(x[1])===key(name)&&x[5]===day);
   const expanded=rows.filter(x=>names.includes(key(x[1]))&&x[5]===day);
   const list=hits(fixture(name,day));
   assert.deepEqual(list.map(r=>r.id).sort(),expanded.map(r=>r[0]).sort());
   assert.deepEqual(list.filter(r=>!r.variant).map(r=>r.id).sort(),simple.map(r=>r[0]).sort());
   assert(list.some(x=>x.id===id&&x.variant));
   assert(!simple.some(x=>x[0]===id));
   tally[0]++;tally[1]+=Number(simple.length>0);
   tally[2]+=Number(list.length===1);tally[3]+=Number(list.length>1);
   tally[4]+=list.length-1;
 }
 totals.forEach((v,i)=>totals[i]+=tally[i]);
 groups.push('| '+[a+' / '+b,...tally].join(' | ')+' |');
}
const [attempts,other,alone,many,extras]=totals;
assert.equal(attempts,alone+many);
const report=[
 '# Как найти Сергея под именем Сергий','',
 'Верхние Серги · Введенская церковь · книга 1916 года · ГАСО, ф. 6, оп. 11, д. 403','',
 '[Сравнить троих детей на сайте](https://moya-rodoslovnaya.ru/assets/pereezd.html?from=github#sergey) · [Исходный указатель](archive-clues/references/sergi.tsv)','',
 'В '+attempts+' из 354 строк имя ребёнка входит в словарь из 16 пар. Для каждой из этих строк мы поменяли только имя на второй вариант, сохранив место, вид события и день рождения по старому стилю. Родителей для этой проверки не указывали.','',
 'По буквальному написанию исходная строка не возвращалась ни разу. Поиск с вариантами вернул исходную строку в каждом запросе. В '+many+' случаях остались и другие записи.','',
 'Это проверка на искусственных запросах к тому же указателю. Она показывает, где терялись варианты, и не измеряет точность чтения рукописи, долю найденных предков или качество поиска в других приходах.','',
 '| Имена | Запросы | При точном поиске только чужие строки | Одна исходная с вариантами | Исходная и другие | Дополнительные строки |',
 '|---|---:|---:|---:|---:|---:|',...groups,'| Всего | '+totals.join(' | ')+' |','',
 'Последняя графа суммирует дополнительные варианты по запросам. Несколько запросов могут вести к одним и тем же листам. Ноль в графе запросов означает, что таких имён детей в указателе не было. Родители в расчёт не входят.','',
 '## Как перепроверить','',
 'В корне репозитория запустите `node test-names.cjs`. Скрипт воспроизводит расчёт и сравнивает его с этим файлом. Отдельная проверка `node test-book.cjs` перебирает все 354 строки в двух календарных стилях для рождения и крещения.','',
 'Для Сергея с датой рождения 18 октября 1916 года по новому стилю проверьте 5 октября по старому. В трёх строках стоит Сергий. У всех дата крещения 6 октября по старому стилю.','',
 '- [М124](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m124) и [М125](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m125) — [две нижние мужские записи, л. 58 об. — 59](https://metriki.gaso-ural.ru/show/images/1344112/).',
 '- [М126](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m126) — [верхняя запись на следующем развороте, л. 59 об. — 60](https://metriki.gaso-ural.ru/show/images/1343912/).','',
 'В задаче отца зовут Николай Сидоров, мать Мария. Сначала стоит сверить М125 с другим документом этой семьи. Фамилии отцов в М124 и М126 пока не заполнены в указателе.',''
].join('\n');
if(process.argv.includes('--print'))process.stdout.write(report);
else{
 assert.equal(fs.readFileSync(path.join(__dirname,'name-audit.md'),'utf8').replaceAll('\r\n','\n'),report);
 console.log('PASS',attempts,'changed names,',alone,'single,',many,'ambiguous,',extras,'additional rows,',other,'exact-only queries with unrelated rows');
}
