'use strict'
// Atmospheric particles are drawn independently of the still artwork.
window.createOrbit=function(stage){
  const canvas=stage.querySelector('canvas')
  if(!window.CanvasRenderingContext2D)return
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  const colors={ember:'#ff7029',violet:'#c4a0ff',ice:'#76ecff',pink:'#ff9cca'}
  const particles=Array.from({length:70},()=>({
    x:Math.random(),y:Math.random(),mass:Math.random()**2,phase:Math.random()*6.28
  }))
  let width,height,enabled=false,visible=true,frame=0,last=0,color=colors.ember
  let wind=0,target=0,elapsed=0
  function resize(){
    width=stage.clientWidth
    height=stage.clientHeight
    const scale=Math.min(devicePixelRatio||1,1.5)
    canvas.width=Math.round(width*scale)
    canvas.height=Math.round(height*scale)
    ctx.setTransform(scale,0,0,scale,0,0)
  }
  function tick(now){
    frame=requestAnimationFrame(tick)
    if(now-last<30)return
    const dt=Math.min(.055,(now-last)/1000)
    last=now
    elapsed+=dt
    wind+=(target-wind)*dt*3
    ctx.clearRect(0,0,width,height)
    const fast=stage.dataset.scene==='driving'
    const count=width<760?32:particles.length
    ctx.lineCap='round'
    for(let i=0;i<count;i++){
      const p=particles[i]
      const speed=13+p.mass*46
      const vx=speed*((fast?3:.6)+wind)
      const vy=speed*(fast?-.27:-.9)+Math.sin(elapsed+p.phase)*7
      p.x=(p.x+dt*vx/width+1)%1
      p.y=(p.y+dt*vy/height+1)%1
      const x=p.x*width,y=p.y*height
      const fade=Math.min(1,p.y*6,(1-p.y)*6,p.x*10,(1-p.x)*10)
      ctx.globalAlpha=fade*(.42+.28*Math.sin(elapsed*1.8+p.phase))*(width>760&&p.x<.43 ? .25 : 1)
      ctx.strokeStyle=i%5?color:'#ffe1bf'
      ctx.lineWidth=.65+p.mass*1.65
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+vx*(fast ? .14 : .055),y+vy*(fast ? .14 : .055))
      ctx.stroke()
    }
  }
  function refresh(){
    if(frame)cancelAnimationFrame(frame)
    frame=0
    if(!enabled||!visible||document.hidden||document.querySelector('dialog[open]')){
      ctx.clearRect(0,0,width,height)
      return
    }
    last=performance.now()
    if(width&&height)frame=requestAnimationFrame(tick)
  }
  stage.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse')target=e.clientX/innerWidth-.5
  })
  stage.addEventListener('pointerleave',()=>{target=0})
  document.addEventListener('visibilitychange',refresh)
  resize()
  if(window.ResizeObserver)new ResizeObserver(()=>{resize();refresh()}).observe(stage)
  else window.addEventListener('resize',()=>{resize();refresh()})
  if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    stage.classList.toggle('out',!visible)
    refresh()
  }).observe(stage)
  return {refresh,update(on,hue){
    enabled=on
    color=colors[hue]||colors.ember
    refresh()
  }}
}
