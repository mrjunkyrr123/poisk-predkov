'use strict';
// Pair records within two extracts. Local GEDCOM pointers never identify a person across files.
const GedDiff=(()=>{
 const fields=['имя','пол','дата рождения','место рождения','дата крещения','место крещения','дата смерти','место смерти'];
 const read=(node,tags)=>node.kids.filter(n=>tags.includes(n.tag));
 const values=(node,tags)=>read(node,tags).map(n=>n.value);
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
     for(const tags of [['BIRT'],['CHR','BAPM'],['DEAT']])for(const sub of ['DATE','PLAC'])fields.push(fact(tags,sub));
     const keys=[...new Set(values(p,['UID','_UID']).filter(Boolean))];
     const name=names[0]?.[0]||'';
     const hint=names.length===1&&name.replaceAll('/','').trim()&&fields[2].length===1&&fields[2][0][1]?
       JSON.stringify([name,fields[2][0][1]]):null;
     const c={number:i+1,line:p.line,name,keys,hint,fields,adults:new Set()};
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
   const possible=new Set();
   for(const a of before.cards){
     if(pairs.has(a))continue;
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
 const labels={old:'Код только в старом файле',fresh:'Код только в новом файле',changed:'Проверить изменения',hint:'Совпали имя и дата · сверить вручную',manual:'Без пары · сверить вручную'};
 const summary=r=>'Карточек в старом файле — '+r.old+', в новом — '+r.fresh+'. Пар с общим уникальным кодом — '+r.paired+'.';
 const help='Сверьте фильтры выгрузки и сохраните обе копии. После импорта проверьте на сайте состав дерева, дубли, связи и видимость страниц, особенно у живых и исключённых людей. В файле нельзя проверить, скрыта ли страница на сайте.';
 function line(row,named=false){
   const part=(title,c)=>title+' № '+c.number+' (строка '+c.line+')'+(named&&c.name?' · '+c.name.replaceAll('/',''):'')+
     (named&&row.kind==='manual'&&c.fields[2].length?' · '+c.fields[2][0][1]:'');
   function describe(key){
     const idx=fields.indexOf(key);
     if(!named)return key;
     if(key.includes('взрослых')){
       const list=c=>[...c.adults].map(a=>'№ '+a.number).join(', ')||'—';
       return key+' ('+list(row.a)+' → '+list(row.b)+')';
     }
     if(idx<0)return key;
     const show=c=>c.fields[idx].map(v=>{
       if(!Array.isArray(v))return v;
       if(idx===0)return v.flat().join(' ');
       const date=v[1].replace(/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\b/g,m=>['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря']['JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.indexOf(m)/4]);
       return (v[0]==='CHR'?'CHR · ':v[0]==='BAPM'?'BAPM · ':'')+(idx%2===0?date:v[1]);
     }).join(', ')||'—';
     return key+' «'+show(row.a)+'» → «'+show(row.b)+'»';
   }
   return [row.a&&part('Было',row.a),row.b&&part('Стало',row.b)].filter(Boolean).join(' → ')+(row.changes?' · '+row.changes.map(describe).join(', '):'');
 }
 function groups(result){
   return Object.entries(labels).map(([key,title])=>({title,items:result.rows.filter(r=>r.kind===key)})).filter(g=>g.items.length);
 }
 function markdown(result,demo=false){
   const out=['# Сравнение двух выгрузок GEDCOM'+(demo?' · учебный пример':''),'',summary(result),'',help,'',
     'Точное совпадение уникального UID или _UID связывает карточки для проверки. Номер означает порядок в соответствующем файле. Совпадение имени и даты рождения — только подсказка. Сравнение охватывает имя, пол, даты и места рождения, крещения и смерти, набор взрослых в семьях ребёнка. Документы и остальные поля не проверены.',''];
   for(const g of groups(result)){
     out.push('## '+g.title+' · '+g.items.length,'');
     for(const row of g.items)out.push('- [ ] '+line(row));
     out.push('');
   }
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
 return {scan,compare,groups,summary,line,help,markdown,example};
})();
if(typeof module!=='undefined')module.exports=GedDiff;
