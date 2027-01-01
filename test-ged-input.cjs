'use strict';
// node test-ged-input.cjs (Node 22+). Fixtures are generated in memory.
const assert=require('node:assert/strict'),z=require('node:zlib');
const t=require('./transfer.js'),input=require('./ged-input.js'),fs=require('node:fs');
const example=fs.readFileSync(__dirname+'/example.ged');
function zip(rows,comment=''){
 const chunks=[],entries=[];let offset=0;
 for(const [path,data,method=8,flags=0x800] of rows){
   const b=Buffer.from(data),name=Buffer.from(path),compressed=method===8?z.deflateRawSync(b):b;
   const h=Buffer.alloc(30);
   h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(flags,6);h.writeUInt16LE(method,8);
   h.writeUInt32LE(z.crc32(b),14);h.writeUInt32LE(compressed.length,18);h.writeUInt32LE(b.length,22);h.writeUInt16LE(name.length,26);
   const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);h.copy(c,6,4,30);c.writeUInt32LE(offset,42);
   entries.push(c,name);chunks.push(h,name,compressed);offset+=30+name.length+compressed.length;
   if(flags&8){
     const descriptor=Buffer.from(h.subarray(14,26));h.fill(0,14,26);
     chunks.push(descriptor);offset+=descriptor.length;
   }
 }
 const e=Buffer.alloc(22),dir=Buffer.concat(entries);
 e.writeUInt32LE(0x06054b50);e.writeUInt16LE(rows.length,8);e.writeUInt16LE(rows.length,10);
 e.writeUInt32LE(dir.length,12);e.writeUInt32LE(offset,16);e.writeUInt16LE(Buffer.byteLength(comment),20);
 return Buffer.concat([...chunks,dir,e,Buffer.from(comment)]);
}
const read=(b,name='test.zip')=>input.read(new File([b],name),t.MAX);
(async()=>{
 const row=['Папка/семья.GEDCOM',example];
 for(const item of [zip([row]),zip([['index.ged',example,0]]),zip([['.hidden/._a.ged','resource'],row],'Проверка'),
    zip([['__MACOSX/._example.ged','resource'],['data.ged',example,8,8]]),
    zip([['photo',Buffer.alloc(t.MAX+1),0],row])]){
   assert.deepEqual(Buffer.from((await read(item)).buffer),example);
 }
 const gdz=zip([['gedcom.ged',example],['media/other.ged','image']]);
 assert.deepEqual(Buffer.from((await read(gdz,'demo.GDZ')).buffer),example);
 assert.equal((await read(example,'data.ged')).zipped,false);
 const broken=zip([['a.ged',example,0]]);broken[36]^=1;
 const inconsistent=zip([row]);inconsistent[30]^=1;
 const mismatch=zip([['a.ged',example,8,8]]);mismatch.writeUInt32LE(4,mismatch.indexOf(Buffer.from([80,75,1,2]))+24);
 for(const [b,re] of [[gdz,/несколько/],[zip([row,row]),/несколько/],[zip([['a.jpg','none']]),/нет файла/],
   [zip([['x.ged',example,0,1]]),/паролем/],[zip([['x.ged',Buffer.alloc(t.MAX+1)]]),/6 МБ/],
   [zip([['../x.ged',example]]),/проверить ZIP/],[broken,/проверить ZIP/],[inconsistent,/проверить ZIP/],
   [mismatch,/проверить ZIP/],[zip([row]).subarray(0,37),/проверить ZIP/],[Buffer.alloc(0),/проверить ZIP/]]){
   await assert.rejects(read(b),re);
 }
 await assert.rejects(read(zip([row]),'wrong.gdz'),/в корне/);
 const plain='0 HEAD\n1 GEDC\n2 VERS 7.0.15\n0 INDI\n1 NAME Саша\n0 INDI\n1 NAME Саша\n0 @I3@ INDI\n1 FAMC @VOID@\n0 @F1@ FAM\n1 CHIL @VOID@\n1 HUSB @VOID@\n0 TRLR';
 const r=await t.convert(plain);
 assert.equal(r.changes.people.length,3);assert.equal(r.changes.links.length,0);
 assert.match(r.warnings.join(' '),/без кода — 2.*пустых ссылок.* — 3/);
 await assert.rejects(t.convert(plain.replace('7.0.15','5.5.1')),/Нет номера/);
 await assert.rejects(t.convert(plain.replace('CHIL @VOID@','CHIL @MISSING@')),/Нет ребёнка/);
 await assert.rejects(t.convert(plain.replace('@I3@','@VOID@')),/пустая ссылка/);
 await assert.rejects(t.convert(plain.replace('FAMC @VOID@','FAMC @F1@')),/Несогласованная/);
 console.log('PASS ZIP, GEDZIP, limits, original bytes, GEDCOM 7 optional codes, void and broken links');
})().catch(err=>{console.error(err);process.exitCode=1});
