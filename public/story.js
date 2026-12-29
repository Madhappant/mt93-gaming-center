'use strict'
;(()=>{
  const story=$('#zones'),pin=$('.story-pin'),box=$('.gear-window'),canvas=$('#gear-model')
  const chapters=$$('#chapters button'),ids=chapters.map(item=>item.dataset.rig)
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
  const scenes={
    ps:[
      ['Take the','ஆட்டம்'],
      ['controls.','ஆரம்பம்.'],
      ['Face off in Tekken 8 or explore the Nine Realms in God of War Ragnarök.','Tekken 8-ல் மோதுங்கள். God of War Ragnarök-ல் ஒன்பது உலகங்களைச் சுற்றிப் பாருங்கள்.'],
      ['Plan a PS5 session','PS5 நேரம் தேர்வு']
    ],
    pc:[
      ['Side by','சேர்ந்து'],
      ['side.','ஆடலாம்.'],
      ['Go solo in Cyberpunk 2077 or pick two PCs and team up in Valorant.','Cyberpunk 2077-ஐத் தனியாக ஆடுங்கள். இரண்டு PC-களில் நண்பருடன் Valorant ஆடலாம்.'],
      ['Plan a PC session','PC நேரம் தேர்வு']
    ],
    driving:[
      ['Hit the','வேகம்'],
      ['apex.','கூட்டுங்கள்.'],
      ['Take the wheel in Gran Turismo 7 or Forza Horizon 5. Call to confirm a time.','Gran Turismo 7 அல்லது Forza Horizon 5-ல் கார் ஓட்டுங்கள். நேரத்தை உறுதி செய்ய அழைக்கவும்.']
    ]
  }
  let index=0,visible=false,studio,frame=0,last=0,position=0,target=0,entry=0,exit=0
  let pinned=false,drag=null,yaw=0,pitch=0,time=0,previousEffect
  const canObserve='IntersectionObserver' in window
  const active=()=>visible&&!document.hidden&&!document.querySelector('dialog[open]')
  const request=()=>{if(!frame&&!still&&active()&&studio!==null)frame=requestAnimationFrame(draw)}
  function select(next,animate=true){
    const id=ids[next],scene=scenes[id],phoneOnly=id==='driving'
    const book=$('#rig-book'),phone=$('#rig-phone'),browse=$('#rig-games')
    const swapFocus=document.activeElement===(phoneOnly?book:phone)
    index=next
    story.dataset.chapter=id
    chapters.forEach((item,i)=>item.setAttribute('aria-pressed',String(i===index)))
    $('#chapters').setAttribute('aria-label',t('Tour chapters','விளையாட்டுப் பகுதிகள்'))
    $('#number').textContent='0'+(index+1)
    $('#station-name').textContent=tr(A.zones.find(z=>z.id===id).name)
    $('#scene-head span').textContent=tr(scene[0])
    $('#scene-head em').textContent=tr(scene[1])
    $('#scene-caption').textContent=tr(scene[2])
    book.hidden=phoneOnly
    phone.hidden=!phoneOnly||!phone.hasAttribute('href')
    if(!phoneOnly){
      book.dataset.setup=id+'-1'
      book.querySelector('span').textContent=tr(scene[3])
    }
    if(swapFocus)(phoneOnly?phone:book).focus({preventScroll:true})
    browse.dataset.browse=id
    $('#next-rig').setAttribute('aria-label',phoneOnly?t('See all zones','அனைத்துப் பகுதிகளும்'):t('Next zone','அடுத்த பகுதி'))
    if(animate&&!still){
      $('.story-copy').animate?.([{opacity:.45,transform:'translateY(16px)'},{opacity:1,transform:'none'}],{duration:330,easing:'ease-out'})
    }
    if(!pinned||studio===null)effects(next)
  }
  function effects(value){
    if(value===previousEffect)return
    previousEffect=value
    pin.style.setProperty('--spin',(value*147)+'deg')
    pin.style.setProperty('--shift',(value*3.5)+'%')
    pin.style.setProperty('--position',clamp((1+value)/3,.12,1))
  }
  function fallback(){
    studio=null
    box.removeAttribute('data-ready')
    $('.drag-tip').hidden=true
    if(frame)cancelAnimationFrame(frame)
    frame=0
    position=target
    select(Math.round(position),false)
  }
  // Map the physical scroll distance to three stops, with room at each end.
  function measure(){
    if(!pinned)return
    const rect=story.getBoundingClientRect(),height=pin.offsetHeight
    const travel=rect.height-height
    if(travel<=0)return
    const offset=dock.offsetHeight-rect.top
    target=clamp(offset/travel*2.5-.25,0,2)
    entry=clamp(-offset/height,0,1)
    exit=clamp((offset-travel)/height,0,1)
    if(!visible||studio===null){
      position=target
      if(index!==Math.round(target))select(Math.round(target))
      effects(target)
    }
  }
  function draw(now){
    frame=0
    if(still||!active()||studio===null){last=0;return}
    const dt=last?Math.min(180,now-last):16
    last=now
    time+=dt*.001
    position+=(target-position)*(1-Math.exp(-dt/85))
    if(Math.abs(position-target)<.001)position=target
    if(index!==Math.round(position))select(Math.round(position))
    const id=ids[index],phase=position-index
    const u=clamp((Math.abs(phase)-.12)/.38,0,1)
    const turn=Math.sign(phase)*u*u*(3-2*u)
    const sweep=exit-entry
    effects(position+sweep*.49)
    if(!drag){
      yaw*=Math.exp(-dt/380)
      pitch*=Math.exp(-dt/380)
    }
    try{
      if(studio===undefined)studio=window.createGearStudio?.(canvas)
      if(!studio)return fallback()
      if(!box.hasAttribute('data-ready'))box.setAttribute('data-ready','')
      const [x,y,z]=window.MT93Gear.angles[id]
      const angle=[
        x+pitch+.05*Math.cos(time*.84)+.34*sweep+.16*turn,
        y+yaw+.09*Math.sin(time*.88)+1.16*turn+.92*sweep,
        z+.045*Math.cos(time*.9)+turn*(id==='driving'?.65:.26)+sweep*.43
      ]
      const scale=1-.15*Math.abs(turn)-.27*Math.abs(sweep)
      if(!studio.draw(id,angle,scale,-turn*.12-sweep*.15,.022*Math.sin(time*1.4)+sweep*.34))return fallback()
      if($('.drag-tip').hidden)$('.drag-tip').hidden=false
    }catch{return fallback()}
    request()
  }
  function layout(){
    const before=story.getBoundingClientRect()
    const bar=dock.offsetHeight,wasPinned=pinned
    pinned=canObserve&&!still&&innerHeight>=610
    story.toggleAttribute('data-pinned',pinned)
    if(pinned&&pin.offsetHeight>innerHeight-bar+5){
      pinned=false
      story.removeAttribute('data-pinned')
    }
    if(canObserve&&pinned!==wasPinned&&before.top<=bar&&before.height){
      // Keep the visitor's place below the tour or at the current chapter.
      const travel=story.offsetHeight-pin.offsetHeight
      const delta=before.bottom<=bar?story.offsetHeight-before.height:
        before.top-bar+(pinned?(index+.25)*travel/2.5:0)
      if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'})
    }
    if(!pinned){entry=exit=0;position=target=index;effects(index)}
    measure()
    if(still){
      if(frame)cancelAnimationFrame(frame)
      frame=last=yaw=pitch=0
      drag=null
      box.removeAttribute('data-ready')
      $('.drag-tip').hidden=true
    }else request()
  }
  function go(next){
    if(next>=ids.length){
      const picker=$('#zone-picker')
      picker.focus({preventScroll:true})
      picker.scrollIntoView({behavior:still?'instant':'smooth'})
      return
    }
    if(pinned){
      const top=scrollY+story.getBoundingClientRect().top-dock.offsetHeight
      window.scrollTo({top:top+(story.offsetHeight-pin.offsetHeight)*(next+.25)/2.5,behavior:'smooth'})
    }else{
      target=next
      if(still||studio===null||!visible){position=next;select(next)}
      request()
    }
  }
  chapters.forEach((item,i)=>{
    item.addEventListener('click',()=>go(i))
    item.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
      event.preventDefault()
      const next=event.key==='Home'?0:event.key==='End'?2:(i+(event.key==='ArrowLeft'?2:1))%3
      chapters[next].focus({preventScroll:true})
      go(next)
    })
  })
  // The hero may already be set to the PC or driving chapter.
  $('.tour-enter').addEventListener('click',event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
    const next=ids.indexOf(scene)
    if(!pinned){go(next);return}
    if(next===0)return
    event.preventDefault()
    if(location.hash!=='#zones')history.pushState(null,'','#zones')
    story.focus({preventScroll:true})
    go(next)
  })
  $('#next-rig').addEventListener('click',()=>go(index+1))
  box.addEventListener('pointerdown',event=>{
    if(!studio||still||!event.isPrimary||event.button!==0)return
    box.setPointerCapture(event.pointerId)
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,yaw,pitch}
  })
  box.addEventListener('pointermove',event=>{
    if(event.pointerId!==drag?.id)return
    yaw=drag.yaw+(event.clientX-drag.x)*.012
    pitch=clamp(drag.pitch+(event.clientY-drag.y)*.008,-.9,.9)
  })
  box.addEventListener('lostpointercapture',()=>{drag=null})
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback()})
  canvas.addEventListener('webglcontextrestored',()=>{studio=undefined;request()})
  document.addEventListener('visibilitychange',request)
  document.addEventListener('close',request,true)
  document.addEventListener('arena:render',()=>{select(index,false);layout()})
  document.addEventListener('arena:motion',layout)
  select(index,false)
  layout()
  if(canObserve){
    new IntersectionObserver(([v])=>{
      visible=v.isIntersecting
      if(!visible){last=0;drag=null}
      measure()
      request()
    }).observe(story)
    window.addEventListener('resize',layout)
    window.addEventListener('scroll',()=>{if(visible)measure()},{passive:true})
    document.fonts?.ready.then(layout)
  }
})()
