'use strict';
// A field-by-field reading of public award entries, without requests to the portal.
const AwardCards=(()=>{
  const names=['Фамилия','Имя','Отчество','Год рождения','Военкомат','Полк','Дивизия','Звание','Дата подвига'];
  const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[\s.]+/gu,' ').trim();
  const link=(id,jubilee=false)=>'https://podvignaroda.ru/?#id='+id+'&tab='+(jubilee?'navDetailManUbil':'navDetailManAward');
  function parse(raw){
    const text=raw.replace(/[\u00a0\u202f\t]/g,' ').replace(/\r/g,'').trim();
    if(text.length>30000)throw Error('Скопируйте одну карточку целиком, без соседних документов.');
    const lines=text.replace(/[ ]+(?=(?:Место (?:призыва|службы|рождения)|Звание|Дата подвига|№ записи):)/giu,'\n').split('\n').map(l=>l.trim().replace(/ +/g,' ')).filter(Boolean);
    const ids=[...text.matchAll(/(?:№|номер)\s*записи\s*:?\s*(\d{4,13})(?!\d)/giu)];
    if(ids.length>1)throw Error('В одном поле несколько номеров записи. Разделите документы.');
    if(/перечень наград/iu.test(text))
      throw Error('Это перечень наград. Откройте отдельное награждение с местом службы.');
    const heads=lines.map(l=>l.match(/^([а-яё-]+) ([а-яё-]+) ([а-яё-]+) (?:(?:\d{2}|__)\.(?:\d{2}|__)\.)?((?:18|19)\d{2})\s*г\.?\s*р\.?$/iu)).filter(Boolean);
    if(heads.length!==1)throw Error('Нужна одна строка с полным ФИО и годом рождения, например «Никулин Алексей Никитич 1923г.р.».');
    const read=re=>{
      const fields=lines.map(l=>l.match(re)?.[1]).filter(Boolean);
      if(fields.length>1)throw Error('Найдено несколько значений в одном поле. Проверьте границы карточки.');
      return fields[0]||'';
    };
    const documentNo=read(/^№\s*наградного документа:\s*(.+)$/iu);
    const issued=read(/^Дата наградного документа:\s*(.+)$/iu);
    if(documentNo||issued){
      const place=read(/^Место рождения:\s*(.+)$/iu);
      if(!place||place.length>230||!documentNo||documentNo.length>24||!/^\d{2}\.\d{2}\.1985$/.test(issued)||/Место службы:/iu.test(text))
        throw Error('Для записи 1985 года нужны место рождения, номер документа и полная дата в одной карточке.');
      return {id:ids.length?ids[0][1]:'',values:[...heads[0].slice(1),place,documentNo,issued],jubilee:true};
    }
    const since=read(/^в РККА с ((?:(?:\d\d|__)\.){0,2}(?:18|19)\d\d)(?: год(?:а)?| г\.?)?$/iu);
    const station=read(/^Место призыва:\s*(.+)$/iu);
    const unit=read(/^Место службы:\s*(.+)$/iu);
    if(!station&&!unit)throw Error('Добавьте «Место службы» или «Место призыва» из описания награждения вместе с подписями полей.');
    const rank=read(/^Звание:\s*(.+)$/iu);
    const event=read(/^Дата подвига:\s*(.+)$/iu);
    if([station,unit,rank,event].some(x=>x.length>230))throw Error('Скопируйте строки описания вместе с переносами.');
    function code(end){
      const parts=[...unit.matchAll(new RegExp('(?:^|[ ,;])((?:\\d{1,5})\\s+(?:гв\\.?\\s+)?(?:'+end+'))(?=[ ,;.]|$)','giu'))];
      return parts.length===1?parts[0][1]:'';
    }
    const rvk=station.split(',')[0].trim();
    const id=ids.length?ids[0][1]:'';
    const values=[...heads[0].slice(1),/(?:рвк|гвк|овк)$/iu.test(rvk)?rvk:'',code('ап|сп|иптап|гап|пап|тап|сап|мп|тп|иап|шап|бап|зенап'),code('сд|ад|тд|вдд|кд|иад|шад|бад|зенад'),rank,event];
    return {id,values,station,unit,since};
  }
  function request(card){
    if(card.jubilee)throw Error('Для запроса о призыве нужна запись военного времени. В юбилейной карточке указано место рождения.');
    const {station,unit,values:v,since,id}=card;
    const named=!!v[4]&&/^[а-яё][а-яё .0-9-]* (?:рвк|гвк|овк)$/iu.test(v[4]);
    if(!named&&!unit)throw Error('Добавьте место службы или название военкомата из описания.');
    if([station,unit].some(s=>s&&!/^[а-яё0-9 .,/№()«»"–—-]+$/iu.test(s)))
      throw Error('Проверьте обозначения части и места призыва. Скопируйте их без ссылок и разметки.');
    return ['Здравствуйте!','',
      'Ищу сведения о службе. В описании награждения указан '+v.slice(0,3).join(' ')+', '+v[3]+' года рождения.',
      ...(since?['В графе «в РККА с» указано '+since+'.']:[]),
      ...(unit?['Место службы по записи — '+unit+'.']:[]),
      ...(station?['В графе «Место призыва» записано «'+station+'».']:[]),
      ...(id?['Источник — «Подвиг народа», запись № '+id+'.',link(id)]:[]),'',
      named?'Подскажите, где хранятся списки призванных указанного военкомата? Можно ли проверить дату призыва и куда направили военнослужащего?':
      'По этому описанию я не могу определить военкомат. Подскажите, в каких документах можно уточнить основание и место поступления на службу?',
      'Если сведения хранятся у вас, как получить выписку или копию и чем нужно подтвердить родство? Если они у другого учреждения, подскажите, куда обратиться.','','Спасибо!'].join('\n');
  }
  function compare(a,b){
    if((a.id&&a.id===b.id)||(!a.id&&!b.id&&JSON.stringify(a)===JSON.stringify(b)))
      throw Error('Похоже, это одна запись. Откройте второе награждение.');
    if(!!a.jubilee!==!!b.jubilee)throw Error('Разные виды записей. Сравните два награждения военного времени или две карточки 1985 года.');
    const labels=a.jubilee?[...names.slice(0,4),'Место рождения','Номер документа','Дата документа']:names;
    const rows=labels.map((label,i)=>{
      const x=a.values[i],y=b.values[i];
      const status=!x||!y?'нет пары':norm(x)===norm(y)?'совпадает':'различается';
      return {label,x,y,status};
    });
    const diff=i=>rows[i].status==='различается';
    const same=i=>rows[i].status==='совпадает';
    const warnings=[];
    if([0,1,3].some(diff))warnings.push('Проверьте фамилию, имя и год рождения до сопоставления наград.');
    if(diff(2))warnings.push('Отчества различаются. Сохраните оба написания и повторите поиск без отчества.');
    if(a.jubilee){
      if(diff(4))warnings.push('Места рождения записаны по-разному. Сверьте деревню, район и область, учитывая переименования. До проверки оставьте записи отдельно.');
      else warnings.push('Места рождения записаны одинаково. Проверьте точную дату рождения и семейные документы.');
      warnings.push('Номер относится к наградному документу. Один документ может включать разных людей. Дата документа не доказывает личность, дату вручения или родство.');
      return {rows,warnings};
    }
    if(diff(4))warnings.push('Военкоматы различаются. Сверьте место рождения и дату призыва.');
    if([5,6].some(diff))warnings.push('В частях есть различия. Проверьте даты службы и возможный перевод по документам.');
    if(same(4)&&same(5)&&same(6)&&norm(a.station)===norm(b.station)&&![0,1,3].some(diff))warnings.push('Совпали военкомат, полк и дивизия. В более позднем наградном листе найдите прежнюю награду и сверьте номер, дату и составителя приказа.');
    else if(!a.values[4]&&!b.values[4]&&same(5))warnings.push('Полк совпал. Военкомат по этим описаниям определить нельзя. Сверьте строки о прежних наградах с номерами и датами приказов.');
    else if(![4,5,6].some(diff))warnings.push('Для проверки нужны дополнительные сведения. Найдите военкомат, полк и дивизию в самом документе.');
    if(same(4)&&a.station&&b.station&&norm(a.station)!==norm(b.station))warnings.push('Сокращённые названия военкоматов совпали, но описания места призыва различаются. Проверьте регион.');
    warnings.push('Звание и дата подвига могут меняться. Для вывода о родстве нужна отдельная связь с вашей семьёй.');
    return {rows,warnings};
  }
  function queries(input){
    const q=input.trim().replace(/\s+/g,' ');
    if(!/^[а-яё]+(?:-[а-яё]+)*(?: [а-яё]+(?:-[а-яё]+)*){0,2}(?: (?:18|19)\d{2})?$/iu.test(q)||q.length>110)
      throw Error('Введите фамилию, затем при желании имя, отчество и год. Год укажите четырьмя цифрами.');
    const parts=q.split(' ');
    const year=/^\d{4}$/.test(parts.at(-1))?parts.pop():'';
    const add=(...items)=>items.filter(Boolean).join(' ');
    const result=[q];
    if(parts.length===3)result.push(add(...parts.slice(0,2),year));
    if(year)result.push(add(...parts));
    return [...new Set(result)];
  }
  function markdown(a,b){
    const {rows,warnings}=compare(a,b);
    const clean=x=>(x||'—').replace(/[<>\u0000-\u001f\u007f]/g,' ').replace(/[\\|*_~\x60\[\]()#!]/g,c=>'\\'+c);
    return ['# Сравнение двух описаний награждения','',
      'Сравнение выполнено по скопированному тексту. Сканы проверяются отдельно.','',
      ...[a,b].flatMap((card,i)=>['## Документ '+(i+1),'',card.id?'[Запись '+card.id+']('+link(card.id,card.jubilee)+')':'Ссылка на источник не заполнена.',
        '',...(card.jubilee?[]:[...(card.since?['- В РККА с '+clean(card.since)]:[]),'- Место призыва — '+clean(card.station),'- Место службы — '+clean(card.unit)]),'']),
      '| Поле | 1 | 2 | Сравнение |','|---|---|---|---|',
      ...rows.map(r=>'| '+[r.label,clean(r.x),clean(r.y),r.status].join(' | ')+' |'),'','## Что проверить','',
      ...warnings.map(t=>'- '+t),'','## Задание для ИИ','',
      'Дайте ИИ только задание ниже и разрешённые для передачи фрагменты.','',
      a.jubilee?'Перепиши каждую карточку 1985 года отдельно. Сохрани написание ФИО, год и место рождения, номер документа, дату и номер записи. Проверь названия населённых пунктов. Не объединяй людей по совпадению имени и года. Не додумывай отсутствующие сведения.':'Прочитай каждый документ отдельно. Сохрани написание ФИО, год рождения, военкомат, часть. В позднем листе найди сведения о прежних наградах. Приведи вид награды, подразделение, номер и дату приказа с указанием строки. Сверь с ранним приказом. Не исправляй расхождения и не объединяй людей по одному имени. Если снимка нет, отметь, что его не проверял.','',
      '[Повторить сравнение](https://moya-rodoslovnaya.ru/nagrady-po-familii.html#compare)'].join('\n');
  }
  return {parse,compare,markdown,queries,link,request};
})();
if(typeof module!=='undefined')module.exports=AwardCards;
if(typeof module!=='undefined'&&typeof require==='function'&&require.main===module){
  try{
    const single=process.argv[2]==='--request';
    if(process.argv.length!==4)throw Error('Запустите node awards.js first.txt second.txt или node awards.js --request first.txt');
    const fs=require('node:fs');
    const cards=process.argv.slice(single?3:2).map(p=>{
      const s=fs.statSync(p);
      if(!s.isFile()||s.size>120000)throw Error('Нужен небольшой текстовый файл в UTF-8.');
      return AwardCards.parse(fs.readFileSync(p,'utf8'));
    });
    console.log(single?AwardCards.request(cards[0]):AwardCards.markdown(...cards));
  }catch(err){
    console.error(err.code?'Не удалось прочитать файл. Проверьте путь и права доступа.':err.message);
    process.exitCode=1;
  }
}
