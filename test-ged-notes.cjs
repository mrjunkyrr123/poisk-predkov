'use strict';
const assert=require('node:assert/strict');
const T=require('./transfer.js'),N=require('./ged-notes.js');
const header='0 HEAD\n1 SOUR TEST\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Вера /Луговая/\n1 FAMC @F1@\n';
const tail='0 @I2@ INDI\n1 NAME Павел /Луговой/\n1 FAMS @F1@\n0 @F1@ FAM\n1 HUSB @I2@\n1 CHIL @I1@\n0 TRLR\n';
function file({ch='а',pos=1,pre='2 NOTE <p>Проверить</p>\n<p>падчериц',body='</p>',head=header,conc='3 CONC ',eol='\n',end=tail}={}){
 const b=s=>Buffer.from(s.replaceAll('\n',eol));
 return Buffer.concat([b(head+pre),b(ch).subarray(0,pos),b('\n'+conc),b(ch).subarray(pos),b(body+'\n'+end)]);
}
const inspect=buf=>N.inspect(buf,T);
async function test(){
 let checked=0;
 for(const ch of ['а','ё','€','𐍈'])for(let pos=1;pos<Buffer.byteLength(ch);pos++)for(const eol of ['\n','\r\n','\r']){
   const head='\uFEFF'+header,opts={ch,pos,eol,head};
   const raw=file(opts),before=Buffer.from(raw);
   assert.throws(()=>T.decode(raw));
   const fixed=inspect(raw);
   assert.deepEqual(fixed.characters,[11]);assert.deepEqual(fixed.paragraphs,[10]);
   assert.deepEqual(Buffer.from(fixed.copy),file({...opts,pos:Buffer.byteLength(ch),pre:'2 NOTE <p>Проверить</p>\n3 CONT <p>падчериц'}));
   assert.deepEqual(raw,before);assert.equal(inspect(fixed.copy),null);
   assert.equal(fixed.people,2);assert.equal(fixed.families,1);
   if(ch==='а'){
     const data=await T.convert(T.decode(fixed.copy));
     assert.equal(data.reviews.length,1);assert.equal(data.changes.links.length,0);
     assert(!JSON.stringify(data.changes).includes('падчериц'));
   }
   checked++;
 }
 const raw=file({head:header.replace('2 VERS 5.5.1','2 VERS 5.5'),pre:'2 NOTE падчериц',body:' из дома'});
 const x=inspect(raw);
 assert.deepEqual(x.characters,[10]);assert.deepEqual(x.paragraphs,[]);
 assert(T.decode(x.copy).includes('2 NOTE падчериц\n3 CONC а из дома'));
 const shared=file({pre:'2 NOTE @N1@\n0 @N1@ NOTE <p>начало</p>\n<p>&nbsp;</p>\n<p>продолжени',ch:'е',conc:'1 CONC '});
 const y=inspect(shared);
 assert.deepEqual(y.paragraphs,[11,12]);assert.deepEqual(y.characters,[13]);
 assert(T.decode(y.copy).includes('1 CONT <p>продолжение\n1 CONC </p>'));
 const plain=Buffer.from(header+'2 NOTE <p>Раз</p>\n<p>Два</p>\n'+tail);
 assert.deepEqual(inspect(plain).paragraphs,[10]);
 for(const opts of [
   {conc:'3 CONT '},{conc:'2 CONC '},{conc:'4 CONC '},{conc:'3 CONC  '},{conc:'3 TEXT '},
   {pre:'2 SOUR фраз'},{pre:'2 NOTE @N@\n<p>фраз'},{pre:'2 NOTE примечание\nбыла падчериц'},
   {head:header.replace('5.5.1','7.0')},{head:header.replace('UTF-8','ANSI')},
   {end:''},{end:tail.replace('0 @I2@','0 @I1@')},{end:tail.replace('1 CHIL @I1@','1 CHIL @I6@')},
   {pre:'2 NOTE <p>текст</p>\nнесвязный текст\n<p>падчериц'},{pre:'2 NOTE <p>текст</p>\n3 SOUR запись\n<p>падчериц'}
 ])assert.equal(inspect(file(opts)),null,JSON.stringify(opts));
 for(const buf of [Buffer.alloc(0),Buffer.alloc(T.MAX+1),Buffer.from('0 HEAD\n'),Buffer.from(header+tail),Buffer.concat([file(),Buffer.from([0xff])])])assert.equal(inspect(buf),null);
 console.log('PASS',checked,'split UTF-8 cases, three line endings, BOM, shared and inline notes, private roles, repeat and unsafe inputs');
}
if(require.main===module)test().catch(e=>{console.error(e);process.exitCode=1});
module.exports={file};
