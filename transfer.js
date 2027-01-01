'use strict';
// A single, offline implementation for the browser and the CLI.
const Transfer=(()=>{
 const MAX=6*1024*1024;
 function decode(bytes){
   if(bytes.byteLength>MAX)throw Error('Для переноса выберите ветку до 6 МБ.');
   const v=new Uint8Array(bytes instanceof ArrayBuffer?bytes:bytes.buffer,bytes.byteOffset||0,bytes.byteLength);
   const code=v[0]===255&&v[1]===254?'utf-16le':v[0]===254&&v[1]===255?'utf-16be':'utf-8';
   try{return new TextDecoder(code,{fatal:true}).decode(v).replace(/\r\n?/g,'\n')}
   catch{throw Error('Нужен GEDCOM в UTF-8 или UTF-16 с меткой кодировки.')}
 }
 const many=(r,t)=>r?.kids.filter(x=>x.tag===t)||[];
 const one=(r,t)=>many(r,t)[0];
 const get=(r,t)=>one(r,t)?.value||'';
 function structure(text){
   const roots=[],stack=[],ids=new Map(),stats=new Map();
   if(text.length>MAX||text.includes('\0'))throw Error('Проверьте размер и кодировку GEDCOM.');
   let count=0;
   for(const [i,s] of text.split('\n').entries()){
     if(!s.trim())continue;
     const m=/^(\d{1,2}) +(?:(@[^@\s]{1,120}@) +)?([A-Za-z0-9_]+)(?: +(.*))?$/.exec(s.trim());
     if(!m||s.length>10000||+m[1]>stack.length||++count>150000)throw Error('Проверьте структуру GEDCOM у строки '+(i+1)+'.');
     const level=+m[1],node={id:m[2],tag:m[3].toUpperCase(),value:(m[4]||'').trim(),line:i+1,kids:[]};
     if(level)stack[level-1].kids.push(node);else{
       roots.push(node);
       if(node.id&&ids.has(node.id))throw Error('Повтор идентификатора в строке '+node.line+'.');
       if(node.id)ids.set(node.id,node);
     }
     stack.length=level;stack.push(node);
     stats.set(node.tag,(stats.get(node.tag)||0)+1);
   }
   if(roots[0]?.tag!=='HEAD'||roots.at(-1)?.tag!=='TRLR'||stats.get('HEAD')!==1||stats.get('TRLR')!==1)throw Error('Нужен полный текстовый файл .ged с началом HEAD и концом TRLR.');
   const enc=get(roots[0],'CHAR');
   if(enc&&!/^(UTF-?8|UNICODE|UTF-?16|ASCII)$/i.test(enc))throw Error('Сохраните копию GEDCOM в UTF-8.');
   return {roots,ids,stats};
 }
 function attachmentRows(text){
   // A multimedia inventory is not evidence that the file can be imported.
   const {roots,ids}=structure(text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'));
   return mediaChecklist(roots,ids,0);
 }
 function parse(text,reviewOnly=false){
   const {roots,ids,stats}=structure(text);
   const people=roots.filter(x=>x.tag==='INDI'),families=roots.filter(x=>x.tag==='FAM');
   if(!people.length)throw Error('В GEDCOM нет карточек людей. Выберите выгрузку с данными дерева.');
   if(people.length>(reviewOnly?5000:2000)||families.length>(reviewOnly?25000:6000))throw Error('Нужна ветка от 1 до 2 000 человек и до 6 000 семей.');
   const version7=/^7(?:\.\d+){0,2}$/.test(get(one(roots[0],'GEDC'),'VERS'));
   let anonymous=0,emptyPointers=0;
   if(version7&&ids.has('@VOID@'))throw Error('В GEDCOM 7 пустая ссылка не может служить номером карточки.');
   for(const rec of people.concat(families)){
     if(!rec.id){
       if(!version7)throw Error('Нет номера карточки на строке '+rec.line+'.');
       // GEDCOM 7 permits unreferenced records without an Xref. Symbols
       // cannot collide with any real or missing textual pointer.
       rec.id=Symbol();ids.set(rec.id,rec);anonymous++;
     }
     if(version7){
       const roles=rec.tag==='FAM'?['HUSB','WIFE','CHIL']:['FAMC','FAMS'];
       rec.kids=rec.kids.filter(t=>{
         if(t.value!=='@VOID@'||!roles.includes(t.tag))return true;
         emptyPointers++;return false;
       });
     }
   }
   for(const f of families){
     f.children=new Set(many(f,'CHIL').map(x=>x.value));
     f.adults=new Set([...many(f,'HUSB'),...many(f,'WIFE')].map(x=>x.value));
   }
   for(const r of people){
     r.childRefs=new Map();r.adoptions=new Map();
     r.special=r.kids.some(t=>/^_(FREL|MREL|REL|PEDI)/.test(t.tag));
     for(const a of many(r,'ADOP')){
       const id=get(a,'FAMC');
       if(!id||r.adoptions.has(id)||many(a,'FAMC').length!==1)r.special=true;
       r.adoptions.set(id,a);
     }
     for(const item of [...many(r,'FAMC'),...many(r,'FAMS')]){
     const f=ids.get(item.value);
     if(f?.tag!=='FAM'||!(item.tag==='FAMC'?f.children:f.adults).has(r.id))
       throw Error('Несогласованная ссылка на семью в строке '+item.line+'. Проверьте выгрузку.');
     if(item.tag==='FAMC'){
       if(!r.childRefs.has(f.id))r.childRefs.set(f.id,[]);
       r.childRefs.get(f.id).push(item);
     }
     }
     for(const key of r.adoptions.keys())if(!ids.get(key)?.children?.has(r.id))r.special=true;
   }
   return {people,families,ids,stats,roots,anonymous,emptyPointers};
 }
 // A household, an adoption and a birth are different facts. A note can
 // flag a conflict but cannot establish a relationship or identify an adult.
 function roleChecks({people,families,ids}){
   const flags=new Map(),notes=new Map();
   const role=/(?:^|[^\p{L}])(?:отчим[а-яё]*|мачех[а-яё]*|пасын(?:окъ?|к[а-яё]*)|падчериц[а-яё]*|не[ -]?родн[а-яё]* (?:отец|мать|сын|дочь|родител[а-яё]*)|при[её]мн[а-яё]* (?:отецъ?|отц[а-яё]+|мать|матер[а-яё]+|сын[а-яё]*|дочь|дочер[а-яё]+|реб[её]н[а-яё]+|родител[а-яё]*|семь[а-яё]*|сем[её]й[а-яё]*)|усыновл[а-яё]*|удочер[а-яё]*|опекун[а-яё]*|step[ -]?(?:child|father|mother|parent|daughter|son)|foster(?:ed)?|guardian|adopt(?:ive|ed|ion))(?=$|[^\p{L}])/iu;
   function note(n){
     const target=ids.get(n.value);
     const source=['NOTE','SNOTE'].includes(target?.tag)?target:n;
     if(!notes.has(source)){
       const parts=[source.value];
       for(const part of source.kids)if(['CONC','CONT'].includes(part.tag))parts.push((part.tag==='CONT'?' ':'')+part.value);
       notes.set(source,role.test(parts.join('').replace(/\s+/gu,' ')));
     }
     return notes.get(source);
   }
   function reason(child,f,c){
     const refs=child.childRefs.get(f.id)||[],ref=refs[0];
     const status=many(ref,'STAT'),pedi=many(ref,'PEDI');
     const adoption=child.adoptions.get(f.id);
     if(status.length>1||status.some(s=>s.value.toLowerCase()!=='proven'))return 'status';
     if(adoption&&(adoption.value&&adoption.value.toUpperCase()!=='Y'||many(one(adoption,'FAMC'),'ADOP').length!==1||get(one(adoption,'FAMC'),'ADOP')!=='BOTH'))return 'adoption';
     if(child.special||c.kids.length||refs.length>1||ref?.kids.some(n=>/REL|^_PEDI/u.test(n.tag)))return 'custom';
     if(pedi.length>1||pedi.some(n=>!['birth','adopted'].includes(n.value.toLowerCase())||n.kids.some(p=>p.tag==='PHRASE'&&note(p))))return 'custom';
     if(ref?.kids.some(n=>['NOTE','SNOTE'].includes(n.tag)&&note(n))||status.some(n=>n.kids.some(p=>p.tag==='PHRASE'&&note(p))))return 'note';
   }
   for(const f of families)for(const c of many(f,'CHIL')){
     const child=ids.get(c.value);
     if(child?.tag!=='INDI')continue;
     const kind=reason(child,f,c);
     if(kind)flags.set(c,{kind,child:child.id,reference:child.childRefs.get(f.id)?.[0]?.line||c.line});
   }
   return flags;
 }
 const reasons={
   status:'Статус связи оспорен, не распознан или указан несколько раз.',
   adoption:'Неясно, кто из взрослых усыновил ребёнка. Сверьте участников и акт.',
   custom:'В файле особый тип связи или несколько указаний. Сверьте роль каждого взрослого.',
   note:'В примечании к связи есть указание на особую роль в семье. Проверьте текст целиком.'
 };
 function reviewChildren(text){
   return new Set([...roleChecks(parse(text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim(),true)).values()].map(r=>r.child));
 }
 function date(s){
   const match=/^(\d{1,2}) ([A-Z]{3}) (\d{4})$/.exec(s);
   if(!match)return s;
   const mo='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').indexOf(match[2])+1;
   return mo?[match[1].padStart(2,'0'),String(mo).padStart(2,'0'),match[3]].join('.'):s;
 }
 // Keep only line numbers and fixed labels. Never follow URLs or read files.
 function mediaChecklist(roots,ids,offset){
   const rows=[];
   function add(item,kind){rows.push({line:item.line+offset,kind})}
   function file(item){
     const path=item.value;
     if(!path||item.kids.some(n=>n.tag==='CONT'||n.tag==='CONC'))add(item,'review');
     else if(/^https?:\/\/[^\s/]/i.test(path))add(item,'web');
     else if(/^(?:[a-z]:[\\/]|file:)/i.test(path)||!/^([a-z][a-z0-9+.-]*:|[\\/]{2}|@)/i.test(path))add(item,'path');
     else add(item,'review');
   }
   function walk(node){
     if(node.tag==='OBJE'){
       const files=many(node,'FILE');
       if(node.value){
         const ref=ids.get(node.value);
         if(ref?.tag!=='OBJE'||ref.value||files.length)add(node,'review');
       }else if(!files.length)add(node,'review');
       for(const entry of files){
         file(entry);
         for(const translated of many(entry,'TRAN'))file(translated);
       }
     }
     for(const child of node.kids)walk(child);
   }
   for(const root of roots)if(root.tag!=='HEAD')walk(root);
   return rows.sort((a,b)=>a.line-b.line);
 }
 const mediaLabels={
   web:'Ссылка в интернете. Сохраните оригинал из знакомого сервиса, пока есть доступ.',
   path:'Путь к файлу. Сверьте его с папкой снимков или содержимым архива.',
   review:'Проверьте описание вложения в исходном дереве. Путь может отсутствовать или иметь другой формат.'
 };
 function mediaMarkdown(rows){
   if(!rows.length)return '';
   return ['# Вложения перед переносом дерева','',
     'Откройте копию GEDCOM в текстовом редакторе с нумерацией строк. Отметьте сохранённые вложения. Один файл может встречаться несколько раз.',
     'Список не подтверждает наличие снимков. Адреса и имена файлов исключены.','',
     ...rows.map(({line,kind})=>'- [ ] Строка '+line+' · '+mediaLabels[kind]),''].join('\n');
 }
 async function convert(text,inspect){
   text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
   const offset=(text.slice(0,text.length-text.trimStart().length).match(/\n/g)||[]).length;
   text=text.trim();
   const {people,families,ids,stats,roots,anonymous,emptyPointers}=parse(text);
   const attachments=mediaChecklist(roots,ids,offset),marriages=new Map();
   const flags=roleChecks({people,families,ids}),reviews=[];
   const childFamilies=new Map();
   for(const f of families)for(const c of many(f,'CHIL')){
     if(!childFamilies.has(c.value))childFamilies.set(c.value,new Set());
     childFamilies.get(c.value).add(f.id);
   }
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
   const prefix='person-ged-'+Array.from(new Uint8Array(digest).slice(0,12),b=>b.toString(16).padStart(2,'0')).join('')+'-';
   const byId=new Map(),warnings=new Set(),seen=new Set(),parents=new Map();
   if(anonymous)warnings.add('GEDCOM 7 · записей без кода — '+anonymous+'. Учитываем их отдельно, без сопоставления по имени.');
   if(emptyPointers)warnings.add('GEDCOM 7 · пустых ссылок на семью или человека — '+emptyPointers+'. По ним связи не добавлялись.');
   const changes={version:3,people:[],links:[],profiles:{},albums:{},evidence:{},trash:{}};
   for(const [i,r] of people.entries()){
     const n=one(r,'NAME'),pieces=(n?.value||'').split('/');
     const surname=get(n,'SURN')||pieces[1]||'';
     const name=(n?.value.replaceAll('/',' ')||[get(n,'GIVN'),surname].join(' ')).replace(/\s+/g,' ').trim();
     const born=one(r,'BIRT'),dead=one(r,'DEAT'),b=date(get(born,'DATE')),d=date(get(dead,'DATE'));
     if(dead?.value==='N'&&d)throw Error('Противоречие в дате смерти в строке '+dead.line+'.');
     const dates=b&&d?b+' — '+d:b|| (d?'ум. '+d:'');
     if(!name)warnings.add('Есть карточки без имени. Вместо имени указан номер строки.');
     if(['BIRT','DEAT','NAME','RESI','OCCU'].some(k=>many(r,k).length>1))warnings.add('Есть варианты имён или событий. В карточку попал первый вариант.');
     const profile={name:name||'Без имени · строка '+r.line,surname:surname.trim(),dates,place:get(born,'PLAC'),
       status:d||dead?.value==='Y'?'deceased':'unknown',sex:new Map([['M','male'],['F','female'],['X','other']]).get(get(r,'SEX'))||'',
       residence:get(one(r,'RESI'),'PLAC'),occupation:get(r,'OCCU'),note:'GEDCOM · карточка со строки '+r.line+(get(dead,'PLAC')?'\nМесто смерти по выгрузке — '+get(dead,'PLAC'):'')};
     // Only explicit married names. Do not infer identity or maiden names from parentheses.
     const married=[...new Set([...many(n,'_MARNM'),...many(r,'_MARNM')].map(v=>v.value).filter(Boolean))];
     if(married.length)profile.note+='\nФамилия в браке по GEDCOM — '+married.join(', ');
     for(const [k,max] of Object.entries({name:120,surname:60,place:160,dates:100,residence:160,occupation:1800,note:4000}))
       if(profile[k].length>max)throw Error('Слишком длинное поле в карточке со строки '+r.line+'. Сократите его в копии файла.');
     const id=prefix+(i+1);
     if(married.length)marriages.set(id,married.join(', '));
     byId.set(r.id,id);changes.people.push({id,anchor:'',profile});
   }
   function connect(a,b,type){
     if(!a||!b||a===b)throw Error('В файле есть ссылка на отсутствующую карточку или на самого себя.');
     const key=(type==='partner'?[a,b].sort():[a,b]).join('/');
     if(seen.has(type+key))return;
     if(type!=='partner'){
       if(seen.has((type==='parent'?'adoptive':'parent')+key))throw Error('Одна связь помечена сразу двумя разными способами. Сверьте тип родства.');
       if(!parents.has(b))parents.set(b,[]);
       parents.get(b).push(a);
     }
     seen.add(type+key);changes.links.push({a,b,type});
     if(changes.links.length>12000)throw Error('Выберите ветку до 12 000 связей.');
   }
   for(const f of families){
     if(many(f,'HUSB').length>1||many(f,'WIFE').length>1)throw Error('Неоднозначная семейная пара на строке '+f.line+'.');
     const adults=['HUSB','WIFE'].map(k=>one(f,k)).filter(Boolean);
     for(const a of adults)if(!byId.has(a.value))throw Error('Нет родителя из строки '+a.line+'.');
     if(adults.length===2)connect(...adults.map(a=>byId.get(a.value)),'partner');
     if(f.children.size!==many(f,'CHIL').length)throw Error('Повтор ребёнка в семье на строке '+f.line+'.');
     for(const c of many(f,'CHIL')){
       const child=ids.get(c.value);
       if(child?.tag!=='INDI')throw Error('Нет ребёнка из строки '+c.line+'.');
       const refs=child.childRefs.get(f.id)||[];
       const ped=get(refs[0],'PEDI').toLowerCase();
       const adoption=child.adoptions.get(f.id);
       const flag=flags.get(c);
       if(flag){
         const line=c.line+offset,reference=flag.reference+offset;
         const message='Строки '+reference+' и '+line+' · '+reasons[flag.kind]+' Связь с родителями отложена.';
         warnings.add(message);
         reviews.push({line,reference,reason:flag.kind,message});
         continue;
       }
       if((!ped&&childFamilies.get(c.value).size>1)||(adoption&&ped==='birth')){
         warnings.add('Строка '+c.line+' · нестандартное или спорное родство оставлено для ручной проверки.');continue;
       }
       if(!adults.length)warnings.add('Строка '+c.line+' · в семье не указаны родители.');
       for(const a of adults)connect(byId.get(a.value),byId.get(c.value),ped==='adopted'||adoption?'adoptive':'parent');
     }
   }
   const marks=new Map();
   function visit(id){
     if(marks.get(id)===1)throw Error('Человек оказался собственным предком. Проверьте связи.');
     if(marks.has(id))return;
     marks.set(id,1);for(const parent of parents.get(id)||[])visit(parent);marks.set(id,2);
   }
   for(const id of byId.values())visit(id);
   const counts={families:families.length,media:attachments.filter(row=>row.kind!=='review').length,notes:stats.get('NOTE')||0,sources:people.concat(families).reduce((n,r)=>n+many(r,'SOUR').length+r.kids.reduce((m,e)=>m+many(e,'SOUR').length,0),0)};
   const result={changes,warnings:[...warnings],counts,attachments,marriages,reviews};
   if(typeof inspect==='function')result.lineage=inspect({people,ids,changes,byId,childFamilies,offset,source:get(roots[0],'SOUR')});
   return result;
 }
 return {decode,parse,convert,MAX,attachmentRows,mediaLabels,mediaMarkdown,reviewChildren};
})();
if(typeof module!=='undefined')module.exports=Transfer;

