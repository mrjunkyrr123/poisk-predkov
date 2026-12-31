'use strict';
// Traverses only parent links retained by Lineage.index. No profile text is needed.
const SharedRoots=(()=>{
 function compare(edges,a,b,includeAdopted=false){
   if(a===b)return [];
   const up=new Map();
   for(const e of edges){
     if(e.adopted&&!includeAdopted)continue;
     if(!up.has(e.child))up.set(e.child,[]);
     up.get(e.child).push(e);
   }
   function walk(start){
     const queue=[start],via=new Map([[start,null]]);
     for(const id of queue)for(const e of up.get(id)||[]){
       if(via.has(e.parent))continue;
       queue.push(e.parent);via.set(e.parent,e);
     }
     function path(id){
       const result=[];
       while(via.get(id)){
         const e=via.get(id);
         result.push(e);id=e.child;
       }
       return result.reverse();
     }
     return {queue,via,path};
   }
   const x=walk(a),y=walk(b);
   const shared=x.queue.filter(n=>y.via.has(n));
   // Every parent of a shared card is shared too. Keep only the first
   // junctions in the partial order, even when generations overlap.
   const higher=new Set();
   for(const n of shared)for(const e of up.get(n)||[])higher.add(e.parent);
   return shared.filter(n=>!higher.has(n)).map(number=>({
      number,paths:[x.path(number),y.path(number)]
   })).sort((p,q)=>length(p)-length(q)||p.number-q.number);
 }
 function length(pair){return pair.paths[0].length+pair.paths[1].length}
 function kind(pair){
   const [a,b]=pair.paths.map(p=>p.length);
   if(pair.paths.some(p=>p.some(e=>e.adopted)))return 'Ветви сходятся через приёмное родство';
   if(!a||!b)return 'Прямая линия · один человек указан предком другого';
   if(a!==b)return 'Разное число поколений до общей карточки';
   return ['','Общий родитель','Двоюродное родство','Троюродное родство','Четвероюродное родство','Пятиюродное родство','Шестиюродное родство'][a]||'До общего предка по '+a+' шагов';
 }
 function hint(e){
   const lines=e.refs.map(r=>r.line);
   return '№ '+e.child+' → '+(e.adopted?'приёмный родитель ':'родитель ')+'№ '+e.parent+
     ' · строки карточек '+e.childLine+' и '+e.parentLine+
     (lines.length?' · строки источников '+lines.join(', ')+(e.review?' · проверить ссылку или оценку':''):' · нужна запись '+(e.adopted?'об усыновлении':'о рождении или крещении'));
 }
 const note='Гипотеза по структуре дерева. Показан один из кратчайших путей с каждой стороны. Ссылка в файле сама по себе родство не доказывает.';
 function markdown(pair,includeAdopted,demo){
   const out=['# Две ветки к карточке № '+pair.number,'',kind(pair)+'. '+note,'',
    demo==='m148'?'Верхние Серги. ГАСО, ф. 6, оп. 11, д. 403, л. 68 об. — 69, М148. https://metriki.gaso-ural.ru/show/images/1344012/ Отдельно найдите записи о рождении старших детей.':demo?'Учебный пример. Все люди и ссылки вымышлены.':'Номера относятся к порядку карточек в этом файле.',
    includeAdopted?'Приёмные связи включены.':'Явно указанные приёмные связи исключены.',''];
   pair.paths.forEach((path,i)=>{
     out.push('## Ветка '+(i?'Б':'А')+' · шагов '+path.length,'');
     if(!path.length)out.push('Исходная карточка № '+pair.number+'.');
     for(const e of path)out.push('- [ ] '+hint(e));
     out.push('');
   });
   return out.concat('## Задание для ИИ','',
    'Сверь каждую пару отдельно по предоставленным документам. Для каждого шага укажи дословную цитату о родстве, вид документа, архивный шифр и лист. Раздели родителей, приёмных родителей и свидетелей. Не объединяй людей по одному имени. Проверь, что обе цепочки ведут к одному человеку. Если документа нет, оставь шаг открытым и предложи, какую запись запросить.','').join('\n');
 }
 function record(){
   return `0 HEAD
1 SOUR RODOSLOVNAYA
1 GEDC
2 VERS 5.5.1
2 FORM LINEAGE-LINKED
1 CHAR UTF-8
0 @I1@ INDI
1 NAME Михаил
2 GIVN Михаил
1 FAMC @F1@
1 CHR
2 SOUR @D1@
3 PAGE М148, родители и восприемники
0 @I2@ INDI
1 NAME Никифор Максимов /Скачков/
2 GIVN Никифор
1 SEX M
1 FAMS @F1@
0 @I3@ INDI
1 NAME Параскева Алексеева
2 GIVN Параскева
1 SEX F
1 FAMS @F1@
0 @I4@ INDI
1 NAME Павел
2 GIVN Павел
1 FAMC @F1@
1 SOUR @D1@
2 PAGE М148, графа восприемников
0 @I5@ INDI
1 NAME Антонина
2 GIVN Антонина
1 FAMC @F1@
1 SOUR @D1@
2 PAGE М148, графа восприемников
0 @F1@ FAM
1 HUSB @I2@
1 WIFE @I3@
1 CHIL @I1@
1 CHIL @I4@
1 CHIL @I5@
1 SOUR @D1@
2 PAGE М148, л. 68 об. — 69
0 @D1@ SOUR
1 TITL ГАСО, ф. 6, оп. 11, д. 403. Верхние Серги, 1916 год
1 NOTE https://metriki.gaso-ural.ru/show/images/1344012/
0 TRLR`;
 }
 function example(){
   const rows=['0 HEAD','1 SOUR EXAMPLE','1 CHAR UTF-8'];
   const names=['Вера','Лидия','Нина','Ольга','Валентина','Анна','Елизавета','Мария','Ирина'];
   names.forEach((name,i)=>{
     const n=i+1;
     rows.push('0 @I'+n+'@ INDI','1 NAME '+name+' /Учебная/','1 SEX F');
     if(n>=3)rows.push('1 FAMS @F'+Math.min(n-2,7)+'@');
     if(n<9){
       rows.push('1 FAMC @F'+Math.min(n,7)+'@','2 PEDI birth','1 BIRT');
       if(n!==6)rows.push('2 SOUR Учебный пример '+n);
     }
   });
   for(let i=1;i<=7;i++)rows.push('0 @F'+i+'@ FAM','1 WIFE @I'+(i+2)+'@','1 CHIL @I'+i+'@');
   rows.push('1 CHIL @I8@','0 TRLR');
   return rows.join('\n');
 }
 return {compare,kind,hint,note,markdown,example,record};
})();
if(typeof module!=='undefined')module.exports=SharedRoots;
