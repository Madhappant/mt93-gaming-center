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
  function filter(){
    const [id,n]=device.value.split('-')
    return {id,stations:+n,date:date.value,duration:+length.value}
  }
  function link(){
    if(selected===null)return
    const {id,...fields}=filter()
    const url=new URL(bookingURL(id))
    for(const [key,value] of Object.entries({...fields,minute:selected}))url.searchParams.set(key,value)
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
    if(reset){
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
      const response=await fetch(bookingPage+'/api/schedule?'+new URLSearchParams(fields),{
        credentials:'omit',cache:'no-store',signal:controller.signal
      })
      const data=await response.json()
      if(task!==controller)return
      if(Number.isFinite(data.now))offset=data.now-Date.now()
      if(!retried&&dayBase!==A.asDay(0,serverTime()))return check(true,true)
      if(!response.ok||!Array.isArray(data.times)||data.date!==fields.date)throw Error()
      // The public catalogue can be released independently of the booking service.
      // Reveal the finder only after that service has returned a usable schedule.
      schedule.hidden=false
      const {times}=data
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
      pick(null)
      starts.replaceChildren()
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
    fill(device,[['pc-1',t('1 PC','1 கணினி')],['pc-2',t('2 PCs together','2 கணினிகள்')],['ps-1','PlayStation 5']],device.value)
    fill(length,A.durations.map(n=>[String(n),t(n+' minutes',n+' நிமிடங்கள்')]),length.value||'60')
    days()
    pick(selected)
    check()
  }
  document.addEventListener('arena:render',localize)
  document.addEventListener('arena:links',link)
  document.addEventListener('arena:changed',()=>check())
  localize()
  if(!shared&&!$('meta[name="mt93-live"]'))return
  schedule.hidden=!shared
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
