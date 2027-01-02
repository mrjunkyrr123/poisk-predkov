'use strict';
// Same parser as the interactive lesson. Use a copy of two lines from one town and period.
const fs=require('node:fs');
const assert=require('node:assert/strict');

 const fold=s=>s.toLowerCase().replace(/ё/g,'е').replace(/ѣ/g,'е').replace(/і/g,'и').replace(/ъ(?=\s|$)/g,'').replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim();
 function street(raw){
   let s=fold(raw.replace(/^[ ,]+|[ ,.]+$/g,'')).replace(/^(?:ул\.?|улица|улицы)\s+|\s+(?:ул\.?|улица|улицы)$/g,'').trim();
   if(s.length<3||s.length>85||!/^[а-я]+(?:[ -][а-я]+)*$/.test(s)||/(^| )(?:ул|уг|дом|д|проспект|пер|переулок|площадь|набережная|шоссе|бульвар|и)( |$)/.test(s))return '';
   return s.replace(/ой$/,'ая');
 }
 function parse(line){
   const parts=line.replace(/(^|\s)(д|ул|уг)\.(?=\S)/gi,'$1$2. ').split(/\s*,?\s+(?:уг\.?|угол|на углу)\s+/i);
   if(parts.length!==2)return null;
   const rest=parts[1].split(/\s*,?\s+(?:д\.?|домъ?|дома)\s+/i);
   if(rest.length>2)return null;
   const a=street(parts[0]),b=street(rest[0]);
   if(!a||!b||a===b)return null;
   const detail=fold(rest[1]||'').replace(/^№\s*/,'').replace(/\.$/,'');
   if(rest.length===2&&!detail)return null;
   return {key:[a,b].sort().join('|'),detail};
 }

function compare(text) {
  if(text.length>700) throw Error('Максимум 700 знаков.');
  const rows=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(rows.length!==2)throw Error('Нужны две непустые строки.');
  const [a,b]=rows.map(parse);
  if(!a||!b)throw Error('Проверьте две улицы и разделитель «уг.» в каждой строке. Проспекты и переулки сверяйте вручную.');
  return {sameStreets:a.key===b.key, sameDetail:a.detail&&b.detail?a.detail===b.detail:null};
}

function test() {
  // Names and house numbers omitted. Batum, 1910–11. https://forum.vgd.ru/post/360/96107/p5297278.htm
  const rows=[['Асатиановская','Морской'],['Греческая','Торговой'],['Греческая','Дондуково-Корсаковской'],
    ['Дондуково-Корсаковская','Греческой'],['Кутаисская','Лорис-Меликовской'],['Морская','Инженерной']]
    .map(([a,b])=>a+' ул. уг. '+b+' ул.');
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
    const pair=compare(rows[i]+'\n'+rows[j]);
    assert.equal(pair.sameStreets,i===2&&j===3);
    assert.equal(pair.sameDetail,null);
  }
  for(const name of ['Мариинск проспект. уг. Тифлисской ул.','Мариинский проспект уг. Шереметьевской ул.'])
    assert.throws(()=>compare(rows[0]+'\n'+name));
  assert.deepEqual(compare('Вознесенская ул. уг. Мариинской ул. д. Х\nМариинская ул. уг. Вознесенской д.Х'),{sameStreets:true,sameDetail:true});
  assert.deepEqual(compare('Лѣсная ул. уг. Садовой д. 5\nСадовая ул. уг. Лесной д. 8'),{sameStreets:true,sameDetail:false});
  assert.throws(()=>compare(rows.join('\n')));
  console.log('Проверено 15 пар улиц Батума за 1910–1911 годы. Одна совпала, 14 различаются. Две записи с проспектом исключены.');
}

module.exports={compare};
if(require.main===module){
  try{
    if(process.argv.length!==3)throw Error('node corner.cjs --test или node corner.cjs rows.txt');
    const file=process.argv[2];
    if(file==='--test')test();
    else{
      const meta=fs.statSync(file);
      if(!meta.isFile()||meta.size>3000)throw Error('Выберите текстовый файл UTF-8 с двумя строками, до 3000 байт.');
      const {sameStreets,sameDetail}=compare(fs.readFileSync(file,'utf8'));
      console.log(sameStreets?'Пара названий совпала. Сверьте перекрёсток на плане.':'Названия различаются. Проверьте варианты написания и переименования.');
      console.log(sameDetail===null?'Нельзя сравнить уточнения после «д.».':sameDetail?'Текст после «д.» совпадает.':'Текст после «д.» различается. У углового дома возможны два номера.');
      console.log('Число владений проверяйте по номерам участков. Проживание семьи требует отдельного документа.');
    }
  }catch(err){console.error(err.code?'Не удалось прочитать файл или выполнить проверку.':err.message);process.exitCode=1}
}
