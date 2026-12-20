'use strict'
// Draw in stage coordinates so the trails stay aligned with the controller at any size.
window.createOrbit = function (stage) {
  const canvas = stage.querySelector('canvas')
  if (!window.CanvasRenderingContext2D) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const palettes = {
    violet:['#7545ff','#bc9bff','#5c78ff'],
    ice:['#158aff','#8afaff','#55b5ff'],
    pink:['#ff327e','#ff9ddd','#ba50ff']
  }
  const tau = Math.PI * 2
  const stars = Array.from({length:142}, (_,i) => ({
    phase:Math.random(), angle:Math.random()*tau, size:.45 + Math.random()*1.65,
    speed:.025 + Math.random()*.045, long:i%6===0
  }))
  let time=0, previous=0, raf=0, visible=true, moving=false, pulse=0, scale
  let targetX=0, targetY=0, dx=0, dy=0, colors=palettes.violet

  function flare(x,y,r,color) {
    const glow=ctx.createRadialGradient(x,y,0,x,y,r)
    glow.addColorStop(0,'#ffffff')
    glow.addColorStop(.12,color+'c0')
    glow.addColorStop(.38,color+'50')
    glow.addColorStop(1,color+'00')
    ctx.fillStyle=glow
    ctx.fillRect(x-r,y-r,2*r,2*r)
  }

  // A travelling highlight with a tapered tail on each orbital plane.
  function ring(radius,height,tilt,phase,color,width) {
    ctx.save()
    ctx.rotate(tilt)
    ctx.beginPath()
    ctx.ellipse(0,0,radius,height,0,0,tau)
    ctx.lineWidth=width
    ctx.strokeStyle=color+'60'
    ctx.stroke()
    for(let k=0;k<2;k++){
      const a=phase+k*Math.PI
      const x=radius*Math.cos(a), y=height*Math.sin(a)
      const tail=ctx.createLinearGradient(radius*Math.cos(a-1.45),height*Math.sin(a-1.45),x,y)
      tail.addColorStop(0,color+'00')
      tail.addColorStop(.82,color+'b0')
      tail.addColorStop(1,'#fffaff')
      ctx.beginPath()
      ctx.ellipse(0,0,radius,height,0,a-1.45,a)
      ctx.strokeStyle=tail
      ctx.lineWidth=width*1.6
      ctx.stroke()
      ctx.globalAlpha=.09
      ctx.lineWidth=width*6
      ctx.stroke()
      ctx.globalAlpha=1
      flare(x,y,19*width,color)
    }
    ctx.restore()
  }

  // The four floating controls are projected from rotating double-edged wire frames.
  function symbol(n,x,y,r,angle,speed){
    const t=time*speed+n*3
    const yaw=.9*Math.sin(t*.7)+dx*.12, pitch=.5*Math.cos(t*.83)+dy*.16
    const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch)
    const points=n===3?[[0,-1],[.91,.7],[-.91,.7]]:
      n===4?[[-.8,-.8],[.8,-.8],[.8,.8],[-.8,.8]]:
      n===2?[[-.78,-.78],[.78,.78],null,[.78,-.78],[-.78,.78]]:
      Array.from({length:48},(_,i)=>[Math.cos(tau*i/48),Math.sin(tau*i/48)])
    ctx.save()
    ctx.translate(x+8*Math.sin(t)+dx*r*.6,y+16*Math.cos(t)+dy*r*.6)
    ctx.rotate(angle+.23*Math.sin(t))
    const edge=ctx.createLinearGradient(-r,-r,r,r)
    edge.addColorStop(0,colors[2])
    edge.addColorStop(.33,'#faf7ff')
    edge.addColorStop(.55,colors[0])
    edge.addColorStop(.84,colors[1])
    edge.addColorStop(1,'#ffffff')
    for(const z of [-.16,0,.05]){
      ctx.beginPath()
      let start=true
      for(const p of points){
        if(!p){start=true;continue}
        const u=p[0]*ca+z*sa, v=z*ca-p[0]*sa
        const f=4*r/(4+sb*p[1]+v*cb)
        const py=(p[1]*cb-v*sb)*f
        if(start)ctx.moveTo(u*f,py)
        else ctx.lineTo(u*f,py)
        start=false
      }
      if(n!==2)ctx.closePath()
      ctx.lineJoin='round'
      ctx.lineCap='round'
      ctx.strokeStyle=z<0?colors[0]+'aa':z===0?edge:'#fffaff99'
      ctx.lineWidth=r*(z<0?.26:z===0?.18:.035)
      ctx.stroke()
    }
    ctx.restore()
  }

  // A stack of offset sine curves gives the controller a moving light ribbon.
  function ribbon(){
    ctx.save()
    ctx.rotate(-.28)
    const ink=ctx.createLinearGradient(-630,0,630,0)
    ink.addColorStop(0,colors[2]+'00')
    ink.addColorStop(.18,colors[2])
    ink.addColorStop(.5,colors[0])
    ink.addColorStop(.85,colors[1])
    ink.addColorStop(1,colors[0]+'00')
    ctx.strokeStyle=ink
    for(let strand=0;strand<20;strand++){
      ctx.beginPath()
      const p=strand/20
      for(let x=-660;x<=660;x+=12){
        const y=58*Math.sin(.009*x+time*1.06+2*p)+
          40*Math.sin(.015*x-time*1.4+p*2)+(p-.5)*62+dy*32
        ctx.lineTo(x,y)
      }
      ctx.globalAlpha=.065+.16*p
      ctx.lineWidth=strand===19?2:1
      ctx.stroke()
    }
    ctx.restore()
  }

  function road(){
    ctx.save()
    const bend=Math.sin(time*.53)*45+dx*32
    const line=(x1,y1,x2,y2,w,ink)=>{
      ctx.strokeStyle=ink;ctx.lineWidth=w
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()
    }
    for(let i=-9;i<=9;i++)line(bend,70,i*162,420,1.4,colors[2]+'75')
    for(let k=0;k<27;k++){
      const depth=((k/27+time*.5)%1)**3, y=70+350*depth
      line(-670,y,670,y,1+depth*2,colors[0]+'66')
      for(const side of [-1,1]){
        const x=bend*(1-depth)+side*575*depth
        line(x,y,x+side*80*depth,y+49*depth,1+5*depth,colors[1])
      }
    }
    for(let i=0;i<53;i++){
      const x=(i*157+time*(130+75*(i%4)))%1480-740,y=-325+((i*83)%510)
      line(x-95-i%3*43,y+40,x,y,.65+i%3*.55,colors[i%3]+(i%6?'55':'ac'))
    }
    ctx.restore()
  }
  function spectrum(){
    ctx.save()
    for(let n=-33;n<=33;n++){
      const x=n*18
      const h=75+140*(.6+.4*Math.cos(x*.016+time*2.3))+80*Math.sin(x*.02+time*3.2)
      const grad=ctx.createLinearGradient(0,-h,0,h)
      grad.addColorStop(0,colors[1]+'a0')
      grad.addColorStop(.5,colors[0]+'19')
      grad.addColorStop(1,colors[2]+'a0')
      ctx.fillStyle=grad
      ctx.fillRect(x-4,-h,8,h*2)
      ctx.fillRect(x-4,-h-10,8,4)
    }
    for(let i=0;i<7;i++){
      const d=1+((i+time*.7)%7)*.11
      ctx.strokeStyle=colors[1]+'44'
      ctx.lineWidth=1.1
      ctx.strokeRect(-335*d,-178*d,670*d,356*d)
    }
    ctx.restore()
  }

  function draw(){
    if(!scale)return
    ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2)
    ctx.clearRect(-800,-700,1600,1400)
    ctx.globalCompositeOperation='lighter'
    for(const s of stars) {
      const p=(s.phase+time*s.speed)%1
      const radius=145+p*600, x=Math.cos(s.angle),y=Math.sin(s.angle)*.79
      const length=s.long?9+21*p:0
      ctx.globalAlpha=Math.sin(Math.PI*p)*(.82+pulse*.18)
      ctx.strokeStyle=s.long?colors[1]:'#dadbff'
      ctx.lineWidth=s.size
      ctx.beginPath()
      ctx.moveTo(x*radius,y*radius)
      ctx.lineTo(x*(radius+length+.4),y*(radius+length+.4))
      ctx.stroke()
    }
    ctx.globalAlpha=1
    ctx.save()
    ctx.translate(dx*12,dy*10)
    if(stage.dataset.scene==='driving'){
      road()
      ctx.restore()
      return
    }
    if(stage.dataset.scene==='pc'){
      spectrum()
      ctx.restore()
      return
    }
    ribbon()
    const tilt=-.43+.035*Math.cos(time*.46)
    ring(587,227,tilt,time*.62+2.8,colors[0],1.75)
    ring(602,236,tilt-.016,time*.41+.45,colors[1],.8)
    ring(556,270,tilt+.08,time*.46+2.1,colors[2],1)
    if(pulse){
      ctx.globalAlpha=pulse
      ring(660-pulse*280,375-pulse*170,tilt,time*2.1,colors[1],2)
      ctx.globalAlpha=1
    }
    ctx.restore()
    ctx.globalCompositeOperation='source-over'
    symbol(3,-323,-267,42,-.27,.8)
    symbol(1,436,156,30,.22,1.2)
    symbol(2,170,291,29,-.22,.9)
    symbol(4,159,-320,22,.52,.95)
  }

  function tick(now){
    raf=0
    if(previous && now-previous<1000/46){raf=requestAnimationFrame(tick);return}
    const dt=previous?Math.min(.064,(now-previous)*.001):0
    previous=now
    time+=dt
    pulse=Math.max(0,pulse-dt*1.25)
    dx+=(targetX-dx)*.09
    dy+=(targetY-dy)*.09
    draw()
    raf=requestAnimationFrame(tick)
  }
  function refresh(){
    cancelAnimationFrame(raf)
    previous=0
    if(!visible||document.hidden||document.querySelector('dialog[open]'))return
    if(moving)raf=requestAnimationFrame(tick)
    else draw()
  }
  function resize(){
    const dpr=Math.min(1.65,1050/Math.max(1,stage.clientWidth),devicePixelRatio||1)
    canvas.width=Math.round(canvas.clientWidth*dpr)
    canvas.height=Math.round(canvas.clientHeight*dpr)
    scale=stage.clientWidth*dpr/1000
    refresh()
  }
  if(window.ResizeObserver)new ResizeObserver(resize).observe(stage)
  else window.addEventListener('resize',resize)
  if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    stage.classList.toggle('out',!visible)
    refresh()
  }).observe(stage)
  document.addEventListener('visibilitychange',refresh)
  stage.addEventListener('pointermove',e=>{
    if(!moving||e.pointerType==='touch')return
    const b=stage.getBoundingClientRect()
    targetX=((e.clientX-b.left)/b.width-.5)*2
    targetY=((e.clientY-b.top)/b.height-.5)*2
    stage.style.setProperty('--x',targetX)
    stage.style.setProperty('--y',targetY)
  })
  function neutral(){
    targetX=targetY=0
    stage.style.removeProperty('--x')
    stage.style.removeProperty('--y')
  }
  stage.addEventListener('pointerleave',neutral)
  stage.addEventListener('pointerdown',()=>{if(moving)pulse=1})
  resize()
  return { refresh, update(enabled,hue){
    if(moving&&enabled&&colors!==palettes[hue])pulse=1
    moving=enabled
    colors=palettes[hue]
    if(!moving){pulse=dx=dy=0;neutral()}
    refresh()
  }}
}
