'use strict';
// Текст проверяется локально. Node.js 18+, без библиотек.
function oldSearch(name,text){
 const fold=s=>s.toLowerCase().replace(/ё/g,'е').replace(/ѣ/g,'е').replace(/і/g,'и').replace(/ѳ/g,'ф').replace(/ъ$/,'');
 const split=s=>s.split(/\s*[-‐‑‒–—\u00ad]\s*/).map(fold);
 const parts=split(name.trim()), word=/^[а-я]{2,36}$/;
 if(!parts.every(x=>word.test(x))||parts.length>4)throw Error('Введите одну фамилию кириллицей, например Мелик-Азарянц.');
 if(!text.trim()||text.length>2000000)throw Error('Вставьте текст объёмом до 2 млн знаков.');
 const forms=parts.map((p,i)=>{
  if(i<parts.length-1)return [p];
  if(/(ск|цк)ий$/.test(p))return ['ий','ая','ой','ую','им','ого','аго','ому','ом','ие','их','ими','ия'].map(x=>p.slice(0,-2)+x);
  if(!/[бвгджзклмнпрстфхцчшщ]$/.test(p))return [p];
  const endings=['','а','у','ом','ем','е'];
  if(/(ов|ев|ин|ын)$/.test(p))endings.push('ы','ых','ым','ыми','ой','ою');
  return endings.map(x=>p+x);
 });
 const joined=parts.slice(0,-1).join('-');
 const full=forms[forms.length-1].map(s=>joined?joined+'-'+s:s);
 const initial=s=>s.replace(/^(?:ІІ|ІГ|ГГ)(?=[а-яёѣіѳ])/,'П').replace(/^Ы(?=[а-яёѣіѳ])/,'Н');
 const uncertain=[];
 let similar=0;
 function dist(a,b){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(const c of a){
   let prev=row[0]++;
   for(let j=1;j<=b.length;j++){
    const old=row[j];row[j]=Math.min(old+1,row[j-1]+1,prev+(c!==b[j-1]));prev=old;
   }
  }
  return row[b.length];
 }
 const lines=text.replace(/\r\n?/g,'\n').split('\n'),rows=[];
 let total=0;
 const token=/[а-яёѣіѳ]+(?:[ \t]*[-‐‑‒–—\u00ad][ \t]*(?:\n[ \t]*)?[а-яёѣіѳ]+)*/giu;
 for(let i=0;i<lines.length;i++){
  const start=i;
  let raw=lines[i];
  while(i+1<lines.length&&i-start<3&&/[-‐‑‒–—\u00ad]\s*$/.test(lines[i])&&/^\s*[а-яёѣіѳ]/iu.test(lines[i+1]))raw+='\n'+lines[++i];
  for(const match of raw.matchAll(token)){
   let part=match[0],at=match.index;
   if(parts.length>1&&split(part).length>parts.length&&/^[^\s-]+-[ \t]+/.test(part)){
    part=part.replace(/^[^\s-]+-[ \t]+/,'');at+=match[0].length-part.length;
   }
   if(part.length>180)continue;
   const literal=split(part);
   let v=literal,repair=false;
   // Join broken words only when the complete candidate matches an allowed form.
   if(!full.includes(literal.join('-'))){
    const fixed=initial(part);
    let joinedWord=fixed.replace(/[-‐‑‒–—\u00ad][ \t]*\n[ \t]*/g,'');
    if(fixed!==part&&full.includes(split(fixed).join('-'))){
     v=split(fixed);repair=true;
    }else if(parts.length===1&&joinedWord!==fixed&&full.includes(fold(joinedWord))){
     v=[fold(joinedWord)];repair=true;
    }else if(full.some(x=>x.startsWith(split(fixed).join('-')))&&at+part.length<raw.length){
     const suffix=raw.slice(at+part.length,at+part.length+155);
     const re=/[ \t]+[а-яёѣіѳ]+(?:[-‐‑‒–—\u00ad][а-яёѣіѳ]+)*/iyu;
     for(let k=0;k<3;k++){
      const extra=re.exec(suffix);
      if(!extra)break;
      joinedWord+=extra[0].trim();
      const seq=split(joinedWord);
      if(full.includes(seq.join('-'))&&!/^[ \t]*[-‐‑‒–—\u00ad]/.test(suffix.slice(re.lastIndex))){
       v=seq;part+=suffix.slice(0,re.lastIndex);repair=true;break;
      }
     }
    }
   }
   if(v.length!==parts.length)continue;
   let dif=0,ok=true;
   for(let k=0;k<v.length;k++){
    if(forms[k].includes(v[k]))continue;
    const max=v.length===1?(parts[k].length>=6?1:0):Math.min(3,Math.ceil(parts[k].length/2));
    if(!max||v[k][0]!==parts[k][0]||Math.abs(parts[k].length-v[k].length)>max+2){ok=false;break}
    const d=Math.min(...forms[k].slice(0,6).map(p=>dist(p,v[k])));
    if(d>max){ok=false;break}
    dif+=d;
   }
   if(!ok||dif>Math.floor(parts.join('').length*.37))continue;
   const weak=!!dif||repair;
   const kind=repair?'Возможный разрыв или ошибка букв':dif?'Похожая фамилия':v.join('-')===parts.join('-')?'Совпадение написания':'Возможное окончание';
   const before=raw.slice(Math.max(0,at-65),at);
   const tail=raw.slice(at+part.length,at+part.length+65);
   const address=/(?:^|\s)(?:д\.|дом[аѣе]?ъ?)\s*$/iu.test(before);
   total++;
   if(weak)similar++;
   const target=weak?uncertain:rows;
   if(target.length<100)target.push({line:start+raw.slice(0,at).split('\n').length,kind,address,weak,match:part,raw:(before+part+tail).trim()});
  }
 }
 return {total,similar,rows:rows.concat(uncertain).slice(0,100)};
}
function oldReport(name,result,source=''){
 const lines=['# Проверка фамилии','',...([name,source].filter(Boolean).map(s=>'    '+s.replace(/[\r\n]/g,' '))),'','По написанию и окончаниям — '+(result.total-result.similar)+'. Для проверки — '+result.similar+'. Показано строк — '+result.rows.length+'. Нумерация с начала текста. Похожие фамилии могут относиться к другим людям.',''];
 for(const weak of [false,true]){
  const group=result.rows.filter(x=>x.weak===weak);
  if(!group.length)continue;
  lines.push(weak?'## Сверить по скану':'## Написание и окончания','');
  for(const row of group)lines.push('### Строка '+row.line+' · '+row.kind+(row.address?' · возможно, адрес дома':''),'','    '+row.raw.replace(/\n/g,'\n    '),'');
 }
 return lines.join('\n')+'Сверьте каждую строку со сканом, проверьте инициалы, место и роль. Упоминание фамилии не доказывает родство.\n';
}
module.exports={oldSearch,oldReport};
if(require.main===module){
 const [name,file,source]=process.argv.slice(2);
 if(name==='--test'){
  const assert=require('node:assert/strict');
  const result=oldSearch('Мелик-Азарянц',"Сюинкскій частновл., принадд. А. М. Модикъ-\nАзаряяцу\nГалнзурскш частновл. Меликъ-Парсадановыхъ .\nКатарскШ ііоссес- Мвдпкъ-Аяарянца п К\nОльгинск., д. Меликъ-Азарянца, Михайловск. пр., 6\nОльгинск., д. Меликъ-Азарянца.");
  assert.deepEqual(result.rows.map(r=>[r.line,r.address]),[[5,true],[6,true],[1,false],[4,false]]);
  assert.equal(oldSearch('Мелик-Азарянц','Меликъ-Парсадановыхъ\nМеликъ-Каракозова\nАзарянц').total,0);
  assert.equal(oldSearch('Белов','Бѣловъ\nБѣлова\nБѣловичъ').total,2);
  assert.equal(oldSearch('Иванов','Івановъ').total,1);
  assert.equal(oldSearch('Мелик-Азарянц','Меликъ‑Азарянцу').total,1);
  const similar=oldSearch('Колобов','Колосова\nКолобовы.');
  assert.equal(similar.similar,1);
  assert.deepEqual(similar.rows.map(r=>r.line),[2,1]);
  assert.equal(oldSearch('Кожин','Ко-\nжиныхъ').total,1);
  assert.equal(oldSearch('Сементовский-Курилло','Сементовскі й-Ку рилло').total,1);
  assert.equal(oldSearch('Панченко','ІГанче нко').total,1);
  assert.equal(oldSearch('Козельский','Козельскаго').total,1);
  assert.equal(oldSearch('Петров','Пе трова-Сидорова').total,0);
  assert.equal(oldSearch('Рецкий','Бронющецъ-Рецкій').total,0);
  assert.equal(oldSearch('Колобов','Колосова\n'.repeat(150)+'Колобовы').rows[0].line,151);
  assert.throws(()=>oldSearch('[]','проба'));
  console.log('PASS');
 }else if(name&&file){
  try{
   const r=oldSearch(name,require('node:fs').readFileSync(file,'utf8'));
   if(r.total)process.stdout.write(oldReport(name,r,source));
   else console.error('Нет совпадений.');
  }catch(e){console.error(e.message);process.exitCode=1}
 }else{console.error('node old-spelling.cjs "Мелик-Азарянц" text.txt "Источник"');process.exitCode=1}
}
