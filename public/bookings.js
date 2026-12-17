'use strict'
// Static copies keep bookings in the browser. The server adds the meta tag.
const ticketKey=shared?'sessions':'local'
const tickets=()=>{
  const list=read(ticketKey,[])
  if(!Array.isArray(list))return []
  const current=list.filter(b=>b && A.zone(b.id)&&typeof b.token==='string'&&b.date>=A.asDay(-30))
  if(current.length!==list.length)save(ticketKey,current)
  return current
}
if(shared)tickets()
const keep=list=>save(ticketKey,list)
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
function booking(initialId='pc',duration=60,game=''){
  const ids=A.games.find(g=>g[0]===game)?.[2]||A.zones.map(z=>z.id)
  const id=initialId||ids[0]
  const dates=Array.from({length:A.days},(_,i)=>A.asDay(i))
  const date=dates.find(d=>A.times(id,d,duration).length)
  openDialog(t('Book a Slot','முன்பதிவு'),`
    <p class="sub">${game?`<b>${gameName(game)}</b> · `:''}${reminder()}</p>
    <form id="reserve" method="post">
      <div class="row">
        <label>${t('Gaming zone','கேமிங் பகுதி')}
          <select name="zone">${options(ids.map(k=>[k,tr(A.zone(k).name)]),id)}</select>
        </label>
        <label>${t('Duration','கால அளவு')}
          <select name="duration">${options(A.durations.map(n=>[n,period(n)]),duration)}</select>
        </label>
      </div>
      <div class="row">
        <label>${t('Date','தேதி')}<select name="date">${options(dates.map((d,i)=>[d,i===0?t('Today','இன்று'):i===1?t('Tomorrow','நாளை'):when(d)]),date)}</select></label>
        <label>${t('Start time (IST)','நேரம் (IST)')}<select name="minute" required></select></label>
      </div>
      <div class="contact-fields">
      <label>${t('Name or gamer tag','பெயர் அல்லது கேமர் பெயர்')}
        <input name="player" autocomplete="nickname" required maxlength="40" aria-describedby="player-error" placeholder="${t('Your name','உங்கள் பெயர்')}">
        <span id="player-error" class="error" role="alert"></span>
      </label>
      ${shared?`<label>${t('Mobile (optional)','மொபைல் (விருப்பம்)')}
        <input name="mobile" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" dir="ltr" placeholder="+91" aria-describedby="phone-error">
        <span id="phone-error" class="error" role="alert"></span>
      </label>`:''}
      </div>
      <div class="summary" aria-live="polite" id="session-time"></div>
      ${shared?`<details class="privacy"><summary>${t('How we use your details','உங்கள் தகவல்களை எப்படிப் பயன்படுத்துகிறோம்?')}</summary>
        <p>${t('MT93 saves your name, session and optional mobile number and queues an email to the owner. Add a number if you want a call back.','உங்கள் பெயர், விளையாட்டு நேரம், விருப்பமாக அளிக்கும் மொபைல் எண் ஆகியவை சேமிக்கப்பட்டு, உரிமையாளருக்கு மின்னஞ்சல் அனுப்ப ஏற்பாடு செய்யப்படும். திரும்ப அழைக்க வேண்டுமெனில் எண்ணைத் தரவும்.')}</p>
        <p>${t('This browser keeps your ticket for cancellation. To correct or delete your information, email','ரத்து செய்ய இந்த உலாவியில் பதிவு சேமிக்கப்படும். தகவல்களை மாற்ற அல்லது நீக்க மின்னஞ்சல் அனுப்பவும்')} <a href="mailto:${A.email}">${A.email}</a>.</p></details>`:''}
      <p class="error" role="alert"></p>
      ${shared?`<a class="text-link retry-call" href="${A.callLink(A.phone)}">${icon('phone')} ${t('Call MT93','MT93-ஐ அழைக்கவும்')}</a>`:''}
      <button class="btn main" id="reserve-btn" disabled>${shared?t('Request booking','முன்பதிவு கோரிக்கை அனுப்பு'):t('Save preview','மாதிரிப் பதிவு செய்')}</button>
      ${ticketsButton()}
    </form>`)
  const form=$('#reserve'), fields=form.elements, submit=$('#reserve-btn'), error=$('#reserve p.error')
  const nameError=$('#player-error')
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
  const details=()=>({id:fields.zone.value,date:fields.date.value,duration:Number(fields.duration.value),minute:Number(fields.minute.value),game,name:fields.player.value.trim(),...(shared?{phone:fields.mobile.value.trim()}:{})})
  function showTimeRange(){
    const {date,duration,minute}=details()
    form.querySelector('#session-time').innerHTML=fields.minute.value
      ? `${icon('clock')}<div><strong>${clock(minute)} – ${clock(minute+duration)} IST</strong><small>${when(date)} · ${period(duration)}</small></div>`
      : ''
  }
  let version=0,submitting=false,lastRequest
  async function update(message=''){
    const current=++version
    const {id,date,duration,minute}=details()
    fields.minute.disabled=submit.disabled=true
    fields.minute.innerHTML='<option value="">…</option>'
    error.textContent=message
    showTimeRange()
    try{
      const {reserved,now}=shared?await request('availability?id='+id+'&date='+date):{reserved:tickets(),now:Date.now()}
      if(current!==version||!form.isConnected)return
      const times=A.times(id,date,duration,now).filter(m=>A.fits(reserved,{id,date,duration,minute:m}))
      if(!times.length){
        fields.minute.innerHTML=`<option value="">${t('Unavailable','நேரம் இல்லை')}</option>`
        error.textContent=t('No slots left. Choose another date or duration.','நேரம் காலியாக இல்லை. தேதியை அல்லது கால அளவை மாற்றவும்.')
      }else{
        fields.minute.innerHTML=options(times.map(m=>[m,clock(m)]),minute)
        fields.minute.disabled=submit.disabled=false
      }
      showTimeRange()
    }catch(err){
      if(current===version)error.textContent=failure(err.status)
    }
  }
  form.onchange=e=>{
    if(submitting)return
    if(e.target===fields.minute)showTimeRange()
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
      if(shared){
        // Retrying after a lost response must not reserve a second PC.
        const fingerprint=JSON.stringify(item)
        if(lastRequest?.fingerprint!==fingerprint)lastRequest={fingerprint,id:randomKey()}
        confirmed=await request('book',{...item,requestId:lastRequest.id})
      }
      else{
        if(!A.fits(tickets(),item))throw {status:409}
        confirmed={...item,token:randomKey()}
      }
      const saved=keep([confirmed,...tickets().filter(b=>b.token!==confirmed.token)])
      if(form.isConnected&&dialog.open)showTickets(confirmed,saved)
    }catch(err){
      if(err.status===409||err.status===400)await update(t('That time is no longer available. Pick a new slot.','இந்த நேரம் கிடைக்கவில்லை. வேறு நேரத்தைத் தேர்ந்தெடுக்கவும்.'))
      else{error.textContent=failure(err.status);submit.disabled=false}
    }finally{
      submitting=false
      for(const control of form.querySelectorAll("select,input"))if(control!==fields.minute||fields.minute.value)control.disabled=false
    }
  }
  update()
}
const ref=b=>b.token.slice(0,8).toUpperCase()
function pass(b){
  const upcoming=A.start(b.date,b.minute)>Date.now()
  return `<article class="pass">
    <strong>${tr(A.zone(b.id).name)} ${b.game?' · '+gameName(b.game):''}</strong>
    <span>${html(b.name)} · #${html(ref(b))}</span>
    <span>${when(b.date)} · ${clock(b.minute)} – ${clock(b.minute+b.duration)} IST</span>
    <span>${period(b.duration)}</span>
    ${upcoming?`<div class="row">
      <button data-calendar="${html(b.token)}">${t('Save Calendar File','காலண்டரில் சேர்')}</button>
      <button class="danger" data-cancel="${html(b.token)}">${t('Cancel Booking','ரத்து செய்')}</button></div>`:''}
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
    <p class="sub">${saved?note:shared?t('MT93 saved your request. Keep this reference and call us to make changes.','MT93 உங்கள் கோரிக்கையைச் சேமித்துள்ளது. பதிவு எண்ணைக் குறித்து வைத்துக்கொள்ளுங்கள். மாற்றங்களுக்கு அழைக்கவும்.'):storageProblem()}</p>
    <div class="stack" id="tickets">
      ${list.length?list.map(pass).join(''):`<p>${t('No bookings yet.','முன்பதிவுகள் எதுவும் இல்லை.')}</p>`}
      ${shared&&recent&&A.callLink(A.phone)?`<a class="btn ghost" href="${A.callLink(A.phone)}">${icon('phone')} ${t('Call MT93','MT93-ஐ அழைக்கவும்')}</a>`:''}
      <button class="btn main" ${recent?'data-close':'data-book=""'}>${recent?t('Done','முடிந்தது'):t('Book a Slot','நேரம் தேர்வு')}</button>
    </div>${recent?ticketsButton():''}`)
}
function cancel(b){
  openDialog(t('Cancel Booking','பதிவை ரத்து செய்'),`
    <p class="sub">${tr(A.zone(b.id).name)} · ${when(b.date)} · ${clock(b.minute)} IST<br>
    ${t('Cancel this session and release the slot?','இந்தப் பதிவை ரத்து செய்ய வேண்டுமா?')}</p>
    <div class="stack">
      <button class="btn main" data-tickets>${t('Keep Booking','பதிவை வைத்திரு')}</button>
      <button class="btn ghost" id="confirm-cancel">${t('Yes, Cancel','ஆம், ரத்து செய்')}</button>
    </div><p class="error" role="alert"></p>`)
  const button=$('#confirm-cancel')
  button.onclick=async()=>{
    button.disabled=true
    try{
      if(shared)await request('cancel',{token:b.token})
      if(!keep(tickets().filter(item=>item.token!==b.token)))throw new Error()
      if(button.isConnected&&dialog.open)showTickets()
    }catch(err){
      if(button.isConnected)$('.error').textContent=err.status===409?t('The session has started.','நேரம் தொடங்கிவிட்டது.'):failure()
      button.disabled=false
    }
  }
}
function calendar(b){
  const iso=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
  const start=A.start(b.date,b.minute)
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MT93//Arena//EN','BEGIN:VEVENT',
    `UID:${ref(b)}-${start}@mt93.local`,`DTSTAMP:${iso(Date.now())}`,`DTSTART:${iso(start)}`,`DTEND:${iso(start+b.duration*60000)}`,
    `SUMMARY:${shared?'Request':'Demo'} - MT93 ${A.zone(b.id).name[0]}`,shared?'DESCRIPTION:Call MT93 to confirm.':'DESCRIPTION:Sample booking only.','END:VEVENT','END:VCALENDAR','']
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}))
  a.download='MT93-'+ref(b)+'.ics'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(!button)return
  const d=button.dataset
  if(d.filter){platform=d.filter;showGames()}
  if(d.duration){lengthChoice=Number(d.duration);showSlots()}
  if(d.zone)zoneInfo(d.zone)
  if(d.game)gameInfo(d.game)
  if('close' in d)dialog.close()
  if('tickets' in d)showTickets()
  if('book' in d)booking(d.book,Number(d.length||60),d.title||'')
  if(d.browse){
    dialog.close()
    platform=d.browse
    showGames()
    location.hash='games'
    $('#games').scrollIntoView()
  }
  if(d.cancel||d.calendar){
    const b=tickets().find(b=>b.token===(d.cancel||d.calendar))
    if(!b)return showTickets()
    if(d.cancel)cancel(b)
    else calendar(b)
  }
})
