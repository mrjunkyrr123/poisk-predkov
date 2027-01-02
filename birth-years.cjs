// Standalone calculator, also used in dist/birth-years.html. All dates in one source calendar.
'use strict';
function lengthOf(y,m,old){
 if(m===2)return (y%4===0&&(old||y%100!==0||y%400===0))?29:28;
 return [4,6,9,11].includes(m)?30:31;
}
function shiftDays(date,n,old){
 let [y,m,d]=date;
 d+=n;
 while(d<1){if(--m<1){y--;m=12}d+=lengthOf(y,m,old)}
 while(d>lengthOf(y,m,old)){d-=lengthOf(y,m,old);if(++m>12){m=1;y++}}
 return [y,m,d];
}
// Latest birth for which the nth anniversary has already occurred.
// Missing anniversaries (e.g. 29 February) fall on the last day of the month.
function latest(date,n,unit,old){
 if(unit==='days')return shiftDays(date,-n,old);
 const [y,m,d]=date,idx=y*12+m-1-n*(unit==='years'?12:1);
 const by=Math.floor(idx/12),bm=idx%12+1,last=lengthOf(by,bm,old);
 return [by,bm,d===lengthOf(y,m,old)?last:Math.min(d,last)];
}
function solve(value,age,unit,old){
 const parts=/^(?:(\d{1,2})\.(\d{1,2})\.)?(\d{4})$/.exec(value);
 if(!parts)throw Error('Введите дату в формате ДД.ММ.ГГГГ или только год.');
 const [d,m,y]=[+(parts[1]??1),+(parts[2]??1),+parts[3]];
 if(y<1000||y>new Date().getFullYear())throw Error('Укажите год от 1000 до текущего.');
 if(m<1||m>12||d<1||d>lengthOf(y,m,old))throw Error('Такой даты в выбранном календаре нет. Проверьте день, месяц и стиль.');
 const n=Number(age);
 if(!/^\d+$/.test(age)||n>{years:130,months:1571,days:47848}[unit])throw Error('Укажите целое число полных лет, месяцев или дней до 130 лет включительно.');
 const start=[y,m,d],end=parts[1]?start:[y,12,31];
 const lo=shiftDays(latest(start,n+1,unit,old),1,old),hi=latest(end,n,unit,old);
 const style=old?'старый стиль':'новый стиль',units={years:'лет',months:'мес.',days:'дн.'};
 const basis=value+' · '+n+' '+units[unit]+' · '+style;
 const fmt=([y,m,d])=>[d,m,y].map((x,i)=>String(x).padStart(i===2?4:2,'0')).join('.');
 const interval=fmt(lo)===fmt(hi)?fmt(lo):fmt(lo)+' — '+fmt(hi);
 const guide=(parts[1]?'':'День смерти неизвестен, поэтому учитываем весь год. ')+(lo[0]===hi[0]?'Проверьте книгу за '+lo[0]+' год.':'Проверьте книги за '+lo[0]+' и '+hi[0]+' годы.')+' Учитывайте, что крещение могло попасть в следующую книгу.';
 return {lo,hi,basis,interval,guide};
}
// Compare complete ages in the source calendar before converting either endpoint.
function ordinal([y,m,d],old){
 const n=y-1;
 let total=n*365+Math.floor(n/4)+(old?-2:Math.floor(n/400)-Math.floor(n/100))+d;
 for(let i=1;i<m;i++)total+=lengthOf(y,i,old);
 return total;
}
function otherCalendar(date,old){
 const delta=ordinal(date,old)-ordinal([date[0],1,1],!old);
 return shiftDays([date[0],1,1],delta,!old);
}
const showDate=tuple=>tuple.slice().reverse().map((n,i)=>String(n).padStart(i===2?4:2,'0')).join('.');
function parentRanges(birth,reg,dad,mom,old){
 if(!birth&&!reg)throw Error('Введите дату рождения ребёнка или дату записи. Можно указать только год.');
 const people=[['Отец',dad],['Мать',mom]].filter(([,n])=>n!=='');
 if(!people.length)throw Error('Введите возраст хотя бы одного родителя.');
 for(const [role,n] of people)if(!/^\d{1,3}$/.test(n)||+n<1||+n>130)
   throw Error(role+' — укажите полные годы от 1 до 130. Если возраст неизвестен, оставьте поле пустым.');
 const dates=[['Рождение ребёнка',birth],['Регистрация',reg]].filter(([,v])=>v).map(([label,v])=>{
  let r;
  try{r=solve(v,'0','days',old)}catch(e){throw Error(label+'. '+e.message)}
  return {label,v,lo:r.lo,hi:r.hi};
 });
 if(dates.length===2){
  const [a,b]=dates;
  if(ordinal(b.hi,old)<ordinal(a.lo,old))throw Error('Дата регистрации раньше рождения. Проверьте числа и календарь.');
  // A year-only date cannot extend across the known date of the other event.
  if(ordinal(a.hi,old)>ordinal(b.hi,old))a.hi=b.hi;
  if(ordinal(b.lo,old)<ordinal(a.lo,old))b.lo=a.lo;
 }
 const source=old?'старый стиль':'новый стиль',target=old?'новый стиль':'старый стиль';
 return people.map(([role,n])=>{
  const intervals=dates.map(({label,v,lo,hi})=>{
   const left=shiftDays(latest(lo,+n+1,'years',old),1,old),right=latest(hi,+n,'years',old);
   const from=otherCalendar(left,old),to=otherCalendar(right,old);
   return {startYear:(old?left:from)[0],endYear:(old?right:to)[0],label:label+' · '+v,source,target,primary:showDate(left)+' — '+showDate(right),
     secondary:showDate(from)+' — '+showDate(to)};
  });
  const years=new Set();
  for(const period of intervals)for(let y=period.startYear;y<=period.endYear;y++)years.add(y);
  const books='Книги по старому стилю · '+[...years].join(', ');
  return {role,age:+n,intervals,books};
 });
}

function documentRange(value,age,old,story,record,recordOld){
 const result=solve(value,age,'years',old);
 const {lo,hi}=result;
 const style=o=>o?'старый стиль':'новый стиль';
 const left=otherCalendar(lo,old),right=otherCalendar(hi,old);
 const checks=[];
 for(const [label,raw,o] of [['Семейная версия',story,old],['Проверяемая дата',record,recordOld]]){
  if(!raw)continue;
  let candidate;
  try{candidate=solve(raw,'0','days',o)}catch(e){throw Error(label+'. '+e.message)}
  const fits=ordinal(candidate.lo,o)<=ordinal(hi,old)&&ordinal(candidate.hi,o)>=ordinal(lo,old);
  checks.push({label,date:raw,calendar:style(o),fits,
   text:label+' · '+raw+' ('+style(o)+') '+(fits?'— подходит по возрасту.':'— за пределами расчёта.')});
 }
 const a=old?lo:left,b=old?hi:right,years=[];
 for(let y=a[0];y<=b[0];y++)years.push(y);
 return {basis:value+' · полных лет '+Number(age)+' · '+style(old),primary:result.interval+' · '+style(old),
  secondary:showDate(left)+' — '+showDate(right)+' · '+style(!old),checks,
  books:'Годы рождения по старому стилю · '+years.join(', '),
  note:(value.length===4?'Учтён весь год документа. ':'')+'Расчёт верен при точном возрасте в полных годах. Если год в семье помнят примерно, проверьте соседние годы. Совпадения по возрасту мало для подтверждения родства.'};
}

function calculate(row){
 if(!row||typeof row!=='object'||Array.isArray(row))throw Error('Нужен объект с датами одного документа.');
 const death=Object.hasOwn(row,'death');
 const doc=Object.hasOwn(row,'document');
 const allowed=doc?['calendar','document','age','story','record','recordCalendar']:death?['calendar','death','age','unit']:['calendar','born','registered','father','mother'];
 if(Object.keys(row).some(key=>!allowed.includes(key)))throw Error('Неизвестное поле или смешаны два вида документа.');
 if(!['old','new'].includes(row.calendar))throw Error('Укажите календарь old или new.');
 const old=row.calendar==='old';
 const read=k=>{
  if(!Object.hasOwn(row,k))return '';
  const n=row[k];
  if(typeof n==='string')return n.trim();
  if(Number.isSafeInteger(n))return String(n);
  throw Error('Ожидается дата или целое число в поле '+k+'.');
 };
 if(doc){
  const record=read('record');
  if(Object.hasOwn(row,'recordCalendar')&&(!record||!['old','new'].includes(row.recordCalendar)))throw Error('Для даты рождения укажите record и календарь old или new.');
  return documentRange(read('document'),read('age'),old,read('story'),record,(row.recordCalendar??row.calendar)==='old');
 }
 if(!death)return parentRanges(read('born'),read('registered'),read('father'),read('mother'),old);
 const unit=row.unit===undefined?'years':row.unit;
 if(!['years','months','days'].includes(unit))throw Error('Укажите единицу возраста years, months или days.');
 const info=solve(read('death'),read('age'),unit,old);
 return {basis:info.basis,interval:info.interval,guide:info.guide};
}
module.exports={calculate};
if(require.main===module){
 try{
  const args=process.argv.slice(2);
  if(args.length>1)throw Error('Укажите один файл JSON или --example.');
  const input=args[0]==='--example'?[{calendar:'new',born:'28.12.1919',registered:'02.01.1920',father:25,mother:30},{calendar:'old',death:'03.01.1917',age:55}]:
    JSON.parse(require('node:fs').readFileSync(args[0]??0,'utf8').replace(/^\uFEFF/,''));
  if(Array.isArray(input)&&!input.length)throw Error('Список пуст.');
  const results=Array.isArray(input)?input.map((v,i)=>{
    try{return calculate(v)}catch(err){throw Error('Запись '+(i+1)+'. '+err.message)}
  }):calculate(input);
  console.log(JSON.stringify(results,null,2));
 }catch(e){
  console.error(e instanceof SyntaxError?'Проверьте синтаксис JSON.':e.code?'Не удалось прочитать файл.':e.message);
  process.exitCode=1;
 }
}
