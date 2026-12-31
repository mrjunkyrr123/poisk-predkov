'use strict';
// A person can occur on both sides of the family. Remove one CSV link by default, or all links for a pair on request.
// The CSV stays read-only. The ordinary report carries only counts and CSV lines.
const BranchImpact=(()=>{
 const csv=typeof module!=='undefined'&&module.exports?require('./kin-check.js'):KinCheck;
 const states=new Set(['hypothesis','unresolved','single-source','corroborated','strongly-corroborated','contradicted']);
 const validId=s=>s.length>0&&s.length<=160&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s);
 function read(text){
  const {keys,rows}=csv.parse(text);
  if(!['relationship_id','person_a_id','person_b_id','relationship_type','status'].every(k=>keys.includes(k)))throw Error('Выберите relationship-register.csv с исходными заголовками, разделитель — запятая.');
  const ids=new Map(),names=[],seen=new Set(),pairs=new Map();
  function index(s){
   if(!ids.has(s)){ids.set(s,names.length);names.push(s)}
   return ids.get(s);
  }
  let excluded=0;
  for(const {line,data:r} of rows){
   if(r.relationship_type!=='parent-of')continue;
   if(!r.relationship_id||seen.has(r.relationship_id))throw Error('Проверьте номер связи в строке '+line+'.');
   seen.add(r.relationship_id);
   if(!states.has(r.status))throw Error('Уточните статус родительской связи в строке '+line+'.');
   if(r.status==='contradicted'){excluded++;continue}
   if(!validId(r.person_a_id)||!validId(r.person_b_id))throw Error('Проверьте идентификаторы людей в строке '+line+'.');
   const parent=index(r.person_a_id),child=index(r.person_b_id),key=child+':'+parent;
   if(parent===child)throw Error('Человек указан собственным родителем в строке '+line+'.');
   if(!pairs.has(key))pairs.set(key,{child,parent,entries:[]});
   pairs.get(key).entries.push({line,status:r.status});
  }
  if(!pairs.size)throw Error('Нужны строки parent-of, не помеченные contradicted.');
  const outgoing=names.map(()=>[]),inDegree=new Int32Array(names.length);
  for(const e of pairs.values()){outgoing[e.child].push(e);inDegree[e.parent]++}
  const starts=names.filter((_,i)=>!inDegree[i]&&outgoing[i].length);
  return {names,ids,outgoing,starts,excluded};
 }
 function run(g,person,includeSingle=false,byPair=false){
  const {names,ids,outgoing}=g,n=names.length,start=ids.get(person);
  if(start===undefined)throw Error('Укажите точный идентификатор человека из этой таблицы.');
  if(!outgoing[start].length)throw Error('Для этого человека нет строк с родителями. Выберите ребёнка из поля person_b_id.');
  // Traverse from child to parent, counting only predecessors reachable from the subject.
  const visited=new Uint8Array(n),incoming=new Int32Array(n),all=[start];
  visited[start]=1;
  for(const child of all)for(const {parent} of outgoing[child]){
   incoming[parent]++;
   if(!visited[parent]){visited[parent]=1;all.push(parent)}
  }
  const left=incoming.slice(),order=[],open=[];
  if(!left[start])order.push(start);
  const supported=new Uint8Array(n);supported[start]=1;
  const depth=new Int32Array(n),pred=new Int32Array(n).fill(-1),children=names.map(()=>[]);
  const up=Array.from({length:Math.ceil(Math.log2(n))+1},()=>new Int32Array(n));
  function lca(a,b){
   if(depth[a]<depth[b])[a,b]=[b,a];
   let delta=depth[a]-depth[b];
   for(let j=0;delta;j++,delta>>=1)if(delta&1)a=up[j][a];
   if(a===b)return a;
   for(let j=up.length-1;j>=0;j--)if(up[j][a]!==up[j][b]){a=up[j][a];b=up[j][b]}
   return up[0][a];
  }
  // In a DAG the immediate dominator is the LCA of all predecessors.
  // A pair can cut the last path only at a parent with a single reachable predecessor.
  const pending=s=>s==='hypothesis'||s==='unresolved'||(includeSingle&&s==='single-source');
  const strong=s=>s==='corroborated'||s==='strongly-corroborated';
  for(const v of order){
   const d=v===start?start:pred[v];
   if(v!==start){depth[v]=depth[d]+1;children[d].push(v)}
   up[0][v]=d;
   for(let j=1;j<up.length;j++)up[j][v]=up[j-1][up[j-1][v]];
   for(const e of outgoing[v]){
    const p=e.parent;
    if(e.entries.some(r=>pending(r.status)))open.push(e);
    if(supported[v]&&e.entries.some(r=>strong(r.status)))supported[p]=1;
    pred[p]=pred[p]===-1?v:lca(pred[p],v);
    if(!--left[p])order.push(p);
   }
  }
  if(order.length!==all.length)throw Error('В выбранной ветке есть цикл. Проверьте направление связей от ребёнка к родителю.');
  // Store every subtree as a slice instead of materialising quadratic lists.
  const stack=[start],sequence=[],at=new Int32Array(n),size=new Int32Array(n).fill(1);
  while(stack.length){
   const v=stack.pop();at[v]=sequence.length;sequence.push(v);
   for(const p of children[v])stack.push(p);
  }
  for(let i=sequence.length-1;i>0;i--){const v=sequence[i];size[up[0][v]]+=size[v]}
  const links=[];
  for(const e of open){
   const pairCount=incoming[e.parent]===1?size[e.parent]:0;
   const parallel=e.entries.length-1;
   function add(lines,status,count){
    links.push({lines,status,count,pairCount,parallel:byPair?0:parallel,
     supportedAlternative:!count&&!!supported[e.parent],
     people:()=>sequence.slice(at[e.parent],at[e.parent]+count).map(i=>names[i]),
     parent:names[e.parent],child:names[e.child]});
   }
   if(byPair){
    add(e.entries.map(r=>r.line),[...new Set(e.entries.map(r=>r.status))].join(' / '),pairCount);
   }else{
    for(const r of e.entries)if(pending(r.status))add([r.line],r.status,parallel?0:pairCount);
   }
  }
  links.sort((a,b)=>b.count-a.count||a.lines[0]-b.lines[0]);
  return {person,ancestors:all.length-1,links,excluded:g.excluded,includeSingle,byPair};
 }
 const label=e=>(e.lines.length===1?'Строка ':'Строки ')+e.lines.join(', ')+' · '+e.status;
 const reason=e=>e.parallel?'Если убрать только эту строку, связь сохранится. Других строк с этой парой — '+e.parallel+'. Если убрать все строки пары, число потерянных предков — '+e.pairCount+'. Повтор сам по себе не подтверждает родство.':e.count?'Число людей, связь с которыми прервётся — '+e.count+'.':e.supportedAlternative?'Никто не потеряет связь. Есть другой путь только через связи со статусом corroborated или strongly-corroborated.':'Никто не потеряет связь. Другой путь тоже нуждается в проверке.';
 const caution=byPair=>(byPair?'Убираем все строки одной пары сразу, включая уже подтверждённые.':'Убираем только одну строку за раз. Остальные строки той же пары сохраняются.')+' Числа нельзя складывать. Считаем только пути в этой таблице. Без реестра людей нельзя выявить отсутствующие карточки или опечатки в идентификаторах.';
 function markdown(x){
  return ['# Какую родительскую связь проверить первой','',
   'Людей в восходящих ветках — '+x.ancestors+'. Связей в списке — '+x.links.length+'.',
   'Рассмотрены hypothesis и unresolved'+(x.includeSingle?', а также single-source':'')+'. Строки contradicted исключены. Нумерация с заголовком, включая переносы в полях.',
   '',caution(x.byPair),'','Учитываем parent-of, включая юридические связи. Сохранение пути не доказывает родство.','',...x.links.flatMap(e=>['## '+label(e),'',reason(e),'']),
   '## Задание для ИИ','','Открой выбранную строку в relationship-register.csv и проверь другие строки той же пары. Различай юридическое и биологическое родство. Выпиши дословно, кто назван родителем и ребёнком, со ссылкой на документ, лист и строку. Отдели копии от независимых источников. Проверь, сохраняется ли родство по другой ветке. Не повышай статус из-за числа зависимых людей. Дерево и таблицы не изменяй.',''].join('\n');
 }
 return {read,run,label,reason,caution,markdown};
})();
if(typeof module!=='undefined'&&module.exports){
 module.exports=BranchImpact;
 if(require.main===module)try{
  const [file,id,...opts]=process.argv.slice(2);
  if(!file||!id||opts.some(o=>o!=='--single'&&o!=='--pairs'&&!/^--line=[1-9]\d*$/.test(o))||opts.filter(o=>o.startsWith('--line=')).length>1)
   throw Error('node branch-impact.js relationship-register.csv P-0001 [--single] [--pairs] [--line=2]');
  const fs=require('node:fs'),kc=require('./kin-check.js'),stat=fs.statSync(file);
  if(!stat.isFile()||stat.size>kc.limit)throw Error('Укажите CSV до 6 МБ.');
  const x=BranchImpact.run(BranchImpact.read(kc.decode(fs.readFileSync(file))),id,opts.includes('--single'),opts.includes('--pairs'));
  const arg=opts.find(o=>o.startsWith('--line='));
  if(!arg)process.stdout.write(BranchImpact.markdown(x));
  else{
   const e=x.links.find(e=>e.lines.includes(Number(arg.slice(7))));
   if(!e)throw Error('Проверьте номер строки и отбор по статусу.');
   process.stdout.write(JSON.stringify({lines:e.lines,child:e.child,parent:e.parent,status:e.status,count:e.count,mode:x.byPair?'pair':'row',pairCount:e.pairCount,people:e.people()})+'\n');
  }
 }catch(e){console.error(e.code?'Не удалось прочитать файл.':e.message);process.exitCode=1}
}