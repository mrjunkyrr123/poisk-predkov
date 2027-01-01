'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').trimEnd().replace(/\r\n/g,'\n');
const css=read('style.css');
const js=['book.js','sources.js','transfer.js','ged-input.js','lineage.js','sheet.js','example.js','ged-diff.js','diff-view.js','media-files.js','ged-notes.js','people-json.js','app.js'].map(read).join('\n;\n');
const digest=text=>"'sha256-"+crypto.createHash('sha256').update(text).digest('base64')+"'";
if(/<\/script/i.test(js)||/<\/style/i.test(css))throw Error('Invalid inline source');
const html=read('index.html').replace("script-src 'self'","script-src "+digest(js)).replace("style-src 'self'","style-src "+digest(css)).replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>').replace(/<script src="book.js".*<\/script>/,()=>'<script>'+js+'</script>');
fs.mkdirSync(path.join(__dirname,'dist'),{recursive:true});
fs.writeFileSync(path.join(__dirname,'dist','index.html'),html);
const registerCss=read('rospis.css');
const registerJs=['transfer.js','ged-input.js','lineage.js','sheet.js','register.js','fan.js','fan-view.js','common.js','branch-totals.js','rospis.js'].map(read).join('\n;\n');
if(/<\/script/i.test(registerJs)||/<\/style/i.test(registerCss))throw Error('Invalid register source');
const standalone=read('rospis.html').replace("script-src 'self'","script-src "+digest(registerJs)).replace("style-src 'self'","style-src "+digest(registerCss))
 .replace('<link rel="stylesheet" href="rospis.css">',()=>'<style>'+registerCss+'</style>')
 .replace(/<script src="transfer.js".*<\/script>/,()=>'<script>'+registerJs+'</script>');
fs.writeFileSync(path.join(__dirname,'dist','pokolennaya-rospis.html'),standalone+'\n');
