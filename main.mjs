import {Game} from './game.mjs?v=122'
import {groups,modes,sound} from './sound-s.mjs?v=122'
import {createActor} from './actor.mjs?v=122'

const $=id=>document.getElementById(id)
const actor=createActor($('actor'),press)
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let game,epoch=0,busy=false,muted=false,noticeTimer
const chomp=new Audio('assets/snap.wav')
chomp.preload='auto'
let context,buffer
async function unlock(){
 try{
   context??=new (window.AudioContext||window.webkitAudioContext)()
   await context.resume()
   if(!buffer)buffer=await context.decodeAudioData(await (await fetch(chomp.src)).arrayBuffer())
 }catch{}
}
function bite(){
 if(muted)return
 if(!buffer||context?.state!=='running'){
   chomp.currentTime=0;chomp.play().catch(()=>{});return
 }
 const source=context.createBufferSource()
 source.buffer=buffer;source.connect(context.destination);source.start()
}
function icon(id,name,label){
 const b=$(id)
 b.title=label;b.setAttribute('aria-label',label)
 b.querySelector('use').setAttribute('href','#i-'+name)
}
function syncAudio(){icon('audio',muted?'muted':'audio',muted?'Включить звук':'Выключить звук')}
$('audio').onclick=()=>{muted=!muted;syncAudio();if(!muted)unlock()}
syncAudio()
function notice(message){
 clearTimeout(noticeTimer)
 $('notice').textContent=message;$('notice').hidden=false
 noticeTimer=setTimeout(()=>$('notice').hidden=true,3500)
}
const fullscreen=()=>document.fullscreenElement||document.webkitFullscreenElement
function syncFull(){
 const on=!!fullscreen()
 const label=on?'Выйти из полноэкранного режима':'На весь экран'
 for(const id of ['full','menuFull'])icon(id,on?'small':'full',label)
 $('menuFull').querySelector('span').textContent=on?'Свернуть экран':'На весь экран'
 $('notice').hidden=true
}
async function setFull(enter,manual=false){
 if(!!fullscreen()===enter)return
 const root=document.documentElement
 try{
  if(enter)await (root.requestFullscreen||root.webkitRequestFullscreen).call(root)
  else await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
  syncFull()
 }catch{
  if(manual)notice('Браузер ограничил полный экран. Игра занимает всё доступное место.')
 }
}
$('menuFull').onclick=$('full').onclick=()=>setFull(!fullscreen(),true)
for(const evt of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(evt,syncFull)
syncFull()
function page(name){
 $('app').dataset.page=name
 for(const id of ['menu','setup','task','result','summary'])$(id).hidden=id!==name
 for(const id of ['score','audio','home'])$(id).hidden=!['task','result'].includes(name)
}
function home(){
 epoch++;game=null;busy=false
 actor.reset();page('menu')
 $('skip').disabled=false
}
$('toMenu').onclick=$('home').onclick=$('quit').onclick=$('back').onclick=home
$('rulesBtn').onclick=()=>$('rules').showModal()
$('rules').querySelector('button').onclick=()=>$('rules').close()
$('rules').onclick=e=>{if(e.target===$('rules')&& !e.target.matches(':hover'))$('rules').close()}
$('play').onclick=()=>page('setup')
$('soundName').textContent='['+sound+']'
const form=$('setup')
const isWords=()=>form.elements.kind.value==='words'
const decks=()=>isWords()?groups:modes
function showCount(){
 const deck=decks().find(d=>d.id===$('deck').value)
 const count=deck.cards.length
 const what=isWords()?'Где звук ['+sound+']?':'Задание'
 const unit=isWords()?['слово','слова','слов']:['предложение','предложения','предложений']
 const form=new Intl.PluralRules('ru').select(count)
 $('topic').textContent=what+' · '+count+' '+unit[form==='one'?0:form==='few'?1:2]
}
$('deck').onchange=showCount
function options(){
 $('deck').replaceChildren(...decks().map(d=>new Option(d.label,d.id)))
 showCount()
}
options()
form.onchange=e=>{
 if(e.target.name==='kind')options()
 $('n2').hidden=form.elements.count.value==='1'
}
function scoreboard(){
 const {players,scores,turn,pressed,ended}=game.state
 const solo=players.length===1
 $('score').classList.toggle('solo',solo)
 const name=i=>{
  const el=document.createElement('span')
  el.textContent=el.title=players[i]
  if(!ended&&i===turn)el.className='turn'
  return el
 }
 const tally=document.createElement('b')
 tally.textContent=solo?'Здоровых зубов — '+pressed.length:scores.join(' : ')
 $('score').replaceChildren(name(0),tally,...(solo?[]:[name(1)]))
 $('score').setAttribute('aria-label',(ended?'Раунд окончен':'Ходит '+players[turn])+'. '+tally.textContent)
}
function lock(value){
 busy=value;actor.activate(!value);$('skip').disabled=value;$('finish').disabled=value
}
function fitText(){
 const caption=$('caption')
 caption.style.fontSize=''
 if($('task').hidden||!caption.textContent||!isWords())return
 const size=parseFloat(getComputedStyle(caption).fontSize)
 if(caption.scrollWidth>caption.clientWidth)caption.style.fontSize=(size*(caption.clientWidth-1)/caption.scrollWidth)+'px'
}
new ResizeObserver(fitText).observe($('card'))
document.fonts.ready.then(fitText)
async function card(token){
 const {caption,image}=game.state.card
 const pic=new Image()
 pic.src=image
 try{await pic.decode()}catch{if(token===epoch)notice('Не удалось загрузить картинку. Попробуйте сменить карточку.')}
 if(token!==epoch)return
 $('picture').src=image
 $('caption').textContent=caption
 $('task').classList.toggle('phrase',!isWords())
 $('caption').style.whiteSpace=isWords()?'nowrap':'normal'
 fitText()
 if(!reduced.matches)$('card').animate([{opacity:.45,transform:'translateY(2%)'},{opacity:1,transform:'none'}],{duration:190})
 lock(false)
}
// All sentence modes share one queue. Only the deck is saved, never names or scores.
const queues=new Map()
function memoryFor(deck){
 const key='krokodil:'+sound+':'+(isWords()?deck.id:'scenes')
 return {
  read(){
   try{return JSON.parse(localStorage.getItem(key))??queues.get(key)}
   catch{return queues.get(key)}
  },
  write(data){
   queues.set(key,data)
   try{localStorage.setItem(key,JSON.stringify(data))}catch{}
  }
 }
}
form.onsubmit=e=>{e.preventDefault();startGame()}
$('replay').onclick=()=>startGame()
async function startGame(){
 if(busy)return
 const token=++epoch
 lock(true);setFull(true);unlock()
 const deck=decks().find(d=>d.id===$('deck').value)
 const names=[$('n1').value,$('n2').value].slice(0,Number(form.elements.count.value))
 game=new Game(names,deck.cards,undefined,memoryFor(deck))
 actor.reset();page('task');scoreboard()
 await actor.loaded
 if(token!==epoch)return
 await card(token)
}
$('skip').onclick=async()=>{
 if(busy||!game?.skip())return
 lock(true)
 const token=epoch
 await delay(90)
 if(token===epoch)await card(token)
}
async function press(i){
 if(busy||!game?.press(i))return
 lock(true)
 const token=epoch
 if(!game.state.ended){
   actor.lower(i)
   await delay(270)
   if(token!==epoch)return
   scoreboard();await card(token);return
 }
 actor.pose('blink')
 await delay(55)
 if(token!==epoch)return
 actor.pose('snap');bite()
 await delay(112)
 if(token!==epoch)return
 actor.pose('closed');scoreboard()
 await delay(340)
 if(token!==epoch)return
 const {players,winner,turn,pressed}=game.state
 $('caught').textContent=winner===null?'Крокодил поймал тебя!':players[turn]+', крокодил тебя поймал!'
 $('outcome').textContent=winner===null?'Здоровых зубов — '+pressed.length:'Победитель раунда — '+players[winner]+'!'
 page('result');busy=false;$('finishRound').disabled=false
}
$('next').onclick=async()=>{
 if(busy||!game?.nextRound())return
 const token=epoch
 lock(true);$('finishRound').disabled=true;actor.pose('snap')
 await delay(125)
 if(token!==epoch)return
 actor.reset();actor.pose('blink')
 await delay(90)
 if(token!==epoch)return
 actor.pose('open');page('task');scoreboard();await card(token)
}

function finishGame(){
 if(busy||!game)return
 const {players,scores,best,completed}=game.state
 epoch++
 actor.activate(false)
 actor.pose('closed')
 const solo=players.length===1
 const tied=scores[0]===scores[1]
 $('finalTitle').textContent=solo||!completed?'Игра окончена':tied?'Ничья!':
   'Победитель — '+players[scores[0]>scores[1]?0:1]+'!'
 $('total').textContent=solo?'Лучший результат — '+best+' из 11':players[0]+'  '+scores[0]+' : '+scores[1]+'  '+players[1]
 $('finalDetail').textContent='Завершено раундов — '+completed
 game=null
 page('summary')
 $('replay').focus({preventScroll:true})
}
$('finish').onclick=$('finishRound').onclick=finishGame

// Keep the original artwork intact. Only mask the white field when displaying it.
const logo=document.querySelector('.logo')
logo.decode().then(()=>{
 const matte=document.createElement('canvas')
 const dim=matte.width=matte.height=logo.naturalWidth
 const c=matte.getContext('2d')
 c.drawImage(logo,0,0)
 const pixels=c.getImageData(0,0,dim,dim)
 const d=pixels.data
 for(let i=0;i<d.length;i+=4){
   const x=(i/4)%dim,y=Math.floor(i/4/dim)
   if(y>466&&y<635&&((x-389)**2+(y-552)**2<89**2||(x-710)**2+(y-552)**2<89**2))continue
   d[i+3]=Math.max(0,Math.min(255,(242-Math.min(d[i],d[i+1],d[i+2]))*2.6))
 }
 c.putImageData(pixels,0,0)
 logo.style.maskImage='url('+matte.toDataURL()+')'
 logo.style.maskSize='100% 100%'
 logo.style.visibility='visible'
})
