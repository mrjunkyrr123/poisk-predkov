// Compare transcriptions, never merge people. Input stays in the caller's process.
'use strict';
function registerComparison(){
  const examples=[
    '1916 М155 Евгений | Михаил | Димитриев | Еловских | Анастасия | Василиева\n1916 Ж88 Анна | Василий | Стефанов | | Александра | Феодорова',
    '1913 № 31 | Михаил | Димитриев | Еловских | Анастасия | Василиева | Сорокина\n1913 № 59 | Василий | Никандров | | Александра | Максимова'
  ];
  const alternate=[
    '1916 М123 | Алексей | Сергиев | Миронов | Любовь | Петрова\n1916 М163 | Алексей | Стефанов | Назаров | Анна | Димитриева',
    '1913 № 85 | Алексий | Сергиев | Миронов | Любовь | Петрова | Митина\n1913 № 87 | Алексий | Стефанов | | Анна | Владимирова'
  ];
  const sampleForms='Алексей, Алексий';
  const sources=[
    'Верхние Серги. ГАСО, ф. 6, оп. 11, д. 403 и 386. Это варианты чтения в выписках. Пустое поле может означать неуверенное чтение.',
    '[М123](https://metriki.gaso-ural.ru/show/images/1344112/) · [М163](https://metriki.gaso-ural.ru/show/images/1343974/) · [№ 85 и № 87](https://metriki.gaso-ural.ru/show/images/1309309/)',
    'В М123 Митина записана в графе восприемников. Проверяйте фамилию невесты по № 85. В М163 и № 87 расходятся отчества женщин.'
  ];
  const origins=[
    'Верхние Серги. ГАСО, ф. 6, оп. 11, д. 403 и 386. Чтения предварительные.',
    '[М155](https://metriki.gaso-ural.ru/show/images/1343931/) · [№ 31](https://metriki.gaso-ural.ru/show/images/1309373/)',
    '[Ж88](https://metriki.gaso-ural.ru/show/images/1344130/) · [№ 59](https://metriki.gaso-ural.ru/show/images/1309459/)'
  ];
  const fields=['','имя мужчины','отчество мужчины','фамилия мужчины','имя женщины','отчество женщины'];
  const norm=s=>s.normalize('NFC').toLowerCase().replace(/ё/g,'е').replace(/\?/g,'').trim().replace(/\s+/g,' ');
  const known=s=>/\p{L}/u.test(norm(s));
  const uncertain=s=>/[?…[\]]/.test(s)||!/^[\p{L}\p{M}]+(?:[ ’'‑-][\p{L}\p{M}]+)*$/u.test(s);
  function formsList(value){
    if(!value.trim())return [];
    const items=value.split(',').map(s=>s.trim());
    if(items.length<2||items.length>8||items.some(s=>s.length>60||uncertain(s))||new Set(items.map(norm)).size!==items.length)
      throw Error('Укажите от 2 до 8 разных форм одного имени через запятую. Регистр и е/ё уже учтены.');
    return items;
  }
  function parse(raw,kind,forms){
    const keyPart=s=>forms.has(norm(s))?null:norm(s);
    const rows=[];
    if(raw.length>1500000||raw.includes('\0'))throw Error(kind+' — нужна текстовая таблица UTF-8 до 1,5 млн знаков.');
    for(const [index,line] of raw.replace(/^\uFEFF/,'').split(/\r\n?|\n/).entries()){
      if(!line.trim())continue;
      const at=kind+', строка '+(index+1);
      const values=line.split(line.includes('\t')?'\t':'|').map(s=>s.trim());
      if(values.length!==6&&!(kind==='Венчания'&&values.length===7))
        throw Error(at+' — проверьте число столбцов. Нужны шесть полей, у венчания можно добавить седьмое.');
      if(values.some(s=>s.length>240))throw Error(at+' — в одном поле больше 240 знаков.');
      if(/^имя(?:\s|$)/i.test(values[1])&&/^имя(?:\s|$)/i.test(values[4]))throw Error(at+' — удалите заголовки таблицы.');
      if(!values[0])throw Error(at+' — укажите источник.');
      if(rows.length>=3000)throw Error(kind+' — разделите таблицу на части по 3000 строк.');
      rows.push({line:index+1,values,key:JSON.stringify([keyPart(values[1]),keyPart(values[4])])});
    }
    if(!rows.length)throw Error(kind+' — добавьте хотя бы одну строку.');
    return rows;
  }
  function evaluate(b,w){
    const diff=[],missing=[],doubt=[],same=[],variants=[];
    for(let i=1;i<=5;i++){
      const l=b.values[i],r=w.values[i];
      if(!known(l)||!known(r)){missing.push(fields[i]);continue}
      const unclear=uncertain(l)||uncertain(r);
      if(unclear)doubt.push(fields[i]);
      if(norm(l)!==norm(r)){
        if(i===1||i===4)variants.push(l+' / '+r);
        else diff.push(fields[i]);
      }
      else if(!unclear)same.push(fields[i]);
    }
    const a=diff.length?'Расходятся поля — '+diff.join(', '):
      same.length===5?'Совпали все пять полей':'Совпали по написанию '+same.length+' из 5 полей';
    const note=[variants.length?'По вариантам имени — '+variants.join(', '):'',a,doubt.length?'Нечёткое чтение — '+doubt.join(', '):'',missing.length?'Нет данных — '+missing.join(', '):''].filter(Boolean).join('. ')+'.';
    return {birth:b,marriage:w,diff,missing,doubt,same,variants,note};
  }
  function compare(left,right,spellings=''){
    const forms=formsList(spellings),choices=new Set(forms.map(norm));
    const births=parse(left,'Рождения',choices), marriages=parse(right,'Венчания',choices);
    const lookup=new Map(),rows=[];
    const complete=r=>known(r.values[1])&&known(r.values[4]);
    const skipped=births.length+marriages.length-births.filter(complete).length-marriages.filter(complete).length;
    const skipNote=skipped?' Пропущено строк без пары имён — '+skipped+'.':'';
    for(const w of marriages.filter(complete)){
      if(!lookup.has(w.key))lookup.set(w.key,[]);
      lookup.get(w.key).push(w);
    }
    for(const b of births.filter(complete)){
      for(const w of lookup.get(b.key)||[]){
        if(rows.length>=10000)throw Error('Более 10 000 пар. Разделите таблицы по приходу или периоду и повторите.');
        rows.push(evaluate(b,w));
      }
    }
    rows.sort((a,b)=>a.diff.length-b.diff.length||b.same.length-a.same.length||a.doubt.length-b.doubt.length||a.birth.line-b.birth.line||a.marriage.line-b.marriage.line);
    const added=rows.filter(row=>row.variants.length).length;
    const tally=forms.length?' По разным формам имени — '+added+' из '+rows.length+'.':'';
    const isAlternate=[left,right].every((v,i)=>v.trim().replace(/\r\n?/g,'\n')===alternate[i]);
    const example=isAlternate||[left,right].every((v,i)=>v.trim().replace(/\r\n?/g,'\n')===examples[i]);
    return {births:births.length,marriages:marriages.length,rows,example,isAlternate,forms,added,tally,skipped,skipNote};
  }
  function lines({birth,marriage,note}){
    return ['Рождение · строка '+birth.line+' — '+birth.values.map(x=>x||'—').join(' · '),
      'Венчание · строка '+marriage.line+' — '+marriage.values.map(x=>x||'—').join(' · '),note];
  }
  const warning='Проверьте даты, место и очерёдность брака. Совпадение не доказывает родство. У вдовы могла остаться фамилия первого мужа.';
  function markdown(result){
    if(!result.rows.length)return '';
    const out=['# Две книги · варианты для проверки','',warning,'',
      'Рождений — '+result.births+'. Венчаний — '+result.marriages+'. Сочетаний по двум именам — '+result.rows.length+'.'+result.tally+result.skipNote,'',
      'После источника идут имя, отчество и фамилия мужчины, затем имя и отчество женщины. В конце строки венчания может быть фамилия невесты.',''];
    if(result.forms.length)out.push('Варианты одного имени — '+result.forms.join(', ')+'. Проверялись только два столбца с личными именами.','');
    if(result.example)out.push(...(result.isAlternate?sources:origins),'');
    for(const [i,row] of result.rows.entries()){
      out.push('## Вариант '+(i+1),'');
      for(const line of lines(row))out.push('- '+line.replace(/[^\p{L}\p{M}\p{N} ·№.,?—‑-]/gu,c=>'&#'+c.codePointAt(0)+';'));
      out.push('');
    }
    return out.join('\n');
  }
  return {compare,examples,alternate,sampleForms,markdown,lines,warning};
}
if(typeof module!=='undefined'&&module.exports){
  module.exports=registerComparison();
  if(require.main===module){
    try{
      const names=process.argv.slice(2);
      const {examples,alternate,sampleForms,compare,markdown}=module.exports;
      const demo=names.length===1&&names[0]==='--demo-forms';
      const spellings=demo?sampleForms:names[0]?.startsWith('--forms=')?names.shift().slice(8):'';
      if(!demo&&names.length!==2&&!(names.length===1&&names[0]==='--demo'))throw Error('node two-books.js births.tsv marriages.tsv  или  node two-books.js --demo');
      const data=demo?alternate:names.length===1?examples:names.map(name=>require('node:fs').readFileSync(name,'utf8'));
      process.stdout.write(markdown(compare(...data,spellings)));
    }catch(error){console.error(error.message);process.exitCode=1}
  }
}
