'use strict'
const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const A = window.arena
const bookingPage='https://mt93-gaming-center-salem.snugforum1.chatgpt.site/#slots'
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
  wheel:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 11c5-2 15-2 20 0M3 13c6 0 7 4 8 9m10-9c-6 0-7 4-8 9m1-10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
  ticket:'M2 5h20v5a2 2 0 1 0 0 4v5H2v-5a2 2 0 1 0 0-4V5ZM15 5v2m0 4v2m0 4v2',
  monitor:'M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM12 17v4m-5 0h10',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 3',
  menu:'M2 6h20M2 12h20M2 18h20',close:'M6 6l12 12M6 18 18 6'
}
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
$$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const read = (key,fallback) => {
  try {return JSON.parse(localStorage.getItem('mt93-'+key)) ?? fallback} catch {return fallback}
}
function save(key,value) {
  try {localStorage.setItem('mt93-'+key,JSON.stringify(value));return true} catch {return false}
}
let tamil=read('ta',false), platform='all'
const t = (en,ta) => tamil ? ta : en
const tr = list => t(...list)
const platformName = id => ({all:t('All Games','அனைத்தும்'),pc:'PC',ps:'PS5',driving:tr(A.zone('driving').name)})[id]
const dialog=$('#dialog')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const root=document.documentElement
let still=reduced.matches||read('paused',false)===true
const dock=$('.dock'), stage=$('.stage')
const orbit=window.createOrbit?.(stage)
const hues=['violet','ice','pink']
let hue=read('lights','violet')
if(!hues.includes(hue))hue='violet'

const reveal=window.IntersectionObserver&&window.Element?.prototype.animate
  ? new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting)return
      reveal.unobserve(entry.target)
      if(still || entry.boundingClientRect.bottom<0)return
      const el=entry.target
      const delay=Number(el.dataset.order||0)*55
      el.animate([{opacity:.1,transform:'translateY(34px)'},{opacity:1,transform:'none'}],
        {duration:630,delay,easing:'cubic-bezier(.2,.76,.23,1)',fill:'backwards'})
    })
  },{rootMargin:'0px 0px -12px'}) : null
function watch(selector,columns=1){
  if(!reveal || still)return
  $$(selector).forEach((el,i)=>{
    el.dataset.order=i%columns
    reveal.observe(el)
  })
}
const formatTime=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'})
function showTime(){
  const now=new Date()
  $('#time').dateTime=now.toISOString()
  $('#time').textContent=formatTime.format(now)+' IST'
}
showTime()
setInterval(showTime,15000)

function cover(id){
  const square=id==='gt'||id==='valorant'
  const src=`assets/posters/${id}.webp`
  return `<span class="cover${square?' square':''}">
    ${square?`<img class="bleed" loading="lazy" src="${src}" alt="">`:''}
    <img class="poster" loading="lazy" decoding="async" src="${src}" alt="">
  </span>`
}
function showGames(){
  $$('#filters button').forEach(b=>b.setAttribute('aria-pressed',platform===b.dataset.filter))
  const visible=A.games.filter(g=>platform==='all'||g[2].includes(platform))
  $('#game-count').textContent=t(`${visible.length} games`,`${visible.length} கேம்கள்`)
  if(reveal)$$('.game').forEach(el=>reveal.unobserve(el))
  $('#game-grid').innerHTML=visible.map(([id,title,ids,genre])=>
    `<button class="game" data-game="${id}">
      ${cover(id)}
      <strong lang="en">${title}</strong>
      <span class="tags">${ids.map(k=>`<small>${k==='driving'?t('Driving','டிரைவிங்'):platformName(k)}</small>`).join('')}</span>
      <span class="genre">${tr(genre)}</span>
      <span class="game-open" aria-hidden="true">${icon('diagonal')}</span>
    </button>`).join('')
  watch('.game',innerWidth<=600?2:innerWidth<=920?3:4)
}
const destination=z=>z.phoneOnly ? A.callLink(A.phone) : bookingPage
const callNumber=()=>$('#phone-number').textContent
function showSlots(){
  $('#slot-list').innerHTML=A.zones.map(z=>`
    <a class="slot-row" href="${destination(z)}" data-session="${z.id}">
      <span class="badge">${icon(z.icon)}</span>
      <span><b>${tr(z.name)}</b><small>${z.phoneOnly?callNumber():tr(z.description)}</small></span>
      <span class="go">${icon(z.phoneOnly?'phone':'calendar')}${z.phoneOnly?t('Call to book','அழைக்கவும்'):t('View times','நேரங்கள்')}</span>
    </a>`).join('')
}
function chooseZone(){
  openDialog(t('Choose a zone','கேமிங் பகுதியைத் தேர்வு செய்யுங்கள்'),`
    <div class="stack">${A.zones.map(z=>`
      <a class="option" href="${destination(z)}">${icon(z.icon)}<span>${tr(z.name)}
        <small>${z.phoneOnly?t('Call ','அழைக்கவும் ')+callNumber():t('Select a time online','ஆன்லைனில் நேரம் தேர்வு செய்யுங்கள்')}</small></span></a>`).join('')}
    </div>`)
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
  if(reveal)$$('.zone,.slot-row').forEach(el=>reveal.unobserve(el))
  $('#zone-grid').innerHTML=A.zones.map((z,i)=>`
    <button class="zone" data-zone="${z.id}">
      <img src="assets/${z.id}.webp" loading="lazy" alt="">
      <span class="zone-number">0${i+1}</span>
      <span class="zone-icon">${icon(z.icon)}</span>
      <span class="zone-info"><strong>${tr(z.name)}</strong>
      <span class="circle">${icon('diagonal')}</span></span>
    </button>`).join('')
  $('#filters').innerHTML=['all',...A.zones.map(z=>z.id)].map(id=>`<button data-filter="${id}">${platformName(id)}</button>`).join('')
  showGames()
  showSlots()
  gallery()
  $('#address').textContent=tr(A.address)
  syncMotion()
  watch('.zone',3)
  watch('.slot-row',3)
  $('#hamburger').setAttribute('aria-label',t('Menu','மெனு'))
  $('.lights').setAttribute('aria-label',t('Lighting','ஒளி நிறம்'))
  setLighting()
  drawScroll()
}
$('#language').onclick=()=>{tamil=!tamil;save('ta',tamil);render()}
function syncMotion(){
  const label=still?t('Play motion','இயக்கத்தைத் தொடங்கு'):t('Pause motion','இயக்கத்தை நிறுத்து')
  const button=$('#motion')
  button.innerHTML=icon(still?'play':'pause')
  button.setAttribute('aria-label',label)
  button.title=label
  root.classList.toggle('live',!still)
  if(still){
    root.classList.remove('entering')
    reveal?.disconnect()
    document.getAnimations?.().forEach(animation=>{
      if(animation.effect?.getTiming().iterations!==Infinity)animation.finish()
    })
    stage.style.removeProperty('--scroll')
  }
  orbit?.update(!still,hue)
}
function setLighting(){
  root.dataset.hue=hue
  const names=[t('Violet','ஊதா'),t('Ice blue','நீலம்'),t('Pink','இளஞ்சிவப்பு')]
  $$('.lights button').forEach((el,i)=>{
    el.title=names[i]
    el.setAttribute('aria-label',names[i])
    el.setAttribute('aria-pressed',hue===el.dataset.hue)
  })
  orbit?.update(!still,hue)
}
$$('.lights button').forEach(el=>el.onclick=()=>{
  hue=el.dataset.hue
  save('lights',hue)
  setLighting()
})
$('#motion').onclick=()=>{still=!still;save('paused',still);syncMotion()}
reduced.addEventListener('change',()=>{still=reduced.matches||read('paused',false);syncMotion()})

const hamburger=$('#hamburger')
function menu(open){
  dock.classList.toggle('expanded',open)
  hamburger.setAttribute('aria-expanded',open)
  hamburger.innerHTML=icon(open?'close':'menu')
  if(open)$('nav a.active').focus({preventScroll:true})
}
hamburger.onclick=()=>menu(!dock.classList.contains('expanded'))
document.addEventListener('click',event=>{
  if(dock.classList.contains('expanded')&&!event.composedPath().includes(hamburger))menu(false)
})
document.addEventListener('focusin',event=>{
  if(!dock.contains(event.target)&&dock.classList.contains('expanded'))menu(false)
})
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&dock.classList.contains('expanded')){
    menu(false)
    hamburger.focus()
  }
})
let frame=0
function drawScroll(){
  frame=0
  const y=window.scrollY
  const end=Math.max(1,root.scrollHeight-innerHeight)
  const current=(y>=end-2?'visit':$$('main section[id]').filter(s=>s.getBoundingClientRect().top<=innerHeight*.36).at(-1)?.id)||'home'
  dock.classList.toggle('pinned',y>10)
  $('#progress').style.transform='scaleX('+Math.max(0,Math.min(1,y/end))+')'
  for(const link of $$('nav a')){
    const active=link.hash==='#'+current
    link.classList.toggle('active',active)
    if(active)link.setAttribute('aria-current','location')
    else link.removeAttribute('aria-current')
  }
  if(!still&&y<innerHeight*1.5)stage.style.setProperty('--scroll',Math.max(0,y*.12)+'px')
}
function queueScroll(){if(!frame)frame=requestAnimationFrame(drawScroll)}
window.addEventListener('scroll',queueScroll,{passive:true})
window.addEventListener('resize',()=>{
  if(innerWidth>980&&dock.classList.contains('expanded'))menu(false)
  queueScroll()
})
function showTour(){
  openDialog(t('Inside MT93','MT93 அரங்கம்'),
    `<button class="btn main" data-choose>${t('Choose a zone','பகுதியைத் தேர்வு செய்க')}</button>`,
    `<video controls preload="metadata" playsinline class="film" poster="assets/pc-room.jpeg" src="assets/tour.mp4" aria-label="${t('15 second tour with instrumental music','இசையுடன் 15 விநாடி சுற்றுப்பயணம்')}"></video>`)
  dialog.querySelector('video').play().catch(()=>{})
}
$$('[data-tour]').forEach(button=>button.onclick=showTour)
function stopFilm(){
  const film=dialog.querySelector('video')
  if(film)film.pause()
}
dialog.addEventListener('close',()=>{stopFilm();orbit?.refresh()})
function openDialog(title,contents,banner=''){
  stopFilm()
  dialog.innerHTML=`<button class="circle close" data-close aria-label="${t('Close','மூடு')}">${icon('close')}</button>${banner}
    <div class="modal"><h3 id="dialog-title">${title}</h3>${contents}</div>`
  if(!dialog.open)dialog.showModal()
  orbit?.refresh()
  dialog.scrollTop=0
  $('.close').focus({preventScroll:true})
}
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function zoneInfo(id){
  const z=A.zone(id)
  openDialog(tr(z.name),`
    <p class="sub">${tr(z.description)}</p>
    <div class="stack">
      <a class="btn main" href="${destination(z)}">${z.phoneOnly?icon('phone')+' '+callNumber():t('Check availability','நேரங்களைப் பார்க்க')}</a>
      <button class="btn ghost" data-browse="${id}">${icon(z.icon)} ${t('Browse games','கேம்களைப் பார்')}</button>
    </div>`,`<img class="zone-banner" src="assets/${id}.webp" alt="">`)
}
function gameInfo(id){
  const [,title,ids,genre]=A.games.find(g=>g[0]===id)
  const zones=platform==='all'?ids:[platform]
  const driving=zones.some(k=>A.zone(k).phoneOnly)
  const online=zones.filter(k=>!A.zone(k).phoneOnly).map(platformName).join(' / ')
  const call=`<a class="btn ${driving?'main':'ghost'}" href="${A.callLink(A.phone)}">${icon('phone')}<span>${callNumber()}</span></a>`
  const book=online?`<a class="btn ${driving?'ghost':'main'}" href="${bookingPage}">${online} · ${t('View times','நேரங்கள்')}</a>`:''
  openDialog(title,`
    <p class="genre">${tr(genre)}</p>
    <p class="sub">${driving
      ?t('Call to confirm this game and book the driving simulator.','இந்த கேம் உள்ளதா என்று அழைத்துக் கேட்டு டிரைவிங் சிமுலேஷனுக்கு முன்பதிவு செய்யுங்கள்.')
      :t('Call to confirm this game before choosing a time.','நேரத்தைத் தேர்வு செய்யும் முன் இந்த கேம் உள்ளதா என்று அழைத்துக் கேளுங்கள்.')}</p>
    <div class="stack">${driving?call+book:book+call}</div>`,cover(id))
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
if(!still)root.classList.add('entering')
render()
watch('.bar,.slot-heading,.visit-copy,#gallery,.closer a')

document.addEventListener('click',e=>{
  if(e.target.closest('[data-choose]')){
    e.preventDefault()
    return chooseZone()
  }
  const button=e.target.closest('button')
  if(!button)return
  const d=button.dataset
  if(d.filter){platform=d.filter;showGames()}
  if(d.zone)zoneInfo(d.zone)
  if(d.game)gameInfo(d.game)
  if('close' in d)dialog.close()
  if(d.browse){
    dialog.close()
    platform=d.browse
    showGames()
    $('#filters [aria-pressed="true"]').focus({preventScroll:true})
    location.hash='games'
    $('#games').scrollIntoView()
  }
})
