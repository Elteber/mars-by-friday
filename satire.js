'use strict'
// Fictional posts. The world and publication number select a thread without
// touching the event generator. Save both languages so a resumed game can switch.
const threads=[
 [
  ['К пятнице здесь будет {target} человек. Уточните у инженеров, как перенести пятницу.',
   'We’ll have {target} people here by Friday. Ask engineering how to move Friday.',
   'press','bet','Мелон, давайте хотя бы ещё сто. Ставлю на это весь бюджет отдела расследований.',
   'Melon, try another hundred first. I’m betting our entire investigative budget on it.'],
  ['Через минуту на Марсе {target} жителей. В трудовом договоре это называется «возможны командировки».',
   'In one minute, {target} residents on Mars. Your contract did say “some travel required.”',
   'pilot','settlers','Я объявила посадку на Бали. Пока никто не заметил вторую луну.',
   'I announced our descent into Bali. Nobody’s noticed the second moon yet.'],
  ['До {target} жителей осталась минута. Попросил Brok отключить контрацепцию в таблице.',
   'One minute to reach {target} residents. I asked Brok to turn off birth control in the spreadsheet.',
   'engineer','rovers','Таблицу не трогал. Удалил с роверов рабочий чат. Машины полетели.',
   'Left the sheet alone. Uninstalled team chat on the rovers. They fly now.'],
  ['Через минуту нас будет {target}. Кто не согласен, может выйти. Шлюз слева.',
   'There’ll be {target} of us in a minute. Dissenters are free to leave. Airlock on the left.',
   'fund','grant','Впервые видим стартап с таким убедительным планом выхода.',
   'Finally, a startup with a convincing exit strategy.'],
  ['{target} жителей за минуту. Берём только лучших. И тех, кто случайно нажал «Принять всё».',
   '{target} residents in a minute. Only the best. Plus anyone who accidentally clicked “Accept all.”',
   'pilot','settlers','У меня полный борт. Все думали, что это про куки.',
   'Full cabin. They all thought it was about cookies.'],
  ['Через минуту на Марсе {target} человек. Если считать с зачатия, мы уже опережаем график.',
   '{target} people on Mars in a minute. Counting from conception, we’re ahead of schedule.',
   'press','bet','На этот раз считаю сама. Только тех, кто вышел из ракеты. По одному разу.',
   'I’m counting this time. Only people who step off the rocket. Once each.']
 ],
 [
  ['Население Марса — {pop}. Безработица 0%. Остальных мы называем основателями.',
   'Mars population: {pop}. Zero unemployment. We call the rest founders.',
   'engineer','rovers','Я сооснователь левого заднего колеса. Выкатил патч.',
   'As co-founder of the rear left wheel, I just shipped a patch.'],
  ['Городов — {cities}. Во всех решена проблема пробок. По вторникам мы выдаём руль второму водителю.',
   'Cities: {cities}. Traffic solved everywhere. On Tuesdays the other driver gets the steering wheel.',
   'engineer','rovers','Вернула руль первому. Второй оказался манекеном с презентации.',
   'Gave it back to the first driver. The other one was a dummy from the launch event.'],
  ['На Марсе уже {pop} жителей. Ипотека на 30 лет. Врач говорит, успеем выплатить внуками.',
   '{pop} people live here now. Thirty-year mortgages. The doctor says our grandchildren should cover it.',
   'fund','grant','Одобрили кредит. В графе «иждивенцы» впервые указана целая планета.',
   'Loan approved. First time we’ve seen a whole planet listed as a dependent.'],
  ['{pop} человек работают из офиса. Удалёнка осталась только у меня. Я на Земле.',
   '{pop} people back in the office. I’m the last remote employee. On Earth.',
   'press','bet','Ещё сто сотрудников за двадцать секунд? Пари. Скрин сделала, удалять поздно.',
   'A hundred more hires in twenty seconds? You’re on. Already took the screenshot.'],
  ['Городов — {cities}. В каждом построили метро. Пока это одна станция. Доехать до неё можно из неё же.',
   'Cities: {cities}. Each has a subway. One station so far. Direct service to itself.',
   'pilot','settlers','Открыла продажу билетов. На Земле за квартиру у метро убьют.',
   'Tickets are live. People back home would kill for a place near a subway.'],
  ['Перепись окончена. Жителей — {pop}. Умерших вынесли в отдельный слайд «Отток пользователей».',
   'Census complete. Residents: {pop}. Deaths moved to a separate slide called “User churn.”',
   'fund','grant','Очень чистая презентация. Особенно после удаления последнего слайда.',
   'Beautiful deck. Especially after you deleted the last slide.']
 ],
 [
  ['Купил бы Марс, но продавец просит показать, откуда у меня деньги. Куплю продавца.',
   'Tried buying Mars. The seller wants proof of funds. I’ll buy the seller.',
   'fund','grant','Вы уже купили нас в марте. Переводим вам ваши же деньги.',
   'You bought us in March. Wiring your own money back now.'],
  ['CyberDuck пережил столкновение с метеоритом. Метеорит тоже. Теперь попробуем с дождём.',
   'CyberDuck survived a meteor. So did the meteor. Next test: rain.',
   'engineer','rovers','Скинул прошивку. Дворник теперь помогает отталкиваться от грунта.',
   'Firmware’s up. The wiper now doubles as a paddle.'],
  ['Предлагаю назвать первый город Twerter. Второй — Twerter. Кто заблудится, спросит в Twerter.',
   'Let’s call our first city Twerter. Second city, Twerter. If you get lost, ask on Twerter.',
   'pilot','settlers','У меня теперь на каждый рейс по три очереди. Забираю все.',
   'I’ve got three boarding lines for every flight now. Taking all of them.'],
  ['Пообещал собаке один DoggoCoin, если принесёт палку. Она притащила ракету.',
   'Promised the dog one DoggoCoin to fetch a stick. She brought back a rocket.',
   'press','bet','Мелон, а сто человек она принести может? У нас спор в редакции.',
   'Melon, can she fetch a hundred people? We’ve got an office pool going.'],
  ['Удалил отдел модерации. Теперь в комментариях можно всё. Кто написал «лысый» — в бан.',
   'Fired the moderation team. Say anything you like. Whoever said “bald” is banned.',
   'engineer','rovers','Забанили и радар. Пока едем по памяти. Оказалось быстрее.',
   'The radar got banned too. Driving from memory. Somehow faster.'],
  ['Пришёл счёт за отопление Марса. Серьёзно рассматриваю глобальное потепление.',
   'Got the heating bill for Mars. Seriously considering global warming.',
   'fund','grant','Продали землянам компенсации за холод. Деньги уже у вас.',
   'Sold cold offsets to Earth. The money’s in your account.']
 ]
]
const bylines={
 X:['Мелон Пуск','Melon Pusk'],Fund:['Инвесторы','Investors'],
 engineer:['Лёха из гаража','Alex from the garage'],pilot:['Вера, пилот','Vera · pilot'],
 press:['Лена, «Сол»','Lena · The Sol'],fund:['Фонд «Потом»','Eventually Capital'],
 note:['Чат купола','Dome chat'],Mars:['Марс','Mars']
}
// City saves contain both translations as plain text. Keep the author keys,
// effects and numbers intact when loading posts from the original edition.
function restoreFeedNames(feed=[]){
 const names=new Map([
  ['Илон','Мелон'],['Elon','Melon'],['Optimus','Optiminus'],['Grok','Brok'],
  ['Cybertruck','CyberDuck'],['Starlink','StarDrink'],['X','Twerter'],
  ['в Excel','в таблице'],['in Excel','in the spreadsheet'],
  ['с бортовых компьютеров Teams','с бортовых компьютеров рабочий чат'],['Teams','team chat'],[' Netflix','']
 ])
 const pattern=/Илон|Elon|Optimus|Grok|Cybertruck|Starlink|\bX\b|в Excel|in Excel|с бортовых компьютеров Teams|Teams| Netflix/g
 for(const post of feed)for(const item of [post,...(post.replies||[])]){
  for(const lang of ['ru','en']){
   if(typeof item[lang]==='string')item[lang]=item[lang].replace(pattern,key=>names.get(key))
  }
 }
}
function draftPost(state,kind){
 const c=state.campaign,deck=threads[kind]
 const [ru,en,author,effect,replyRu,replyEn]=deck[(c.world+c.posts)%deck.length]
 const fill=line=>line.replace('{target}',promiseTarget(state)).replace('{pop}',population(state)).replace('{cities}',cityCount(state))
 return {ru:fill(ru),en:fill(en),author,effect,replyRu,replyEn}
}
const postInterval=20*20
function replyToPost(state,draft,market){
 const c=state.campaign
 const {author,effect,replyRu,replyEn}=draft
 const reply={from:author,ru:replyRu,en:replyEn,effect}
 if(effect==='grant')state.cash+=3
 c.buzz={effect,until:c.nextPost,target:effect==='bet'?population(state)+100:null}
 addNews(c,'X',draft.ru,draft.en)
 c.feed[0].replies=[reply,{from:'Fund',ru:market[0],en:market[1]}]
}
function settleBuzz(state){
 const c=state.campaign,b=c.buzz
 if(!b)return
 if(b.effect==='bet'){
  if(population(state)>=b.target){
   state.cash+=8
   addNews(c,'press','Проверила по головам. +100. Перевожу 8 млн. Теперь у нас нет отдела расследований.','Counted heads. +100. Sending 8M. We no longer have an investigations desk.')
  }else if(c.ticks>=b.until||c.finished){
   addNews(c,'press','До '+b.target+' не дотянули. Редакция при деньгах. Фотограф, вылезай из скафандра.','Short of '+b.target+'. We keep the 8M. Tell the photographer to unpack.')
  }else return
 }else if(c.ticks<b.until&&!c.finished)return
 c.buzz=null
}
function replyBonus(effect){
 return {
  bet:tx('Пари · +100 жителей за 20 с → +8 млн','Bet · +100 residents in 20s → +8M'),
  settlers:tx('+25 мест на рейс переселенцев · 20 с','+25 seats per settler flight · 20s'),
  rovers:tx('Роверы едут на 50% быстрее · 20 с','Rovers travel 50% faster · 20s'),
  grant:tx('Дополнительные 3 млн в кассу','Extra 3M in cash')
 }[effect]
}


// Captions never replace the operational status or a Brok instruction.
function flightComment(flight){
 const {first,cargo,next}=flight
 if(first)return tx('Balcon 6.7 взлетел. Мелон с нами. Мысленно.','Balcon 6.7 has lifted off. Melon is with us. In spirit.')
 if(cargo.includes(5))return next.crew===100?
  tx('Бортпроводник просит пристегнуться. К трудовому договору.','Please fasten your seat belts. To your employment contracts.'):
  tx('Первым пятидесяти — пожизненный запас еды. Прогноз врача в конверте.','A lifetime supply of food for the first fifty. Medical prognosis enclosed.')
 if(cargo.includes(6))return tx('Через 8 секунд у нас будет интернет. Через 9 — первый срач в домовом чате.','Internet in eight seconds. First neighborhood flame war in nine.')
 if(cargo.includes(2))return tx('Агроном просит Мелона перестать проверять рост салата каждые три секунды.','The farmer asks Melon to stop refreshing the lettuce every three seconds.')
 if(cargo.includes(1))return tx('Бурим лёд. Если найдём жизнь, сначала спросим, сколько она хочет за участок.','Drilling for ice. If we find life, ask what it wants for the land.')
 if(cargo.includes(8))return tx('Optiminus согласился работать бесплатно. Профсоюз скачивается на 78%.','Optiminus agreed to work for free. Union download at 78%.')
 if(cargo.includes(7))return tx('Руль летит следующим рейсом. Мелон уверен, что успеет дописать автопилот.','Steering wheel ships next flight. Melon says the autopilot will be ready.')
 return tx('По просьбе страховщика экипаж называет это «мягким столкновением».','For insurance purposes, we call this a gentle collision.')
}
function buildingComment(id){
 const signs={
  [hub]:['Приёмная Мелона. Чтобы связаться с руководством, станьте мемом.','Melon’s office. To reach management, please go viral.'],
  [port]:['Багаж с Земли выдаётся на ленте №2. Лента №2 осталась на Земле.','Earth luggage is on carousel 2. Carousel 2 is on Earth.'],
  0:['Ночная смена солнечной электростанции снова перевыполнила план.','The night shift at the solar farm beat its target again.'],
  1:['Вода без микропластика. Исправим первым же рейсом с Земли.','Microplastic-free water. Our next flight from Earth will fix that.'],
  2:['Сегодня в меню салат. Завтра — воспоминания шефа о мясе.','Today: lettuce. Tomorrow: the chef’s memories of meat.'],
  3:['Раскопки приостановлены. Нашли предыдущую команду оптимистов.','Digging suspended. We found the previous team of optimists.'],
  4:['Квартира-студия. Вид на кратер. Из удобств — давление.','Studio with a crater view. Amenities include pressure.'],
  6:['Пинг до Земли — 14 минут. Идеально для собеседований с ИИ.','Fourteen minutes of latency. Perfect for AI job interviews.'],
  7:['Автопилот сдал экзамен. Инструктор пока в реанимации.','Autopilot passed its driving test. The examiner is still in intensive care.'],
  8:['Последние слова техника — «Он же в деморежиме».','Technician’s last words: “It’s in demo mode.”']
 }
 return signs[id]?tx(...signs[id]):''
}
function chatLine(c){
 const headlines=[
  ['В какой чат кидать фото метеорита? В «ЖКХ» или уже в «Наследство»?','Where do I post the meteor photo? Maintenance or probate?'],
  ['Кто видел солнце? Спрашиваю от лица всей энергосистемы.','Has anyone seen the sun? Asking for the entire power grid.'],
  ['Связь с Землёй пропала. Мама всё равно дозвонилась.','We lost contact with Earth. Mom still got through.'],
  ['У кого в трекере «Посылка рядом» — отойдите от окна.','If the tracker says “Out for delivery,” step away from the window.'],
  ['У озера уже стоит шлагбаум. Кто успел создать ТСЖ?','There’s a gate by the lake already. Who started an HOA?'],
  ['Optiminus встал и смотрит в стену. Наконец-то прошёл тест Тьюринга.','Optiminus stopped to stare at a wall. Finally passed the Turing test.'],
  ['Салат закашлял. Веганы требуют вызвать ветеринара.','The lettuce just coughed. The vegans want a vet.'],
  ['Просили затянуть пояса. Скажите им, что у нас скафандры.','They told us to tighten our belts. Has anyone seen a belt on a spacesuit?']
 ]
 const quiet=[
  ['Кто подписал петицию «Верните нас на Землю»? Мелон лайкнул.','Who started the “Take us home” petition? Melon liked it.'],
  ['Народ, у кого осталась Земля на фоне для видеозвонков? Начальник думает, что я в офисе.','Anyone still got the Earth background for video calls? My boss thinks I’m in the office.'],
  ['Нашёл нефть. Шучу. Три страны уже признали нашу независимость.','Found oil. Kidding. Three countries already recognize our independence.'],
  ['На кладбище появился вайфай. Там теперь единственные нормальные условия для удалёнки.','The cemetery has Wi-Fi. Finally, a quiet place to work remotely.']
 ]
 return tx(...(headlines[c.event]||quiet[(c.world+Math.floor(c.ticks/600))%quiet.length]))
}
