const {chromium}=require('playwright')
const path=require('node:path'), assert=require('node:assert/strict')
;(async()=>{
  const width=Number(process.argv[2]),height=width===390?844:820
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width,height},hasTouch:width===390,isMobile:width===390})
    page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('CONSOLE',m.text().slice(0,240))})
    const errors=[]
    page.on('pageerror',m=>{errors.push(m.message);console.log('ERR',m.message)})
    await page.route('**/*',async r=>{
      const u=new URL(r.request().url())
      if(u.hostname!=='mt93.test'||u.pathname.startsWith('/api'))return r.fulfill({status:404,body:'{}'})
      const p=path.resolve('public',u.pathname==='/'?'index.html':u.pathname.slice(1))
      if(!p.startsWith(path.resolve('public')+'/'))return r.abort()
      return r.fulfill({path:p}).catch(()=>r.abort())
    })
    await page.goto('https://mt93.test/')
    await page.evaluate(()=>document.fonts.ready)
    const snap=async id=>{
      await page.waitForTimeout(280)
      const b=(await page.screenshot({type:'jpeg',quality:66,timeout:12000})).toString('base64')
      for(const chunk of b.match(/.{1,3600}/g))console.log('SNAP-'+id+'-'+chunk)
    }
    const state=async tag=>console.log('CHECK',tag,await page.evaluate(()=>{
      const s=document.querySelector('#zones'),p=s.firstElementChild
      return JSON.stringify({width:document.body.scrollWidth,pinned:s.hasAttribute('data-pinned'),height:p.offsetHeight,chapter:s.dataset.chapter,top:p.getBoundingClientRect().top,ready:document.querySelector('.gear-window').hasAttribute('data-ready')})
    }))
    await snap('hero')
    for(const [i,id] of [[0,'ps'],[1,'pc'],[2,'driving'],[1,'back']]){
      await page.evaluate(i=>{
        const s=document.querySelector('#zones')
        if(!s.hasAttribute('data-pinned'))s.querySelectorAll('[data-rig]')[i].click()
        scrollTo({top:scrollY+s.getBoundingClientRect().top-document.querySelector('.dock').offsetHeight+(s.offsetHeight-s.firstElementChild.offsetHeight)*(i+.25)/2.5,behavior:'instant'})
      },i)
      await page.waitForTimeout(880)
      await state(id)
      if(id!=='back')await snap(id)
    }
    await page.locator('#language').click()
    await page.waitForTimeout(470)
    await state('ta')
    await snap('ta')
    await page.locator('#motion').click()
    await page.locator('[data-rig="driving"]').click()
    await state('paused')
    assert.equal(await page.locator('#rig-phone').getAttribute('href'),'tel:+918072360246')
    assert.ok(await page.locator('[data-poster=driving]').isVisible())
    assert.ok(!(await page.locator('#gear-model').isVisible()))
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})