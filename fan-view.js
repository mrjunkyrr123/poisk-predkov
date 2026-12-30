'use strict';
const FanView=(()=>{
 const el=id=>document.getElementById(id);
 function clear(){
   for(const name of ['fan-live','fan-note','fan-person','fan-stat','fan-branch','fan-pick'])el(name).replaceChildren();
   for(const name of ['fan-focus','fan-path','fan-long','fan-file','fan-depth','fan-pick','fan-return','fan-zoom'])el(name).onclick=el(name).onchange=null;
   el('fan').hidden=true;
   el('fan-scroll').classList.remove('enlarged');
   el('fan-zoom').setAttribute('aria-pressed','false');
   el('fan-zoom').textContent='Увеличить';
 }
 function download(raw,type,name){
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([raw],{type:type+';charset=utf-8'}));
   a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 }
 function graphic(fan,people,named,training,choose){
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   function append(parent,tag,attrs,label){
     const x=document.createElementNS(svg.namespaceURI,tag);
     for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);
     if(label!=null)x.textContent=label;
     parent.append(x);return x;
   }
   const paper='#fffcf4',ink='#123f35',brown='#763912';
   const H=choose?625:804;
   svg.setAttribute('viewBox','0 0 1200 '+H);
   svg.setAttribute('width','1200');svg.setAttribute('height',H);
   svg.setAttribute('font-family','Arial, sans-serif');
   const title='Веер предков'+(training?' · учебный пример':'');
   append(svg,'title',{},title);
   append(svg,'rect',{width:1200,height:H,fill:paper});
   const start=fan.count===2?217:fan.count===3?164:126;
   const band=(586-start)/(fan.count-1);
   const polar=(r,a)=>[600-r*Math.cos(a),600-r*Math.sin(a)].map(x=>+x.toFixed(3));
   const ctx=document.createElement('canvas').getContext('2d');
   function text(g,x,y,s,size,color,max,bold=false,fit=false){
     const font=bold?'Georgia, serif':'Arial, sans-serif';
     ctx.font=(bold?'bold ':'')+size+'px '+font;
     const clean=Array.from(s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\ufeff\ufffe\uffff]/g,' ').trim());
     const value=()=>clean.join('')+(cut?'…':'');
     let cut=false;
     if(fit)size=Math.min(size,Math.floor(size*max/Math.max(1,ctx.measureText(value()).width)));
     while(!fit&&clean.length&&ctx.measureText(value()).width>max){clean.pop();cut=true}
     return append(g,'text',{x,y,fill:color,'text-anchor':'middle','font-size':size,'font-family':font,'font-weight':bold?'bold':'normal'},value());
   }
   fan.nodes.forEach(({level,slot,number,edge},i)=>{
     const width=Math.PI/2**level,lo=width*slot,hi=lo+width,mid=(lo+hi)/2;
     const a=level?start+band*(level-1):0,b=level?a+band:start;
     const path='M'+polar(b,lo)+' A'+b+' '+b+' 0 0 1 '+polar(b,hi)+(a?' L'+polar(a,hi)+' A'+a+' '+a+' 0 0 0 '+polar(a,lo):'')+' Z';
     const base=level===0?ink:slot<2**(level-1)?['','#adcebd','#c7dfd1','#dae9dd','#e5f0e5','#edf4eb'][level]:['','#aac9d4','#c7dee5','#dce9ed','#e0eff3','#ebf4f4'][level];
     const fill=!number?'#f0ece1':edge?.review?'#f5d6a5':base;
     const g=append(svg,'g',{}),color=!level?paper:edge?.review?brown:ink;
     const sector=append(g,'path',{d:path,fill,stroke:paper,'stroke-width':5,'stroke-linejoin':'round'});
     if(!number)return;
     const p=people[number-1].profile;
     const name=named?Register.name(p):'';
     if(choose){
       const desc='№ '+number+(named?' · '+name:'')+' · поколение '+(level+1)+(edge?.adopted?' · приёмный родитель':'')+(edge?.review?' · сверить':'');
       append(g,'title',{},desc);
       g.setAttribute('role','button');g.setAttribute('aria-label',desc);g.setAttribute('tabindex','0');
       g.setAttribute('data-node',i);
       g.onclick=()=>choose(i);
       g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(i)}};
     }
     if(edge?.adopted)sector.setAttribute('stroke-dasharray','9 5');
     const dense=level>3, radius=level?(a+b)/2:0;
     const [x,y]=level?polar(radius,mid):[600,600-b*.41];
     const angle=!level?0:dense?(mid>Math.PI/2?mid*180/Math.PI-180:mid*180/Math.PI):mid*180/Math.PI-90;
     const caption=append(g,'g',{transform:'translate('+x+' '+y+') rotate('+angle+')','pointer-events':'none'});
     const room=!level?b*1.41:dense?band-15:2*(radius-23)*Math.sin(width/2)-11;
     const size=level===5?18:level===4?20:fan.count<=3?33:level===3?25:27;
     const label='№ '+number+(edge?.adopted?' П':'')+(edge?.review?' *':'');
     if(!named){
       text(caption,0,10,label,level>=4?19:35,color,room,true,true);
     }else{
       const family=p.surname||p.name;
       const given=p.surname?p.name.replace(p.surname,'').trim():'';
       const two=!!given&&level<5;
       text(caption,0,two?-size*.72:0,family,size,color,room,true);
       if(two)text(caption,0,size*.29,given,size*.86,color,room);
       text(caption,0,two?size*1.33:size*1.03,label,size*.77,color,room,false,true);
     }
   });
   if(!choose){
     text(svg,600,661,title+' · карточек '+fan.unique+' · занято мест '+fan.filled+' из '+fan.nodes.length,30,ink,1130,true);
     text(svg,600,703,'* Проверьте источник связи     ·     П — приёмный родитель     ·     Пустой сектор — нет связи в выборке',21,brown,1130);
     text(svg,600,740,named?'Имена могут быть сокращены. Номера соответствуют карточкам GEDCOM.':'Без имён и дат. Номера соответствуют карточкам GEDCOM.',21,ink,1130);
     text(svg,600,779,'Моя родословная   ·   moya-rodoslovnaya.ru/pokolennaya-rospis.html',21,ink,1130);
   }
   return svg;
 }
 function show(model,people,named,training,focus,previous,goBack,depth,setDepth){
   clear();
   if(model.down||model.rows.length<2)return;
   const tree=AncestorFan.index(model),fan=AncestorFan.layout(tree,depth);
   el('fan').hidden=false;el('fan-depth').value=String(depth);
   const field=el('fan-pick');
   const label=n=>'№ '+n+(named?' · '+Register.name(people[n-1].profile):'');
   el('fan-stat').textContent='Занято мест — '+fan.filled+' из '+fan.nodes.length+'. Разных карточек — '+fan.unique+'.'+(fan.unique<fan.filled?' Общий предок встречается в нескольких секторах.':'');
   el('fan-note').textContent='Поколений в самой длинной ветке с учётом выбранного человека — '+(tree.longest.length+1)+'. Связей для первоочередной сверки — '+tree.longest.filter(e=>e.review).length+'.';
   fan.nodes.forEach((v,i)=>{if(v.number)field.append(new Option((v.level+1)+' пок. · '+label(v.number)+(v.edge?' ← № '+v.edge.child:''),String(i)))});
   const live=el('fan-live');
   function choose(i){
     field.value=String(i);
     const v=fan.nodes[i];
     for(const item of live.querySelectorAll('[data-node]'))item.setAttribute('aria-pressed',String(item.dataset.node===String(i)));
     el('fan-person').textContent=label(v.number);
     const box=el('fan-branch');box.replaceChildren();
     for(const e of v.path){
       const row=document.createElement('li');
       row.textContent='№ '+e.child+' → № '+e.parent+' · '+Register.relation({...e,via:e.child},false).replace(' для № '+e.child,'');
       if(e.review)row.className='alert';
       box.append(row);
     }
     el('fan-path').hidden=!v.path.length;
     el('fan-focus').hidden=!v.path.length||!tree.parents.get(v.number).length;
     el('fan-focus').onclick=()=>focus(v.number);
     el('fan-path').onclick=()=>save(v.path);
   }
   function save(edges){download(AncestorFan.pathText(tree,edges),'text/markdown','Проверка ветви без имён.md')}
   live.append(graphic(fan,people,named,training,choose));
   choose(Math.max(1,fan.nodes.findIndex(n=>n.edge?.review)));
   field.onchange=()=>choose(Number(field.value));
   el('fan-long').onclick=()=>save(tree.longest);
   el('fan-return').hidden=!previous;el('fan-return').onclick=goBack;
   el('fan-file').textContent=named?'Скачать веер с именами · SVG':'Скачать веер без имён · SVG';
   el('fan-file').onclick=()=>download(new XMLSerializer().serializeToString(graphic(fan,people,named,training,null)),'image/svg+xml',named?'Веер предков с именами.svg':'Веер предков без имён.svg');
   el('fan-depth').onchange=e=>setDepth(+e.target.value);
   el('fan-zoom').onclick=()=>{
     const scroll=el('fan-scroll');
     const zoom=scroll.classList.toggle('enlarged');
     el('fan-zoom').setAttribute('aria-pressed',String(zoom));
     el('fan-zoom').textContent=zoom?'Вписать в экран':'Увеличить';
     scroll.scrollLeft=(scroll.scrollWidth-scroll.clientWidth)/2;
   };
 }
 return {show,clear};
})();
