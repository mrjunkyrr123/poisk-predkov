'use strict';
// A focused, read-only cross-check for the CSV registers of ex-USSR Kinship Research.
// Return row locations, counts and fixed messages. No raw fields in the report.
const KinCheck=(()=>{
 const limit=6*1024*1024;
 const decode=bytes=>{
   if(bytes.byteLength>limit)throw Error('Каждый CSV должен быть до 6 МБ.');
   try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
   catch{throw Error('Сохраните обе таблицы в UTF-8.')}
 };
 const bad=n=>{throw Error('Проверьте кавычки и число столбцов в строке '+n+' исходного CSV.')};
 function parse(text){
   if(!text||text.length>limit||text.includes('\0'))throw Error('Нужны непустые CSV в UTF-8 до 6 МБ.');
   text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
   const rows=[];
   let row=[],value='',quoted=false,end=false,line=1,start=1,keys,fields=0;
   for(let i=0;i<=text.length;i++){
     const c=text[i]??'\n';
     if(quoted){
       if(c==='"'){
         if(text[i+1]==='"'){value+='"';i++}else{quoted=false;end=true}
       }else{value+=c;if(c==='\n')line++}
     }else if(c===','||c==='\n'){
       if(++fields>450000||row.length>=100)throw Error('Разделите большую таблицу на части.');
       row.push(value.trim());value='';end=false;
       if(c==='\n'){
         if(row.length>1||row[0]){
           if(!keys){
             keys=row;
             if(keys.includes('')||new Set(keys).size!==keys.length)bad(start);
           }else{
             if(keys.length!==row.length)bad(start);
             if(rows.length>=15000)throw Error('Допустимо до 15 000 записей в каждом файле.');
             const obj=Object.create(null);
             keys.forEach((k,j)=>{obj[k]=row[j]});
             rows.push({line:start,data:obj});
           }
         }
         row=[];start=++line;
       }
     }else if(end)bad(start);
     else if(c==='"'){if(value)bad(start);quoted=true}
     else value+=c;
   }
   if(quoted)bad(start);
   return {keys:keys||[],rows};
 }
 const items=s=>s.split(/[;,]/).map(x=>x.trim()).filter(Boolean);
 const group=x=>x.normalize('NFC').toLowerCase();
 const same=(a,b)=>a.size===b.size&&Array.from(a).every(x=>b.has(x));
 const empty=x=>/^(?:unknown|none|null|n\/a|неизвестно|не установлено|[-?—])?$/i.test(x);
 const strong=new Set(['corroborated','strongly-corroborated']);
 function run(one,two){
   const tables=[parse(one),parse(two)];
   const select=(title,keys)=>{
     const found=tables.filter(t=>t.keys.includes(keys[0]));
     if(found.length!==1||!keys.every(k=>found[0].keys.includes(k)))throw Error('Нужен '+title+'-register.csv с исходными заголовками и запятыми.');
     return found[0];
   };
   const src=select('artifact',['artifact_id','independence_group']);
   const rel=select('relationship',['relationship_id','relationship_type','supporting_artifact_ids','contradicting_artifact_ids','independence_groups','status']);
   if(src===rel)throw Error('Выберите два разных реестра.');
   const by=new Map(),seen=new Set(),findings=[];
   for(const {line,data:a} of src.rows){
     if(!a.artifact_id||by.has(a.artifact_id))throw Error('Пустой или повторный artifact_id в строке '+line+'.');
     by.set(a.artifact_id,{line,a});
   }
   let total=0,repeat=0,flagged=0,over=0;
   for(const {line,data:r} of rel.rows){
     if(!r.relationship_id||seen.has(r.relationship_id))throw Error('Пустой или повторный relationship_id в строке '+line+'.');
     seen.add(r.relationship_id);
     if(r.relationship_type!=='parent-of')continue;
     total++;
     const ids=items(r.supporting_artifact_ids),against=items(r.contradicting_artifact_ids);
     if(ids.length+against.length>500)throw Error('Больше 500 ссылок в одной связи. Проверьте разделители.');
     const refs=new Set(ids),groups=new Map(),messages=[],rows=[],digests=new Map();
     const stated=new Set(items(r.independence_groups).map(group));
     let missing=0,blank=0,conflict=false;
     for(const id of refs){
       const entry=by.get(id);
       if(!entry){missing++;continue}
       const {line:n,a}=entry;
       rows.push(n);
       const key=group(a.independence_group);
       if(empty(key)||/[;,]/.test(key)){blank++;continue}
       if(!groups.has(key))groups.set(key,[]);
       groups.get(key).push(n);
       if(/^[a-f0-9]{64}$/i.test(a.sha256||'')){
         const h=a.sha256.toLowerCase();
         if(digests.has(h)&&digests.get(h)!==key)conflict=true;
         digests.set(h,key);
       }
     }
     if(!r.status)messages.push('Статус связи не указан.');
     if(['contradicted','disputed','conflicted','refuted'].includes(r.status))messages.push('Сама связь помечена как спорная или оспоренная. Проверьте основания.');
     if(against.length)messages.push('Есть возражения. Сопоставьте подтверждающие и противоречащие материалы.'+(against.some(id=>!by.has(id))?' Часть возражений без карточки источника.':''));
     if(missing)messages.push('Нет карточек для части ссылок. Проверьте реестр материалов.');
     if(blank)messages.push('Укажите для каждого материала одну группу происхождения.');
     if(!refs.size)messages.push('У связи нет ссылок на подтверждающие материалы.');
     if(ids.length!==refs.size)messages.push('Повторная ссылка на один материал учтена один раз.');
     if(conflict)messages.push('Для разных групп указана одна контрольная сумма файла. Сравните записи внутри него.');
     if(!same(stated,groups))messages.push('Группы в строке родства расходятся с карточками материалов.');
     const high=strong.has(r.status)&&groups.size<2;
     if(high){over++;messages.push('Заявлено независимое подтверждение. По заполненным группам оно не прослеживается.')}
     const copies=[...groups.values()].filter(ns=>ns.length>1);
     if(copies.length)repeat++;
     const alert=messages.length>0;
     if(alert)flagged++;
     if(!alert&&!copies.length)continue;
     if(copies.length)messages.push('Одна группа у нескольких материалов (строки '+copies.map(ns=>ns.join(', ')).join(' / ')+'). Уточните, откуда взята каждая копия.');
     findings.push({line,rows,count:refs.size,groups:groups.size,alert,messages});
   }
   if(!total)throw Error('В таблице связей нет строк parent-of. Проверьте тип связи.');
   findings.sort((x,y)=>Number(y.alert)-Number(x.alert)||x.line-y.line);
   return {total,flagged,repeat,over,findings};
 }
 const summary=x=>'Родительских связей — '+x.total+'. Требуют сверки — '+x.flagged+'. С повторами внутри группы — '+x.repeat+'.';
 const heading=x=>'Строка '+x.line+' · '+(x.alert?'Проверить':'Повтор учтён')+' · ссылок без дублей — '+x.count+', групп — '+x.groups;
 const caution='Сверены только поля двух таблиц. Разные группы ещё не доказывают независимость. Одна группа может быть указана верно. Родство по этим данным установить нельзя.';
 const prompt='Сверь для выбранной пары саму запись с указателем и копиями. Кто назван родителем дословно? Приведи цитату, архивный шифр, лист и номер записи. Раздели независимые свидетельства и производные копии. Если оригинал недоступен, укажи, что осталось проверить. Не меняй дерево автоматически.';
 function md(x){
   return ['# Проверка источников родства',summary(x),caution,'Строки отсчитаны от начала исходного текста CSV с учётом заголовка и переносов внутри полей.',
     ...x.findings.map(f=>'## '+heading(f)+'\n\n'+f.messages.map(m=>'- '+m).join('\n')+(f.rows.length?'\n- Материалы в artifact-register.csv, строки '+f.rows.join(', '):'')),
     '## Задание для ИИ',prompt,''].join('\n\n');
 }
 return {run,decode,limit,summary,heading,caution,prompt,md,parse};
})();
if(typeof module!=='undefined'&&module.exports){
 module.exports=KinCheck;
 if(require.main===module){
   try{
     if(process.argv.length!==4)throw Error('Укажите два CSV.');
     const fs=require('node:fs');
     const pair=process.argv.slice(2).map(p=>{
       const stat=fs.statSync(p);
       if(!stat.isFile()||stat.size>KinCheck.limit)throw Error('Выберите файлы до 6 МБ.');
       return KinCheck.decode(fs.readFileSync(p));
     });
     process.stdout.write(KinCheck.md(KinCheck.run(...pair)));
   }catch(e){console.error(e.code?'Не удалось прочитать файл.':e.message);process.exitCode=1}
 }
}
