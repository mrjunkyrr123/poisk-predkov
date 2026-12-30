'use strict';
const fs=require('node:fs'),path=require('node:path');
const T=require('./transfer.js'),lookup=require('./sources.js'),L=require('./lineage.js');
async function run(){
 const [, ,source,directory]=process.argv;
 if(!source||!directory)throw Error('node cli.cjs input.ged new-folder');
 if(fs.statSync(source).size>T.MAX)throw Error('Превышено ограничение в 6 МБ.');
 const text=T.decode(fs.readFileSync(source));
 const {changes,warnings,counts,lineage,reviews}=await T.convert(text,L.index);
 let md,matchedEvents=0,candidateRows=0;
 try{
   const plan=lookup.outline(text);
   for(const event of plan.plans)if(event.book){matchedEvents++;candidateRows+=event.book.length}
   md=lookup.markdown(plan,false).replaceAll('?from=gedcom','?from=move')}
 catch{warnings.push('План подбора недоступен. Проверьте кодировку и количество событий.')}
 const summary={people:changes.people.length,links:changes.links.length,matchedEvents,candidateRows,...counts,sourcesToCheck:lineage.citations.filter(L.needsReview).length,warnings};
 if(fs.existsSync(directory))throw Error('Укажите новую папку. Существующие файлы не изменены.');
 fs.mkdirSync(directory,{mode:0o700});
 function write(f,s){fs.writeFileSync(path.join(directory,f),s,{flag:'wx',mode:0o600})}
 write('archive.json',JSON.stringify(changes,null,2));
 if(reviews.length)write('roles.md','# Связи для ручной проверки\n\n'+reviews.map(r=>'- [ ] '+r.message).join('\n')+'\n');
 if(md)write('plan.md',md);
 if(lineage.citations.length)write('sources.md',L.report(lineage.citations));
 write('review.json',JSON.stringify(summary,null,2));
 console.log(JSON.stringify(summary));
}
run().catch(e=>{console.error(e.message);process.exitCode=1});

