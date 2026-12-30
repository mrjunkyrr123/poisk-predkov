'use strict';
// A landscape sheet uses only the parent edges admitted by Lineage.index.
// A repeated ancestor has a slot on each branch and the same file number.
const FamilySheet=(()=>{
 function layout(tree){
   const rows=[],leaves=[];
   function place(person,depth){
     const node={...person,depth};rows.push(node);
     node.parents=person.parents.map(parent=>place(parent,depth+1));
     if(!node.parents.length){node.slot=leaves.length;leaves.push(node)}
     else node.slot=node.parents.reduce((sum,p)=>sum+p.slot,0)/node.parents.length;
     return node;
   }
   place(tree,0);
   const last=Math.max(...rows.map(n=>n.depth));
   const pitch=Math.min(118,614/leaves.length);
   for(const node of rows){
     node.x=560+270*(node.depth-last/2);
     node.y=418+pitch*(node.slot-(leaves.length-1)/2);
   }
   return {rows,last};
 }
 function draw(tree,people,named,training){
   const {rows,last}=layout(tree),green='#153f36',ochre='#8b491d',ink='#213f37',paper='#fffcf4';
   const ns='http://www.w3.org/2000/svg';
   const sheet=document.createElementNS(ns,'svg');
   function set(n,attrs){for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v)}
   function add(tag,attrs,label){
     const node=document.createElementNS(ns,tag);set(node,attrs);
     if(label!=null)node.textContent=label;
     sheet.append(node);return node;
   }
   set(sheet,{viewBox:'0 0 1120 780',width:'277mm',height:'193mm',role:'img','aria-label':'Схема предков по GEDCOM','font-family':'Arial, sans-serif'});
   const line=(d,stroke='#97aa99',width=2)=>add('path',{d,stroke,'stroke-width':width,fill:'none'});
   const text=(x,y,label,size,fill=ink,opts={})=>add('text',{x,y,fill,'font-size':size,'text-anchor':'middle',...opts},label);
   add('rect',{width:1120,height:780,fill:paper});
   add('rect',{x:8,y:8,width:1104,height:764,rx:13,stroke:'#b39967',fill:'none'});
   text(40,54,'Моя родословная',36,green,{'text-anchor':'start','font-family':'Georgia, serif'});
   text(1076,40,(training?'Учебный пример  ·  ':'')+'Поколений — '+(last+1)+'   /   Человек — '+new Set(rows.map(n=>n.number)).size,17,green,{'text-anchor':'end'});
   text(1076,64,named?'Имена из файла GEDCOM':'Только номера карточек',16,ochre,{'text-anchor':'end'});
   line('M38 78H1082','#c6b388',1);
   ['Начало ветки','Родители','Бабушки и дедушки','Прабабушки и прадедушки'].slice(0,last+1).forEach((label,i)=>{
     text(560+270*(i-last/2),103,label,16,green,{'font-weight':'bold'});
   });
   for(const n of rows)for(const p of n.parents){
     const x=n.x+115,dx=p.x-115;
     line('M'+x+' '+n.y+' H'+(x+20)+' V'+p.y+' H'+dx, p.review?'#ad7438':'#648578',2.4);
   }
   const ctx=document.createElement('canvas').getContext('2d');
   ctx.font='bold 18px Arial, sans-serif';
   const fits=s=>ctx.measureText(s).width<=204;
   let shortened=false;
   for(const n of rows){
     const {x,y}=n,root=n.depth===0,inkColor=root?paper:ink;
     const body=add('rect',{x:x-115,y:y-34,width:230,height:68,rx:9,fill:root?green:n.review?'#fff1dc':'#f1f6ef',stroke:root?green:n.review?'#b47737':'#86a699','stroke-width':1.4});
     body.setAttribute('data-card',n.number);
     const id='№ '+n.number;
     const note=[named?id:'',n.adopted?'приёмный':'',root?'начало ветки':n.review?'сверить':'есть ссылка'].filter(Boolean).join(' · ');
     const caption=text(x,y-13,note,15,root?'#f8db9c':n.review?ochre:green);
     if(ctx.measureText(note).width>222)caption.setAttribute('font-size','13');
     let name=named?people[n.number-1].profile.name:id;
     const lines=[];
     if(!fits(name)){
       const words=name.split(' ');
       let part=words.shift();
       while(words.length&&fits(part+' '+words[0]))part+=' '+words.shift();
       if(!fits(part)){
         const rest=Array.from(part);part='';
         while(rest.length&&fits(part+rest[0]))part+=rest.shift();
         words.unshift(rest.join(''));
       }
       lines.push(part);name=words.join(' ');
       if(!fits(name)){
         const chars=Array.from(name);while(chars.length&&!fits(chars.join('')+'…'))chars.pop();
         name=chars.join('')+'…';shortened=true;
       }
     }
     lines.push(name);
     lines.forEach((s,i)=>text(x,y+(lines.length===1?15:6+i*20),s,18,inkColor,{'font-weight':'bold'}));
   }
   line('M38 733H1082','#c6b388',1);
   text(560,757,'«Сверить» — проверьте связь с ребёнком слева. Даже если ссылка есть, прочитайте документ.',17,green);
   return {sheet,shortened,checks:rows.filter(n=>n.review).length};
 }
 function example(){
   const names=['Елена /Речная/','Андрей /Речной/','Анна /Луговая/','Иван /Речной/','Дарья /Соснова/','Михаил /Луговой/','Софья /Лесная/','Степан /Речной/','Вера /Горная/','Алексей /Соснов/','Зоя /Тихая/','Никита /Луговой/','Любовь /Ясная/','Павел /Лесной/','Лидия /Дальняя/'];
   const ged=['0 HEAD','1 SOUR TEST','1 CHAR UTF-8'];
   for(let i=1;i<=names.length;i++){
     ged.push('0 @I'+i+'@ INDI','1 NAME '+names[i-1]);
     if(i<=7){
       if(i!==3)ged.push('1 BIRT','2 SOUR @S'+i+'@');
       ged.push('1 FAMC @F'+i+'@');
     }
     if(i>1)ged.push('1 FAMS @F'+Math.floor(i/2)+'@');
   }
   for(let i=1;i<=7;i++){
     ged.push('0 @F'+i+'@ FAM','1 HUSB @I'+2*i+'@','1 WIFE @I'+(2*i+1)+'@','1 CHIL @I'+i+'@');
     if(i!==3)ged.push('0 @S'+i+'@ SOUR','1 TITL Учебная запись '+i);
   }
   return ged.concat('0 TRLR').join('\n');
 }
 return {draw,example,layout};
})();
if(typeof module!=='undefined')module.exports=FamilySheet;
