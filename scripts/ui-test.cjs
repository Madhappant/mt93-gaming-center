const path=require('node:path'),assert=require('node:assert/strict'),fs=require('node:fs'),{pathToFileURL}=require('node:url')
const {JSDOM,VirtualConsole}=require('jsdom')
const pagePath=process.argv.includes('--pages')?process.argv[process.argv.indexOf('--pages')+1]:null
if(process.argv.includes('--pages')&&!pagePath)throw Error('Supply the path to the gh-pages checkout')
const file=name=>fs.readFileSync(name,'utf8')
;(async()=>{
  const {localDB}=await import(pathToFileURL(path.resolve('scripts/local-db.mjs')))
  const {default:app}=await import(pathToFileURL(path.resolve('dist/server/index.js')))
  const DB=localDB()
  const host='https://mt93-gaming-center-salem.snugforum1.chatgpt.site'
  const hit=(url,options={})=>app.fetch(new Request(new URL(url,host),{...options,signal:undefined,headers:{...options.headers,origin:host}}),{DB},{waitUntil(){}})
  const next=()=>new Promise(r=>setImmediate(r))
  const markup=await (await hit('/')).text()
  const errors=[]
  async function create(url=host,github=false,legacy=false){
    const vc=new VirtualConsole()
    vc.on('jsdomError',e=>{errors.push(e.message);console.log('dom error',e.message.slice(0,180))})
    const body=github?file(path.join(pagePath,'index.html')):markup
    const dom=new JSDOM(body,{pretendToBeVisual:true,url,runScripts:'outside-only',virtualConsole:vc})
    const {window:w}=dom,d=w.document,$=sel=>d.querySelector(sel)
    // Wait for actual Worker responses, including any follow-up schedule refreshes.
    // A single turn of the event loop can finish before asynchronous DB work.
    const pending=new Set()
    w.fetch=(url,options)=>{
      const response=legacy&&String(url).includes('/api/schedule')?Promise.resolve(new Response('{}',{status:404})):hit(url,options)
      pending.add(response)
      response.then(()=>pending.delete(response),()=>pending.delete(response))
      return response
    }
    async function settle(){
      do{
        await Promise.allSettled([...pending])
        await next()
      }while(pending.size)
    }
    w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
    w.HTMLDialogElement.prototype.close=function(){this.open=false}
    w.matchMedia=()=>({matches:true,addEventListener(){}})
    w.HTMLElement.prototype.scrollIntoView=()=>{}
    w.AbortSignal=AbortSignal
    for(const el of d.querySelectorAll('script[src]')){
      const fileName=el.getAttribute('src').split('?')[0]
      const source=github?file(path.join(pagePath,fileName)):await (await hit('/'+fileName)).text()
      new (require('node:vm').Script)(source,{filename:fileName}).runInContext(dom.getInternalVMContext())
    }
    const change=async(selector,v)=>{
      $(selector).value=String(v)
      $(selector).dispatchEvent(new w.Event('change',{bubbles:true}))
      await settle()
    }
    const click=async selector=>{
      assert.ok($(selector),selector)
      $(selector).click()
      await settle()
    }
    await settle()
    return {w,d,$,change,click,settle}
  }
  const {w,d,$,change,click,settle}=await create()
  const tomorrow=w.arena.asDay(1)
  // This environment has reduced motion enabled and no WebGL.
  assert.equal($('#zones').dataset.chapter,'ps')
  assert.ok(!$('#zones').hasAttribute('data-pinned'))
  await click('#rig-book')
  assert.equal($('#equipment').value,'ps-1')
  await click('[data-rig=pc]')
  assert.equal($('#zones').dataset.chapter,'pc')
  assert.ok($('#rig-phone').hidden)
  await click('#rig-book')
  assert.equal($('#equipment').value,'pc-1')
  await change('#equipment','pc-2')
  assert.equal($('#equipment').value,'pc-2')
  await click('#next-rig')
  assert.equal($('#zones').dataset.chapter,'driving')
  assert.ok($('#rig-book').hidden)
  assert.equal($('#rig-phone').href,'tel:+918072360246')
  assert.equal($('#rig-phone').hidden,false)
  await click('#language')
  assert.equal($('#station-name').textContent,w.arena.zone('driving').name[1])
  await click('#language')
  await click('#rig-games')
  assert.equal($('#filters [aria-pressed=true]').dataset.filter,'driving')
  await click('[data-filter=all]')
  await click('[data-rig=ps]')
  assert.ok($('#rig-phone').hidden)
  await change('#equipment','pc-1')
  w.document.dispatchEvent(new w.Event('visibilitychange'))
  await settle()
  const violations=[]
  for(const [q,id] of [['GTA 5','gta'],['gta v','gta'],['spiderman 2','spider'],['Ragnarok','ragnarok'],['பந்தயம்','forza']]){
    $('#search').value=q
    $('#search').dispatchEvent(new w.Event('input',{bubbles:true}))
    if(!$('[data-game="'+id+'"]'))violations.push('Missing search result for '+q)
  }
  $('#search').value=''
  $('#search').dispatchEvent(new w.Event('input',{bubbles:true}))
  assert.equal(d.querySelectorAll('#game-grid .game').length,16)
  await click('[data-fav=gta]')
  await click('#saved')
  assert.equal(d.querySelectorAll('#game-grid .game').length,1)
  await click('[data-fav=gta]')
  await click('#reset-games')
  await click('[data-filter=driving]')
  await click('[data-game=forza]')
  assert.equal($('#dialog a').href,'tel:+918072360246')
  assert.equal($('#dialog a[href*="zone="]'),null)
  assert.equal($('[data-plan-game]'),null)
  $('#dialog').close()
  await click('[data-filter=all]')
  // Preserve the advertised time through a lighting change.
  const opening=await (await hit('/api/openings')).json()
  for(const id of ['pc','ps']){
    const slot=opening.next[id]
    if(!slot)continue
    const element=$('[data-session="'+id+'"]')
    for(const operation of ['initial','theme']){
      if(operation==='theme')await click('[data-hue=ice]')
      const query=new URL(element.href).searchParams
      if(query.get('date')!==slot.date||Number(query.get('minute'))!==slot.minute)
        violations.push('Lost advertised time on '+id+' '+operation)
    }
  }
  await click('[data-hue=violet]')
  const stale=await create(host+'/?zone=pc&date='+tomorrow+'&minute=630&stations=2#slots')
  const form=stale.$('#reserve')
  const edit=(key,value)=>{
    form.elements[key].value=value
    form.elements[key].dispatchEvent(new stale.w.Event('change',{bubbles:true}))
  }
  edit('duration','30')
  edit('stations','1')
  await stale.settle()
  if(form.elements.minute.value!=='630')violations.push('Rapid field changes silently replaced the selected time')
  stale.w.close()
  assert.deepEqual(violations,[])
  assert.equal($('#spotlight').hidden,false)
  assert.equal(d.querySelectorAll('#covers button').length,7)
  assert.equal(d.querySelectorAll('#day option').length,14)
  await click('[data-scene-choice=driving]')
  assert.equal($('.lead-actions a').href,'tel:+918072360246')
  await click('[data-scene-choice=pc]')
  assert.match($('.lead-actions a').href,/zone=pc/)
  await click('#language')
  assert.equal(d.documentElement.lang,'ta')
  assert.ok($('#equipment').textContent.includes('கணினி'))
  await click('#language')
  await click('[data-filter=driving]')
  await click('#next-feature')
  assert.match($('#feature-title').textContent,/Forza/)
  await click('#view-feature')
  await click('#dialog a[href*="zone=pc"]')
  assert.match($('#reserve').previousElementSibling.textContent,/Forza/)
  $('#dialog').close()
  await click('[data-filter=all]')
  await click('[data-game=rdr2]')
  await click('[data-plan-game=rdr2]')
  assert.equal($('#session-game').value,'rdr2')
  assert.equal($('#equipment option[value=ps-1]'),null)
  assert.equal($('#game-thumbnail').hidden,false)
  assert.equal(d.querySelectorAll('#week button').length,7)
  assert.match($('#week small').textContent,/starts/)
  await change('#day',w.arena.asDay(13))
  assert.equal($('#week [aria-pressed=true]').value,w.arena.asDay(13))
  await change('#day',w.arena.asDay(2))
  await click('#week [value="'+tomorrow+'"]')
  assert.equal($('#day').value,tomorrow)
  await change('#equipment','pc-2')
  await change('#length',120)
  await change('#day',tomorrow)
  assert.equal(d.querySelectorAll('#starts button').length,23)
  await click('#starts [value="660"]')
  assert.match($('#continue-time').href,/stations=2/)
  await click('#language')
  assert.equal($('#week').lang,'ta')
  assert.equal($('#session-game').value,'rdr2')
  await click('#language')
  const link=$('#continue-time').href
  assert.equal(new URL(link).searchParams.get('game'),'rdr2')
  await click('#continue-time')
  const field=name=>$('#reserve').elements[name]
  for(const [key,val] of Object.entries({duration:120,minute:660,stations:2,date:tomorrow}))assert.equal(field(key).value,String(val))
  field('player').value='  '
  await click('#reserve-btn')
  assert.match($('#player-error').textContent,/gamer tag/)
  field('player').value='Offline trial'
  field('mobile').value='11111'
  await click('#reserve-btn')
  assert.match($('#phone-error').textContent,/10-digit/)
  assert.equal(DB.db.prepare('SELECT COUNT(*) AS n FROM bookings').get().n,0)
  field('mobile').value=''
  await click('#reserve-btn')
  assert.ok($('.pass'),$('#dialog').textContent.slice(-360))
  assert.match($('.pass').textContent,/2 PCs/)
  assert.ok(!$('#starts [value="660"]'))
  const late=await create(link)
  assert.equal(late.$('#reserve').elements.minute.value,'')
  assert.equal(late.$('#reserve-btn').disabled,true)
  late.w.close()
  // Capture the calendar in memory. Never download a file or submit a live form.
  async function calendarText(){
    const original=w.HTMLAnchorElement.prototype.click
    let blob
    w.URL.createObjectURL=value=>{blob=value;return 'blob:offline'}
    w.URL.revokeObjectURL=()=>{}
    w.HTMLAnchorElement.prototype.click=()=>{}
    try{await click('[data-calendar]')}finally{w.HTMLAnchorElement.prototype.click=original}
    return new Promise((resolve,reject)=>{
      const reader=new w.FileReader()
      reader.onload=()=>resolve(reader.result)
      reader.onerror=()=>reject(reader.error)
      reader.readAsText(blob)
    })
  }
  const calendarBefore=await calendarText()
  assert.match(calendarBefore,/SEQUENCE:0/)
  await click('[data-move]')
  assert.equal(field('stations').disabled,true)
  assert.equal(field('minute').value,'660')
  await change('[name=minute]',690)
  await click('#reserve-btn')
  assert.ok($('.pass'),$('#dialog').textContent.slice(-360))
  assert.match($('.pass').textContent,/11:30 AM/)
  await click('[data-history]')
  assert.equal(d.querySelectorAll('.history li').length,2)
  assert.match($('.history li').textContent,/Rescheduled/)
  const calendarAfter=await calendarText()
  assert.equal(calendarAfter.match(/UID:.*/)[0],calendarBefore.match(/UID:.*/)[0])
  assert.match(calendarAfter,/SEQUENCE:1/)
  assert.doesNotMatch(calendarAfter,/Offline trial/)
  await click('[data-cancel]')
  await click('#confirm-cancel')
  assert.ok($('#starts [value="660"]'))
  const blocked=await create(host+'/?zone=ps&date='+tomorrow+'&minute=720#slots')
  Object.defineProperty(blocked.w,'localStorage',{get(){throw Error('Storage disabled')}})
  blocked.$('#reserve').elements.player.value='Offline test'
  await blocked.click('#reserve-btn')
  assert.ok(blocked.$('.pass'))
  await blocked.click('[data-cancel]')
  assert.ok(blocked.$('#confirm-cancel'),'A saved ticket must remain usable in this tab without storage')
  await blocked.click('#confirm-cancel')
  assert.equal(blocked.$('.pass'),null)
  assert.equal(DB.db.prepare('SELECT COUNT(*) AS n FROM bookings WHERE cancelled_at IS NULL').get().n,0)
  blocked.w.close()
  assert.equal(errors.length,0)
  console.log('DOM tests passed. Tamil, scenes, filtered carousel, poster details, date, two PCs, 120 minutes, rejected stale link, moved and cancelled in isolated SQLite.')
  w.close()
  if(process.argv.includes('--pages')){
    const old=await create('https://madhappant.github.io/mt93-gaming-center/',true,true)
    assert.ok(old.$('#schedule').hidden)
    await old.click('.topbook')
    assert.ok(old.$('#dialog').open)
    assert.ok(!old.$('#dialog').textContent.includes('both PCs'))
    assert.equal(old.$('.compare').hash,'#slots')
    assert.equal(old.$('#dialog a[href^="tel:"]').href,'tel:+918072360246')
    old.$('#dialog').close()
    await old.click('[data-game=rdr2]')
    await old.click('[data-plan-game=rdr2]')
    await old.change('#equipment','pc-2')
    const backup=new URL(old.$('#starts + a').href)
    assert.equal(backup.origin,host)
    assert.equal(backup.searchParams.get('stations'),'2')
    assert.equal(backup.searchParams.get('game'),'rdr2')
    assert.equal(backup.searchParams.has('minute'),false)
    assert.equal(old.$('#starts button'),null)
    old.w.close()
    console.log('Legacy service fallback passed.')
    const pages=await create('https://madhappant.github.io/mt93-gaming-center/',true)
    assert.equal(pages.$('#schedule').hidden,false)
    await pages.click('#rig-book')
    assert.equal(pages.$('#equipment').value,'ps-1')
    await pages.click('[data-rig=pc]')
    await pages.click('#rig-book')
    assert.equal(pages.$('#equipment').value,'pc-1')
    await pages.click('[data-game=gta]')
    await pages.click('[data-plan-game=gta]')
    await pages.change('#day',tomorrow)
    await pages.change('#equipment','pc-2')
    await pages.click('#starts [value="720"]')
    const target=pages.$('#continue-time').href
    assert.equal(new URL(target).origin,host)
    assert.equal(new URL(target).searchParams.get('game'),'gta')
    const end=await create(target)
    assert.equal(end.$('#reserve').elements.minute.value,'720')
    assert.equal(end.$('#reserve').elements.stations.value,'2')
    assert.equal(errors.length,0)
    pages.w.close();end.w.close()
    console.log('Pages to Worker booking handoff passed.')
  }
  DB.close()
})().catch(err=>{console.error(err.stack.slice(0,980));process.exit(1)})
