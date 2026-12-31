'use strict';
const fs=require('node:fs'),path=require('node:path');
const pages=require('./pages.json');
const {parse,compare,names,fields,surnameList,surnameReport,surnameMarkdown,scanSummary,scanStats,scanMarkdown}=require('./score.cjs');
const reference='ГАСО, ф. 6, оп. 11, д. 403. Введенская церковь Верхнесергинского завода, 1916 год.';
const note='Сравнение по положению строк. Совпадение не доказывает правильность чтения или родство. День рождения Ж13 спорный, возможны 14 и 16 января.';
const help=[
 'node run.cjs                       Два готовых чтения, 29 записей',
 'node run.cjs --surnames            Написания фамилий из трёх версий',
 'node run.cjs --surname Бычков      Совпадения и расхождения в одной строке',
 'node run.cjs --scan-names          11 фамилий в опыте на 70 разворотах',
 'node run.cjs --scans Округин       Где поиск выделил фамилию',
 'node run.cjs --scan-stats          Сколько рамок попало на строку отца',
 'node run.cjs --prompt              Задание без подсказок',
 'node run.cjs --sources             Ссылки на шесть сканов',
 'node run.cjs --leaf 4 january.txt  Проверка одного листа по указателю',
 'node run.cjs --all answers         Шесть файлов 4.txt, 13.txt, 34.txt, 41.txt, 56.txt, 73.txt',
 'Вместо файла одного листа можно указать - для ввода из потока.',
 'Добавьте --json к проверке для машинного отчёта. По умолчанию выводится Markdown.'
].join('\n');

function check(file,page){
 let text;
 try{
  if(file!=='-'){
   const stat=fs.statSync(file);
   if(!stat.isFile()||stat.size>65536)throw Error();
  }
  text=fs.readFileSync(file==='-'?0:file,'utf8');
 }catch{throw Error('Проверьте файл для листа '+page.leaf+' об. Ожидается UTF-8, до 64 КБ.')}
 if(text.length>6000)throw Error('Слишком много текста на листе '+page.leaf+' об.');
 try{return compare(page,parse(text,page))}
 catch(err){throw Error('Лист '+page.leaf+' об. '+err.message)}
}
function summarize(items,demo){
 const count=group=>names.map((_,i)=>group.filter(x=>x.index===i).length);
 return {
  mode:demo?'two-readings':'against-index',reference,note,
  columns:names,totals:count(items),records:items.length/7,
  byField:fields.map((field,i)=>({field,totals:count(items.filter(x=>x.k===i))})),
  comparisons:items.map(x=>({
   leaf:x.page.leaf,url:x.page.url,row:x.pos,number:x.id,field:fields[x.k],
   first:x.a,second:x.b,reference:x.ref,disputed:x.disputed,
   result:names[x.index],review:x.index===1||x.index===2||x.disputed||x.bothVsRef
  }))
 };
}
function markdown(r){
 const demo=r.mode==='two-readings';
 const md=['# Проверка чтения · Верхние Серги','',''+reference,'',demo?'Сравниваем два чтения ИИ между собой. Указатель приведён отдельно.':'Сравниваем вставленный ответ с рабочим указателем проекта.','',note,'',
  'Записей в сравнении — '+r.records+'.','',
  '| Графа | '+r.columns.join(' | ')+' |','|---|---:|---:|---:|---:|'];
 for(const row of r.byField)md.push('| '+row.field+' | '+row.totals.join(' | ')+' |');
 md.push('| Всего | '+r.totals.join(' | ')+' |','','## Что проверить по сканам','','В таблице приведены только спорные места и расхождения. Номер записи взят из указателя. Для всех полей используйте параметр --json.','');
 const review=r.comparisons.filter(x=>x.review);
 if(review.length){
  md.push(demo?'| Лист | Строка | Номер | Графа | А | Б | Указатель | Сверка А и Б |':'| Лист | Строка | Номер | Графа | Ответ | Указатель | Сверка |',demo?'|---|---|---|---|---|---|---|---|':'|---|---|---|---|---|---|---|');
  for(const x of review)md.push('| ['+x.leaf+' об.]('+x.url+') | '+[x.row,x.number,x.field,x.first,x.second,...(demo?[x.reference]:[]),x.result+(x.disputed?' · спорный указатель':'')].join(' | ')+' |');
 }else md.push('В выбранных полях нет явных расхождений. Сверьте имена и даты по снимку.');
 return md.join('\n');
}
function run(args){
 const json=args.includes('--json'),cmd=args.filter(v=>v!=='--json');
 if(args.length===1&&cmd.length===1){
  if(cmd[0]==='--help')return help;
  if(cmd[0]==='--prompt')return fs.readFileSync(path.join(__dirname,'prompt.txt'),'utf8').trim();
  if(cmd[0]==='--sources')return pages.map(p=>p.leaf+' об. · '+p.url).join('\n');
 }
 if(cmd.length===1&&cmd[0]==='--surnames'){
  const list=surnameList(pages);
  return json?JSON.stringify(list):list.join('\n');
 }
 if(cmd.length===2&&cmd[0]==='--surname'){
  const result=surnameReport(pages,cmd[1]);
  return json?JSON.stringify(result,null,2):surnameMarkdown(result);
 }
 if(cmd.length===1&&['--scan-names','--scan-stats'].includes(cmd[0])){
  const data=require('./scan-results.json');
  if(cmd[0]==='--scan-names')return json?JSON.stringify(data.names):data.names.join('\n');
  const s=scanStats(data);
  return json?JSON.stringify(s,null,2):['# Поиск по '+s.pages+' разворотам','',
    'Сочетаний фамилии и разворота — '+s.checks+'. Отметок — '+s.total+'.',
    'Из '+s.controls+' контрольных пар отмечено '+s.pairs+'. На строке отца в нужной записи — '+s.located+'.',
    'Вне контроля просмотрено слева — '+s.reviewed+'. Дополнений — '+s.added+', спорных — '+s.unclear+'. Справа остаётся проверить '+(s.other-s.reviewed)+' отметки.'].join('\n');
 }
 if(cmd.length===2&&cmd[0]==='--scans'){
  const data=require('./scan-results.json'),result=scanSummary(data,cmd[1]);
  return json?JSON.stringify(result,null,2):scanMarkdown(data,result);
 }
 let items;
 if(!cmd.length)items=pages.flatMap(p=>compare(p));
 else if(cmd.length===3&&cmd[0]==='--leaf'){
  const page=pages.find(p=>String(p.leaf)===cmd[1]);
  if(!page)throw Error('Укажите один из листов: '+pages.map(p=>p.leaf).join(', ')+'.');
  items=check(cmd[2],page);
 }else if(cmd.length===2&&cmd[0]==='--all'){
  items=pages.flatMap(p=>check(path.join(cmd[1],p.leaf+'.txt'),p));
 }else throw Error(help);
 const report=summarize(items,!cmd.length);
 return json?JSON.stringify(report,null,2):markdown(report);
}
if(require.main===module){
 try{console.log(run(process.argv.slice(2)))}
 catch(err){console.error(err.message);process.exitCode=1}
}
module.exports={run,summarize};
