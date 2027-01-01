'use strict';
const CompareView=(()=>{
 const $=s=>document.getElementById('diff-'+s);
 const inputs=[$('old'),$('new')],box=$('list'),msg=$('msg');
 let seq=0;
 function wipe(){
   seq++;
   $('result').hidden=true;
   $('show').onclick=$('save').onclick=null;
   box.replaceChildren();msg.textContent='';$('tip').textContent='';
 }
 function clear(){
   wipe();inputs.forEach(n=>n.value='');$('clear').hidden=true;
 }
 function present(r,demo){
   $('result').hidden=false;
   $('clear').hidden=false;
   msg.textContent=(demo?'Пример · имена вымышлены. ':'')+GedDiff.summary(r)+(r.rows.length?'':' В проверенных полях отличий не выявлено.');
   $('tip').textContent=GedDiff.help;
   const date=GedDiff.hasDate(r);
   const price=new URL(document.getElementById('before-price').href);
   if(date)price.searchParams.set('via','geddate');
   $('price').href=price.href;
   $('price').textContent=date?'Уточнить дату по скану · узнать цену ↗':'Есть скан? Узнать цену сверки одной записи ↗';
   $('price').hidden=!r.rows.length;
   let named=demo;
   function render(){
     $('show').textContent=named?'Скрыть имена и данные':'Показать имена и данные';
     $('show').hidden=!r.rows.length;
     $('show').setAttribute('aria-pressed',String(named));
     box.replaceChildren();
     for(const g of GedDiff.groups(r)){
       const block=document.createElement('details'),head=document.createElement('summary'),body=document.createElement('div');
       head.textContent=g.title+' · '+g.items.length;block.open=g.items.length<=20||!box.children.length;
       block.append(head,body);box.append(block);
       let pos=0;
       function more(){
         for(const row of g.items.slice(pos,pos+20)){
           const p=document.createElement('p');p.textContent=GedDiff.line(row,named);body.append(p);
         }
         pos+=20;
         if(pos<g.items.length){
           const button=document.createElement('button');button.textContent='Ещё строки';
           button.onclick=()=>{button.remove();more()};body.append(button);
         }
       }
       more();
     }
   }
   render();
   $('show').onclick=()=>{named=!named;render()};
   $('save').onclick=()=>{
     const a=document.createElement('a');
     a.href=URL.createObjectURL(new Blob([GedDiff.markdown(r,demo)],{type:'text/markdown;charset=utf-8'}));
     a.download='Сравнение GEDCOM без имён.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
   };
 }
 async function run(){
   wipe();const current=seq;
   const files=inputs.map(n=>n.files[0]);
   $('clear').hidden=!files.some(Boolean);
   if(!files.every(Boolean)){
     msg.textContent=files[0]?'Старая выгрузка выбрана. Выберите новую.':files[1]?'Новая выгрузка выбрана. Выберите старую.':'';return;
   }
   const data=[];
   for(const [i,file] of files.entries()){
     try{
       if(file.size>Transfer.MAX)throw Error('Максимум 6 МБ на файл.');
       const buf=await file.arrayBuffer();
       if(seq!==current)return;
       data.push(GedDiff.scan(Transfer.decode(buf),Transfer));
     }catch(e){
       if(seq===current)msg.textContent=(i?'Новый':'Старый')+' файл. '+e.message;
       return;
     }
   }
   present(GedDiff.compare(...data),false);
 }
 inputs.forEach(n=>n.onchange=run);
 window.addEventListener('hashchange',()=>{if(location.hash==='#compare')open(false)});
 document.querySelectorAll('a[href="#compare"]').forEach(a=>a.addEventListener('click',()=>open(false)));
 $('clear').onclick=()=>{clear();inputs[0].focus()};
 $('demo').onclick=()=>{
   clear();
   present(GedDiff.compare(...[false,true].map(n=>GedDiff.scan(GedDiff.example(n),Transfer))),true);
 };
 $('style').onclick=()=>{
   clear();
   present(GedDiff.compare(...[false,true].map(n=>GedDiff.scan(GedDiff.styleExample(n),Transfer))),true);
   msg.scrollIntoView({block:'start'});
 };
 function open(demo){
   document.getElementById('compare').open=true;
   if(demo===true)$('demo').click();
   if(demo==='style')return $('style').click();
   document.getElementById('compare').scrollIntoView();
 }
 return {clear,open};
})();
