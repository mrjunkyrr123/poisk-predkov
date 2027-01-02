'use strict';
// node test-witness.cjs — без браузера, пакетов и сети.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const raw=fs.readFileSync(path.join(__dirname,'witness.html'),'utf8');
const src=raw.split('<script>')[1].split('let md=')[0];
const {compare,sample}=vm.runInNewContext(src+'\n;({compare,sample})');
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
console.log('PASS. Две записи, старое письмо, тёзки, пропуски и границы слов.');
