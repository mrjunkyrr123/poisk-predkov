'use strict';
// Browser-only GEDCOM reader. Read directory metadata and one entry, never create
// paths or unpack the other entries. Classic ZIP only (APPNOTE 4.3.7, 4.3.12, 4.3.16).
const GedInput=(()=>{
 const invalid='Не удалось проверить ZIP. Сохраните исходник и выберите отдельно распакованный файл .ged.';
 const large='Для проверки выберите дерево до 6 МБ после распаковки.';
 const locked='Дерево защищено паролем. Распакуйте архив у себя и выберите .ged. Пароль здесь не нужен.';
 function check(ok){if(!ok)throw Error(invalid)}
 async function part(file,start,size){
   check(start>=0&&size>=0&&start+size<=file.size);
   const v=new DataView(await file.slice(start,start+size).arrayBuffer());
   check(v.byteLength===size);
   return v;
 }
 const short=(v,i)=>v.getUint16(i,true);
 const word=(v,i)=>v.getUint32(i,true);
 const table=Uint32Array.from({length:256},(_,c)=>{
   for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);
   return c;
 });
 function crc(bytes){
   let c=0xffffffff;
   for(const b of bytes)c=(c>>>8)^table[(c^b)&255];
   return (c^0xffffffff)>>>0;
 }
 async function inflate(blob,size){
   let ds;
   try{ds=new DecompressionStream('deflate-raw')}
   catch{throw Error('Браузер не поддерживает распаковку. Выберите извлечённый файл .ged.')}
   const reader=blob.stream().pipeThrough(ds).getReader();
   const bytes=new Uint8Array(size);
   let pos=0;
   try{
     for(;;){
       const {done,value}=await reader.read();
       if(done)break;
       check(value.byteLength<=size-pos);
       bytes.set(value,pos);pos+=value.byteLength;
     }
     check(pos===size);
     return bytes;
   }catch{
     await reader.cancel().catch(()=>{});
     throw Error(invalid);
   }finally{reader.releaseLock()}
 }
 async function archived(file,max,gdz){
   if(file.size>0xffffffff)throw Error('Для большого архива выберите извлечённый файл .ged.');
   const offset=Math.max(0,file.size-65557);
   const tail=await part(file,offset,file.size-offset);
   let end=tail.byteLength-22;
   while(end>=0&&(word(tail,end)!==0x06054b50||end+22+short(tail,end+20)!==tail.byteLength))end--;
   check(end>=0);
   const count=short(tail,end+10),len=word(tail,end+12),start=word(tail,end+16);
   check(!short(tail,end+4)&&!short(tail,end+6)&&short(tail,end+8)===count);
   check(start+len===offset+end&&len<=8*1024*1024&&count<65535&&count*46<=len);
   const dir=await part(file,start,len);
   let i=0,entry;
   for(let n=0;n<count;n++){
     check(i+46<=len&&word(dir,i)===0x02014b50&&!short(dir,i+34));
     const k=short(dir,i+28),next=i+46+k+short(dir,i+30)+short(dir,i+32);
     check(k&&next<=len);
     // Match ASCII extensions on bytes. Only inspect names locally, never display them.
     const name=new Uint8Array(dir.buffer,i+46,k);
     const path=new TextDecoder('windows-1252').decode(name).replaceAll('\\','/');
     const candidate=gdz?path==='gedcom.ged':/\.(?:ged|gedcom)$/i.test(path)&&
        !/(?:^|\/)(?:__MACOSX\/|\._[^/]*$)/i.test(path);
     if(candidate){
       if(entry)throw Error('В ZIP несколько деревьев. Распакуйте архив и выберите нужный файл .ged.');
       check(!path.includes('\0')&&!path.split('/').some(s=>!s||s==='.'||s==='..')&&!/^[a-z]:/i.test(path));
       entry={name,flags:short(dir,i+8),method:short(dir,i+10),crc:word(dir,i+16),
              packed:word(dir,i+20),size:word(dir,i+24),at:word(dir,i+42)};
     }
     i=next;
   }
   check(i===len);
   if(!entry)throw Error(gdz?'В GEDZIP нужен gedcom.ged в корне архива.':'В ZIP нет файла .ged или .gedcom. Выберите архив с выгрузкой дерева.');
   const {flags,method,packed,size,at,name}=entry;
   if(flags&0x2041)throw Error(locked);
   if(size>max||packed>max+65536)throw Error(large);
   check(size&&packed&&!(flags&~0x080e)&&(method===0||method===8)&&at+30<=start);
   const header=await part(file,at,30);
   check(word(header,0)===0x04034b50&&short(header,6)===flags&&short(header,8)===method);
   if(!(flags&8))check(word(header,14)===entry.crc&&word(header,18)===packed&&word(header,22)===size);
   const data=at+30+name.length+short(header,28);
   check(short(header,26)===name.length&&data+packed<=start);
   const local=await part(file,at+30,name.length);
   check(name.every((b,j)=>b===local.getUint8(j)));
   const blob=file.slice(data,data+packed);
   if(method===0)check(packed===size);
   const bytes=method===0?new Uint8Array(await blob.arrayBuffer()):await inflate(blob,size);
   check(bytes.length===size&&crc(bytes)===entry.crc);
   return bytes.buffer;
 }
 async function read(file,max){
   const zipped=/\.(zip|gdz)$/i.test(file.name);
   if(!zipped&&file.size>max)throw Error(large);
   const buffer=zipped?await archived(file,max,/\.gdz$/i.test(file.name)):await file.arrayBuffer();
   return {buffer,zipped};
 }
 return {read};
})();
if(typeof module!=='undefined')module.exports=GedInput;
