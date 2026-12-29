'use strict'
const html=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const clockText=m=>(Math.floor(m/60)%12||12)+':'+String(m%60).padStart(2,'0')+(m<720?' AM':' PM')
const stationLabel=(id,count=1)=>id==='pc'?' · '+(count===2?t('2 PCs','2 கணினிகள்'):t('1 PC','1 கணினி')):''
const period=n=>t(n+' min',n+' நிமிடம்')
const when=date=>new Date(A.start(date,0)).toLocaleDateString(t('en-IN','ta-IN'),{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short'})
const gameName=id=>A.games.find(x=>x[0]===id)?.[1]||''
const validReceipt=b=>b&&A.validStations(b.id,b.stations)&&typeof b.token==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(b.token)&&
  typeof b.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(b.date)&&Number.isInteger(b.minute)&&A.durations.includes(b.duration)
const ticketKey=shared?'sessions':'local'
// Private browsing can reject writes even after the Worker saves the ticket.
let tabTickets=null
function keep(list){
  const saved=save(ticketKey,list)
  tabTickets=saved?null:list
  return saved
}
const tickets=()=>{
  const list=tabTickets??read(ticketKey,[])
  if(!Array.isArray(list))return []
  const current=list.filter(b=>validReceipt(b)&&b.date>=A.asDay(-30))
  if(current.length!==list.length)keep(current)
  return current
}
if(shared)tickets()
const mailPending=shared&&$('meta[name="arena-api"]').dataset.mail==='pending'
const reminder=()=>shared
  ? t('Request a time, then call MT93 to confirm your visit.','நேரத்தைக் கோரிய பின் MT93-ஐ அழைத்து வருகையை உறுதி செய்யுங்கள்.')
  : t('Preview only. This stays in your browser. No booking or email is sent.','முன்னோட்டம் மட்டும். பதிவு இந்த உலாவியில் மட்டுமே சேமிக்கப்படும். MT93-க்கு மின்னஞ்சல் செல்லாது.')
const randomKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
const failure=status=>status===429
  ?t('Too many requests. Try again later or call MT93.','அதிக கோரிக்கைகள். பிறகு முயற்சிக்கவும் அல்லது MT93-ஐ அழைக்கவும்.')
  :t('Could not connect. Try again or call MT93.','இணைக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது MT93-ஐ அழைக்கவும்.')
const storageProblem=()=>t('Enable browser storage to save and manage bookings.','பதிவுகளைச் சேமிக்க browser storage வசதியை அனுமதிக்கவும்.')
const ticketsButton=()=>`<button type="button" class="text-link" data-tickets>${icon('ticket')} ${t('My Bookings','என் பதிவுகள்')}</button>`
const options=(items,selected)=>items.map(([value,name])=>`<option value="${value}"${String(selected)===String(value)?' selected':''}>${name}</option>`).join('')
async function request(url,body){
  const result=await fetch('/api/'+url,{cache:'no-store',signal:AbortSignal.timeout(15000),
    ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
  if(!result.ok)throw Object.assign(new Error(),{status:result.status})
  return result.json()
}
function booking(initialId='pc',duration=60,game='',existing=null,requested=null){
  const ids=(A.games.find(g=>g[0]===game)?.[2]||A.zones.map(z=>z.id)).filter(id=>A.zone(id)?.capacity)
  const id=ids.includes(initialId)?initialId:ids[0]
  if(!id)return chooseZone()
  const dates=Array.from({length:A.days},(_,i)=>A.asDay(i))
  const date=existing?.date||requested?.date||dates.find(d=>A.times(id,d,duration).length)
  openDialog(existing?t('Change time','நேரத்தை மாற்று'):t('Book a Slot','முன்பதிவு'),`
    <p class="sub">${existing?'#'+html(ref(existing))+' · ':''}${game?`<b>${gameName(game)}</b> · `:''}${reminder()}</p>
    <form id="reserve" method="post">
      <div class="row">
        <label>${t('Gaming zone','கேமிங் பகுதி')}
          <select name="zone" ${existing?'disabled':''}>${options(ids.map(k=>[k,tr(A.zone(k).name)]),id)}</select>
        </label>
        <label>${t('Duration','கால அளவு')}
          <select name="duration">${options(A.durations.map(n=>[n,period(n)]),duration)}</select>
        </label>
      </div>
      <div class="row">
        <label>${t('Date','தேதி')}<select name="date">${options(dates.map((d,i)=>[d,i===0?t('Today','இன்று'):i===1?t('Tomorrow','நாளை'):when(d)]),date)}</select></label>
        <label>${t('Start time (IST)','நேரம் (IST)')}<select name="minute" required></select></label>
      </div>
      <label id="station-count" ${id==='pc'?'':'hidden'}>${t('Number of PCs','கணினிகளின் எண்ணிக்கை')}
        <select name="stations" ${existing?'disabled':''}>${options([[1,t('1 PC','1 கணினி')],[2,t('2 PCs together','2 கணினிகள் ஒரே நேரத்தில்')]],existing?.stations||requested?.stations||1)}</select>
      </label>
      <div class="contact-fields" ${existing?'hidden':''}>
      <label>${t('Name or gamer tag','பெயர் அல்லது கேமர் பெயர்')}
        <input name="player" autocomplete="nickname" ${existing?'':'required'} maxlength="40" aria-describedby="player-error" placeholder="${t('Your name','உங்கள் பெயர்')}">
        <span id="player-error" class="error" role="alert"></span>
      </label>
      ${shared?`<label>${t('Mobile (optional)','மொபைல் (விருப்பம்)')}
        <input name="mobile" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" dir="ltr" placeholder="+91" aria-describedby="phone-error">
        <span id="phone-error" class="error" role="alert"></span>
      </label>`:''}
      </div>
      <div class="summary" aria-live="polite" id="session-time"></div>
      ${shared&&!existing?`<details class="privacy"><summary>${t('How we use your details','உங்கள் தகவல்களை எப்படிப் பயன்படுத்துகிறோம்?')}</summary>
        <p>${t('MT93 saves your name, session and optional mobile number and queues an email to the owner. Add a number if you want a call back.','உங்கள் பெயர், விளையாட்டு நேரம், விருப்பமாக அளிக்கும் மொபைல் எண் ஆகியவை சேமிக்கப்பட்டு, உரிமையாளருக்கு மின்னஞ்சல் அனுப்ப ஏற்பாடு செய்யப்படும். திரும்ப அழைக்க வேண்டுமெனில் எண்ணைத் தரவும்.')}</p>
        <p>${t('This browser keeps your ticket for cancellation. To correct or delete your information, email','ரத்து செய்ய இந்த உலாவியில் பதிவு சேமிக்கப்படும். தகவல்களை மாற்ற அல்லது நீக்க மின்னஞ்சல் அனுப்பவும்')} <a href="mailto:${A.email}">${A.email}</a>.</p></details>`:''}
      <p class="error" role="alert"></p>
      ${shared?`<a class="text-link retry-call" href="${A.callLink(A.phone)}">${icon('phone')} ${t('Call MT93','MT93-ஐ அழைக்கவும்')}</a>`:''}
      <button class="btn main" id="reserve-btn" disabled>${existing?t('Save new time','நேரத்தைச் சேமி'):shared?t('Request booking','முன்பதிவு கோரிக்கை அனுப்பு'):t('Save preview','மாதிரிப் பதிவு செய்')}</button>
      ${ticketsButton()}
    </form>`)
  const form=$('#reserve'), fields=form.elements, submit=$('#reserve-btn'), error=$('#reserve p.error')
  const nameError=$('#player-error')
  if(existing)fields.player.value=existing.name
  fields.player.oninput=()=>{
    if(fields.player.value.trim()){
      nameError.textContent=''
      fields.player.removeAttribute('aria-invalid')
    }
  }
  if(shared)fields.mobile.oninput=()=>{
    $('#phone-error').textContent=''
    fields.mobile.removeAttribute('aria-invalid')
  }
  const details=()=>({id:fields.zone.value,stations:Number(fields.stations.value),date:fields.date.value,duration:Number(fields.duration.value),minute:Number(fields.minute.value),game,name:fields.player.value.trim(),...(shared?{phone:fields.mobile.value.trim()}:{})})
  function showTimeRange(){
    const {id,date,duration,minute,stations}=details()
    form.querySelector('#session-time').innerHTML=fields.minute.value
      ? `${icon('clock')}<div><strong>${clockText(minute)} – ${clockText(minute+duration)} IST</strong><small>${when(date)} · ${period(duration)}${stationLabel(id,stations)}</small></div>`
      : ''
  }
  let version=0,submitting=false,lastRequest
  // Keep the last explicit selection while the time list is temporarily empty.
  let preferred=requested?.minute??existing?.minute
  async function update(message=''){
    const current=++version
    const pc=fields.zone.value==='pc'
    form.querySelector('#station-count').hidden=!pc
    if(!pc)fields.stations.value='1'
    const {id,date,duration,minute,stations}=details()
    if(minute)preferred=minute
    fields.minute.disabled=submit.disabled=true
    fields.minute.innerHTML='<option value="">…</option>'
    error.textContent=message
    showTimeRange()
    try{
      const {reserved,now}=shared?await request('availability?id='+id+'&date='+date):{reserved:tickets(),now:Date.now()}
      if(current!==version||!form.isConnected)return
      if(existing&&existing.date===date){
        // Availability returns one interval per occupied station.
        for(let n=0;n<(existing.stations||1);n++){
          const i=reserved.findIndex(b=>b.id===existing.id&&b.minute===existing.minute&&b.duration===existing.duration)
          if(i!==-1)reserved.splice(i,1)
        }
      }
      const times=A.times(id,date,duration,now).filter(m=>A.fits(reserved,{id,date,duration,minute:m,stations}))
      if(!times.length){
        fields.minute.innerHTML=`<option value="">${t('Unavailable','நேரம் இல்லை')}</option>`
        error.textContent=t('No slots left. Choose another date or duration.','நேரம் காலியாக இல்லை. தேதியை அல்லது கால அளவை மாற்றவும்.')
      }else{
        const lost=preferred!==undefined&&!times.includes(preferred)
        const prompt=lost?[[ '',t('Choose a time','நேரம் தேர்வு') ]]:[]
        fields.minute.innerHTML=options([...prompt,...times.map(m=>[m,clockText(m)])],preferred)
        fields.minute.disabled=false
        submit.disabled=lost
        if(lost)error.textContent=t('That start time is unavailable. Choose another time.','அந்த நேரம் கிடைக்கவில்லை. வேறு நேரத்தைத் தேர்வு செய்யவும்.')
      }
      showTimeRange()
    }catch(err){
      if(current===version)error.textContent=failure(err.status)
    }
  }
  form.onchange=e=>{
    if(submitting)return
    if(e.target===fields.minute){
      preferred=Number(fields.minute.value)||undefined
      submit.disabled=!fields.minute.value
      error.textContent=''
      showTimeRange()
    }
    else if(e.target!==fields.player&&e.target!==fields.mobile)update()
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(submitting||submit.disabled)return
    const item=details()
    if(!A.validPlayer(item.name)){
      nameError.textContent=t('Enter your gamer tag.','பெயரை உள்ளிடவும்.')
      fields.player.setAttribute('aria-invalid','true')
      fields.player.focus()
      return
    }
    if(shared&&A.mobile(item.phone)===null){
      $('#phone-error').textContent=t('Enter a 10-digit Indian mobile number or leave blank.','10 இலக்க இந்திய மொபைல் எண்ணை உள்ளிடவும் அல்லது காலியாக விடவும்.')
      fields.mobile.setAttribute('aria-invalid','true')
      fields.mobile.focus()
      return
    }
    if(!shared&&!keep(tickets())){error.textContent=storageProblem();return}
    if(!A.valid(item))return update(t('Please choose a future time.','வரும் நேரத்தைத் தேர்வு செய்யவும்.'))
    submitting=submit.disabled=true
    for(const control of form.querySelectorAll("select,input"))control.disabled=true
    try{
      let confirmed
      if(existing){
        confirmed=await request('move',{token:existing.token,revision:existing.revision||0,stations:item.stations,date:item.date,minute:item.minute,duration:item.duration})
      }else if(shared){
        // Retrying after a lost response must not reserve a second PC.
        const fingerprint=JSON.stringify(item)
        if(lastRequest?.fingerprint!==fingerprint)lastRequest={fingerprint,id:randomKey()}
        confirmed=await request('book',{...item,requestId:lastRequest.id})
      }
      else{
        if(!A.fits(tickets(),item))throw {status:409}
        confirmed={...item,token:randomKey()}
      }
      loadStarts()
      document.dispatchEvent(new Event('arena:changed'))
      const saved=keep([confirmed,...tickets().filter(b=>b.token!==confirmed.token)])
      if(form.isConnected&&dialog.open)showTickets(confirmed,saved)
    }catch(err){
      if(existing&&err.status===409){
        const [current]=await request('tickets',{tokens:[existing.token]}).catch(()=>[])
        if(!current||current.revision!==existing.revision){
          error.textContent=t('This request may have changed. Reopen My Bookings to check its current time.','பதிவு மாறியிருக்கலாம். என் பதிவுகளை மீண்டும் திறந்து சரிபார்க்கவும்.')
          return
        }
      }
      if(err.status===409||err.status===400)await update(t('That time is no longer available. Pick a new slot.','இந்த நேரம் கிடைக்கவில்லை. வேறு நேரத்தைத் தேர்ந்தெடுக்கவும்.'))
      else{error.textContent=failure(err.status);submit.disabled=false}
    }finally{
      submitting=false
      for(const control of form.querySelectorAll("select,input"))if((control===fields.zone||control===fields.stations)&&existing)control.disabled=true
        else if(control!==fields.minute||fields.minute.value)control.disabled=false
    }
  }
  update()
}
const ref=b=>b.token.slice(0,8).toUpperCase()
async function showHistory(button){
  const output=button.nextElementSibling
  if(!output.hidden){
    output.hidden=true
    button.setAttribute('aria-expanded','false')
    return
  }
  button.disabled=true
  try{
    const events=await request('history',{token:button.dataset.history})
    const names={created:t('Requested','கோரப்பட்டது'),snapshot:t('Previous booking','முந்தைய பதிவு'),
      moved:t('Rescheduled','நேரம் மாற்றப்பட்டது'),cancelled:t('Cancelled','ரத்து செய்யப்பட்டது')}
    output.replaceChildren(...events.map(e=>{
      const item=document.createElement('li'),time=document.createElement('time')
      const instant=new Date(e.occurredAt)
      time.dateTime=instant.toISOString()
      time.textContent=instant.toLocaleString(t('en-IN','ta-IN'),{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST'
      item.append(names[e.kind]+' · '+when(e.date)+' · '+clockText(e.minute)+' – '+clockText(e.minute+e.duration),time)
      return item
    }))
    if(!events.length)output.textContent=t('No changes recorded.','மாற்றங்கள் இல்லை.')
  }catch{
    output.textContent=t('History unavailable. Close and try again.','வரலாற்றைக் காண முடியவில்லை. மீண்டும் முயலுங்கள்.')
  }finally{
    button.disabled=false
    button.setAttribute('aria-expanded','true')
    output.hidden=false
  }
}
function pass(b){
  const upcoming=A.start(b.date,b.minute)>Date.now()
  return `<article class="pass">
    <strong>${tr(A.zone(b.id).name)} ${b.game?' · '+gameName(b.game):''}</strong>
    <span>${html(b.name)} · #${html(ref(b))}</span>
    <span>${when(b.date)} · ${clockText(b.minute)} – ${clockText(b.minute+b.duration)} IST</span>
    <span>${period(b.duration)}${stationLabel(b.id,b.stations)}</span>
    ${upcoming?`<div class="row">
      <button data-move="${html(b.token)}">${t('Change time','நேரத்தை மாற்று')}</button>
      <button data-calendar="${html(b.token)}">${t('Save Calendar File','காலண்டரில் சேர்')}</button>
      <button class="danger" data-cancel="${html(b.token)}">${t('Cancel Booking','ரத்து செய்')}</button></div>`:''}
    ${shared?`<button class="text-link" data-history="${html(b.token)}" aria-expanded="false">${t('Booking history','பதிவு வரலாறு')}</button>
      <ol class="history" hidden></ol>`:''}
  </article>`
}
function showTickets(recent=null,saved=true){
  const list=recent?[recent]:tickets()
  const note=shared
    ? (recent
      ? (mailPending?t('Your request is saved. Please call MT93 to confirm your time and game.','கோரிக்கை சேமிக்கப்பட்டது. நேரத்தையும் கேமையும் உறுதி செய்ய MT93-ஐ அழைக்கவும்.')
        :t('MT93 saved your request. Call the center to confirm your visit.','உங்கள் கோரிக்கை சேமிக்கப்பட்டது. வருகையை உறுதி செய்ய MT93-ஐ அழைக்கவும்.'))
      :t('Booking requests made on this browser.','இந்த உலாவியில் செய்த முன்பதிவுகள்.'))
    : t('Browser preview only. No booking or email was sent.','உலாவி முன்னோட்டம் மட்டும். முன்பதிவோ மின்னஞ்சலோ அனுப்பப்படவில்லை.')
  const title=shared?t('Request saved','கோரிக்கை சேமிக்கப்பட்டது'):t('Preview saved','மாதிரிப் பதிவு சேமிக்கப்பட்டது')
  openDialog(recent?title:t('My Bookings','என் பதிவுகள்'),`
    <p class="sub">${saved?note:shared?t('Request saved. This tab cannot save tickets after closing. Keep the reference and call MT93 to confirm.','பதிவு சேமிக்கப்பட்டது. இந்தத் தாவலை மூடியபின் பதிவு எண் இங்கே கிடைக்காது. எண்ணைக் குறித்து வைத்து MT93-ஐ அழைத்து உறுதி செய்யவும்.'):storageProblem()}</p>
    <div class="stack" id="tickets">
      ${list.length?list.map(pass).join(''):`<p>${t('No bookings yet.','முன்பதிவுகள் எதுவும் இல்லை.')}</p>`}
      ${shared&&recent&&A.callLink(A.phone)?`<a class="btn ghost" href="${A.callLink(A.phone)}">${icon('phone')} ${t('Call MT93','MT93-ஐ அழைக்கவும்')}</a>`:''}
      <button class="btn main" ${recent?'data-close':'data-book=""'}>${recent?t('Done','முடிந்தது'):t('Book a Slot','நேரம் தேர்வு')}</button>
    </div>${recent?ticketsButton():''}`)
}
function cancel(b){
  openDialog(t('Cancel Booking','பதிவை ரத்து செய்'),`
    <p class="sub">${tr(A.zone(b.id).name)}${stationLabel(b.id,b.stations)} · ${when(b.date)} · ${clockText(b.minute)} IST<br>
    ${t('Cancel this session and release the slot?','இந்தப் பதிவை ரத்து செய்ய வேண்டுமா?')}</p>
    <div class="stack">
      <button class="btn main" data-tickets>${t('Keep Booking','பதிவை வைத்திரு')}</button>
      <button class="btn ghost" id="confirm-cancel">${t('Yes, Cancel','ஆம், ரத்து செய்')}</button>
    </div><p class="error" role="alert"></p>`)
  const button=$('#confirm-cancel')
  button.onclick=async()=>{
    button.disabled=true
    try{
      if(shared)await request('cancel',{token:b.token,revision:b.revision||0})
      const stored=keep(tickets().filter(item=>item.token!==b.token))
      if(!shared&&!stored)throw new Error()
      loadStarts()
      document.dispatchEvent(new Event('arena:changed'))
      if(button.isConnected&&dialog.open)showTickets()
    }catch(err){
      if(button.isConnected)$('.error').textContent=err.status===409?t('Session changed or already started. Reopen My bookings.','பதிவு மாறிவிட்டது அல்லது தொடங்கிவிட்டது. என் பதிவுகளை மீண்டும் திறக்கவும்.'):failure()
      button.disabled=false
    }
  }
}
function calendar(b){
  const iso=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
  const start=A.start(b.date,b.minute)
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MT93//Arena//EN','BEGIN:VEVENT',
    `UID:${ref(b)}@mt93.local`,`SEQUENCE:${Number.isSafeInteger(b.revision)?b.revision:0}`,`DTSTAMP:${iso(Date.now())}`,`DTSTART:${iso(start)}`,`DTEND:${iso(start+b.duration*60000)}`,
    `SUMMARY:${shared?'Request':'Demo'} - MT93 ${A.zone(b.id).name[0]}${b.stations===2?' (2 PCs)':''}`,shared?'DESCRIPTION:Call MT93 to confirm.':'DESCRIPTION:Sample booking only.','END:VEVENT','END:VCALENDAR','']
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}))
  a.download='MT93-'+ref(b)+'.ics'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}

// Tickets stay on this origin. Reconcile only this browser's private keys with the server.
async function refreshTickets(){
  const previous=tickets()
  if(!previous.length)return showTickets()
  openDialog(t('My bookings','என் பதிவுகள்'),'<p class="sub">'+t('Checking saved requests…','பதிவுகளைச் சரிபார்க்கிறோம்…')+'</p>')
  const pending=$('.modal')
  try{
    const current=[]
    for(let i=0;i<previous.length;i+=32){
      const group=await request('tickets',{tokens:previous.slice(i,i+32).map(x=>x.token)})
      current.push(...group.filter(validReceipt))
    }
    if(!pending.isConnected||!dialog.open)return
    const keys=new Set(previous.map(x=>x.token))
    keep([...current,...tickets().filter(b=>!keys.has(b.token))])
    showTickets()
  }catch{
    if(!pending.isConnected||!dialog.open)return
    showTickets()
    $('.modal .sub').textContent=t('Showing this browser’s saved copy. Call MT93 to check the latest time.','உலாவியில் சேமிக்கப்பட்ட நகல். நேரத்தை உறுதி செய்ய அழைக்கவும்.')
  }
}
function routeBooking(url){
  if(url.hash==='#tickets'||url.hash==='#disclaimer')return refreshTickets()
  const zone=url.searchParams.get('zone')
  if(!A.zone(zone)?.capacity)return chooseZone()
  const game=A.games.find(g=>g[0]===url.searchParams.get('game')&&g[2].includes(zone))
  const number=key=>Number(url.searchParams.get(key))
  const duration=A.durations.includes(number('duration'))?number('duration'):60
  const date=url.searchParams.get('date')
  const stations=A.validStations(zone,number('stations'))?number('stations'):1
  const minute=number('minute')
  const validMinute=Number.isInteger(minute)&&minute>=A.opening&&minute<A.closing&&minute%30===0
  booking(zone,duration,game?.[0]||'',null,{
    date:A.validDate(date)?date:null,stations,
    minute:validMinute?(A.validDate(date)?minute:-1):undefined
  })
}
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href]')
  if(link&&!event.defaultPrevented&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey){
    const url=new URL(link.href)
    if(url.origin===location.origin&&(url.searchParams.has('zone')||link.hasAttribute('data-my'))){
      event.preventDefault()
      return routeBooking(url)
    }
  }
  const button=event.target.closest('button')
  if(!button)return
  const d=button.dataset
  if('tickets' in d)refreshTickets()
  if('book' in d)chooseZone()
  if(d.history)return showHistory(button)
  if(d.cancel||d.calendar||d.move){
    const b=tickets().find(b=>b.token===(d.cancel||d.calendar||d.move))
    if(!b)return showTickets()
    if(d.cancel)cancel(b)
    else if(d.move)booking(b.id,b.duration,b.game,b)
    else calendar(b)
  }
})
if(params.has('zone')||['#tickets','#disclaimer'].includes(location.hash)){
  const initial=new URL(location.href)
  history.replaceState(null,'','/#slots')
  routeBooking(initial)
}
