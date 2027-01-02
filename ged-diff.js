'use strict';
// Pair records within two extracts. Local GEDCOM pointers never identify a person across files.
const GedDiff=(()=>{
 const fields=['имя','пол','дата рождения','место рождения','дата крещения','место крещения','дата смерти','место смерти'];
 const read=(node,tags)=>node.kids.filter(n=>tags.includes(n.tag));
 const values=(node,tags)=>read(node,tags).map(n=>n.value);
 // Only compare like events. A calendar match says nothing about identity.
 const months='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
 function exact(text){
   const m=/^(?:(?:@#D(JULIAN|GREGORIAN)@|(JULIAN|GREGORIAN)) +)?([0-9]{1,2}) +([A-Z]{3}) +([0-9]{4})$/.exec(text);
   if(!m)return;
   const cal=m[1]||m[2]||'',d=+m[3],month=months.indexOf(m[4]),y=+m[5];
   if(month<0||y<1700||y>1918||d<1)return;
   const leap=y%4===0&&(cal==='JULIAN'||y%100!==0||y%400===0);
   if(d>[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month])return;
   return {cal,d,month,y,stamp:Date.UTC(y,month,d)};
 }
 function calendar(a,b){
   const x=exact(a),y=exact(b);
   if(!x||!y||x.stamp===y.stamp)return '';
   const [old,modern]=x.stamp<y.stamp?[x,y]:[y,x];
   if(old.cal==='GREGORIAN'||modern.cal==='JULIAN'||old.stamp>Date.UTC(1918,0,31))return '';
   // Century leap days change the offset starting on Julian March 1.
   const year=old.y-(old.month<2?1:0);
   const shift=Math.floor(year/100)-Math.floor(year/400)-2;
   if(Date.UTC(old.y,old.month,old.d+shift)!==modern.stamp)return '';
   if(old.cal==='JULIAN'&&modern.cal==='GREGORIAN')return 'один день по явно указанным календарям';
   if(old.cal==='JULIAN')return 'один день, если запись без метки читать по григорианскому календарю';
   return 'возможен пересчёт старого стиля в новый, проверьте календарь в источнике';
 }
 function advice(row,i){
   if(!['changed','family'].includes(row.kind)||![2,4,6].includes(i))return '';
   const a=row.a.dates[i],b=row.b.dates[i];
   return a&&b&&a[0]===b[0]?calendar(a[1],b[1]):'';
 }
 function hasDate(r){
   return r.rows.some(row=>['changed','family'].includes(row.kind)&&row.changes.some(key=>[2,4,6].includes(fields.indexOf(key))));
 }
 const checkDate='Приложу обезличенный фрагмент документа. Прочитай обе графы с заголовками, выпиши дату каждого события дословно. Раздели рождение, крещение и смерть. Если календарь известен, покажи пересчёт и укажи основание. При сомнении сохрани обе версии. Назови страницу и строку.';
 function styleExample(newer){
   return ['0 HEAD','1 SOUR DEMO','1 CHAR UTF-8','0 @I1@ INDI','1 _UID DEMO-STYLE','1 NAME Мария /Примерова/','1 BIRT',
     '2 DATE '+(newer?'@#DGREGORIAN@ 12 JAN 1916':'@#DJULIAN@ 30 DEC 1915'),'0 TRLR'].join('\n');
 }
 function familyExample(newer){
   const cards=newer?[
     ['N1','Нина /Пробная/','4 MAR 1904'],['N2','Анна /Пробная/','10 MAY 1908'],['N3','Степан /Пробный/','1879']
   ]:[
     ['A1','Степан /Пробный/','1878'],['A2','Анна /Пробная/','10 MAY 1908']
   ];
   return ['0 HEAD','1 SOUR DEMO','1 CHAR UTF-8',...cards.flatMap(([id,name,date])=>
    ['0 @'+id+'@ INDI','1 NAME '+name,'1 BIRT','2 DATE '+date,(name.startsWith('Степан')?'1 FAMS ':'1 FAMC ')+'@F1@']),
    '0 @F1@ FAM','1 HUSB '+(newer?'@N3@':'@A1@'),'1 CHIL '+(newer?'@N2@':'@A2@'),...(newer?['1 CHIL @N1@']:[]),'0 TRLR'].join('\n');
 }
 function scan(text,parser){
   const {people,families,ids}=parser.parse(text);
   const uids=new Map(),hints=new Map();
   function add(map,key,card){
     if(!map.has(key))map.set(key,[]);
     map.get(key).push(card);
   }
   const cards=people.map((p,i)=>{
     const names=read(p,['NAME']).map(n=>[n.value,...read(n,['GIVN','SURN','NPFX','NSFX','SPFX','NICK','_MARNM']).map(x=>[x.tag,x.value])]);
     const fact=(tags,sub)=>read(p,tags).flatMap(n=>values(n,[sub]).map(v=>[n.tag,v]));
     const fields=[[...names,...values(p,['_MARNM']).map(v=>['_MARNM',v])],values(p,['SEX'])];
     const dates={};
     for(const tags of [['BIRT'],['CHR','BAPM'],['DEAT']]){
       const events=read(p,tags),raw=events.length===1?read(events[0],['DATE']):[];
       if(raw.length===1&&!raw[0].kids.length)dates[fields.length]=[events[0].tag,raw[0].value];
       for(const sub of ['DATE','PLAC'])fields.push(fact(tags,sub));
     }
     const keys=[...new Set(values(p,['UID','_UID']).filter(Boolean))];
     const name=names[0]?.[0]||'';
     const hint=names.length===1&&name.replaceAll('/','').trim()&&fields[2].length===1&&fields[2][0][1]?
       JSON.stringify([name,fields[2][0][1]]):null;
     const c={number:i+1,line:p.line,name,keys,hint,fields,dates,adults:new Set()};
     for(const key of keys)add(uids,key,c);
     if(hint)add(hints,hint,c);
     return c;
   });
   const byId=new Map(people.map((p,i)=>[p.id,cards[i]]));
   for(const f of families){
     for(const child of f.children){
       if(!byId.has(child))throw Error('Проверьте ссылку на ребёнка в семье на строке '+f.line+'.');
       for(const adult of f.adults){
         if(ids.get(adult)?.tag!=='INDI')throw Error('Проверьте ссылку на взрослого в семье на строке '+f.line+'.');
         byId.get(child).adults.add(byId.get(adult));
       }
     }
   }
   return {uids,hints,cards};
 }
 function compare(before,after){
   const pairs=new Map(),matched=new Set(),rows=[];
   const unique=(map,k)=>map.get(k)?.length===1?map.get(k)[0]:null;
   const only=(src,dest,c)=>c.keys.length===1&&unique(src.uids,c.keys[0])===c&&!dest.uids.has(c.keys[0]);
   for(const a of before.cards){
     if(a.keys.length!==1||unique(before.uids,a.keys[0])!==a)continue;
     const b=unique(after.uids,a.keys[0]);
     if(b?.keys.length!==1)continue;
     pairs.set(a,b);matched.add(b);
   }
   function differences(a,b){
     const changes=[];
     for(const [i,key] of fields.entries())if(JSON.stringify(a.fields[i])!==JSON.stringify(b.fields[i]))changes.push(key);
     if(a.adults.size!==b.adults.size)changes.push('число взрослых в семьях ребёнка');
     else if([...a.adults].some(p=>!pairs.has(p))||[...b.adults].some(p=>!matched.has(p)))changes.push('взрослых в семьях ребёнка нужно сопоставить вручную');
     else if([...a.adults].some(p=>!b.adults.has(pairs.get(p))))changes.push('состав взрослых в семьях ребёнка');
     return changes;
   }
   for(const [a,b] of pairs){
     const changes=differences(a,b);
     if(changes.length)rows.push({kind:'changed',a,b,changes});
   }
   // A difference in dates defeats the exact name/date key. Only suggest
   // pairs with a unique full name AND an independently anchored relative.
   // Never propagate these suggestions as anchors for the next generation.
   const anchors=new Map(pairs),suggestions=new Map(),claimed=new Set();
   const usable=(src,dest,c)=>!c.keys.length||only(src,dest,c);
   const full=c=>c.name&&/^[^/]*\p{L}[^/]*\/[^/]*\p{L}[^/]*\/[^/]*$/u.test(c.name)&&
     !/\?|(?:^|[\s/])(?:UNKNOWN|N\.N\.|неизвестн\p{L}*|нет данных)(?:$|[\s/])/iu.test(c.name);
   function anchorDate(value){
     const m=/^(?:(\d{1,2}) ([A-Z]{3}) )?([1-9]\d{3})$/.exec(value);
     if(!m)return false;
     if(!m[1])return true;
     const month=months.indexOf(m[2]),year=+m[3];
     return month>=0&&+m[1]>=1&&+m[1]<=new Date(Date.UTC(year,month+1,0)).getUTCDate();
   }
   const noSexConflict=(a,b)=>{
     const x=a.fields[1],y=b.fields[1];
     return x.length<2&&y.length<2&&!(x.length&&y.length&&x[0]!==y[0]);
   };
   function index(cards){
     const named=new Map(),children=new Map();
     for(const c of cards){
       if(c.name)named.set(c.name,named.has(c.name)?null:c);
       for(const adult of c.adults){
         if(!children.has(adult))children.set(adult,new Set());
         children.get(adult).add(c);
       }
     }
     return {named,children};
   }
   const first=index(before.cards),second=index(after.cards);
   for(const a of before.cards){
     if(!a.hint||!full(a)||unique(before.hints,a.hint)!==a||!usable(before,after,a))continue;
     const b=unique(after.hints,a.hint);
     if(!b||!usable(after,before,b)||!noSexConflict(a,b))continue;
     if(!anchorDate(a.dates[2]?.[1]||'')||!b.dates[2])continue;
     anchors.set(a,b);
   }
   for(const a of before.cards){
     if(!a.hint||!a.dates[2]||!full(a)||first.named.get(a.name)!==a||!usable(before,after,a))continue;
     const b=second.named.get(a.name);
     if(!b?.hint||!b.dates[2]||!usable(after,before,b)||!noSexConflict(a,b)||a.hint===b.hint)continue;
     const childrenA=first.children.get(a)||new Set(),childrenB=second.children.get(b)||new Set();
     const support=[];
     for(const [role,left,right] of [['ребёнок',childrenA,childrenB],['взрослый',a.adults,b.adults]]){
       for(const p of left){
         const q=anchors.get(p);
         if(!q||!right.has(q)||p===a||q===b||!noSexConflict(p,q))continue;
         support.push({role,a:p.number,b:q.number,uid:pairs.has(p)});
       }
     }
     if(!support.length)continue;
     const sharedChildren=support.filter(s=>s.role==='ребёнок').length;
     suggestions.set(a,{kind:'family',a,b,support,other:[childrenA.size-sharedChildren,childrenB.size-sharedChildren],
       changes:differences(a,b)});
     claimed.add(b);
   }
   const possible=new Set(claimed);
   for(const a of before.cards){
     if(pairs.has(a))continue;
     if(suggestions.has(a)){rows.push(suggestions.get(a));continue}
     const b=a.hint&&unique(before.hints,a.hint)===a?unique(after.hints,a.hint):null;
     if(b&&!matched.has(b)){
       possible.add(b);
       const changes=differences(a,b);
       if(only(before,after,a))changes.push('старый код отсутствует в новом файле');
       if(only(after,before,b))changes.push('новый код отсутствует в старом файле');
       rows.push({kind:'hint',a,b,changes:changes.length?changes:null});
     }else rows.push({kind:only(before,after,a)?'old':'manual',a});
   }
   for(const b of after.cards)if(!matched.has(b)&&!possible.has(b))
     rows.push({kind:only(after,before,b)?'fresh':'manual',b});
   return {old:before.cards.length,fresh:after.cards.length,paired:pairs.size,rows};
 }
 const labels={family:'Дата рождения различается · проверить по семье',old:'Код только в старом файле',fresh:'Код только в новом файле',changed:'Проверить изменения',hint:'Совпали имя и дата · сверить вручную',manual:'Без пары · сверить вручную'};
 const summary=r=>'Карточек в старом файле — '+r.old+', в новом — '+r.fresh+'. Пар с общим уникальным кодом — '+r.paired+'.';
 const help='Сверьте фильтры выгрузки и сохраните обе копии. После импорта проверьте на сайте состав дерева, дубли, связи и видимость страниц, особенно у живых и исключённых людей. В файле нельзя проверить, скрыта ли страница на сайте.';
 function line(row,named=false){
   const part=(title,c)=>title+' № '+c.number+' (строка '+c.line+')'+(named&&c.name?' · '+c.name.replaceAll('/',''):'')+
     (named&&row.kind==='manual'&&c.fields[2].length?' · '+c.fields[2][0][1]:'');
   function describe(key){
     const idx=fields.indexOf(key);
     const note=advice(row,idx),suffix=note?' · '+note:'';
     if(!named)return key+suffix;
     if(key.includes('взрослых')){
       const list=c=>[...c.adults].map(a=>'№ '+a.number).join(', ')||'—';
       return key+' ('+list(row.a)+' → '+list(row.b)+')';
     }
     if(idx<0)return key;
     const show=c=>c.fields[idx].map(v=>{
       if(!Array.isArray(v))return v;
       if(idx===0)return v.flat().join(' ');
       const date=v[1].replace(/^(?:@#DJULIAN@|JULIAN) +/,'ст. ст. · ').replace(/^(?:@#DGREGORIAN@|GREGORIAN) +/,'н. ст. · ').replace(/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\b/g,m=>['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря']['JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.indexOf(m)/4]);
       return (v[0]==='CHR'?'CHR · ':v[0]==='BAPM'?'BAPM · ':'')+(idx%2===0?date:v[1]);
     }).join(', ')||'—';
     return key+' «'+show(row.a)+'» → «'+show(row.b)+'»'+suffix;
   }
   if(row.kind==='family'){
     const anchor=row.support[0];
     const through=anchor.role==='ребёнок'?'в обеих семьях есть ребёнок':'у обеих карточек в семье есть взрослый';
     const why=through+' № '+anchor.a+' и № '+anchor.b+' ('+(anchor.uid?'общий уникальный код':'совпали имя и дата рождения')+').';
     const different=row.other.some(Boolean)?' Детских карточек без сопоставления в первом файле — '+row.other[0]+', во втором — '+row.other[1]+'.':'';
     return [part('Первый файл',row.a),part('второй файл',row.b)].join(' → ')+' · '+row.changes.map(describe).join(', ')+'. Имя и фамилия записаны одинаково, '+why+different;
   }
   return [row.a&&part('Было',row.a),row.b&&part('Стало',row.b)].filter(Boolean).join(' → ')+(row.changes?' · '+row.changes.map(describe).join(', '):'');
 }
 function groups(result){
   return Object.entries(labels).map(([key,title])=>({title,items:result.rows.filter(r=>r.kind===key)})).filter(g=>g.items.length);
 }
 function markdown(result,demo=false){
   const out=['# Сравнение двух выгрузок GEDCOM'+(demo?' · учебный пример':''),'',summary(result),'',help,'',
     'Точное совпадение уникального UID или _UID связывает карточки для проверки. Номер означает порядок в соответствующем файле. Совпадение имени и даты рождения — только подсказка. Сравнение охватывает имя, пол, даты и места рождения, крещения и смерти, набор взрослых в семьях ребёнка. Документы и остальные поля не проверены.',''];
   if(result.rows.some(x=>x.kind==='family'))out.push(familyTip,'');
   for(const g of groups(result)){
     out.push('## '+g.title+' · '+g.items.length,'');
     for(const row of g.items)out.push('- [ ] '+line(row));
     out.push('');
   }
   if(hasDate(result))out.push('## Проверка даты по скану','',checkDate,'',
      '[Узнать цену сверки одной даты](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=move&via=geddatefile#sverka)','');
   return out.join('\n');
 }
 function example(newer){
   const cards=newer?[
     ['I1','Анна /Лесная/','04 NOV 1910','B'],['I2','Вера /Лесная/','1907','D'],['I7','Иван /Лесной/','1880','A']
   ]:[
     ['I1','Иван /Лесной/','1880','A'],['I2','Анна /Лесная/','04 NOV 1911','B'],['I3','Нина /Лесная/','1906','C']
   ];
   return ['0 HEAD','1 SOUR DEMO','1 CHAR UTF-8',...cards.flatMap(([id,name,date,key])=>
     ['0 @'+id+'@ INDI','1 _UID DEMO-'+key,'1 NAME '+name,'1 BIRT','2 DATE '+date]),'0 TRLR'].join('\n');
 }
 const familyTip='Это возможная пара без общего кода. Сначала сверьте по документу, кто кому приходится, затем проверьте дату рождения. Взрослый из семейной записи не обязательно биологический родитель. Дополнительные карточки могут оказаться повторами. Автоматического объединения нет.';
 return {scan,compare,familyExample,familyTip,groups,summary,line,help,markdown,example,styleExample,hasDate,calendar};
})();
if(typeof module!=='undefined')module.exports=GedDiff;
