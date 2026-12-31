'use strict';
// A separate, opt-in copy for two narrow GEDCOM 5.x note defects.
// Process bytes, never parse or render HTML. The normal importer remains strict.
const GedNotes=(()=>{
 function inspect(buffer,reader){
   if(!buffer||!buffer.byteLength||buffer.byteLength>reader.MAX)return null;
   const bytes=buffer instanceof ArrayBuffer?new Uint8Array(buffer):new Uint8Array(buffer.buffer,buffer.byteOffset,buffer.byteLength);
   let text='',breaks=0;
   for(let i=0;i<bytes.length;i+=8192){
     const piece=String.fromCharCode(...bytes.subarray(i,i+8192));
     if(piece.includes('\0'))return null;
     breaks+=(piece.match(/[\r\n]/g)||[]).length;
     if(breaks>300000)return null;
     text+=piece;
   }
   const eol=text.match(/\r\n|\n|\r/)?.[0];
   if(!eol)return null;
   const lines=text.split(eol);
   if(lines.length>150001||!/^(?:\xef\xbb\xbf)?0 HEAD$/.test(lines[0]))return null;
   const header=[];
   for(let i=1;i<lines.length&&!lines[i].startsWith('0 ');i++)header.push(lines[i]);
   if(header.filter(l=>l.startsWith('1 CHAR ')).length!==1||!header.some(l=>/^1 CHAR UTF-?8$/i.test(l)))return null;
   const version=header.indexOf('1 GEDC');
   if(version<0||header.lastIndexOf('1 GEDC')!==version||!/^2 VERS 5\.5(?:\.1)?$/.test(header[version+1]||''))return null;
   const paragraphs=[],characters=[];
   let depth=-1;
   for(let i=1;i<lines.length;i++){
     let line=lines[i];
     if(line.length>10000||/[\r\n]/.test(line))return null;
     const m=/^(\d{1,2}) (?:@[^@\s]+@ )?([A-Za-z0-9_]+)(?: |$)/.exec(line);
     if(m){
       if(m[2]==='NOTE'&&!/^@[^@\s]+@$/.test(line.slice(m[0].length)))depth=+m[1]+1;
       else if(+m[1]!==depth||!/^\d{1,2} (?:CONT|CONC)(?: |$)/.test(line))depth=-1;
     }else if(depth>0&&/^<p>/i.test(line)){
       // Require an explicit paragraph. Never turn arbitrary malformed records into notes.
       const tail=lines[i+1]||'',tag=depth+' CONC ';
       const close=tail.startsWith(tag)?tail.slice(tag.length):'';
       if(!/<\/p>$/i.test(line)&&!(/[\xc2-\xf4][\x80-\xbf]{0,2}$/.test(line)&&/^[\x80-\xbf]{1,3}<\/p>$/i.test(close)))return null;
       lines[i]=line=depth+' CONT '+line;
       paragraphs.push(i+1);
     }else{
       depth=-1;
       if(line.trim())return null;
     }
     if(depth<1)continue;
     const prefix=depth+' CONC ',next=lines[i+1]||'';
     if(!next.startsWith(prefix))continue;
     const left=/[\xc2-\xf4][\x80-\xbf]{0,2}$/.exec(line);
     const right=/^[\x80-\xbf]{1,3}/.exec(next.slice(prefix.length));
     if(!left||!right)continue;
     const point=left[0]+right[0],lead=point.charCodeAt(0);
     if(point.length!==(lead<224?2:lead<240?3:4))return null;
     const rest=next.slice(prefix.length+right[0].length);
     // Keep both lines and do not move a space to a position where a reader
     // may treat it as part of the level/tag separator.
     if(rest&&!/^\s/.test(rest)){
       lines[i]=line+right[0];
       lines[i+1]=prefix+rest;
     }else if(left.index>0&&!/\s/.test(line[left.index-1])){
       lines[i]=line.slice(0,left.index);
       lines[i+1]=prefix+point+rest;
     }else return null;
     characters.push(i+2);
   }
   if(!paragraphs.length&&!characters.length)return null;
   const raw=lines.join(eol);
   if(raw.length>reader.MAX)return null;
   const copy=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)copy[i]=raw.charCodeAt(i);
   try{
     const parsed=reader.parse(reader.decode(copy));
     return {copy,paragraphs,characters,people:parsed.people.length,families:parsed.families.length};
   }catch{return null}
 }
 return {inspect};
})();
if(typeof module!=='undefined')module.exports=GedNotes;
