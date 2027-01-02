'use strict';
// node test-witness.cjs — без браузера, пакетов и сети.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const raw=fs.readFileSync(path.join(__dirname,'witness.html'),'utf8');
const src=raw.split('<script>')[1].split('let md=')[0];
const {compare,sample,baptismSample}=vm.runInNewContext(src+'\n;({compare,sample,baptismSample})');
const call=(name,line)=>compare(name,line);
const check=(n,l,pattern)=>assert.match(call(n,l).note,pattern);
const good='Василий Антонов Артемьев';
const first=sample.rows[0],second=sample.rows[1];
check(first[1],first[2],/место «д Софии».*Василий Антонов Артемьев/);
assert.equal(call(first[1],first[2]).review,true);
assert.equal(call(second[1],second[2]).review,false);
check('Софий Васильев Артемьев','По женихѣ: крнъ д. Софiи Василiй Антоновъ Артемьевъ и Кириллъ Трафимовъ Щаповъ',/могло попасть место/);
check(good,'По женихѣ: крнъ д. Софiи Василiй Антоновъ Артемьевъ и Кириллъ Трафимовъ Щаповъ',/Три слова совпали/);
check('Федор Ильин Соловьев','Ѳедоръ Ильинъ Соловьёвъ',/Три слова совпали/);
check(good,'Василий Антонов Артемьев и Иван Петров Артемьев',/повторяется/);
check(good,'Василий Антонов\nАртемьев',/разрыв/);
check(good,'Василий Антонов № 2 Артемьев',/разрыв/);
check(good,'Артемьев и сын',/не хватает/);
check(good,'д. Софии\n'+good,/разрыв/);
check('В. А. Артемьев',good,/трёх слов/);
check('Василий Антонов Артемьев?',good,/трёх слов/);
check(good,'Иван Петров Артемьев',/другое чтение/);
check(good,'Василий Антонов Артемьевский',/совпадения фамилии нет/);
check(good,'д. Василий Антонов Артемьев',/обозначение места/);
check('Иван Иванов Петров-Сидоров','Иван Иванов Петров-Сидоров',/Три слова совпали/);
for(const [a,b] of [['Софий','Софии'],['Сергей','Сергей'],['Михаил','Михаил']]){
 check(a+' Иванов Петров','из деревни '+b+' Иван Васильев Петров',/могло попасть место/);
}
for(const line of [good+'?',good+' (?)',good+' [?]','? '+good]){
 check(good,line,/знак вопроса/);
}
const split='крне Села Ст. Турдакъ ировъ Бѣляковъ';
for(const [name,line,place] of [
 ['Петр Змеаров Беляков',split,'село Ст. Турдак'],
 ['Петр Змеаров Беляков',split,''],
 ['Косьма Димитриев Легалов','С. Бѣлаго Ключа ьинъ Легаловъ',''],
 ['Иван Сергеев Орлов','села Новаго Поля геевъ Орловъ','село Новаго Поля'],
 ['Турдак Иров Беляков',split,'село Ст. Турдак']]){
 const result=compare(name,line,place);
 assert(result.review);assert.match(result.note,/разорвана/);assert.doesNotMatch(result.note,/Проверьте фрагмент/);
}
const reverse='того же Села Іаковъ Григорьевъ Дагадинъ';
for(const [name,line,place]of [
 ['Григорьев Дагадин',reverse,'село Иаково'],
 ['Иаков Григорьев Дагадин',reverse,'Иаково'],
 ['Иаков Ильин Субцов',reverse+' и Іаковъ Ильинъ Рубцовъ','с. Иаково'],
 ['Петров Сидоров','того же села Иванов Петров Сидоров','село Иваново']]){
 const result=compare(name,line,place);
 assert(result.review);assert.match(result.note,/Название «.*» похоже/);
}
for(const [name,line,place] of [
 ['Алексей Захаров Гришин','Села Ст. Турдакъ Алексѣй Захаровъ Гришинъ','село Ст. Турдак'],
 ['Иаков Петров Лисов','села Иаково Иаков Петров Лисов','село Иаково'],
 ['Иаков Петров Лисов','того же села Иаков Петров Лисов','село Белый Ключ'],
 ['Иаков Петров Лисов','того же села Іаковъ Петровъ Лисовъ',''],
 ['Иаков Петров Лисов','Иаков Петров Лисов','']]){
 assert.equal(compare(name,line,place).review,false,line);
}
const entries=Array.from(baptismSample.rows,([,n,l,p,f])=>compare(n,l,p,f));
assert.deepEqual(entries.map(e=>e.review),[true,false,true]);
assert.match(entries[0].note,/Карлова Тиль/);
assert.match(entries[2].note,/двух текстах/);
for(const firstRead of ['Артемьевъ','Артемьев','Артемьёв',''])assert.equal(compare(good,good,'',firstRead).review,false);
for(const firstRead of ['Артемьев?','Артемьев / Артемов','Артемов','[неразб.]','Артем…'])assert(compare(good,good,'',firstRead).review);
for(const line of ['Ольга Карлова Тиль?','Ольга Карлова\nТиль','Ольга Карлова Тиль и Карлова Иванова','Ольга Карлова Тиль, неясно','Карлова Тиль','Ольга Карлова [?] Тиль']){
 const x=compare('Ольга Карлова Парфенова',line,'','Тиль');
 assert(x.review&&!x.note.includes('Сверьте «'),x.note);
}
console.log('PASS. Две записи, старое письмо, тёзки, пропуски и границы слов.');
