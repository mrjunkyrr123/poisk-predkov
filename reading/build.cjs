'use strict';
// Rebuild a self-contained offline copy. No network or third-party packages.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').trim().replace(/\r\n/g,'\n');
const digest=text=>"'sha256-"+crypto.createHash('sha256').update(text).digest('base64')+"'";
const lib=read('score.cjs');
const pages=JSON.stringify(JSON.parse(read('pages.json'))).replaceAll('<','\\u003c');
const prompt=read('prompt.txt').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
if(/<\/script/i.test(lib))throw Error('Unexpected markup');
let page=read('template.html').replace('__LIBRARY__',()=>lib).replace('__CORPUS__',()=>pages).replace('__PROMPT__',()=>prompt);
const sample=read('scan-results.json');
if(!page.includes('__DEEP__')||sample.includes('<')||JSON.parse(sample).pages.length!==70)throw Error('Missing sample');
page=page.replace('__DEEP__',()=>sample);
const js=page.match(/<script>([\s\S]+?)<\/script>/)[1],css=page.match(/<style>([\s\S]+?)<\/style>/)[1];
const policy="default-src 'none'; script-src "+digest(js)+"; style-src "+digest(css)+"; connect-src 'none'; base-uri 'none'; form-action 'none'";
page=page.replace('__CSP__','<meta http-equiv="Content-Security-Policy" content="'+policy+'">')+'\n';
if(/__(CSP|LIBRARY|CORPUS|PROMPT)__/.test(page))throw Error('Template not expanded');
if(require.main===module)fs.writeFileSync(path.join(__dirname,'index.html'),page);
module.exports=page;
