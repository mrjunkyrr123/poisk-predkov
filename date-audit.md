# Что случится, если дату крещения принять за день рождения?

Верхние Серги, 1916 год. Из каждой строки берём имя ребёнка и дату крещения, прибавляем 13 дней для перехода на новый стиль. Скрываем тип события. Ищем строку по имени и полученной дате. Номер используем только при проверке ответа.

| Условия поиска | Запросы | Только исходная | Исходная среди других | Одна чужая | Несколько чужих | Пусто |
|---|---:|---:|---:|---:|---:|---:|
| Только рождение, новый стиль | 354 | 102 | 18 | 17 | 1 | 216 |
| Оба события, оба стиля | 354 | 255 | 99 | 0 | 0 | 0 |
| Только рождение, новый стиль + отец | 348 | 118 | 1 | 4 | 0 | 225 |
| Оба события, оба стиля + отец | 348 | 337 | 11 | 0 | 0 | 0 |
| Оба события, оба стиля + оба родителя | 347 | 347 | 0 | 0 | 0 | 0 |

В строках с родителями учитываем только заполненные имена. Сравнение использует варианты написания из [поиска](archive-clues/scripts/find.py). Один запрос приходится на одну запись, даже если вопрос повторяется.

Почему у Марии два совпадения на 14 января? В [Ж1](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh1) это крещение по новому стилю. В [Ж13](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh13) это одно из чтений дня рождения по старому стилю. У первой Марии родители Василий и Таисия, у второй Иоанн и Анастасия.

## Где единственное совпадение ведёт к другой записи

Слева исходная запись, справа результат при ошибочном выборе рождения. В каждой паре можно открыть обе карточки и перейти к сканам.

### По имени ребёнка

- [Ж2](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh2) → [Ж3](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh3)
- [М6](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m6) → [М5](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m5)
- [Ж11](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh11) → [Ж12](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh12)
- [М41](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m41) → [М42](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m42)
- [М45](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m45) → [М47](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m47)
- [М50](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m50) → [М51](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m51)
- [Ж82](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh82) → [Ж83](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh83)
- [Ж89](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh89) → [Ж90](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh90)
- [М79](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m79) → [М81](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m81)
- [Ж112](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh112) → [Ж113](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh113)
- [Ж115](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh115) → [Ж116](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh116)
- [Ж121](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh121) → [Ж123](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh123)
- [Ж122](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh122) → [Ж123](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh123)
- [М128](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m128) → [М129](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m129)
- [Ж157](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh157) → [Ж158](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh158)
- [М138](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m138) → [М139](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m139)
- [М143](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m143) → [М144](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m144)

### Если добавить имя отца

- [М41](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m41) → [М42](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m42)
- [М79](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m79) → [М81](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m81)
- [Ж112](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh112) → [Ж113](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh113)
- [Ж121](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh121) → [Ж123](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh123)

## Две Марии на одном листе

В [Ж119 и Ж120](https://metriki.gaso-ural.ru/show/images/1343951/) у обеих Марий в графе рождения стоит 27 июля, то есть 9 августа по новому стилю. Дни крещения различаются. У первой родители Димитрий и Агриппина, у второй Пётр и Александра. Первое чтение рождения Ж119 было 25 июля. Сравните последнюю цифру с пятёркой у Ж118 и семёркой у Ж120. После исправления строгий поиск на 9 августа даёт обеих Марий. Число запросов с единственной чужой записью снизилось с 18 до 17.

## Проверка порядка дат в книге

- Рождение. Следующая дата раньше предыдущей в 20 из 353 переходов.
- Крещение. Следующая дата раньше предыдущей в 0 из 353 переходов.

В [М120](https://metriki.gaso-ural.ru/show/images/1343925/) в обеих графах прочитано 29 сентября. Первое чтение 20-го давало разрыв после крещения 26-го в М119. Сравните нижний штрих девятки с [М144](https://metriki.gaso-ural.ru/show/images/1343968/) и нулём в [М116](https://metriki.gaso-ural.ru/show/images/1344135/). Разные интервалы до крещения могут менять порядок рождений. [Повторить на первом варианте выписки](https://moya-rodoslovnaya.ru/poisk-predkov-s-ii.html?from=github#proverit-daty).

## Как читать результаты

Это проверка поведения поиска на одном [предварительном указателе](archive-clues/references/sergi.tsv). Дата и имена взяты из него же. Полный поиск включает исходную строку по построению. По этим числам нельзя оценить точность распознавания рукописи, частоту ошибок в семьях или качество ответов ИИ.

Повторить расчёт из корня репозитория с Python 3.9 или новее можно без сети.

~~~sh
python -I -S -B check-dates.py --audit
~~~

## Пример на одном развороте

~~~sh
python -I -S -B check-dates.py --child Василий --father Андрей --mother Матрона --date 1916-04-14
~~~

Если это рождение по новому стилю, по имени ребёнка и дате найдены записи — 1.
При проверке рождения и крещения по обоим календарям — 2.
С указанными именами родителей совпадают — 1.
Пропуск имени в указателе не исключает кандидата. Сверьте графу родителей.

## [М41](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m41) · Василий · дополнительный вариант · имена совпали

- 14.04.1916 — крещение по новому стилю.
- Отец — Андрей. Мать — Матрона.
- Рождение — 31.03.1916 ст. ст. / 13.04.1916 н. ст.
- Крещение — 01.04.1916 ст. ст. / 14.04.1916 н. ст.
- [ГАСО, ф. 6, оп. 11, д. 403, л. 22 об. — 23](https://metriki.gaso-ural.ru/show/images/1344040/)

## [М42](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-m42) · Василий · в узком поиске · проверьте расхождение в именах

- 14.04.1916 — рождение по новому стилю.
- Отец — Андрей. Мать — Клавдия.
- Рождение — 01.04.1916 ст. ст. / 14.04.1916 н. ст.
- Крещение — 02.04.1916 ст. ст. / 15.04.1916 н. ст.
- [ГАСО, ф. 6, оп. 11, д. 403, л. 22 об. — 23](https://metriki.gaso-ural.ru/show/images/1344040/)

Указатель предварительный. Проверьте номер, обе даты и родителей по оригиналу. Для родства нужен отдельный источник.
