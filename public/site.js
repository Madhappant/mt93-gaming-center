'use strict'
const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const A = window.arena
const shared=!!$('meta[name="arena-api"]')
const paths = {
  down:'M12 4v16m-7-7 7 7 7-7',
  play:'M7 4v16l13-8Z',
  pause:'M8 4v16M16 4v16',
  mail:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm-2 2 10 7L22 7',
  phone:'M6 3H4a2 2 0 0 0-2 2c1 9 8 16 17 17a2 2 0 0 0 2-2v-3a2 2 0 0 0-1.6-2l-3.3-.7a2 2 0 0 0-1.9.6l-1.3 1.3a15 15 0 0 1-5.1-5.1l1.3-1.3a2 2 0 0 0 .6-1.9L9 4.6A2 2 0 0 0 7 3Z',
  video:'M3 6c2-2 16-2 18 0 1.5 2 1.5 10 0 12-2 2-16 2-18 0C1.5 16 1.5 8 3 6Zm7 3v6l5-3z',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
  arrow:'M4 12h16m-7-7 7 7-7 7',left:'M20 12H4m7-7-7 7 7 7',
  up:'M12 20V4m-7 7 7-7 7 7',diagonal:'M5 19 19 5M6 5h13v13',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 14h.1m3.9 0h.1m3.9 0h.1M8 17h.1m3.9 0h.1',
  pad:'M7 6h10c3 0 4 3 5.2 10 .6 4-2.6 5-5 2L15 15.5H9L6.8 18c-2.4 3-5.6 2-5-2C3 9 4 6 7 6Zm-2 5h4M7 9v4m8-1h.2m2.6-2h.2',
  vr:'M5 5h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-2c-3 0-3-4-5-4s-2 4-5 4H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM6 10h3m6 0h3',
  ticket:'M2 5h20v5a2 2 0 1 0 0 4v5H2v-5a2 2 0 1 0 0-4V5ZM15 5v2m0 4v2m0 4v2',
  monitor:'M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM12 17v4m-5 0h10',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 3',
  menu:'M2 6h20M2 12h20M2 18h20',close:'M6 6l12 12M6 18 18 6'
}
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
$$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const html = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const read = (key,fallback) => {
  try {return JSON.parse(localStorage.getItem('mt93-'+key)) ?? fallback} catch {return fallback}
}
function save(key,value) {
  try {localStorage.setItem('mt93-'+key,JSON.stringify(value));return true} catch {return false}
}
let tamil=read('ta',false), platform='all', lengthChoice=60
const t = (en,ta) => tamil ? ta : en
const tr = list => t(...list)
const clock = m => `${Math.floor(m/60)%12||12}:${String(m%60).padStart(2,'0')} ${m<720?'AM':'PM'}`
const when = date => new Date(date+'T00:00:00+05:30').toLocaleDateString(t('en-IN','ta-IN'),{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Kolkata'})
const period = n => n===30?t('30 min','30 நிமி'):t(n===60?'1 hour':'2 hours',`${n/60} மணி`)
const platformName = id => ({all:t('All Games','அனைத்தும்'),pc:'PC',ps:'PS5',vr:'VR'})[id]
const gameName = id => A.games.find(g=>g[0]===id)?.[1] || ''
const dialog=$('#dialog')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let still=reduced.matches
const shouldMove=()=>!still && !dialog.open
const stage=$('.stage'), orbit=$('.orbit'), pad=$('.prism'), dock=$('.dock')
const formatTime=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'})
function showTime(){
  const now=new Date()
  $('#time').dateTime=now.toISOString()
  $('#time').textContent=formatTime.format(now)+' IST'
}
showTime()
setInterval(showTime,15000)

function showGames(){
  $$('#filters button').forEach(b=>b.setAttribute('aria-pressed',platform===b.dataset.filter))
  $('#game-grid').innerHTML=A.games.filter(g=>platform==='all'||g[2].includes(platform)).map(([id,title,ids,genre])=>
    `<button class="game" data-game="${id}">
       <span class="cover"><img src="assets/${id}.webp" loading="lazy" alt=""></span>
       <strong>${title}</strong>
       <span class="tags">${ids.map(k=>`<small>${platformName(k)}</small>`).join('')}<span>${tr(genre)}</span></span>
     </button>`).join('')
}
function showSlots(){
  $$('#durations button').forEach(b=>b.setAttribute('aria-pressed',lengthChoice===Number(b.dataset.duration)))
  $('#slot-list').innerHTML=A.zones.map(z=>`
    <button class="slot-row" data-book="${z.id}" data-length="${lengthChoice}">
      <span><b>${tr(z.name)}</b><small>${tr(z.description)}</small></span>
      <span class="go">${t('Book '+period(lengthChoice),period(lengthChoice)+' முன்பதிவு')} </span>
    </button>`).join('')
}
function render(){
  document.documentElement.lang=t('en-IN','ta')
  $$('[data-ta]').forEach(el=>{
    if(!el.dataset.en)el.dataset.en=el.textContent
    el.textContent=t(el.dataset.en,el.dataset.ta)
  })
  $('#language span').textContent=t('தமிழ்','English')
  $('#language span').lang=t('ta','en')
  $('#language').setAttribute('aria-label',t('தமிழுக்கு மாற்றவும்','Switch to English'))
  $('nav').setAttribute('aria-label',t('Main menu','முதன்மை மெனு'))
  $('#gallery').setAttribute('aria-label',t('Gaming rooms','கேமிங் அறைகள்'))
  $('#durations').setAttribute('aria-label',t('Session length','கால அளவு'))
  $('#filters').setAttribute('aria-label',t('Platforms','சாதனங்கள்'))
  const phone=A.callLink(A.phone)
  const number=phone.slice(4).replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2')
  $('#phone-number').textContent=number
  $$('[data-call]').forEach(link=>{
    link.hidden=!phone
    if(phone){
      link.href=phone
      link.setAttribute('aria-label',t('Call us at ','அழைக்கவும் ')+number)
    }else{
      link.removeAttribute('href')
      link.removeAttribute('aria-label')
    }
  })
  const email=A.email.trim()
  const mail=$('#email')
  mail.hidden=!email
  $('#email-address').textContent=email
  if(email){
    mail.href='mailto:'+email
    mail.setAttribute('aria-label',t('Email ','மின்னஞ்சல் ')+email)
  }else{
    mail.removeAttribute('href')
    mail.removeAttribute('aria-label')
  }
  $('#zone-grid').innerHTML=A.zones.map(z=>`
    <button class="zone" data-zone="${z.id}">
      <img src="assets/${z.id}.webp" loading="lazy" alt="">
      
      <strong>${tr(z.name)}</strong>
    </button>`).join('')
  $('#filters').innerHTML=['all',...A.zones.map(z=>z.id)].map(id=>`<button data-filter="${id}">${platformName(id)}</button>`).join('')
  $('#durations').innerHTML=A.durations.map(n=>`<button data-duration="${n}">${period(n)}</button>`).join('')
  showGames()
  showSlots()
  gallery()
  $('#address').textContent=tr(A.address)
  $('#disclaimer').textContent=shared
    ? t('Please confirm your game and time with MT93 before visiting.','வருவதற்கு முன் கேம் மற்றும் நேரத்தை MT93-க்கு அழைத்து உறுதி செய்யுங்கள்.')
    : t('Preview only. Bookings stay in this browser. No email is sent.','முன்னோட்டம் மட்டும். பதிவுகள் இந்த உலாவியில் மட்டுமே சேமிக்கப்படும். மின்னஞ்சல் அனுப்பப்படாது.')
  syncMotion()
}
$('#language').onclick=()=>{tamil=!tamil;save('ta',tamil);render()}
function syncMotion(){
  const label=still?t('Play motion','இயக்கத்தைத் தொடங்கு'):t('Pause motion','இயக்கத்தை நிறுத்து')
  const button=$('#motion')
  button.innerHTML=icon(still?'play':'pause')
  button.setAttribute('aria-label',label)
  button.title=label
  document.documentElement.classList.toggle('still',still)
  pad.style.removeProperty('transform')
  drawScroll()
}
$('#motion').onclick=()=>{still=!still;syncMotion()}
reduced.addEventListener('change',()=>{still=reduced.matches;syncMotion()})
let frame=0
function drawScroll(){
  frame=0
  const y=scrollY, h=stage.offsetHeight
  const amount=Math.min(1,Math.max(0,y/(h*.94)))
  dock.classList.toggle('pinned',y>=$('header').offsetHeight-1)
  const current=$$('main section[id]').filter(s=>s.getBoundingClientRect().top<=innerHeight*.35).at(-1)?.id||'home'
  for(const link of $$('nav a')){
    const active=link.hash==='#'+current
    link.classList.toggle('active',active)
    if(active)link.setAttribute('aria-current','location')
    else link.removeAttribute('aria-current')
  }
  orbit.style.transform=still?'none':`translateY(${amount*h*.46}px) scale(${1-.4*amount}) rotate(${amount*15}deg)`
  orbit.style.opacity=still?'1':String(Math.max(0,1-amount*1.28))
  stage.classList.toggle('out',amount>=.85)
  for(const item of $$('.zone')){
    const bounds=item.getBoundingClientRect()
    const progress=Math.max(0,Math.min(1,(innerHeight-bounds.top)/Math.min(350,innerHeight*.55)))
    item.style.opacity=still?'1':String(.32+.68*progress)
    item.style.transform=still?'none':`translateY(${(1-progress)*25}px)`
  }
}
function queueScroll(){if(!frame)frame=requestAnimationFrame(drawScroll)}
window.addEventListener('scroll',queueScroll,{passive:true})
window.addEventListener('resize',queueScroll)
stage.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||!shouldMove())return
  const bounds=stage.getBoundingClientRect()
  const px=(e.clientX/bounds.width-.5)*2
  const py=((e.clientY-bounds.y)/bounds.height-.5)*2
  pad.style.transform=`perspective(1500px) rotateY(${px*9}deg) rotateX(${-py*8}deg) rotate(${-10+px*3}deg) translate(${px*1.3}%,${py*1.4}%)`
})
stage.addEventListener('pointerleave',()=>pad.style.removeProperty('transform'))
function showTour(){
  openDialog(t('Inside MT93','MT93 அரங்கம்'),
    `<button class="btn main" data-book="">${t('Book a slot','நேரம் தேர்வு')} </button>`,
    `<video controls preload="metadata" playsinline class="film" poster="assets/pc-room.jpeg" src="assets/tour.mp4" aria-label="${t('15 second tour with instrumental music','இசையுடன் 15 விநாடி சுற்றுப்பயணம்')}"></video>`)
  dialog.querySelector('video').play().catch(()=>{})
}
$$('[data-tour]').forEach(button=>button.onclick=showTour)
function stopFilm(){
  const film=dialog.querySelector('video')
  if(film)film.pause()
}
dialog.addEventListener('close',stopFilm)
function openDialog(title,contents,banner=''){
  stopFilm()
  dialog.innerHTML=`<button class="circle close" data-close aria-label="${t('Close','மூடு')}">${icon('close')}</button>${banner}
    <div class="modal"><h3 id="dialog-title">${title}</h3>${contents}</div>`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  $('.close').focus({preventScroll:true})
}
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function zoneInfo(id){
  const z=A.zone(id)
  openDialog(tr(z.name),`
    <p class="sub">${tr(z.description)}</p>
    <div class="stack">
      <button class="btn main" data-book="${id}">${t('Book a Slot','நேரம் தேர்வு')}</button>
      <button class="btn ghost" data-browse="${id}">${icon('pad')} ${t('Browse Games','கேம்களைப் பார்')}</button>
    </div>`,`<img class="zone-banner" src="assets/${id}.webp" alt="">`)
}
function gameInfo(id){
  const [,title,ids,genre]=A.games.find(g=>g[0]===id)
  openDialog(title,`<p class="sub">${tr(genre)} • ${t('Choose a platform to book','முன்பதிவு செய்ய சாதனத்தைத் தேர்வு செய்க')}</p>
    <div class="stack">${[...ids].sort((a,b)=>Number(b===platform)-Number(a===platform)).map(z=>`
    <button class="option" data-book="${z}" data-title="${id}">${icon(A.zone(z).icon)}<span>${tr(A.zone(z).name)}</span></button>`).join('')}</div>`,
    `<img class="game-banner" data-art="${id}" src="assets/${id}.webp" alt="">`)
}
const rooms=[
  ['ps-room','PlayStation lounge','பிளேஸ்டேஷன் அறை'],
  ['pc-room','PC gaming room','PC கேமிங் அறை'],
  ['console-room','Console room','கன்சோல் அறை']
]
let room=1
function gallery(){
  const label=i=>t(rooms[i][1],rooms[i][2])
  const picture=i=>`<img src="assets/${rooms[i][0]}.jpeg" alt="${label(i)}" fetchpriority="low">`
  $('#gallery').innerHTML=`
    <button id="enlarge" aria-label="${t('Enlarge photo','படத்தைப் பெரிதாக்கு')}">${picture(room)}<span class="circle">${icon('expand')}</span></button>
    <div id="rooms">${rooms.map((_,i)=>`<button data-room="${i}" aria-pressed="${room===i}">${picture(i)}</button>`).join('')}
    <b aria-live="polite">${label(room)}</b></div>`
  $('#enlarge').onclick=()=>openDialog(label(room),'',`<div class="room-large">${picture(room)}</div>`)
  $$('[data-room]').forEach(button=>button.onclick=()=>{
    room=Number(button.dataset.room)
    gallery()
    $('[data-room][aria-pressed="true"]').focus({preventScroll:true})
  })
}
render()
