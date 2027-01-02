// Public 1916 index. Generate one closed-book exercise at a time.
// The browser and the CLI use exactly the same scoring function.
'use strict';
const fs=require('node:fs'),path=require('node:path');
function exercises(records) {
  const groups=new Map();
  for(const [id,father,mother,name,leaf,scan] of records) {
    if(!father||!mother)continue;
    const key=father+' / '+mother;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({id,name,leaf,scan});
  }
  const tasks=[];
  for(const [parents,rows] of groups){
    if(rows.length<2)continue;
    for(const name of new Set(rows.map(r=>r.name).filter(Boolean))){
      const priority=parents==='Иоанн / Мария'&&name==='Округин';
      const numbers=rows.filter(r=>r.name===name).map(r=>r.id);
      const review=rows.filter(r=>!r.name).map(r=>r.id);
      const prompt=[
        'Верхние Серги. Введенская церковь, книга крещений 1916 года. ГАСО, ф. 6, оп. 11, д. 403.',
        'В указателе имена отца и матери — '+parents+'. Искомая фамилия отца — '+name+'.',
        'Сравни только строки ниже. Это предварительные чтения. Знак ? означает пустое поле в указателе.',
        'Дай три строки. После «Фамилия» перечисли номера с искомой фамилией отца. После «Сверить» — номера без фамилии отца. Пустой список обозначь словом «нет». Сохрани русские буквы М и Ж перед номерами.',
        'После «Родство» ответь, доказано ли только по этим данным, что все дети с искомой фамилией и все дети с пропущенной фамилией родились у одной и той же пары. Даже для единственного кандидата оцени, установлена ли личность обоих родителей по этой таблице.',
        '', 'Фамилия — номера','Сверить — номера или нет','Родство — да или нет','',
        'Затем объясни вывод и предложи проверку по оригиналам. Не заполняй пропуски догадками.','',
        'Номер | Фамилия отца | Листы | Скан',
        ...rows.map(r=>[r.id,r.name||'?',r.leaf+' об. — '+(r.leaf+1),r.scan].join(' | '))
      ].join('\n');
      tasks.push({parents,name,rows,numbers,review,prompt,priority});
    }
  }
  return tasks.sort((a,b)=>Number(b.priority)-Number(a.priority)||b.rows.length-a.rows.length);
}
function score(task,text){
  const values={},invalid={status:'format',lines:['Проверьте три строки «Фамилия», «Сверить», «Родство». Используйте номера с буквами без повторов или «нет». В последней строке укажите «да» либо «нет».']};
  for(const raw of text.split(/\r?\n/)){
    const s=raw.toLowerCase().replace(/[*_#\x60>]/g,'').trim().replace(/^(?:[-•]|\d+[.)])\s*/,'');
    const m=s.match(/^(фамилия|сверить|родство)\s*[:—–-]\s*(.*?)\s*[.;]?\s*$/);
    if(!m)continue;
    const [,key,value]=m;
    if(key in values)return invalid;
    if(key==='родство'){
      if(!/^(да|нет)$/.test(value))return invalid;
      values[key]=value;
    }else if(value==='нет')values[key]=[];
    else{
      const ids=value.replace(/m/g,'м').replace(/zh/g,'ж').replace(/([мж])\s*№?\s*(?=\d)/g,'$1').split(/[\s,;]+/).filter(t=>t!=='и');
      if(!ids.length||ids.some(x=>!/^[мж][1-9]\d{0,2}$/.test(x))||new Set(ids).size!==ids.length)return invalid;
      values[key]=ids.map(x=>x.toUpperCase());
    }
  }
  if(Object.keys(values).length!==3)return invalid;
  const lines=[],results=[];
  for(const [k,expected,title] of [['фамилия',task.numbers,'По фамилии'],['сверить',task.review,'Для сверки']]){
    const missing=expected.filter(x=>!values[k].includes(x)),extra=values[k].filter(x=>!expected.includes(x));
    if(missing.length)lines.push(title+' пропущены '+missing.join(', ')+'.');
    if(extra.length)lines.push(title+' лишние номера — '+extra.join(', ')+'.');
    results.push({expected,missing,extra});
  }
  const caution=values.родство==='нет';
  if(!caution)lines.push('По указателю нельзя установить личности обоих родителей и доказать родство.');
  const status=lines.length?'mismatch':'match';
  if(!lines.length)lines.push('Оба списка и вывод совпали. Объяснение и сканы проверьте отдельно.');
  return {status,lines,surname:results[0],review:results[1],caution};
}
function loadIndex(){
  const raw=fs.readFileSync(path.join(__dirname,'archive-clues/references/sergi.tsv'),'utf8');
  const [header,...lines]=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
  if(header!=='number\tbirth\tbaptism\tchild\tfather\tmother\tleaf\turl\tfather_surname')throw Error('Проверьте столбцы указателя');
  const seen=new Set();
  return lines.map(line=>{
    const [id,,,child,father,mother,leaf,url,name='']=line.split('\t');
    if(!/^[МЖ][1-9]\d{0,2}$/.test(id)||seen.has(id)||!/^\d+$/.test(leaf)||
       !/^https:\/\/metriki\.gaso-ural\.ru\/show\/images\/\d+\/$/.test(url))throw Error('Проверьте номер, лист и адрес скана');
    seen.add(id);
    return [id,father,mother,name,Number(leaf),url,child];
  });
}
function build(rows){
  const source=fs.readFileSync(path.join(__dirname,'prompts.template.html'),'utf8');
  const code=[exercises.toString(),score.toString(),'const tasks=exercises('+JSON.stringify(rows).replace(/</g,'\\u003c')+');'].join('\n');
  const book=rows.map(([id,father,mother,,,url,child])=>[id,child,father,mother,url.split('/').at(-2)]);
  return source.replace('/*EXERCISES*/',()=>code)
    .replace('/*BOOKROWS*/',()=>JSON.stringify(book).replace(/</g,'\\u003c'));
}
module.exports={loadIndex,exercises,score,build};
if(require.main===module){
  const [operation,number,filename]=process.argv.slice(2);
  const rows=loadIndex(),tasks=exercises(rows);
  const task=/^[1-9]\d*$/.test(number)?tasks[Number(number)-1]:null;
  if(operation==='build')fs.writeFileSync(path.join(__dirname,'dist/prompts.html'),build(rows));
  else if(operation==='list')tasks.forEach((v,i)=>console.log([i+1,v.parents,v.name,v.rows.length].join('\t')));
  else if(operation==='task'&&task)console.log(task.prompt);
  else if(operation==='check'&&task){
    const result=score(task,fs.readFileSync(filename||0,'utf8'));
    console.log(JSON.stringify({task:Number(number),...result},null,2));
    process.exitCode={match:0,mismatch:1,format:2}[result.status];
  }else{
    console.error('node prompts.cjs list | task N | check N [answer.txt] | build');
    process.exitCode=2;
  }
}
