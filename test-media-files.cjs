'use strict';
const assert=require('node:assert/strict');
const t=require('./transfer.js'),m=require('./media-files.js');
(async()=>{
 const paths=['Семья.files/Север/Иван.jpg','Север\\Иван.jpg','./Север/Иван.jpg','Иван.jpg','Юг/Анна.png','АННА.PNG','Бабушка.jpg','C:\\private\\Анна.png','../Отец.tif','https://example.invalid/Иван.jpg','file:///c:/Иван.jpg','Пробел%20в.jpg','Подпапка/а.jpg'];
 const raw=['','0 HEAD','1 CHAR UTF-8','0 @I@ INDI','1 NAME Test /Private/','1 OBJE @P@','0 @P@ OBJE',...paths.map(p=>'1 FILE '+p),'2 TRAN Юг/Анна.png','1 FILE длинное','2 CONC имя','0 TRLR'].join('\r\n');
 const {attachments}=await t.convert(raw);
 const targets=m.targets(raw,attachments);
 assert.equal(attachments.length,paths.length+2);
 const files=['Север/Иван.jpg','Юг/Иван.jpg','Юг/Анна.png'].map(path=>({name:path.split('/').pop(),webkitRelativePath:'Семья.files/'+path,
   get size(){throw Error('contents')},arrayBuffer(){throw Error('read')}}));
 const checked=m.compare(targets,files);
 assert.deepEqual(checked.map(x=>x.state),'exact exact exact multiple exact name missing name review web review review missing exact review'.split(' '));
 assert.equal(checked[0].line,8);
 for(const output of [m.markdown(checked),JSON.stringify(checked),JSON.stringify(attachments)])assert(!/Семья|Север|Юг|Иван|Анна|Бабушка|\.jpg|private|\.invalid/i.test(output));
 const justNames=m.compare(targets,files.map(({name})=>({name})));
 assert.equal(justNames[0].state,'multiple');assert.equal(justNames[4].state,'name');
 assert.equal(m.compare(targets,[files[2],files[2]])[4].state,'multiple');
 const collision=[{name:'a',webkitRelativePath:'root/a'},{name:'a',webkitRelativePath:'root/root/a'}];
 assert.equal(m.compare([{kind:'path',line:9,name:'a',path:'root/a'}],collision)[0].state,'multiple');
 console.log('PASS 15 attachment rows, folder prefix, path, basename, duplicate, line numbers, privacy');
})().catch(err=>{console.error(err);process.exitCode=1});
