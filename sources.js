const ArchiveLookup=((book)=>{
'use strict';
/* ex-USSR Kinship Research
MIT License

Copyright (c) 2026 Denis Shiryaev

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
const archiveCatalog = [["Госкаталог Музейного фонда РФ / GosKatalog","goskatalog.ru/portal/#/"],["Российская государственная библиотека: электронный каталог","search.rsl.ru/"],["Державний архів Чернігівської області (ДАЧО): оцифрованные описи","y2lmcmetyxjjaa.cg.gov.ua/"],["Российская национальная библиотека (РНБ): «Газеты в сети и вне её»","nlr.ru/res/inv/ukazat55/about_ukazatel.php"],["Уральская электронная библиотека (УЭБ): местные и заводские газеты","urelib.chelreglib.ru/"],["НГОНБ: электронная библиотека, сибирская периодика","ngonb.ru/uslugi/elektronnaya-biblioteka-ngonb.php"],["ГНБ Кузбасса им. В. Д. Фёдорова: «Архив периодических изданий Кузбасса»","kemrsl.ru/arxiv-periodicheskix-izdanij-kuzbassa.html"],["Национальная библиотека им. А.-З. Валиди Республики Башкортостан: электронный каталог","bashnl.ru/uslugi/elektronnyy-katalog/"],["Personenstandsarchiv Hessen","landesarchiv.hessen.de/personenstandsunterlagen"],["Гид по архивам России","guides.rusarchives.ru/guides-list"],["Реестр наследственных дел ФНП","notariat.ru/ru-ru/help/probate-cases/"],["РГИА (Санкт-Петербург)","fgurgia.ru/"],["РГАДА (Москва)","sic.rgantd.ru/archives/"],["ГИС «Удалённый доступ к архивным документам» (ГИС УИАД)","online.archives.ru/"],["РГВИА (Москва)","www.culture.ru/institutes/6889/rossiiskii-gosudarstvennyi-voenno-istoricheskii-arkhiv"],["РГАВМФ (Санкт-Петербург)","rgavmf.ru"],["ГАРФ (Москва)","statearchive.ru"],["Акты Виленской комиссии, т. XXXV: инвентари за 1751–1789 годы","pbc.biaman.pl/dlibra/publication/734/edition/1096"],["Акты Виленской комиссии, т. XXXVIII: инвентари за 1720–1798 годы","pbc.biaman.pl/Content/1137/download/"],["ОГОНБ имени А. С. Пушкина: электронная библиотека","omsklib.ru/vstkz/elektronnaya-biblioteka"],["РНБ: памятные книжки губерний и областей Российской империи","nlr.ru/elibrarypro/memo/RA5888/spisok-guberniy"],["Казахстанская национальная электронная библиотека (КазНЭБ / KazNEB)","kazneb.kz/ru"],["Главархив Москвы: исповедные ведомости","cgamos.ru/ispovedalnye_vedomosti/"],["Главархив Москвы: метрические книги","cgamos.ru/metric-books/"],["Главархив Москвы: запросы граждан","www.mos.ru/feedback/reception/?edoDepartment=72928300"],["ГИАНП (Энгельс), Государственный исторический архив немцев Поволжья","engels-archive.ru/"],["ГА Челябинской области, АИС","ais.archive74.ru/Default.aspx?ReturnUrl=%2F"],["Государственный архив Смоленской области, портал (ГАСО)","portal.gaso-smolensk.ru/"],["ГАСО, ф. 48 (Смоленск), Смоленская духовная консистория","gaso-smolensk.ru/f-48-smolenskaja-duhovnaja-konsistorija-g-smolensk-1722-1918/"],["Министерство юстиции РФ: истребование документов","minjust.gov.ru/ru/appeals/faq/512/"],["Архивы Воронежской области: ГИС ГАВО","www.arsvo.ru/vhod-v-gis/"],["Государственный архив Калужской области","archive.admoblkaluga.ru/gako/type/stocks?f14204=19398&page12920=1"],["Государственный архив Красноярского края","catalog.krasarh.ru/"],["Минусинский музей им. Н. М. Мартьянова: оцифрованные газеты","xn----8sbahmlpvellw0ag7lzb.xn--p1ai/library-history/"],["Государственный архив Рязанской области (ГАРО)","garo62.ru/"],["Государственный архив Орловской области (ГАОО)","gaorel.ru/"],["Государственный архив Липецкой области (ГАЛО): ЕАИС ЛО","arhiv-lo.admlr.lipetsk.ru/"],["Государственный архив Тульской области (ГУ ГАТО)","gato.tularegion.ru/"],["Государственный архив Ульяновской области (ГАУО)","ogugauo.ru/"],["Архивы Московской области (ЦГАМО и муниципальные архивы)","arch.mosreg.ru/"],["Центральный государственный архив Республики Мордовия (ЦГА РМ)","archive-rm.ru/"],["Архивы Чувашской Республики","giachr.archives21.ru/"],["Государственный архив Иркутской области: ЕАИС","ais.xn--80afqy.xn--p1ai/"],["ГАИО: электронный читальный зал (Иваново)","af.ivarh.ru/"],["ГААК: анкеты Всероссийской переписи 1917 года","altarchives.ru/census1917"],["ГААК: поиск по заголовкам дел в базе «Архивный фонд»","www.archiv.ab.ru/fond_info/catalog/search_org/"],["«Архивы Прикамья»: архивный фонд Пермского края","archives.permkrai.ru/archive/"],["Национальный архив Республики Башкортостан (НА РБ): описи метрических книг","narb-gku.bashkortostan.ru/activity/43497/"],["Архивы Тюменской области: ГАТО (Тюмень) и Государственный архив в г. Тобольске","archiv.72to.ru/"],["Исторический архив Омской области (ИсА ОО)","iaoo.ru/"],["Государственный архив Томской области (ГАТО): электронный каталог","archtomsk.tomica.ru/"],["«Список населённых мест Томской губернии на 1911 год» в электронной библиотеке Томской областной научной библиотеки им. А. С. Пушкина","elib.tomsk.ru/purl/1-10180/"],["Государственный архив Кузбасса: ф. Д-60 «Коллекция церковных метрических книг»","arhiv42.ru/Dokumenti_Gosudarstvennogo_arhiva_Kuzbassa___dlya_svobodnogo_besplatnogo_dostupa_v_EAIS__Arhiv_novos.htm"],["Справочник документов, хранящихся в муниципальных архивах Кузбасса","kuzbassarchives.ru/putevoditeli/"],["Государственный архив Новосибирской области (ГАНО)","archive.nso.ru/"],["ГАЗК: подворные карточки переписи 1923 года (ф. Р-62 оп. 2)","gku-gazk.ru/perepis/r-62_baza.php"],["Государственный архив Приморского края: книги ЗАГС 1923–1925 годов (ф. Р-1963 оп. 3)","ya.ru/archive"],["Национальный архив Республики Саха (Якутия) (НА РС(Я))","archivesakha.ru/"],["Государственный архив Ростовской области (ГАРО): метрические книги","donarch.ru/metrikbooks/"],["Центр документации новейшей истории Ростовской области (ЦДНИРО): научно-справочный аппарат","donarch.ru/nsa/tsdniro/"],["Донская государственная публичная библиотека: «Донская электронная библиотека» и «Донской временник»","elib.dspl.ru/"],["Государственный архив Краснодарского края (Крайгосархив)","kubgosarhiv.ru/"],["Государственный архив Ставропольского края (ГАСК) · контакты учреждения","stavregion.ru/govdep/committees/comarch/gask/"],["Центральный государственный архив Кировской области (ЦГАКО)","cgako.ru/"],["Вятская электронная библиотека (библиотека им. А. И. Герцена)","herzenlib.ru/vpeb/"],["Государственный архив Ярославской области (ГБУ ЯО «Региональный центр организации мероприятий и архивных дел»)","yar-archives.ru/"],["АИС ДАФ МО — Архивный фонд Мурманской области","aisdafmo.gov-murman.ru/"],["Архивы Тверской области (ГАТО и ТЦДНИ)","archives.tverreg.ru/"],["Государственный архив Новгородской области (ГАНО)","gano53.ru/"],["Государственный архив Костромской области (ГАКО)","kosarchive.ru/"],["Портал архивной службы Вологодской области (ГАВО)","gosarchive.gov35.ru/"],["FamilySearch — Россия, Карелия, ревизские сказки, 1782–1858","www.familysearch.org/ru/search/collection/2502557"],["«Новгородские губернские ведомости» в НЭБ","rusneb.ru/catalog/000200_000018_RU_NLR_DRGNLR_3122/"],["FamilySearch · Татарстан (Казань) · ревизские сказки · 1719–1859","www.familysearch.org/en/search/collection/1931807"],["FamilySearch · Нижний Новгород · ревизские сказки · 1782–1858","www.familysearch.org/en/search/collection/2115663"],["FamilySearch · Тверь · ревизские сказки · 1744–1874","www.familysearch.org/en/search/collection/1929530"],["FamilySearch · Симбирск (Ульяновск) · ревизские сказки · 1782–1858","www.familysearch.org/en/search/collection/2120713"],["FamilySearch · Тула · ревизские сказки · 1758–1895","www.familysearch.org/en/search/collection/2432393"],["FamilySearch · Тверь · исповедные ведомости · 1728–1913","www.familysearch.org/en/search/collection/1929531"],["FamilySearch · Татарстан (Казань) · исповедные ведомости · 1775–1932","www.familysearch.org/en/search/collection/2156334"],["FamilySearch · Казань (Татарстан) · метрические книги · 1724–1924","www.familysearch.org/en/search/collection/5000487"],["FamilySearch · Татарстан (Казань) · метрические книги · 1721–1939","www.familysearch.org/en/search/collection/1931806"],["FamilySearch · Олонецкая губерния (Карелия) · метрические книги · 1718–1940","www.familysearch.org/en/search/collection/5000174"],["FamilySearch · Самара · метрические книги · 1748–1934","www.familysearch.org/en/search/collection/1807365"],["FamilySearch · Симбирск (Ульяновск) · метрические книги · 1768–1939","www.familysearch.org/en/search/collection/2072090"],["FamilySearch · Тобольск · метрические книги · 1722–1930","www.familysearch.org/en/search/collection/4496122"],["FamilySearch · Томск · метрические книги · 1752–1918","www.familysearch.org/en/search/collection/4450389"],["FamilySearch · Тула · метрические книги · 1722–1936","www.familysearch.org/en/search/collection/5000050"],["FamilySearch · Тверь · метрические книги · 1722–1918","www.familysearch.org/en/search/collection/1921824"],["FamilySearch · Крым · метрические книги · 1806–1926","www.familysearch.org/en/search/collection/3743680"],["FamilySearch · город Самара · акты гражданского состояния · 1918–1922","www.familysearch.org/en/search/collection/2040542"],["Государственный архив Республики Марий Эл (ГАРМЭ): базы и PDF-описи","gosarhivrme.ru/"],["Государственный архив Архангельской области (ГААО)","gaao29.ru/"],["Государственный архив Владимирской области (ГАВО)","vlarhiv.ru/"],["«Земля Владимирская»: электронная библиотека Владимирской областной научной библиотеки","land.lib33.ru/"],["Государственный архив Тамбовской области (ГАТО)","tambovarchiv.ru/"],["Тамбовская областная научная библиотека им. А. С. Пушкина: электронная библиотека","elibrary.tambovlib.ru/"],["Государственный архив Брянской области (ГАБО)","archive-bryansk.ru/"],["ГАБО: Черниговская губерния, северные уезды","archive-bryansk.ru/wp-content/uploads/2022/04/mr_genealogy.pdf"],["РГИА, ф. 577, оп. 47: выкупные дела Черниговской губернии","www.prlib.ru/item/1133019"],["Государственный архив Псковской области (ГАПО)","archive.pskov.ru/"],["Государственный архив Курской области (ОКУ «Госархив Курской области») на портале «Архивная служба Курской области»","archive.rkursk.ru/"],["Государственный архив Белгородской области (ГАБО)","belarchive.ru/"],["Государственный архив Республики Татарстан (ГА РТ)","ga.tatarstan.ru/"],["Архивы Самарской области (ЦГАСО и другие государственные архивы)","archive.samregion.ru/category/elektronnyj-chitalnyj-zal/"],["FamilySearch: ревизские сказки заволжских и соседних уездов, описанные как материалы архива Самарской области","www.familysearch.org/ru/search/catalog/1329089"],["Государственный архив Саратовской области (ГАСО)","sar-archive.ru/"],["Государственный архив Пензенской области (ГАПО)","arhivpnz.ru/"],["Центральный архив Нижегородской области (ГКУ ЦАНО)","archives.nobl.ru/about/gku/cano/"],["Объединённый государственный архив Оренбургской области (ГБУ «ОГАОО»)","archive.orb.ru/"],["Государственный архив Свердловской области (ГАСО): «Метрические книги ГАСО»","metriki.gaso-ural.ru/"],["ГАСО: рекомендации, межфондовые указатели и справочник фондов","gaso-ural.ru/uslugi/rekomendatsii-po-provedeniyu-issledovaniy/"],["Архивы Санкт-Петербурга (ЦГИА СПб, ЦГА СПб, ЦГАИПД СПб)","spbarchives.ru/infres"],["РНБ: Генеральный алфавитный каталог книг на русском языке (1725–1998)","nlr.ru/e-case3/sc2.php/web_gak/"],["ГУНБ Красноярского края: электронный каталог","irbis.kraslib.ru/"],["Росархив: база рассекреченных дел и документов федеральных архивов","unsecret.rusarchives.ru/"],["Государственный архив новейшей истории Костромской области (ОГКУ «ГАНИКО»)","ganiko.org/"],["Государственный архив Волгоградской области (ГБУВО «ГАВО»)","gavo.volgograd.ru/"],["НЭБ: «Книжные памятники»","kp.rusneb.ru/"],["РГО: электронная библиотека","elib.rgo.ru/"],["ГАСО: описи Туринского уезда Тобольской губернии","opisi.gaso-ural.ru/show/lists/2225/"],["Государственный архив в г. Ирбите","госархив-ирбит.рф/"],["РГАЭ","rgae.ru/"],["РГИАДВ","rgiadv.ru/"],["РГАЛИ","rgali.ru/"],["РГАНТД","rgantd.ru/"],["Вологодская областная научная библиотека: памятные книжки и адрес-календари","www.booksite.ru/genealogy/3-5.html"],["Москва: открытые данные «Реестр мест (участков) захоронений» (набор 64023)","data.mos.ru/opendata/64023"],["Архивное управление Правительства Чеченской Республики","arhiv-chr.ru/gosudarstvennyj-uslugi"],["Архив Президента Республики Казахстан","archive.president.kz/ru/archive/spravka/"],["«Раскулаченные. Свердловская область» (ГАСО)","раскулаченные.рф/"],["Indeks Represjonowanych (IPN, Польша)","indeksrepresjonowanych.pl/"],["Галузевий державний архів УІНП (Украина)","hdauinp.org.ua/en/"],["AAN (Варшава), zespół 2/51/0 «Centralny Komitet Obywatelski Królestwa Polskiego w Piotrogrodzie»","www.szukajwarchiwach.gov.pl/jednostka/-/jednostka/12362531"],["Mazowiecka Biblioteka Cyfrowa: «Kurjer Litewski» и «Nowy Kurjer Litewski», 1914–1917","mbc.cyfrowemazowsze.pl/"],["Портал украинских госархивов","archives.gov.ua"],["ДАМО (Николаев): метрические книги ф. 484","mk.archives.gov.ua/"],["Національна історична бібліотека України, «Історична спадщина України»","omeka.nibu.kyiv.ua/s/nibu/"],["ДАВіО — метричні книги та сповідальні відомості","davio.gov.ua/pub/book/davio-mk-2012.pdf"],["Київська духовна консисторія — справи ЦДІАК, ф. 127","archium.cdiak.archives.gov.ua/files/3488/"],["ЦДІАЛ (Львов)","tsdial.archives.gov.ua"],["ЦДІАК (Киев)","cdiak.archives.gov.ua"],["ЦДАВО: ф. 3206 «Рейхскомісаріат України, м. Рівне»","e-resource.tsdavo.gov.ua/fonds/3205/"],["ДАЧО: «Зведений каталог метричних книг», т. 10","undiasd.archives.gov.ua/doc/metric-books/mbv10-b1.pdf"],["ЦДІАК, ф. 57: Румянцевская опись (1765–1769)","archium.cdiak.archives.gov.ua/fonds/57/"],["ДАПО (Полтава): электронный ресурс","e-resource.poltava.archives.gov.ua/"],["ДАСО (Сумы): метрические книги и исповедные ведомости","daso.archives.gov.ua/"],["ДАХмО: «Зведений каталог метричних книг», т. 8, кн. 1–2","dahmo.gov.ua/pdf/mbv8-b1.pdf"],["ДАОО (Одесса): электронный архив","archive.od.gov.ua/arhiv/elektronnyj-arhiv-fondy-opysy-dokumenty/"],["ДАДнО (Днепр): официальный сайт, описи и копии дел","dp.archives.gov.ua/"],["ДАПО ф. Р-9126: книги регистрации актов гражданского состояния Полтавщины","e-resource.poltava.archives.gov.ua/fonds/9819/"],["ДАСО ф. Р-7720: книги регистрации актов гражданского состояния Сумщины","daso.archives.gov.ua/wp-content/earchives/dracs3.php"],["ДАПО ф. Р-2068: выборы и лишение избирательных прав, Лубенский окрвиконком","e-resource.poltava.archives.gov.ua/inventories/4308/?Page=61"],["Єдиний державний реєстр судових рішень (Украина)","reyestr.court.gov.ua/"],["Национальный исторический архив Беларуси (Минск)","niab.by/newsite/"],["НИАБ в г. Гродно","niab-grodno.by/"],["НИАБ: описи фонда 1781 (PDF)","niab.by/wp/5153?lang=ru"],["НИАБ, ф. 1781 (Могилёвская римско-католическая консистория): копии метрик и исповедные ведомости","niab.by/wp/5153?lang=ru"],["НИАБ, ф. 2567 (Полоцкое наместническое правление): ревизии 1782 и 1795 годов","niab.by/"],["Национальное агентство архивов Молдовы (ANA)","arhiva.gov.md"],["ANA: справки по приходским книгам Молдовы","arhiva.gov.md/servicii/"],["ДАРО (Рівне): учреждения Острожского уезда","rv.archives.gov.ua/ocifrovani-opisi/3"],["Каталог архивов Беларуси","fk.archives.gov.by/catalogue/"],["СОДД НАФ Беларуси (SODD)","sodd.by/"],["Беларусь: акты ЧГК","www.prokuratura.gov.by/ru/activity/rassledovanie-ugolovnogo-dela-o-genotside/iz-materialov-ugolovnogo-dela/akty-chrezvychaynoy-gosudarstvennoy-komissii/"],["Национальный архив Республики Беларусь (НАРБ)","narb.by/"],["Державний архів Київської області (ДАКО)","dako.gov.ua/"],["Державний архів Черкаської області (ДАЧкО): оцифрованные описи","ck.archives.gov.ua/?type=static&p=ocyfrovani_opysy_fondiv"],["Raduraksti: деканатские копии католических метрик","raduraksti.arhivi.lv/collections/1:4:15:2053"],["Raduraksti: копии из НИАБ (XVIII век)","www.arhivi.gov.lv/lv/jaunums/latvijas-nacionala-arhiva-vietne-raduraksti-pieejamas-jauniegutas-dokumentu-kopijas"],["LVIA: Vilnius passport records, 1916–1918 (f. 641)","virtualios-parodos.archyvai.lt/lt/virtualios-parodos/34/virtuali-paroda-vilniaus-miesto-gyventojai-1916-1918-m.-foto-dokumentuose-lvia/exh-46/vilniaus-miesto-gyventojai-1916-1918-m.-foto-dokumentuose/case-177"],["EAIS: электронная архивная информационная система государственных архивов Литвы","eais.archyvai.lt/repo-ext"],["Lietuvių pavardžių žodynas (Институт литовского языка)","pavardes.lki.lt/"],["Saaga и AIS, Rahvusarhiiv (Эстония)","www.ra.ee/dgs/explorer.php"],["LVA: депортированные 14.06.1941 (Латвия)","www.lvarhivs.gov.lv/dep1941/agram1.php?param=6"],["Memoriaal, Eesti Mälu Instituut (Эстония)","www.memoriaal.ee/"],["Эстонские беженцы Второй мировой, Eesti Mälu Instituut","2024.wwii-refugees.ee/andmebaas/"],["Цифровой архив Библиотеки Врублевских АН Литвы (LMAVB)","elibrary.mab.lt/"],["Национальный архив Грузии","archive.gov.ge/"],["Национальный архив Армении","armarchive.am/"],["Национальное архивное управление Азербайджана","milliarxiv.gov.az/az"],["Центральный государственный архив Республики Казахстан","cga.kz/"],["Архивная служба Кыргызской Республики: государственные архивы","archive.kg/"],["Главное архивное управление при Правительстве Республики Таджикистан","archive.tj/"],["Главное архивное управление при Кабинете Министров Туркменистана","www.archive.gov.tm/ru"],["Агентство «Узархив» Республики Узбекистан","gov.uz/ru/archive"],["Павлодар: межведомственный справочник документов по личному составу","www.arhiv.pavlodar.gov.kz/files/news/19/file_144_spravochnik_po_lichnomu_sostavu._tom_1.rar"],["«Узархив»: база эвакуированных","evacuation.archive.uz/"],["Электронный архив Узбекистана","e.archive.uz/login"],["AGAD (Варшава)","agad.gov.pl"],["Szukaj w Archiwach","szukajwarchiwach.gov.pl"],["Österreichisches Staatsarchiv / Kriegsarchiv (Вена)","www.oesta.gv.at"],["Straty.pl (IPN)","www.straty.pl/"],["Archiwum Archidiecezjalne w Białymstoku (AAB)","arch.apogelion.pl/archiwum/zbiory-archiwum/"],["Biblioteka Narodowa и сводный каталог KaRo","katalogi.bn.org.pl/"],["Polona (Biblioteka Narodowa)","polona.pl/"],["Zapisy Terroru / Chronicles of Terror (Институт Пилецкого)","www.chroniclesofterror.pl/"],["MNL AdatbázisokOnline (Национальный архив Венгрии)","adatbazisokonline.mnl.gov.hu/"],["MNL: «Szovjet táborok magyar foglyai» — учётные карточки военнопленных из РГВА","adatbazisokonline.mnl.gov.hu/adatbazis/szovjet-taborok-magyar-foglyai"],["MNL: «Katonák a Gulágon» («Elhurcolva – távol a hazától»)","adatbazisokonline.mnl.gov.hu/adatbazis/katonak-a-gulagon"],["MNL: возвращение из СССР через Дебрецен, 1946–1949","adatbazisokonline.mnl.gov.hu/adatbazis/a-szovjetuniobol-hazatert-hadifoglyok-nevjegyzeke-1946-1949"],["MNL: «Szovjet-oroszországi magyar hadifoglyok (1920–1938)»","adatbazisokonline.mnl.gov.hu/adatbazis/szovjet-oroszorszagi-magyar-hadifoglyok-1920-1938"],["MNL: «Szolyvai emlékpark» — карта советского террора в Закарпатье","aol.mnl.gov.hu/szolyvai-emlekpark"],["HM HIM в MNL: «A magyar katona áldozatvállalása a Nagy Háborúban»","adatbazisokonline.mnl.gov.hu/adatbazis/a-magyar-katona-aldozatvallalasa-a-nagy-haboruban"],["MNL: «Az első világháború veszteségi adatbázisa»","adatbazisokonline.mnl.gov.hu/adatbazis/az-elso-vilaghaboru-vesztesegi-adatbazisa"],["MNL: переписи 1715, 1720 и 1828 годов","adatbazisokonline.mnl.gov.hu/adatbazis/az-1828-evi-orszagos-osszeiras"],["National Library of Israel (NLI) — Newspapers","www.nli.org.il/en/newspapers/search"],["Historical Jewish Press (JPress)","www.nli.org.il/en/discover/newspapers/jpress"],["New York Public Library (NYPL) Yizkor Books","libguides.nypl.org/yizkorbooks/access"],["Yiddish Book Center Yizkor Books","www.yiddishbookcenter.org/collections/yizkor-books"],["Yad Vashem Library","collections.yadvashem.org/en/library"],["ОБД «Мемориал»","obd-memorial.ru/html/"],["«Память народа»","pamyat-naroda.ru/"],["Rigsarkivet: Dansk Røde Kors, Krigsfangeafdelingen (1914–1920)","daisy.rigsarkivet.dk/arkivserie_detaljer?heid=7624777&henid=7624777"],["Памяти героев Великой войны 1914–1918","gwar.mil.ru/"],["Росархив: «Георгиевские кавалеры Великой войны 1914–1918»","cavalier.rusarchives.ru/"],["ОГАЧО: сводный поиск по биографическим базам Челябинской области","dbases.archive74.ru/home/biographic-search"],["ОГАЧО: «Тракторостроители», работники Челябинского тракторного завода (ЧТЗ)","dbases.archive74.ru/constructor"],["Башкортостан: документы по личному составу ликвидированных организаций Альшеевского района","alshei.bashkortostan.ru/documents/active/656777/"],["ОГАЧО: «Награды Родины»","dbases.archive74.ru/worker"],["ОГАЧО: «Эвакуированные»","dbases.archive74.ru/evacuation"],["ГАТО — эвакуированные граждане в Томской области","archtomsk.tomica.ru/evacuated"],["Архивы Санкт-Петербурга — «Блокада Ленинграда. Эвакуация»","evacuation.spbarchives.ru/"],["Банк правовых актов Президента РФ: исторические указы о приёме в гражданство","kremlin.ru/acts/bank"],["Медаль «За оборону Ленинграда»","medal.spbarchives.ru/"],["Astia, Kansallisarkisto","astia.narc.fi/uusiastia/"],["Kansallisarkisto: «Suomi, sotavangit ja ihmisluovutukset 1939–1955» (набор данных)","zenodo.org/records/12805967"],["Digi (Kansalliskirjasto): газеты и журналы Финляндии","digi.kansalliskirjasto.fi/search"],["ГАТО: сведения о финляндских ссыльных в Томской губернии","archtomsk.tomica.ru/object/995702"],["PA AA: консульские матрикулы (AB 2)","politisches-archiv.diplo.de/invenio/"],["Rigsarkivet: Arkivalieronline","arkivalieronline.rigsarkivet.dk/da"],["Arolsen Archives","collections.arolsen-archives.org/en/search"],["МККК: военнопленные 1914–1918","grandeguerre.icrc.org/"],["Государственный архив Израиля","www.archives.gov.il/"],["Центральный сионистский архив (CZA)","www.zionistarchives.org.il/en/collections/Documents/Guide%20to%20the%20Archival%20Records%20Groups%20and%20Collections%202013-2-FINAL.pdf"],["LAC: Immigrants from the Russian Empire, 1898–1922","www.canada.ca/en/library-archives/collection/research-help/genealogy-family-history/immigration/immigrants-russian-empire.html"],["LAC: Passenger Lists 1865–1935","www.canada.ca/en/library-archives/collection/research-help/genealogy-family-history/immigration/passenger-lists-1865-1935.html"],["LAC: духоборы","www.canada.ca/en/library-archives/collection/research-help/genealogy-family-history/ethno-cultural/doukhobors.html"],["USCIS Genealogy Program","www.uscis.gov/records/genealogy"],["DRK-Suchdienst Hamburg: emigration and admission records","www.drk-suchdienst.de/en/information-and-background-knowledge/archive-and-documentation-centre/overview-of-archive-holdings/archive-holdings-at-the-hamburg-office"],["Bundesverwaltungsamt: Spätaussiedler admission-file route","www.bva.bund.de/DE/Services/Buerger/Migration-Integration/Spaetaussiedler/Datenschutz/Datenschutz_node.html"],["Bundesarchiv: Lastenausgleichsarchiv (Bayreuth)","www.bundesarchiv.de/das-bundesarchiv/standorte/bayreuth/"],["Bundesarchiv: military-personnel records to 1945","www.bundesarchiv.de/im-archiv-recherchieren/archivgut-recherchieren/personen-und-familienforschung/personenbezogene-unterlagen-militaerischer-herkunft/"],["Landesarchiv Berlin: указатели к книгам гражданского состояния","content.landesarchiv-berlin.de/labsa/show/index.php"],["Digitales Stadtarchiv Baden-Baden","www.baden-baden.de/stadtportrait/kultur/stadtarchiv/digitales-stadtarchiv/"],["ZLB: Berliner Adreßbuch","digital.zlb.de/viewer/toc/34115495_1912/1/"],["Deutsches Zeitungsportal","www.deutsche-digitale-bibliothek.de/newspaper"],["HLB RheinMain: «Wiesbadener Bade-Blatt»","hlbrm.digitale-sammlungen.hebis.de/zeitungen-hlbrm/periodical/titleinfo/463966"],["Archiwum Państwowe w Białymstoku — Orthodox parish registers","bialystok.ap.gov.pl/download/informator-o-zasobie.pdf#page=163"]].map(([title,host])=>({title,url:'https://'+host}));

const folios=[[1343983,1,[101,102,102,103,103]],[1344107,2,[106,107,107,109,111]],[1344111,3,[111,112,112,113,113]],[1344066,4,[113,114,115,116,117]],[1344095,5,[119,119]],[1344017,6,[121,122,122,123,124]],[1344031,7,[124,125,125,127,128]],[1343965,8,[128,129,129,129,131]],[1343990,9,[201,201,203,206,207]],[1344079,10,[207,207,208,208,208]],[1343917,11,[208,209,209,210,212]],[1343930,12,[213,213,214,216,217]],[1344041,13,[218,218,220,221,223]],[1343937,14,[223,224,226,226,226]],[1344015,15,[227,228]],[1344110,16,[302,303,303,303,305,306]],[1344088,17,[307,309,311,312,312,314]],[1344059,18,[316,316,318,320,321]],[1343929,19,[322,323,323,325,326]],[1344050,20,[326,328,328,329,330,330]],[1343991,21,[330,331,331]],[1344040,22,[401,401,402,402,403]],[1343996,23,[404,404,404,404,404]],[1344085,24,[404,405,406,409]],[1344024,25,[409,414,415,419]],[1343986,26,[419,419,421,425,425,425]],[1343944,27,[426,426,427,429,429]],[1344106,28,[429,430,430]],[1344133,29,[501,502,503,504,506]],[1343916,30,[509,509,511,511,512,513]],[1343928,31,[515,516,516,518,519,519]],[1344070,32,[519,520,521,521,521]],[1344069,33,[523,525,525,528,529]],[1344130,34,[530,603,606]],[1343924,35,[607,610,610,611]],[1344016,36,[611,615,616]],[1344061,37,[621,622,624,625]],[1343919,38,[626,627,627,628]],[1344054,39,[629,629,630,630]],[1344034,40,[630,702]],[1344086,41,[702,703,705,705,706]],[1343972,42,[706,709,709,710,710]],[1343943,43,[710,710,712,713]],[1343977,44,[713,715,717,718,720]],[1343927,45,[720,721,723,724,725]],[1343951,46,[726,726,727,727,728]],[1344065,47,[728,730,730]],[1344013,48,[804,806,806,807,807]],[1343910,49,[808,808,809,811,811]],[1343971,50,[813,813,814,814,815,815,815]],[1344033,51,[819,821,823,823,825]],[1344139,52,[827,828,831]],[1344029,53,[902,903,903,904,904]],[1344001,54,[905,909,910,912,912,913]],[1344108,55,[913,914,915,917,918]],[1344135,56,[920,921,922,923,923,925]],[1343925,57,[926,920,1001,1001]],[1344112,58,[1002,1003,1004,1006,1006]],[1343912,59,[1006,1006,1007,1008,1009]],[1344082,60,[1009,1009,1010,1010,1010]],[1344043,61,[1010,1011,1012,1012,1012,1012]],[1344113,62,[1014,1014,1017,1018,1019]],[1343955,63,[1021,1021,1021,1022,1023]],[1344021,64,[1023,1023,1023,1024,1025]],[1344075,65,[1025,1027,1027,1028,1028]],[1343968,66,[1029,1029,1029,1029,1030]],[1344000,67,[1030,1031]],[1344012,68,[1101,1102,1102,1103,1103,1103]],[1344134,69,[1109,1110,1115,1117,1118]],[1343931,70,[1121,1121,1122,1127]],[1343956,71,[1127,1204,1204]],[1344046,72,[1204,1204,1204,1206,1207]],[1343974,73,[1208,1208,1210,1211,1214]],[1343920,74,[1217,1218,1219,1222,1222]],[1343906,75,[1222,1223,1224,1224,1226]],[1344143,76,[1227,1231,1231]]];

const birthPages={"19151230":[1343983],"19160101":[1343983],"19160102":[1343983],"19160105":[1344107],"19160106":[1344107],"19160107":[1344107],"19160109":[1344107],"19160111":[1344107,1344111],"19160112":[1344111],"19160113":[1344066,1344111],"19160114":[1344066],"19160115":[1344066],"19160116":[1344066],"19160118":[1344095],"19160120":[1344017],"19160121":[1344017],"19160122":[1344017],"19160123":[1344017,1344031],"19160124":[1344031],"19160126":[1344031],"19160127":[1343965,1344031],"19160128":[1343965],"19160131":[1343965],"19160201":[1343990],"19160203":[1343990],"19160205":[1343990],"19160206":[1343990,1344079],"19160207":[1343917,1344079],"19160208":[1343917],"19160209":[1343917],"19160211":[1343917,1343930],"19160213":[1343930],"19160214":[1344015],"19160216":[1343930],"19160217":[1344041],"19160219":[1344041],"19160221":[1344041],"19160222":[1343937,1344041],"19160223":[1343937],"19160225":[1343937],"19160227":[1344015],"19160301":[1344110],"19160302":[1344110],"19160303":[1344110],"19160305":[1344110],"19160306":[1344088],"19160308":[1344088],"19160310":[1344088],"19160311":[1344088],"19160312":[1344088],"19160313":[1344088],"19160315":[1343929],"19160316":[1344059],"19160317":[1344059],"19160319":[1344059],"19160320":[1344059],"19160322":[1343929],"19160325":[1343929,1344050],"19160326":[1343929],"19160328":[1344050],"19160330":[1343991,1344050],"19160331":[1343991,1344040],"19160401":[1344040],"19160402":[1344040],"19160403":[1343996],"19160404":[1344085],"19160405":[1344085],"19160408":[1344024,1344085],"19160414":[1344024],"19160418":[1344024],"19160419":[1343986],"19160420":[1343986],"19160424":[1343986],"19160425":[1343944],"19160426":[1343944],"19160428":[1343944,1344106],"19160429":[1343944,1344106],"19160501":[1344133],"19160502":[1344133],"19160503":[1344133],"19160505":[1344133],"19160508":[1343916],"19160511":[1343916],"19160512":[1343916,1343928],"19160515":[1343928],"19160516":[1343928],"19160518":[1343928,1344070],"19160519":[1344070],"19160520":[1344070],"19160521":[1344070],"19160523":[1344069],"19160524":[1344069],"19160525":[1344069],"19160527":[1344069],"19160528":[1344069],"19160530":[1344130],"19160602":[1344130],"19160605":[1344130],"19160606":[1343924],"19160609":[1343924],"19160611":[1343924,1344016],"19160615":[1344016],"19160620":[1344061],"19160621":[1344061],"19160623":[1344061],"19160624":[1344061],"19160626":[1343919],"19160627":[1343919],"19160628":[1344054],"19160629":[1344054],"19160630":[1344034,1344054],"19160702":[1344034,1344086],"19160704":[1344086],"19160705":[1343972,1344086],"19160708":[1343972],"19160709":[1343943,1343972],"19160710":[1343943],"19160711":[1343943],"19160712":[1343943,1343977],"19160714":[1343977],"19160716":[1343977],"19160717":[1343977],"19160719":[1343927,1343977],"19160720":[1343927],"19160721":[1343927],"19160723":[1343927],"19160724":[1343927],"19160725":[1343951],"19160726":[1343951],"19160727":[1343951,1344065],"19160729":[1344065],"19160804":[1344013],"19160805":[1344013],"19160806":[1344013],"19160807":[1343910],"19160808":[1343910],"19160809":[1343910],"19160810":[1343910],"19160812":[1343971],"19160813":[1343971],"19160814":[1343971],"19160815":[1343971],"19160818":[1344033],"19160820":[1344033],"19160822":[1344033],"19160823":[1344033],"19160825":[1344033],"19160826":[1344139],"19160828":[1344139],"19160830":[1344139],"19160901":[1344029],"19160902":[1344029],"19160903":[1344029],"19160904":[1344029],"19160905":[1344001],"19160909":[1344001],"19160910":[1344001],"19160912":[1344001],"19160913":[1344001,1344108],"19160914":[1344108],"19160915":[1344108],"19160916":[1344108],"19160918":[1344108],"19160919":[1344135],"19160920":[1343925,1344135],"19160922":[1344135],"19160925":[1343925,1344135],"19161001":[1343925,1344112],"19161003":[1344112],"19161005":[1343912,1344112],"19161006":[1343912],"19161007":[1343912],"19161008":[1343912,1344082],"19161009":[1344043,1344082],"19161010":[1344043,1344082],"19161011":[1344043],"19161012":[1344043],"19161014":[1344113],"19161016":[1344113],"19161017":[1344113],"19161018":[1344113],"19161019":[1343955],"19161020":[1343955],"19161021":[1343955],"19161022":[1343955,1344021],"19161023":[1344021],"19161024":[1344021],"19161025":[1344075],"19161026":[1344075],"19161027":[1344075],"19161028":[1343968],"19161029":[1343968,1344000],"19161030":[1343968,1344000],"19161031":[1344012],"19161102":[1344012],"19161109":[1344134],"19161114":[1344134],"19161117":[1344134],"19161118":[1344134],"19161121":[1343931],"19161122":[1343931],"19161126":[1343931,1343956],"19161202":[1344046],"19161203":[1343956,1344046],"19161204":[1344046],"19161205":[1344046],"19161206":[1344046],"19161208":[1343974],"19161209":[1343974],"19161211":[1343974],"19161214":[1343974],"19161217":[1343920],"19161219":[1343920],"19161221":[1343920],"19161222":[1343906,1343920],"19161223":[1343906],"19161225":[1343906],"19161227":[1344143],"19161231":[1344143]};

function words(text) {
  return text.toLowerCase().replaceAll('ё','е').match(/[\p{L}\d]+/gu) || [];
}
const directory = archiveCatalog.map(source => ({...source, terms:words(source.title)}));
function lookup(text) {
  const tokens = words(text).map(w => w.replace(/ск(ая|ой|ую|ие|их|ий|ого|ом)$/,'ск')
    .replace(/^област[ьи]$/,'област').replace(/^кра[йя]$/,'кра'));
  return directory.filter(source => tokens.every(t => source.terms.some(w => w.startsWith(t))));
}

const regions = [
 ['московская область','подмосковье','arch.mosreg.ru'],
 ['челябинская область','челябинск','ais.archive74.ru'],
 ['смоленская область','смоленск','portal.gaso-smolensk.ru'],
 ['воронежская область','воронеж','www.arsvo.ru'],
 ['калужская область','калуга','archive.admoblkaluga.ru'],
 ['красноярский край','красноярск','catalog.krasarh.ru'],
 ['рязанская область','рязань','garo62.ru'],
 ['орловская область','орел','gaorel.ru'],
 ['липецкая область','липецк','arhiv-lo.admlr.lipetsk.ru'],
 ['тульская область','тула','gato.tularegion.ru'],
 ['ульяновская область','ульяновск|симбирск','ogugauo.ru'],
 ['мордовия','саранск','archive-rm.ru'],
 ['чувашия','чебоксары|чувашская республика','giachr.archives21.ru'],
 ['иркутская область','иркутск','ais.xn--80afqy.xn--p1ai'],
 ['ивановская область','иваново|иваново вознесенск','af.ivarh.ru'],
 ['алтайский край','барнаул','www.archiv.ab.ru'],
 ['пермский край','пермь','archives.permkrai.ru'],
 ['башкортостан','уфа|башкирия','narb-gku.bashkortostan.ru'],
 ['тюменская область','тюмень|тобольск','archiv.72to.ru'],
 ['омская область','омск','iaoo.ru'],
 ['томская область','томск','archtomsk.tomica.ru'],
 ['кемеровская область','кемерово|кузбасс','kuzbassarchives.ru'],
 ['новосибирская область','новосибирск|новониколаевск|ново николаевск','archive.nso.ru'],
 ['якутия','якутск|саха|республика саха якутия','archivesakha.ru'],
 ['ростовская область','ростов на дону','donarch.ru'],
 ['краснодарский край','краснодар|екатеринодар','kubgosarhiv.ru'],
 ['ставропольский край','ставрополь','stavregion.ru'],
 ['кировская область','вятка','cgako.ru'],
 ['ярославская область','ярославль|ростов великий','yar-archives.ru'],
 ['мурманская область','мурманск','aisdafmo.gov-murman.ru'],
 ['тверская область','тверь','archives.tverreg.ru'],
 ['новгородская область','великий новгород','gano53.ru'],
 ['костромская область','кострома','kosarchive.ru'],
 ['вологодская область','вологда','gosarchive.gov35.ru'],
 ['марий эл','йошкар ола','gosarhivrme.ru'],
 ['архангельская область','архангельск','gaao29.ru'],
 ['владимирская область','владимир','vlarhiv.ru'],
 ['тамбовская область','тамбов','tambovarchiv.ru'],
 ['брянская область','брянск','archive-bryansk.ru'],
 ['псковская область','псков','archive.pskov.ru'],
 ['курская область','курск','archive.rkursk.ru'],
 ['белгородская область','белгород','belarchive.ru'],
 ['татарстан','казань|татария','ga.tatarstan.ru'],
 ['самарская область','самара','archive.samregion.ru'],
 ['саратовская область','саратов','sar-archive.ru'],
 ['пензенская область','пенза','arhivpnz.ru'],
 ['нижегородская область','нижний новгород|н новгород','archives.nobl.ru'],
 ['оренбургская область','оренбург','archive.orb.ru'],
 ['свердловская область','екатеринбург|свердловск|верхние серги|верхнесергинский завод','gaso-ural.ru'],
 ['волгоградская область','волгоград|царицын|сталинград','gavo.volgograd.ru']
];
// The guide dates its archival coverage from 1912. For a transition year both search terms matter.
const kzBook='https://gosarhiv.kz/files/57/---/90/-----9-pt.pdf#page=';
const kzNames=[[1912,1961,'Акмолинск'],[1961,1992,'Целиноград'],[1992,1998,'Акмола'],[1998,2019,'Астана'],[2019,2022,'Нур-Султан'],[2022,Infinity,'Астана']];
function kzCity(start,end=start){
  return [...new Set(kzNames.filter(([a,b])=>start<=b&&end>=a).map(row=>row[2]))].join(' / ');
}
function kzPlace(locality){
  return /^(акмолинск|акмола|ақмола|целиноград|астана|нур султан|нұр сұлтан|нурсултан|нұрсұлтан|astana|akmolinsk|akmola|nur sultan|tselinograd)$/.test(
    placeName(locality.replace(/^(?:казахстан|казахская сср|қазақстан|kazakhstan) /,'')).replace(/ (?:казахстан|казахская сср|қазақстан|kazakhstan)$/,''));
}
function kzAdvice(names){
  return 'Названия города для поиска — '+names+'. Сохраните исходную подпись отдельно. В год переименования ищите по обоим названиям. Если речь о другом поселении, уточните область и район.';
}
function placeName(locality) {
  return locality.replace(/^(?:с|село) сосновка(?= |$)/,'сосновка').replace(/(^| )обл(?= |$)/g,'$1область')
    .replace(/(^| )области(?= |$)/g,'$1область')
    .replace(/ской область(?= |$)/g,'ская область')
    .replace(/ского края(?= |$)/g,'ский край')
    .replace(/^(?:г|гор|город) /,'');
}
function findRegion(place) {
  const full = ' '+place+' ';
  const areas = regions.filter(([area])=>full.includes(' '+area+' '));
  if (areas.length>1) return null;
  if (areas.length===1) return areas[0];
  return regions.find(([,towns])=>towns.split('|').includes(place));
}
function sourceAt(host, prefix='') {
  return directory.find(d=>new URL(d.url).hostname===host && d.title.startsWith(prefix));
}
const sosnovkaOptions=['Сосновка, Аткарский район','Сосновка, Балтайский район'];
// ГАСО, ф. 637. Номера дел из первой графы, не старые шифры во второй.
// Последняя графа здесь ограничивает тип события для неполных годовых разделов.
const sosnovkaBooks=[
  [[173,1894,1898],[174,1899,1901],[175,1902,1904],[176,1905,1908],[177,1909,1913],[177,1862,1862,'marriage'],[178,1914,1914],[179,1915,1917]],
  [[93,1888,1890],[94,1891,1893],[95,1894,1896],[96,1897,1898],[96,1899,1899,'birth death'],
   [97,1900,1900,'birth death'],[97,1901,1902],[98,1903,1903,'birth marriage'],[98,1904,1905],[98,1906,1906,'birth marriage'],
   [99,1907,1909],[100,1910,1910],[101,1911,1913],[102,1914,1915],[102,1916,1916,'birth death'],[103,1917,1919]]
];
function sosnovkaSource(place,kind,year){
  if(!['birth','marriage','death'].includes(kind))return;
  const index=sosnovkaOptions.findIndex(name=>words(name).join(' ')===place.replace(/ саратовская область$/,''));
  const entry=sosnovkaBooks[index]?.find(([,start,end,scope])=>year>=start&&year<=end&&(!scope||scope.split(' ').includes(kind)));
  if(!entry)return;
  const [book]=entry,series=index?9:5,page=index?(book>=102?14:13):12;
  return {title:'Архив Саратовской области · ф. 637, оп. '+series+', д. '+book+' · опись, PDF с. '+page,
    url:'https://sar-archive.ru/gaso_bd/digitization/637.'+series+'.pdf#page='+page};
}
const sosnovkaHint='Какой район или соседнее село помнят родные? Даже в Саратовской области есть несколько Сосновок. Выберите район по семейным сведениям. Для другого села впишите свой район и область.';
const clarification = {
  сосновка:sosnovkaHint,
  'сосновка саратовская область':sosnovkaHint,
  ростов:'Уточните, это Ростов-на-Дону или Ростов в Ярославской области. Для каждого города нужен свой архив.',
  новгород:'Уточните, какой Новгород упоминается в семье — Великий или Нижний.',
  гато:'Сокращение ГАТО используют несколько архивов. Укажите город или полное название области.',
  гасо:'Сокращение ГАСО используют несколько архивов. Укажите область.',
  киров:'Добавьте область. Например, «Киров, Кировская область» или «Киров, Калужская область».',
  покровка:'Укажите область вместе с названием села. Например, «Покровка, Тверская область».'
};
const alternatives = {
  сосновка:sosnovkaOptions,
  'сосновка саратовская область':sosnovkaOptions,
  ростов:['Ростов-на-Дону','Ростов, Ярославская область'],
  новгород:['Великий Новгород','Нижний Новгород'],
  киров:['Киров, Кировская область','Киров, Калужская область']
};
function sergiArea(locality){
  const text=placeName(locality).replaceAll('і','и').replaceAll('ѣ','е').replace(/ъ(?= |$)/g,'');
  const parts=text.split(/(?:^| )(?:(?:пермск(?:ая|ой) губ(?:ерни[яи])?|красноуфимск(?:ий|[ао]го) у(?:езд[а]?)?|свердловская область)(?: |$))+/).filter(Boolean);
  if(parts.length!==1)return;
  const place=placeName(parts[0]);
  if(/^(?:верхние серги|(?:введенской )?завода верхне ?сергинск[ао]го|верхне ?сергинск(?:ий завод|[ао]го завода))$/.test(place))return 'upper';
  if(/^(?:нижние серги|(?:свято троицкой )?завода нижне ?сергинск[ао]го|нижне ?сергинск(?:ий завод|[ао]го завода|ое село))$/.test(place))return 'lower';
}
// Museum descriptions identify the 1850 names. VGD is a transcription, not the scan.
const villages1858 = [
  ['Оятевщина','Оятевская','oyatevschina','Деревни Оятевщины','№ 60','л. 27 об. — 28'],
  ['Кургеницы','Сявнеги','kurgenitsyi','Деревни Кургениц','№ 138',''],
  ['Серёдка','Яковлевская','seredka','Деревни Середки','№ 191','л. 78 об. — 79']
];
function kizhiVillage(place) {
  const match=place.replace(/^(?:д|деревня) /,'').match(/^(\S+)(?: (кижи|кижская волость|кижской волости|кижское мирское общество)(?: (?:республика )?карелия| олонецкая губерния)?| (?:республика )?карелия)?$/);
  if(!match)return;
  // Common village names need the specific historical district.
  if(!match[2] && ['середка','яковлевская'].includes(match[1]))return;
  return villages1858.find(row=>row.slice(0,2).some(name=>words(name)[0]===match[1]));
}
const householdReading = [
  'Прочитай только изображение списка. Выпиши заголовки, населённый пункт, дату и номер двора или семьи, если они видны. Проверь продолжение на обороте и границы соседних семей.',
  'Сохрани написание имён. Для каждого человека укажи строку, возраст и к какому году он относится. Раздели прежний и нынешний учёт, отметки о смерти, выбытии или переводе. Не считай всех перечисленных живущими вместе.',
  'К каждой связи приведи короткую цитату и укажи, к кому она относится. Если неясно, чей это сын или брат, оставь вопрос открытым. Не восстанавливай фамилии по соседним строкам. Пометь пропуски и сомнения.'
].join('\n\n');

// Printed directory for 1915, p. 429, parish 10. Namesakes need independent checks.
const tverParish = [
  'Искулиха','Выставка','Исачиха','Глыбиха','Дерново','Высокуши','Селищи',
  'Дубиха','Курочкино','Сутоки','Покровка','Шулгино','Павлово'
];
function parish1915(locality,kind,year) {
  if(!['birth','marriage','death'].includes(kind)||year<1900||year>1917)return;
  const place=placeName(locality);
  const county='новоторжский уезд';
  const province='тверская губерния';
  const area='тверская область';
  for(const name of tverParish){
    const lower=name.toLowerCase();
    for(const prefix of ['','д ','деревня ']){
      const village=prefix+lower;
      for(const context of [county,county+' '+province,county+' '+area,province+' '+county,area+' '+county,province,area]){
        if(place!==village+' '+context && place!==context+' '+village)continue;
        if(name==='Покровка'||context.includes(county))return name;
      }
    }
  }
}
function parishLinks(village){
  const library='https://docs.tverlib.ru/kraevedenie/lb0000935/';
  return [
    {title:'Тверская областная библиотека · приход, с. 429',url:library+'436/'},
    ...(village==='Покровка'?[{title:'Покровка · алфавитный указатель, с. 65',url:library+'536/'}]:[]),
    {title:'FamilySearch · Тверские метрические книги, 1722–1918',url:'https://www.familysearch.org/ru/search/collection/1921824'}
  ];
}
// ЦГИА СПб, ф. 19. Листы по заголовкам дел. Разделы с ограничениями отбираются по событию.
const gatchinaIndex={
  1878:[["c",661,"1–181"],["h",661,"211–273"],["i",661,"182–210"]],
  1889:[["p",3179,"1–43 об."]],
  1890:[["p",3179,"44–83 об."]],
  1891:[["c",397,"1–227 об."],["h",397,"247–312 об."],["i",397,"228–246б об."],["p",3179,"84–123"]],
  1892:[["c",404,"1–171 об."],["h",404,"192–272"],["i",404,"172–191 об."],["p",3179,"124–169 об."]],
  1893:[["c",414,"1–190 об."],["h",414,"212–297 об."],["i",414,"191–211 об."],["p",3179,"170–201"]],
  1894:[["c",423,"1–208 об."],["h",424,"1–83"],["i",424,"84–111 об."],["p",370,"512–556 об."]],
  1895:[["c",440,"1–193 об."],["h",440,"194–271 об."],["i",441,"1–27 об."],["p",371,"547–580 об."]],
  1896:[["c",596,"1–175"],["h",598,"24–113"],["i",598,"1–23 об."],["p",3179,"202–216 об."]],
  1897:[["c",720,"1–177 об."],["h",718,"88–191 об."],["i",719,"174–193 об."],["p",3179,"217–229 об."]],
  1898:[["c",845,"1–190 об."],["h",845,"208–310 об."],["i",846,"1–22 об."],["p",3179,"230–239 об."]],
  1899:[["c",1214,"1–169 об."],["h",1214,"170–271 об."],["i",1214,"272–296 об."],["p",3179,"240–250 об."]],
  1900:[["c",1049,"1–197а об."],["h",1049,"225–324 об."],["i",1049,"198–224а об."],["p",3179,"251–258 об."]],
  1901:[["c",1219,"1–184 об."],["h",1220,"75–177 об."],["i",1219,"185–216 об."],["e",1220,"1–24а об."],["p",3179,"259–265 об."]],
  1902:[["c",1365,"1–203 об."],["h",1367,"52–167 об."],["i",1365,"226–251 об."],["e",1365,"204–225 об."],["p",3179,"266–268"]],
  1903:[["c",1486,"1–192"],["h",1486,"193–307 об."],["i",1486,"308–334"],["e",1490,"366–395 об."],["p",3179,"269–276 об."]],
  1904:[["c",1609,"52–244 об."],["h",1609,"245–347 об."],["i",1609,"348–374 об."],["e",1613,"449–471 об."],["p",3179,"277–283 об."]],
  1905:[["c",1740,"1–198"],["h",1740,"199–303 об."],["i",1740,"304–330 об."],["e",1744,"332–362 об."],["p",3179,"284–293 об."]],
  1906:[["c",1891,"54–221а об."],["h",1891,"222–327а об."],["i",1891,"328–354а об."],["e",1894,"362–390а об."],["p",3179,"294–301 об."]],
  1907:[["c",2041,"1–223а об."],["h",2041,"224–342а об."],["i",2041,"343–361 об."],["e",2045,"370–392а об."],["p",3179,"302–308 об."]],
  1908:[["c",2181,"95–275а об."],["h",2181,"276–394а об."],["i",2181,"395–407а об."],["e",2185,"323–351 об."],["p",3179,"309–317 об."]],
  1909:[["c",2323,"89–263а об."],["h",2323,"264–363а об."],["i",2323,"364–384а об."],["e",2327,"355–388 об."],["p",3179,"318–324 об."]],
  1910:[["c",2475,"1–235а об."],["h",2475,"236–358а об."],["i",2475,"359–380а об."],["e",2481,"170–212 об."],["p",3179,"325–331 об."]],
  1911:[["c",2615,"1–232 об."],["h",2615,"233–325 об."],["i",2616,"1–22а об."],["e",2620,"358–396 об."]],
  1912:[["c",2766,"1–239"],["h",2769,"1–90а об."],["i",2769,"91–112а об."],["e",2768,"1–35 об."],["p",3179,"337–343 об."]],
  1913:[["c",2918,"1–270"],["h",2919,"1–83 об."],["i",2919,"84 об.–106 об."],["e",3342,"51–92 об."],["p",3179,"344–351 об."]],
  1914:[["c",3050,"1–211"],["h",3056,"1–93"],["i",3056,"209–224 об."],["e",3342,"1–50 об."],["p",3179,"352–363 об."]],
  1915:[["c",3197,"1–258 об."],["h",3201,"18 об.–105 об."],["i",3201,"1–17 об."],["e",3197,"259–304"],["p",3179,"364–372 об."]],
  1916:[["c",3349,"1–227 об."],["d",3331,"1–27 об."],["h",3350,"1–68 об."],["i",3350,"69–86 об."],["e",3349,"228–271 об."]],
  1917:[["d",3331,"28–80"]],
  1918:[["d",3331,"80 об.–94"]],
  1919:[["d",3331,"94 об.–99 об."]]
};
function gatchinaCity(place){
  const town='(?:(?:г|город) )?гатчина';
  const area='(?:ленинградская область|ленобласть|царскосельский уезд(?: санкт петербургская губерния)?|санкт петербургская губерния|петроградская губерния)';
  return new RegExp('^(?:'+town+'(?: '+area+')?|'+area+' '+town+')(?: россия| российская империя)?$').test(place);
}
function regionalPortals(place){
  if(gatchinaCity(place)||['ленинградская область','ленобласть','кировский район ленинградская область'].includes(place)){
    return [{title:'Архивы Ленинградской области · ЛОГАВ и муниципальные архивы',url:'https://archiveslo.ru/'},sourceAt('spbarchives.ru')].filter(Boolean);
  }
  return [];
}
function gatchinaBooks({locality,year,kind,approx}){
  if(approx||!['birth','marriage','death'].includes(kind)||!Object.hasOwn(gatchinaIndex,year)||!gatchinaCity(placeName(locality)))return [];
  const names={c:'Собор апостола Павла',h:'Церковь апостола Павла при госпитале',
    i:'Александро-Невская церковь при Сиротском институте',p:'Троицкая церковь Гатчинского дворца',
    e:'Эстонский приход при Павловском соборе',d:'Собор апостола Павла · об умерших'};
  const records=[];
  for(const [code,id,range] of gatchinaIndex[year]){
    if(code==='d'&&kind!=='death')continue;
    if(id===3179&&((year===1891&&kind==='death')||(year===1902&&kind!=='birth')))continue;
    const series=year===1878?125:127;
    const period=year===1918?' · октябрь–декабрь':year===1919?' · январь–февраль':'';
    const name=names[code]+period;
    const ref='ЦГИА СПб, ф. 19, оп. '+series+', д. '+id;
    const part=name+' · л. '+range;
    const title='Гатчина, '+year+' · '+part+' · '+ref;
    records.push({code,name,ref,part,title,url:'https://spbarchives.ru/infres/-/archive/cgia/19/'+series+'/'+id});
  }
  return records;
}
function gatchinaLinks(books){
  const grouped=new Map();
  for(const book of books){
    if(!grouped.has(book.url))grouped.set(book.url,{url:book.url,title:book.ref,ref:book.ref,parts:[]});
    const group=grouped.get(book.url);
    group.title+=' — '+book.part;
    group.parts.push(book.part);
  }
  return [...grouped.values()];
}
function gatchinaAdvice(kind,year,books){
  const section={birth:'о родившихся',marriage:'о бракосочетавшихся',death:'об умерших'}[kind];
  const two=books.some(x=>x.code==='c')&&books.some(x=>x.code==='h');
  return (two?'Имя апостола Павла носили и собор, и церковь при госпитале. ':'')+
    'В православной книге ищите раздел '+section+'. '+(year>1917?'Проверьте также акт гражданского состояния. ':'')+
    'Листы указаны по описи. Сверьте имена по книге.';
}
// FamilySearch collection spans are catalogue boundaries, not annual coverage.
function fsCollections(place,year,kind){
  const area=findRegion(place)?.[0];
  const labels=new Map([
    ['тверская область','тверь'],['тульская область','тула'],['томская область','томск'],
    ['ульяновская область','симбирск'],['нижегородская область','нижний новгород'],
    ['самарская область','самара'],['татарстан','татарстан']
  ]);
  let key=labels.get(area);
  if(place==='карелия'||place==='республика карелия'||place==='петрозаводск')key='карелия';
  if(!area){
    const province=place.replace(/ губерния$/,' область');
    key=labels.get(province);
    if(['карелия','республика карелия','петрозаводск','олонец','олонецкая губерния','кижи','кижская волость'].includes(place))key='карелия';
    if(['казанская губерния','республика татарстан','симбирская губерния','тобольская губерния','крым','республика крым'].includes(place))
      key=place.startsWith('симбир')?'симбирск':place.startsWith('тобол')?'тобольск':place.endsWith('крым')?'крым':'татарстан';
  }else if(area==='тюменская область'&&/(^| )тобольск( |$)/.test(place))key='тобольск';
  if(!key||!Number.isInteger(year))return [];
  const city=place==='самара'||place==='самара самарская область';
  return directory.filter(({title,url})=>{
    if(!url.startsWith('https://www.familysearch.org/en/search/collection/'))return false;
    const [,region,type,span]=title.split(' · ');
    if(!span||!region.toLowerCase().includes(key))return false;
    const [first,last]=span.split('–').map(Number);
    if(!(year>=first&&year<=last))return false;
    if(kind==='house')return year<=1917&&(type==='исповедные ведомости'||type==='ревизские сказки'&&year<=1858);
    if(!['birth','marriage','death'].includes(kind))return false;
    return year<=1917?type==='метрические книги':city&&type==='акты гражданского состояния';
  });
}
function routesFor(query){
  const primary=archiveRoutes(query);
  const extra=fsCollections(placeName(query.locality),query.year,query.kind);
  const fresh=extra.filter(item=>!primary.some(p=>p.url===item.url));
  const guide=primary.findIndex(s=>s.url.startsWith('https://guides.rusarchives.ru/'));
  if(guide>0)primary.splice(guide,0,...fresh);
  else primary.push(...fresh);
  return primary;
}
function archiveRoutes({locality,sergi,kind,year,approx}) {
  if (kind==='war') {
    if (year>=1941 && year<=1945) return lookup('Память народа').concat(lookup('ОБД Мемориал'));
    if (year>=1914 && year<=1918) {
      const links=lookup('Памяти героев Великой войны');
      if(sergiArea(locality)!=='upper')return links;
      const params=new URLSearchParams({birth_place_gubernia:'Пермская',birth_place:'Верхне-Сергинский'});
      return [{title:'Первая мировая · Верхне-Сергинский завод',url:'https://gwar.mil.ru/heroes/?'+params},...links];
    }
    return [];
  }
  const place = placeName(locality);
  if (!place || Object.hasOwn(clarification,place)) return [];
  if(kind==='house'&&year<1718){
    if(/^(?:г |город )?уржум(?:ский уезд|ского уезда)?(?: кировская область)?$/.test(locality)&&(year===1646||year>=1684&&year<=1686)){
      const old=year===1646;
      return [{title:'РГАДА · ф. 1209, оп. 1, ч. 1, д. '+(old?'6468, ч. 1, 2 · Уржум и уезд, перепись 1646 г., п. 4, л. 283–298':'500 · Уржумский уезд, писцовая и межевая книга 1684–1686 гг., л. 1–480'),url:'https://rgada.info/opisi/1209-opis_1-1.pdf#page='+(old?85:39)}];
    }
    if(place==='москва')return [];
  }
  const localBook=!approx&&sosnovkaSource(place,kind,year);
  if(localBook)return [localBook];
  const parish = year<=1917 && kind!=='house';
  const guide=sourceAt('guides.rusarchives.ru');
  if (place==='москва') {
    if (year>1917) return lookup('Главархив Москвы запросы');
    return kind==='house'?lookup('Главархив Москвы исповедные'):lookup('Главархив Москвы метрические');
  }
  if (['спб','санкт петербург','с петербург','петербург','петроград','ленинград'].includes(place)) {
    return [sourceAt('spbarchives.ru'),guide].filter(Boolean);
  }
  const books=gatchinaBooks({locality,year,kind,approx});
  if(books.length)return gatchinaLinks(books);
  const portals=regionalPortals(place);
  if(portals.length)return portals;
  if (place==='ирбит') return lookup('архив в ирбите');
  const village=kizhiVillage(place);
  if (kind==='house' && year===1858 && village) {
    return [
      {title:'ВГД · текст ревизии 1858 года',url:'https://vgd.ru/SNOSKI/ilia8.htm#:~:text='+encodeURIComponent(village[3])},
      {title:'Музей «Кижи» · '+village[0],url:'https://site.kizhi.karelia.ru/villages/'+village[2]},
      ...lookup('Карелия ревизские сказки')
    ];
  }
  if (village||place==='кижи'||place==='кижская волость'||place==='карелия'||place.endsWith(' карелия')||place==='республика карелия'||place==='петрозаводск') {
    if (kind==='house' && year>=1782 && year<=1858) return [...lookup('Карелия ревизские сказки'),guide].filter(Boolean);
    return [];
  }
  const settlement=parish1915(locality,kind,year);
  if(settlement)return [sourceAt('archives.tverreg.ru'),...parishLinks(settlement)].filter(Boolean);
  const region=findRegion(sergiArea(locality)?'свердловская область':place);
  if (region) {
    const [area,,host]=region;
    const refs=[];
    if (area==='свердловская область' && parish) refs.push(sourceAt('metriki.gaso-ural.ru'));
    if (area==='кемеровская область' && parish) refs.push(sourceAt('arhiv42.ru'));
    if (area==='алтайский край' && kind==='house' && year===1917) refs.push(sourceAt('altarchives.ru'));
    if (area==='кировская область' && parish) refs.push({title:'ЦГАКО · каталог метрических книг по приходам',url:'https://cgako.ru/base/met.php'});
    if (area==='тюменская область' && /(^| )тобольск( |$)/.test(place)) refs.push({title:'Государственный архив в г. Тобольске',url:'https://archiv.72to.ru/index.php/ga-tobolsk/'});
    if (area==='ростовская область' && !parish) return [{title:'Донские архивы · архивы Ростовской области',url:'https://donarch.ru/'}];
    if (area==='башкортостан' && !parish) return [{title:'Национальный архив Республики Башкортостан',url:'https://narb-gku.bashkortostan.ru/'}];
    const prefix = host==='donarch.ru'||host==='archtomsk.tomica.ru'||host==='archive-bryansk.ru'?'Государственный архив':'';
    refs.push(sourceAt(host,prefix));
    if (['курская область','тюменская область'].includes(area)) refs.push(guide);
    return refs.filter(Boolean);
  }
  if (/(^| )(область|край|губерния|губернии|уезд|республика)( |$)/.test(place) || place.length<4) return [];
  return lookup(place).filter(({title,terms,url})=>{
    if(url.startsWith('https://www.familysearch.org/en/search/collection/'))return false;
    if(!words(place).every(term=>terms.includes(term)))return false;
    if(!/архив|метрич|ревизск/i.test(title)) return false;
    if(/ревизск/i.test(title) && (year<1718 || year>1858 || kind!=='house')) return false;
    if(/исповедн|метрическ/i.test(title) && year>1917) return false;
    if(/книги ЗАГС 1923–1925/i.test(title) && (year<1923 || year>1925)) return false;
    return true;
  }).slice(0,4);
}


function lookupBookDays(year,day,born,style) {
  const [d,m]=day.split('.').map(Number);
  const pages=new Map(), descriptions=[];
  const shifts=style==='both'?[0,13]:style==='new'?[13]:[0];
  for(const shift of shifts){
    const t=new Date(Date.UTC(year,m-1,d-shift));
    const y=t.getUTCFullYear(),md=(t.getUTCMonth()+1)*100+t.getUTCDate();
    const label=t.toISOString().slice(0,10).split('-').reverse().join('.');
    const outside=born ? y!==1916 && !(y===1915 && md>=1201) : y!==1916;
    const matches=outside?[]:folios.filter(([id, ,dates])=>born ?
      birthPages[y*10000+md]?.includes(id) : dates.includes(md));
    const count=matches.length;
    const finding=outside?'вне периода указателя':count===1?'найден один разворот':count>1?'найдено разворотов '+count:'совпадений в указателе нет';
    descriptions.push((shift?'Новый стиль → ':'Старый стиль → ')+label+' в книге, '+finding+'.');
    for(const [id,n] of matches){
      if(!pages.has(id))pages.set(id,{n,labels:[]});
      pages.get(id).labels.push(label);
    }
  }
  const leaves=[...pages].map(([id,{n,labels}])=>({
    title:'ГАСО · лист '+n+' об. — '+(n+1)+(style==='old'?'':' · '+labels.join(' / ')+' ст. ст.'),
    url:'https://metriki.gaso-ural.ru/show/images/'+id+'/'
  }));
  const detail=style==='old'?'':descriptions.join(' ')+(style==='both'?' Стиль исходной даты пока неизвестен.':'');
  return {leaves,detail};
}


// An independent structural check. Never expose names, raw pointers or source text.
function* gedLines(text){
  let line=0;
  for(const [,raw] of text.matchAll(/([^\r\n]*)(?:\r\n|[\n\r]|$)/g)){
    line++;
    if(raw)yield [line,raw];
  }
}

// Only compare the public index to an exact historical event at the indexed place.
// Keep each row, even when two children share the same name, date and leaf.
const bookByDate=new Map();
const keyName=s=>s.toLowerCase().replaceAll('ё','е');
for(const [id,child,father,surname,mother,birth,baptism,newBirth,newBaptism,leaf,scan,review] of book){
  const card='https://moya-rodoslovnaya.ru/poisk-predkov.html?from=move#zapis-'+id.replace('М','m').replace('Ж','zh');
  for(const [kind,style,date] of [['BIRT','old',birth],['BIRT','new',newBirth],['CHR','old',baptism],['CHR','new',newBaptism]]){
    for(const text of id==='Ж168'?[child,'Пелагия']:[child]){
      const k=[keyName(text),kind,style,date].join('/');
      if(!bookByDate.has(k))bookByDate.set(k,[]);
      bookByDate.get(k).push({id,child,father,surname,mother,birth,baptism,leaf,scan,card,style,review});
    }
  }
}
const namePairs=[["Анфиса","Анфуса"],["Иван","Иоанн"],["Степан","Стефан"],["Фёдор","Феодор"],["Татьяна","Татиана"],["Дмитрий","Димитрий"],["Сергей","Сергий"],["Елизавета","Елисавета"],["Наталья","Наталия"],["Семён","Симеон"],["Дарья","Дария"],["Яков","Иаков"],["Прасковья","Параскева"],["Алексей","Алексий"],["Илья","Илия"],["Авдотья","Евдокия"]];
// A variant produces a separate candidate, never a correction to the tree.
const secondForm=new Map();
for(const [a,b] of namePairs){
  secondForm.set(keyName(a),keyName(b));
  secondForm.set(keyName(b),keyName(a));
}
function explicitSurname(p){
  if(!p||p.skip||p.uncertain||p.nameCount!==1||p.surnameUnknown)return;
  const values=new Set(p.surnames.map(s=>keyName(s.trim())).filter(Boolean));
  if(values.size!==1)return;
  const [value]=values;
  if(/^[а-я]{2,45}(?:-[а-я]{2,45})?$/.test(value)&&!['нет','неизвестно','неизвестен','без','нн','фамилия'].includes(value))return value;
}
function findBookRows(records,parents,families,found){
  for(const person of records.values()){
    const name=birthName(person);
    if(!name||person.uncertain)continue;
    const fam=parents.has(person.id)&&families.get(person.parents[0].family);
    const surname=explicitSurname(fam&&records.get(fam.adults.get('HUSB')));
    const parentName=role=>{
      const parent=fam&&records.get(fam.adults.get(role));
      if(parent&&!parent.uncertain&&!parent.skip)return birthName(parent);
    };
    for(const {row:r} of person.events){
      if(!r||!r.day||r.approx||r.year<1915||sergiArea(words(r.place).join(' '))!=='upper')continue;
      const date=[r.year,String(r.month).padStart(2,'0'),String(r.day).padStart(2,'0')].join('-');
      const kind=r.tag==='BIRT'?'BIRT':'CHR';
      const hits=[];
      for(const style of r.style==='both'?['old','new']:[r.style]){
        for(const candidate of [name,secondForm.get(name)].filter(Boolean)){
          for(const entry of bookByDate.get([candidate,kind,style,date].join('/'))||[]){
            const checks=[];
            for(const [role,label,source] of [['HUSB','отца',entry.father],['WIFE','матери',entry.mother]]){
              const parent=parentName(role);
              if(parent&&source){
                const result=role==='WIFE'&&['М6','Ж64'].includes(entry.id)?' требует сверки':parent===keyName(source)?' совпадает':secondForm.get(parent)===keyName(source)?' имеет вариант написания':' отличается';
                checks.push('имя '+label+result);
              }
            }
            if(surname&&entry.surname)checks.push('фамилия отца '+(surname===keyName(entry.surname)?'совпадает':'отличается'));
            hits.push({...entry,checks,variant:candidate!==name});
          }
        }
      }
      if(hits.length)found.set(r.line,hits);
    }
  }
}
const prettyDate=d=>d.split('-').reverse().join('.');
const bookNote='Предварительное чтение по указателю Введенской церкви. По месту выбрана книга. Совпала дата события. Другие формы имени отмечены отдельно. Сверьте населённый пункт, родителей и обе даты по рукописи. Связи в дереве не меняются.';
function bookText(x){
  const date='В книге по старому стилю рождение '+prettyDate(x.birth)+', крещение '+prettyDate(x.baptism)+'.';
  const people='Отец — '+([x.father,x.surname].filter(Boolean).join(' ')||'в указателе не указан')+'. Мать — '+(x.mother||'в указателе не указана')+'.';
  const variant=x.variant?'Возможный вариант имени ребёнка. Сравните с рукописью.':'';
  const check=x.checks.length?'Сравнение с деревом — '+x.checks.join(', ')+'.':'';
  return [x.id+' · '+x.child+' · '+(x.style==='old'?'совпадает по старому стилю':'совпадает по новому стилю'),variant,date,people,x.review,check,x.leaf].filter(Boolean);
}

function priorities(text,rows,pairs=[],found=new Map()){
  const events=new Map(rows.filter(r=>['BIRT','CHR','BAPM'].includes(r.tag)).map(r=>[r.line,r]));
  const records=new Map(), families=new Map(), sourceIds=new Set(), taken=new Set();
  const pointer=s=>/^@[^@\s]+@$/.test(s)?s:null;
  let who,fam,event,link,readingName;
  for(const [line,raw] of gedLines(text)){
    const parts=/^(\d+) +(?:(@[^@\s]+@) +)?([A-Z_0-9]+)(?: +(.*))?$/.exec(raw.trimEnd());
    if(!parts){
      if(who)who.skip=true;
      if(fam)fam.skip=true;
      continue;
    }
    const [,level,id,tag,v='']=parts;
    const value=v.trim();
    if(level==='0'){
      who=fam=event=link=null;
      readingName=false;
      if(!id)continue;
      if(taken.has(id)||taken.size>=30000)return [];
      taken.add(id);
      if(tag==='INDI'){
        if(records.size>=5000)return [];
        who={id,line,parents:[],partners:new Set(),events:[],eventFamilies:[],names:[],dates:[],nameCount:0,surnames:[]};
        records.set(id,who);
      }else if(tag==='FAM'){
        fam={adults:new Map(),children:new Set()};
        families.set(id,fam);
      }else if(tag==='SOUR')sourceIds.add(id);
    }else if(level==='1'&&fam){
      if(tag==='HUSB'||tag==='WIFE'){
        if(!pointer(value)||fam.adults.has(tag))fam.skip=true;
        fam.adults.set(tag,value);
      }else if(tag==='CHIL'){
        if(fam.children.has(value))fam.skip=true;
        fam.children.add(value);
      }
    }else if(who&&level==='1'){
      event=link=null;
      readingName=tag==='NAME';
      if(readingName){
        who.nameCount++;
        const parts=value.split('/');
        who.names.push(parts[0]);
        if(parts.length===3)who.surnames.push(parts[1]);
        else if(parts.length!==1)who.surnameUnknown=true;
      }
      if((tag==='BIRT'||tag==='DEAT')&&value.toUpperCase()==='N')who.uncertain=true;
      if(tag==='ADOP'||/^_(FREL|MREL|REL|PEDI)/.test(tag))who.skip=true;
      if(tag==='FAMC'){
        link={family:pointer(value)};
        who.parents.push(link);
      }
      if(tag==='FAMS')who.partners.add(value);
      if(['BIRT','CHR','BAPM'].includes(tag)&&value!=='N'){
        event={row:events.get(line),tag,refs:[],dates:[],when:[]};
        who.events.push(event);
        if(tag==='BIRT')who.dates.push(event);
      }else if(tag==='DEAT'){
        event={tag,refs:[],dates:[],when:[]};
        who.dates.push(event);
      }
    }else if(who&&level==='2'){
      if(readingName&&tag==='SURN')who.surnames.push(value);
      if(readingName&&tag==='GIVN')who.names.push(value);
      if(readingName&&['CONT','CONC'].includes(tag))who.uncertain=true;
      if(link&&/^_(FREL|MREL|REL|PEDI)/.test(tag))who.skip=true;
      if(link&&tag==='PEDI'){
        if(link.pedigree||value.toLowerCase()!=='birth')who.skip=true;
        link.pedigree=true;
      }
      if(link&&tag==='STAT'&&value.toLowerCase()!=='proven')who.skip=true;
      if(event&&tag==='FAMC'&&event.tag!=='DEAT')who.eventFamilies.push(pointer(value));
      if(event&&tag==='DATE'){
        const time=when(value);
        event.dates.push(time?.year);
        event.when.push(time);
      }
      if(event&&tag==='SOUR'&&value)event.refs.push(value.startsWith('@')?pointer(value):true);
    }else if(who&&readingName&&level==='3'&&['CONT','CONC'].includes(tag)){
      who.surnameUnknown=true;
    }else if(who&&event&&level==='3'&&['CONT','CONC'].includes(tag)){
      who.uncertain=true;
    }
  }
  // The regional outline can run separately. Unreadable family records
  // must not be used to select parents, siblings or proof priorities.
  let blocked;
  try{
    const reader=typeof module!=='undefined'?require('./transfer.js'):Transfer;
    blocked=reader.reviewChildren(text);
  }catch{blocked=new Set(records.keys())}
  const parents=new Map();
  for(const child of records.values()){
    if(child.skip||blocked.has(child.id)||child.parents.length!==1)continue;
    const family=child.parents[0].family;
    const f=families.get(family);
    if(!f||f.skip||!f.children.has(child.id)||child.eventFamilies.some(x=>x!==family))continue;
    const adults=Array.from(f.adults.values());
    if(!adults.length||new Set(adults).size!==adults.length)continue;
    if(adults.some(id=>!records.get(id)?.partners.has(family)))continue;
    parents.set(child.id,adults);
  }
  // Iterative depth-first walk for each eligible child. A shared ancestor counts only once.
  function size(start){
    const stack=[start],open=new Set(),done=new Set();
    while(stack.length){
      const id=stack.pop();
      if(done.has(id))continue;
      if(open.has(id)){open.delete(id);done.add(id);continue}
      open.add(id);
      stack.push(id);
      for(const parent of parents.get(id)||[]){
        if(open.has(parent))return 0;
        if(!done.has(parent))stack.push(parent);
      }
    }
    return done.size-1;
  }
  const result=[];
  findBookRows(records,parents,families,found);
  collectSiblingPairs(records,parents,pairs,size);
  for(const p of records.values()){
    if(!parents.has(p.id))continue;
    const gaps=p.events.filter(e=>e.row&&!e.refs.some(v=>v===true||sourceIds.has(v)));
    if(!gaps.length)continue;
    const count=size(p.id);
    if(!count)continue;
    const focus=gaps.find(e=>e.tag==='BIRT')||gaps[0];
    const row=focus.row;
    const otherYears=[...new Set(p.events.filter(e=>e!==focus&&e.tag===focus.tag&&e.dates.length===1)
      .map(e=>e.dates[0]).filter(y=>y&&y!==row.year))].sort().slice(0,3);
    result.push({row,count,otherYears});
  }
  return result.sort((a,b)=>b.count-a.count||a.row.line-b.row.line).slice(0,5);
}

const proofHint='У этих записей нет отдельной ссылки на источник или её не удалось прочитать. Начните с той, за которой в файле больше всего разных предков. Документы могут быть в других разделах дерева.';
const proofQuestion='Кто в графе родителей? Сверьте имена, место и дату с другим документом этой семьи. Крёстных запишите отдельно.';
function proofLabel({row,count,otherYears}){
  return title(row)+' · строка '+row.line+' файла · предков в ветке '+count+
    (otherYears.length?'. Для того же события указан и другой год — '+otherYears.join(', ')+'. Сравните записи.':'');
}

// Compare entries only within one reciprocally linked family. No names or pointers in results.
function birthName(person){
  const values=person.names.map(s=>s.trim().split(/\s+/)[0].toLowerCase().replaceAll('ё','е')).filter(Boolean);
  if(!values.length||new Set(values).size!==1||!/^[а-я]{2,36}(?:-[а-я]{2,36})?$/.test(values[0]))return;
  if(['неизвестно','неизвестен','неизвестна','нет','имя','без','сын','дочь','младенец','ребенок','нн'].includes(values[0]))return;
  return values[0];
}
function siblingDate(person,tag){
  const rows=person.dates.filter(e=>e.tag===tag);
  if(rows.length!==1||rows[0].when.length!==1)return;
  const t=rows[0].when[0];
  if(!t||t.approx)return;
  const base=t.year*10000+(t.month||0)*100;
  return {lo:base+(t.day||1),hi:base+(t.month?(t.day||31):1231),style:t.style,label:t.label,line:person.line};
}
function intervalOrder(a,b){
  if(!a||!b||a.style!==b.style)return;
  if(a.hi<b.lo)return -1;
  if(b.hi<a.lo)return 1;
  if(a.lo===a.hi&&b.lo===b.hi)return 0;
}
function comparePair(a,b){
  const order=intervalOrder(a.birth,b.birth);
  if(order===1)[a,b]=[b,a];
  const result={first:a.birth,second:b.birth,state:'unclear'};
  if(!order)return result;
  result.death=a.death;
  if([a,b].some(r=>intervalOrder(r.death,r.birth)===-1))result.state='invalid';
  else if(!a.death)result.state='missing';
  else{
    const sequence=intervalOrder(a.death,b.birth);
    if(sequence===1)result.state='overlap';
    if(sequence===0)result.state='day';
    if(sequence===-1)result.state='before';
  }
  return result;
}
function collectSiblingPairs(records,parents,pairs,size){
  const groups=new Map();
  for(const person of records.values()){
    const adults=parents.get(person.id);
    if(!adults||person.uncertain||adults.includes(person.id))continue;
    const name=birthName(person),birth=siblingDate(person,'BIRT');
    if(!name||!birth)continue;
    const key=person.parents[0].family+' '+name;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({id:person.id,birth,death:siblingDate(person,'DEAT')});
  }
  for(const group of groups.values()){
    if(group.length<2)continue;
    const previous=[];
    for(const child of group){
      if(!size(child.id))continue;
      for(const other of previous){
        pairs.push(comparePair(other,child));
        if(pairs.length===10)return;
      }
      previous.push(child);
    }
  }
}
const pairText={
  overlap:'Судя по датам, младший родился при жизни старшего.',
  before:'Смерть старшего записана раньше рождения младшего. Причина выбора имени неизвестна.',
  day:'Смерть старшего и рождение младшего указаны одним днём. Порядок событий неизвестен.',
  unclear:'Порядок событий не установлен. Проверьте точность дат и календарный стиль.',
  missing:'Проверьте запись о смерти старшего. Точная дата до конца 1917 года не установлена.',
  invalid:'У одного из детей смерть указана до рождения. Проверьте даты и принадлежность документов.'
};
const pairHeading='В одной семье повторяется имя';
const pairHelp='Сравните номера записей и родителей в обеих метриках. Проверьте смерть по отдельному документу. Не объединяйте карточки только из-за совпадения имени. Сравнение предполагает единый календарь для дат без пометы. Показано до десяти пар.';
function siblingLines(pair){
  const describe=b=>'Строка '+b.line+' · рождение '+b.label;
  return [describe(pair.first)+(pair.death?' · смерть '+pair.death.label:''),describe(pair.second),pairText[pair.state]];
}

// Route by historical event. Structural priorities are calculated separately.

const site='https://moya-rodoslovnaya.ru/poisk-predkov.html?from=gedcom';
const eventNames={BIRT:'Рождение',CHR:'Крещение',BAPM:'Крещение',MARR:'Брак',DEAT:'Смерть'};
function when(raw){
  const m=raw.toUpperCase().match(/^(?:@#D(JULIAN|GREGORIAN)@ )?(?:(ABT|EST|CAL) )?(?:(?:(\d{1,2}) )?([A-Z]{3}) )?(\d{4})$/);
  if(!m)return;
  const [,calendar,approx,d,token,y]=m;
  const year=+y, day=+d||0;
  if(year<1000 || year>1917)return;
  const month='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').indexOf(token)+1;
  if((token&&!month) || (d&&(!day||day>new Date(Date.UTC(year,month,0)).getUTCDate())))return;
  const style=calendar==='JULIAN'?'old':calendar==='GREGORIAN'?'new':'both';
  const date=[day,month].filter(Boolean).map(n=>String(n).padStart(2,'0')).concat(y).join('.');
  return {year,day,month,style,approx,label:(approx?({ABT:'около ',EST:'оценка ',CAL:'расчёт '})[approx]:'')+
    date+(style==='old'?' ст. ст.':style==='new'?' н. ст.':'')};
}
function parseTree(text){
  const rows=[];
  let owner='',ev,head=false,tail=false,individuals=0;
  let unsupported=false;
  function flush(){
    if(!ev||ev.skip||!ev.PLAC||!ev.DATE)return;
    const time=when(ev.DATE), place=ev.PLAC;
    if(!time||place.length>180||!/\p{L}/u.test(place)||/[<>{}\[\]@:/\\\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(place))return;
    rows.push({place,tag:ev.tag,line:ev.line,...time});
    if(rows.length>5000)throw Error('Для одного плана выберите ветку до 5 000 исторических событий.');
  }
  for(const [i,raw] of gedLines(text)){
    if(raw.length>10000)throw Error('Выберите текстовый GEDCOM с обычными строками.');
    const m=/^(\d+) +(?:@[^@\s]+@ +)?([A-Z_0-9]+)(?: +(.*))?$/.exec(raw.replace(/^\uFEFF/,'').trimEnd());
    if(!m){if(ev)ev.skip=true;continue}
    const [,level,tag,value='']=m;
    if(level==='0'||level==='1'){flush();ev=null}
    if(level==='0'){
      if(tail)throw Error('После конца дерева есть ещё записи. Проверьте выгрузку.');
      owner=tag;
      if(tag==='HEAD') head=true;
      if(tag==='TRLR') tail=true;
      if(tag==='INDI')individuals++;
    }else if(level==='1'){
      if(owner==='HEAD'&&tag==='CHAR'&&!/^(UTF-?8|ASCII|UNICODE|UTF-?16)$/i.test(value.trim()))unsupported=true;
      if((owner==='INDI'&&['BIRT','CHR','BAPM','DEAT'].includes(tag))||(owner==='FAM'&&tag==='MARR')){
        ev={tag,line:i,skip:/^N$/i.test(value.trim())};
      }
    }else if(ev&&level==='2'&&(tag==='PLAC'||tag==='DATE')){
      if(Object.hasOwn(ev,tag))ev.skip=true;
      ev[tag]=value.trim().replace(/\s+/g,' ');
    }else if(ev&&['CONT','CONC'].includes(tag)&&level==='3'){
      ev.skip=true;
    }
  }
  if(unsupported)throw Error('Сохраните дерево в кодировке UTF-8.');
  if(!head||!tail||!individuals)throw Error('Выберите полную выгрузку GEDCOM с записями о людях.');
  return rows;
}
function planFor(r){
  const locality=words(r.place).join(' '), normalized=placeName(locality);
  const kind=r.tag==='DEAT'?'death':r.tag==='MARR'?'marriage':'birth';
  const sergi=sergiArea(locality)==='upper';
  let sources=[],note='';
  if(sergi && kind==='birth' && !r.approx && r.day && [1915,1916,1917].includes(r.year)){
    const {leaves}=lookupBookDays(r.year,r.day+'.'+r.month,r.tag==='BIRT',r.style);
    if(leaves.length){
      sources=leaves;
      note='ГАСО, ф. 6, оп. 11, д. 403. '+(r.style==='both'?'Календарь не указан. Учтены оба стиля в пределах указателя. ':'')+
        'В указателе за 1916 год подобраны развороты по дате '+(r.tag==='BIRT'?'рождения':'крещения')+
        '. Сверьте имена и роль по рукописи. На одном листе может быть несколько семей.';
    }
  }
  if(!sources.length){
    const tver=parish1915(locality,kind,r.year);
    const village=kizhiVillage(normalized);
    const books=gatchinaBooks({locality,year:r.year,kind,approx:r.approx});
    if(books.length){
      sources=gatchinaLinks(books);
      note=gatchinaAdvice(kind,r.year,books);
    }else if(regionalPortals(normalized).length)sources=regionalPortals(normalized);
    else if(sergi)sources=[sourceAt('metriki.gaso-ural.ru')];
    else if(village && r.year===1858 && !r.approx){
      sources=routesFor({locality,year:r.year,kind:'house'}).slice(0,2);
      note='Состав семьи можно проверить по ревизии Кижской волости 1858 года. Перепись не заменяет запись о событии. Сверьте расшифровку с оригиналом.';
    }else if(tver && !r.approx){
      sources=parishLinks(tver).filter(s=>s.url.startsWith('https://docs.tverlib.ru/'));
      note='Проверьте возможный приход по справочнику 1915 года. Уточните границы прихода на год события и сохранность книги.';
    }else if(findRegion(normalized)||fsCollections(normalized,r.year,kind).length||['москва','санкт петербург','петроград','ирбит'].includes(normalized)){
      sources=routesFor({locality,year:r.year,kind,sergi});
    }
    sources=sources.filter(x=>x&&x.url.startsWith('https://')).slice(0,books.length||3);
    if(!note && sources.length)note='Уточните исторический уезд и приход. Проверьте опись и наличие книги за нужный период.';
  }
  return {...r,sources,note:(r.approx?'Год ориентировочный. Сверьте период по другому документу. ':'')+note};
}
function outline(text){
  const rows=parseTree(text), plans=[],unclear=new Map(),cache=new Map();
  for(const r of rows){
    const key=[r.place,r.tag,r.label].join('\0');
    if(!cache.has(key))cache.set(key,planFor(r));
    const plan=cache.get(key);
    if(plan.sources.length)plans.push({...plan,line:r.line});
    else if(!unclear.has(r.place))unclear.set(r.place,new Set());
    if(!plan.sources.length)unclear.get(r.place).add(r.year);
  }
  plans.sort((a,b)=>Number(b.sources.some(s=>s.url.includes('/show/images/')))-Number(a.sources.some(s=>s.url.includes('/show/images/')))||a.place.localeCompare(b.place,'ru')||a.year-b.year);
  const pairs=[];
  const found=new Map(),priority=priorities(text,rows,pairs,found);
  for(const plan of plans)if(found.has(plan.line))plan.book=found.get(plan.line);
  return {plans,unclear,priority,pairs};
}
const title=r=>eventNames[r.tag]+' · '+r.label+' · '+r.place;
const hint='Не переносите сведения из соседнего села по совпадению названия. Узнайте район, уезд или ближайшую станцию у родных.';
const toAsk=([place,years])=>place+' · '+Array.from(years).sort().join(', ');
function markdown({plans,unclear,priority,pairs=[]},demo,pair=false){
  const escaped=s=>s.replace(/[^\p{L}\p{M}\d ,.—–·-]/gu,c=>'&#'+c.codePointAt(0)+';');
  const lines=['# План поиска по дереву', '',pair?'Учебная задача по подлинным записям. Сведения из учебного дерева требуют сверки.':demo?'Учебный пример. Все люди и события в файле вымышлены.':'Личный файл. Проверьте содержание перед передачей.', '',
    'Ссылки подсказывают, где искать. Каждое событие требует отдельной сверки. Годы по 1917 включительно.',''];
  if(pairs.length){
    lines.push('## '+pairHeading,'');
    for(const pair of pairs){
      const [first,second,conclusion]=siblingLines(pair);
      lines.push('**'+conclusion+'**','','- '+first,'- '+second,'');
    }
    lines.push(pairHelp,'');
  }
  if(priority.length){
    lines.push('## Какую связь проверить первой?','',proofHint,'');
    for(const item of priority){
      lines.push('- '+escaped(proofLabel(item)));
      const source=plans.find(r=>r.line===item.row.line)?.sources[0];
      if(source)lines.push('  - ['+escaped(source.title)+'](<'+source.url+'>)');
    }
    lines.push('',proofQuestion,'');
  }
  const matches=plans.filter(r=>r.book);
  if(matches.length){
    lines.push('## Возможные записи · Верхние Серги, 1916','',bookNote,'');
    for(const r of matches){
      lines.push('### '+escaped(title(r))+' · строка '+r.line+' · вариантов '+r.book.length,'');
      for(const hit of r.book){
        const [heading,...rest]=bookText(hit);
        lines.push('**'+escaped(heading)+'**','',escaped(rest.join(' ')),'','[Скан ГАСО](<'+hit.scan+'>) · [Карточка для сверки](<'+hit.card+'>)','');
      }
    }
  }
  for(const r of plans){
    lines.push('## '+escaped(title(r)),'',r.note,'',...r.sources.map(s=>'- ['+escaped(s.title)+'](<'+s.url+'>)'),'', 'Запись, цитата и шифр дела __________________________________','');
  }
  if(unclear.size)lines.push('## Вопросы о местах','',hint,'',...Array.from(unclear,x=>'- '+escaped(toAsk(x))),'');
  lines.push('## Задание для ИИ','','Скопируйте только следующий абзац и разрешённый для передачи фрагмент документа. Не прикладывайте дерево.','',
    'Прочитай фрагмент без подсказок. Раздели строки и графы. Укажи вид события и обе даты, если они есть. Сохрани написание места и роль каждого участника. Для каждого вывода процитируй запись. Пометь неразборчивое и не объединяй людей по одной фамилии. Какой документ нужен для проверки связи?','',
    '[Моя родословная · подобрать архив](<'+site+'#route>) · [Уточнить стоимость сверки одного листа](<'+site+'#sverka>)','');
  return lines.join('\n');
}

return {outline,markdown,title,proofLabel,siblingLines,bookNote,bookText,namePairs};})(typeof module!=='undefined'?require('./book.js'):sergiRows);
if(typeof module!=='undefined')module.exports=ArchiveLookup;
