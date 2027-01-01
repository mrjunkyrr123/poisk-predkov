'use strict';
// Only file metadata. Retain sizes in memory for a second selection, never in the report.
const MediaFiles=(()=>{
 const status={
   empty:'Пустой файл по указанному пути, сохраните его заново',
   emptyName:'По имени найден пустой файл, проверьте оригинал и путь',
   changed:'Размер в копии отличается, проверьте оба файла',
   noBase:'Путь в копии найден, но нет точного исходного файла для сравнения',
   missing:'Имя файла не найдено в выбранной папке',
   multiple:'Несколько совпадений, сверьте вложение вручную',
   name:'Совпало только имя файла, проверьте путь',
   review:'Путь требует ручной проверки',
   web:'Ссылка в интернете, проверьте отдельно',
   exact:'Совпал относительный путь',
   equal:'В обеих папках совпали путь и размер'
 };
 function targets(text,rows){
   const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
   return rows.map(({line,kind})=>{
     if(kind!=='path')return {line,kind};
     const m=/^\d+ +(?:FILE|TRAN) +(.+)$/i.exec((lines[line-1]||'').trim());
     if(!m)return {line,kind:'review'};
     const path=m[1].trim().replace(/\\/g,'/');
     if(!path||path.endsWith('/')||/[\p{Cf}\p{Cc}?#]|%[0-9a-f]{2}|^file:|(?:^|\/)\.{2}(?:\/|$)|^\/\//iu.test(path))return {line,kind:'review'};
     const parts=path.replace(/^(?:\.\/)+/,'').split('/');
     const name=parts.at(-1);
     if(!name||name==='.'||name==='..')return {line,kind:'review'};
     const local=!parts.some(x=>!x||x==='.'||x.includes(':'));
     return {line,kind,name,path:local?parts.join('/'):''};
   });
 }
 function snapshot(rows,files){
   const paths=new Map(),names=new Map(),fold=s=>s.normalize('NFC').toLowerCase();
   function put(map,key,i){
     const prev=map.get(key);
     map.set(key,prev===undefined||prev===i?i:-1);
   }
   for(let i=0;i<files.length;i++){
     const file=files[i],path=file.webkitRelativePath||'';
     if(!file.name)continue;
     put(names,fold(file.name),i);
     // A GEDCOM can refer either to the selected folder or to its parent.
     if(path.includes('/')&&path.endsWith('/'+file.name)&&!path.split('/').some(s=>!s||s==='.'||s==='..')){
       put(paths,path,i);
       put(paths,path.slice(path.indexOf('/')+1),i);
     }
   }
   return rows.map(({line,kind,name,path})=>{
     if(kind!=='path')return {line,state:kind};
     const found=path?paths.get(path):undefined,similar=names.get(fold(name));
     const state=found===-1?'multiple':found!==undefined?'exact':similar===-1?'multiple':similar!==undefined?'name':'missing';
     if(state!=='exact'&&state!=='name')return {line,state};
     const size=files[state==='exact'?found:similar].size;
     if(size===0)return {line,state:state==='exact'?'empty':'emptyName'};
     return Number.isSafeInteger(size)&&size>0?{line,state,size}:{line,state:'review'};
   });
 }
 function compare(rows,files,original=null){
   const previous=original&&new Map(original.map(r=>[r.line,r]));
   return snapshot(rows,files).map(({line,state,size})=>{
     if(previous&&state==='exact'){
       const before=previous.get(line);
       state=before?.state!=='exact'?'noBase':before.size===size?'equal':'changed';
     }
     return {line,state};
   });
 }
 function markdown(rows,backup=false){
   const lines=[backup?'# Резервная копия вложений GEDCOM':'# Фотографии и документы в GEDCOM','',
     backup?'Результаты для второй папки. Размеры сравнивались только при точном совпадении пути в обеих папках. Одинаковый размер не гарантирует одинаковое содержимое.':'Пустые файлы отмечены отдельно.',
     'Сравнение путей по выбранному списку файлов. Содержимое и доступность снимков не проверялись. Одна фотография может быть упомянута несколько раз.',
     'Откройте копию .ged в редакторе с нумерацией строк. Перед переносом проверьте оригиналы и оставьте резервную копию.',''];
   for(const [state,title] of Object.entries(status)){
     const selected=rows.filter(x=>x.state===state);
     if(selected.length)lines.push('## '+title+' · '+selected.length,'',...selected.map(x=>'- [ ] Строка '+x.line),'');
   }
   return lines.join('\n');
 }
 return {targets,snapshot,compare,markdown,status};
})();
if(typeof module!=='undefined')module.exports=MediaFiles;
