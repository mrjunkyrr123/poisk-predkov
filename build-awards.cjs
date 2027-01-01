'use strict';
// Reuse the CLI parser verbatim. Reading the generated HTML needs no runtime.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const src=read('awards.js');
const lib=src.slice(src.indexOf('const AwardCards='),src.indexOf('if(typeof module'));
if(!lib.startsWith('const AwardCards=')||!lib.endsWith('})();\n'))throw Error('Check awards.js boundaries');
const html=read('awards.template.html').replace('@LIB@',()=>lib);
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const digest=crypto.createHash('sha256').update(script).digest('base64');
const out=html.replace('@DIGEST@','sha256-'+digest);
if(process.argv.includes('--check')){
 if(read('dist/awards.html')!==out)throw Error('Rebuild dist/awards.html');
}else{
 fs.mkdirSync(path.join(__dirname,'dist'),{recursive:true});
 fs.writeFileSync(path.join(__dirname,'dist/awards.html'),out);
}
