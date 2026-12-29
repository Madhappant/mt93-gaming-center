'use strict'
;(()=>{
  function swipe(node,move){
    let start,ignoreClick=false
    node.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0)return
      ignoreClick=false
      start={x:event.clientX,y:event.clientY,id:event.pointerId}
    })
    node.addEventListener('pointercancel',()=>{start=null})
    node.addEventListener('pointerup',event=>{
      if(start?.id!==event.pointerId)return
      const x=event.clientX-start.x,y=event.clientY-start.y
      start=null
      if(Math.abs(x)<38||Math.abs(x)<1.4*Math.abs(y))return
      ignoreClick=true
      move(x<0?1:-1)
    })
    node.addEventListener('click',event=>{
      if(!ignoreClick||event.detail===0)return
      event.preventDefault()
      event.stopPropagation()
      ignoreClick=false
    },true)
  }
  function arrows(node,move){
    node.addEventListener('keydown',event=>{
      if(!['ArrowRight','ArrowLeft'].includes(event.key))return
      event.preventDefault()
      move(event.key==='ArrowRight'?1:-1)
    })
  }
  const scenes=$$('[data-scene-choice]')
  function changeScene(step,focus=false){
    const i=scenes.findIndex(el=>el.dataset.sceneChoice===scene)
    const button=scenes[(i+step+scenes.length)%scenes.length]
    if(focus)button.focus({preventScroll:true})
    setScene(button.dataset.sceneChoice)
  }
  swipe(stage,changeScene)
  arrows($('.switcher'),step=>changeScene(step,true))

  const reel=$('#covers'),feature=$('#spotlight')
  const lineup=['spider','forza','gta','ragnarok','ghost','cyberpunk','wukong'].map(id=>A.games.find(g=>g[0]===id))
  let index=0
  const cards=lineup.map(([id,title],i)=>{
    const button=document.createElement('button')
    const image=document.createElement('img')
    image.src='assets/posters/'+id+'.webp'
    image.loading='lazy'
    image.decoding='async'
    image.alt=title
    image.draggable=false
    button.append(image)
    button.onclick=()=>i===index?gameInfo(id,true):display(i,true)
    reel.append(button)
    return button
  })
  function display(i,animate=false){
    const count=cards.length,mid=Math.floor(count/2)
    index=(i+count)%count
    const [id,title,zones,genre]=lineup[index]
    const follow=reel.contains(document.activeElement)
    for(const [key,el] of cards.entries()){
      const offset=(key-index+mid+count)%count-mid
      el.dataset.offset=offset
      el.tabIndex=offset===0?0:-1
      el.setAttribute('aria-pressed',offset===0)
      el.inert=Math.abs(offset)>2
    }
    if(follow)cards[index].focus({preventScroll:true})
    feature.dataset.title=id
    $('#feature-title').textContent=title
    $('#feature-meta').textContent=tr(genre)+'  ·  '+zones.map(platformName).join(' / ')
    $('#view-feature').onclick=()=>gameInfo(id,true)
    if(animate&&!still){
      $('#feature-title').parentElement.animate?.([
        {opacity:.12,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}
      ],{duration:410,easing:'cubic-bezier(.2,.8,.2,1)'})
    }
  }
  function advance(step){display(index+step,true)}
  $('#prev-feature').onclick=()=>advance(-1)
  $('#next-feature').onclick=()=>advance(1)
  swipe(reel,advance)
  arrows(feature,advance)
  feature.hidden=false
  watch('.marquee-games')

  const schedule=$('#schedule'),device=$('#equipment'),date=$('#day'),length=$('#length')
  const starts=$('#starts'),status=$('#availability'),summary=$('#selection')
  let task,selected=null,active=false,dayBase,offset=0
  const serverTime=()=>Date.now()+offset
  const dayText=d=>new Date(A.start(d,0)).toLocaleDateString(t('en-IN','ta-IN'),{
    timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short'
  })
  const clock=m=>formatTime.format(A.start(date.value,m))
  function fill(select,values,preferred){
    select.replaceChildren(...values.map(([id,title])=>new Option(title,id,false,id===preferred)))
  }
  function days(){
    const now=serverTime()
    dayBase=A.asDay(0,now)
    const all=Array.from({length:A.days},(_,i)=>A.asDay(i,now))
    const initial=all.includes(date.value)?date.value:all.find(d=>A.times('pc',d,+length.value,now).length)
    fill(date,all.map((d,i)=>[d,i===0?t('Today','இன்று'):i===1?t('Tomorrow','நாளை'):dayText(d)]),initial)
  }
  const game=$('#session-game'),thumb=$('#game-thumbnail'),week=$('#week')
  const titles=A.games.filter(g=>g[2].some(id=>A.zone(id).capacity))
    .sort((a,b)=>a[1].localeCompare(b[1],'en'))
  function setups(preferred=device.value){
    const ids=titles.find(g=>g[0]===game.value)?.[2]
    const options=[['pc-1',t('1 PC','1 கணினி')],['pc-2',t('2 PCs together','2 கணினிகள்')],['ps-1','PlayStation 5']]
    fill(device,options.filter(([value])=>!ids||ids.includes(value.split('-')[0])),preferred)
    thumb.hidden=!game.value
    if(game.value)thumb.src='assets/posters/'+game.value+'.webp'
  }
  function renderWeek(){
    const base=date.selectedIndex>=7?7:0
    const dates=[...date.options].slice(base,base+7)
    if(week.firstChild?.value!==dates[0].value||week.lang!==document.documentElement.lang){
      week.lang=document.documentElement.lang
      week.setAttribute('aria-label',t('Dates','தேதிகள்'))
      week.replaceChildren(...dates.map(option=>{
        const d=option.value,b=document.createElement('button')
        b.value=d
        b.title=dayText(d)
        const weekday=document.createElement('span'),short=document.createElement('span'),day=document.createElement('strong')
        weekday.className='full-day'
        short.className='short-day'
        short.setAttribute('aria-hidden','true')
        weekday.textContent=new Date(A.start(d,0)).toLocaleDateString(t('en-IN','ta-IN'),{weekday:'short',timeZone:'Asia/Kolkata'})
        day.textContent=d.slice(-2)
        const dow=new Date(d+'T00:00:00Z').getUTCDay()
        short.textContent=t(weekday.textContent,['ஞா','தி','செ','பு','வி','வெ','ச'][dow])
        b.append(weekday,short,day,document.createElement('small'))
        b.onclick=()=>{
          if(date.value===d)return
          date.value=d
          check(true)
        }
        return b
      }))
    }
    for(const button of week.children){
      button.setAttribute('aria-pressed',button.value===date.value)
      button.setAttribute('aria-label',button.title)
      delete button.dataset.full
      button.lastChild.textContent=''
    }
  }
  function weekTimes(data){
    if(!Array.isArray(data.days)||data.days.length!==week.childElementCount)return
    if(data.days.some((d,i)=>d.date!==week.children[i].value||!Array.isArray(d.times)))return
    data.days.forEach(({times},i)=>{
      const button=week.children[i]
      const count=t(times.length+' starts',times.length+' நேரங்கள்')
      button.dataset.full=String(!times.length)
      button.lastChild.textContent=count
      button.setAttribute('aria-label',button.title+' · '+count)
    })
    return data.days.find(d=>d.date===date.value)?.times
  }
  function filter(){
    const [id,n]=device.value.split('-')
    return {id,stations:+n,date:date.value,duration:+length.value}
  }
  const alternate=document.createElement('a')
  alternate.className='btn ghost'
  alternate.hidden=true
  starts.after(alternate)
  function link(){
    if(selected===null&&alternate.hidden)return
    const {id,...fields}=filter()
    const url=new URL(bookingURL(id,game.value))
    for(const [key,value] of Object.entries(fields))url.searchParams.set(key,value)
    if(selected===null){
      alternate.href=url.href
      alternate.textContent=t('Check times on the booking site','பதிவு தளத்தில் நேரங்களைப் பார்க்கவும்')
      return
    }
    url.searchParams.set('minute',selected)
    $('#continue-time').href=url.href
  }
  function pick(minute){
    selected=minute
    summary.hidden=minute===null
    for(const button of starts.children)button.setAttribute('aria-pressed',+button.value===minute)
    if(summary.hidden){$('#continue-time').removeAttribute('href');return}
    $('#chosen-time').textContent=dayText(date.value)+' · '+clock(minute)+' – '+clock(minute+(+length.value))+' IST'
    link()
  }
  async function check(reset=false,retried=false){
    if(dayBase!==A.asDay(0,serverTime())){days();reset=true}
    if(reset||!week.firstChild)renderWeek()
    if(reset){
      alternate.hidden=true
      pick(null)
      starts.replaceChildren()
      status.textContent=t('Checking times…','நேரங்களைச் சரிபார்க்கிறோம்…')
    }
    task?.abort()
    task=null
    if(!active||document.hidden){
      starts.removeAttribute('aria-busy')
      return
    }
    const controller=task=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),10000)
    const fields=filter()
    starts.setAttribute('aria-busy','true')
    try{
      const path=shared?'/api/calendar?':'/api/schedule?'
      const search=shared?{...fields,date:week.firstChild.value,days:week.childElementCount}:fields
      const response=await fetch(bookingPage+path+new URLSearchParams(search),{
        credentials:'omit',cache:'no-store',signal:controller.signal
      })
      const data=await response.json()
      if(task!==controller)return
      if(Number.isFinite(data.now))offset=data.now-Date.now()
      if(!retried&&dayBase!==A.asDay(0,serverTime()))return check(true,true)
      if(!response.ok)throw Error()
      const times=shared?weekTimes(data):data.date===fields.date?data.times:null
      if(!Array.isArray(times))throw Error()
      // The public catalogue can be released independently of the booking service.
      alternate.hidden=true
      schedule.hidden=false
      const lost=selected!==null&&!times.includes(selected)
      status.textContent=!times.length?t('No times left. Try a different date or duration.','நேரங்கள் இல்லை. தேதி அல்லது கால அளவை மாற்றவும்.'):
        lost?t('That time just filled up. Choose another start time.','அந்த நேரம் நிரம்பிவிட்டது. வேறு நேரத்தைத் தேர்வு செய்யவும்.'):
        t('Choose a start time (IST). Call MT93 to confirm after sending your request.','தொடக்க நேரத்தைத் தேர்வு செய்யவும் (IST). பதிவு செய்த பின் MT93-ஐ அழைத்து உறுதி செய்யவும்.')
      const focused=starts.contains(document.activeElement)?document.activeElement.value:null
      if(starts.childElementCount!==times.length||times.some((m,i)=>+starts.children[i].value!==m)){
        starts.replaceChildren(...times.map(m=>{
          const button=document.createElement('button')
          button.value=m
          button.textContent=clock(m)
          button.onclick=()=>{
            pick(m)
            const edge=summary.getBoundingClientRect().top
            if(button.getBoundingClientRect().bottom>edge&&edge>0)
              button.scrollIntoView({block:'center',behavior:still?'instant':'smooth'})
          }
          return button
        }))
        if(focused)(starts.querySelector('[value="'+focused+'"]')||starts.firstChild||date).focus({preventScroll:true})
      }
      pick(lost?null:selected)
    }catch{
      if(task!==controller)return
      renderWeek()
      pick(null)
      starts.replaceChildren()
      alternate.hidden=shared||schedule.hidden
      link()
      status.textContent=t('Live times are unavailable. Refresh or call MT93.','நேரங்களைக் காண முடியவில்லை. புதுப்பிக்கவும் அல்லது MT93-ஐ அழைக்கவும்.')
    }finally{
      clearTimeout(timeout)
      if(task===controller)starts.removeAttribute('aria-busy')
    }
  }
  function localize(){
    $('#prev-feature').setAttribute('aria-label',t('Previous game','முந்தைய கேம்'))
    $('#next-feature').setAttribute('aria-label',t('Next game','அடுத்த கேம்'))
    reel.setAttribute('aria-label',t('Featured games','சிறப்புத் தேர்வுகள்'))
    display(index)
    fill(game,[['',t('Any game','எந்த கேமும்')],...titles],game.value)
    setups()
    fill(length,A.durations.map(n=>[String(n),t(n+' minutes',n+' நிமிடங்கள்')]),length.value||'60')
    days()
    renderWeek()
    pick(selected)
    check()
  }
  document.addEventListener('arena:render',localize)
  document.addEventListener('arena:links',link)
  document.addEventListener('arena:changed',()=>check())
  localize()
  if(!shared&&!$('meta[name="mt93-live"]'))return
  schedule.hidden=!shared
  game.onchange=()=>{
    const old=device.value
    setups()
    if(old!==device.value)check(true)
    else link()
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-plan-game],[data-setup]')
    if(!button)return
    const {planGame,planZone,setup}=button.dataset
    const previous=device.value
    if(setup){
      const chosen=titles.find(g=>g[0]===game.value)
      if(!chosen?.[2].includes(setup.split('-')[0]))game.value=''
      setups(setup)
    }else{
      game.value=planGame
      setups(previous.startsWith(planZone+'-')?previous:planZone+'-1')
    }
    if(dialog.open)dialog.close()
    schedule.hidden=false
    schedule.focus({preventScroll:true})
    schedule.scrollIntoView({block:'start',behavior:still?'instant':'smooth'})
    active=true
    check(previous!==device.value||!starts.childElementCount)
  })
  for(const el of [device,date,length])el.onchange=()=>check(true)
  $('#retry-times').onclick=()=>check()
  if(window.IntersectionObserver){
    new IntersectionObserver(([entry])=>{
      active=entry.isIntersecting
      if(active)check()
    },{rootMargin:'240px'}).observe($('#slots'))
  }else{active=true;check(true)}
  document.addEventListener('visibilitychange',()=>check())
  setInterval(()=>check(),60000)
})()
