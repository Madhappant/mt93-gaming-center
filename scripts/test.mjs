import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {localDB} from './local-db.mjs'
import app from '../dist/server/index.js'
const A=globalThis.arena
const base='https://mt93.test'
const sample=(changes={})=>({id:'pc',date:A.asDay(1),minute:600,duration:60,name:'வீரர்',game:'valorant',
  phone:'+91 98765 43210',requestId:crypto.randomUUID().replaceAll('-',''),...changes})
function setup(t,config={},file){
  const env={DB:localDB(file),...config}
  t.after(()=>env.DB.close())
  const tasks=[]
  async function hit(path,init){
    const res=await app.fetch(new Request(base+path,init),env,{waitUntil:promise=>tasks.push(promise)})
    await Promise.all(tasks)
    return res
  }
  const post=(item,path='book',headers={})=>hit('/api/'+path,{method:'POST',body:JSON.stringify(item),
    headers:{origin:base,'cf-connecting-ip':'192.0.2.12','content-type':'application/json',...headers}})
  const slots=async id=>(await (await hit('/api/availability?id='+id+'&date='+A.asDay(1))).json()).reserved
  return {env,hit,post,slots,rows:()=>env.DB.db.prepare('SELECT * FROM bookings').all()}
}

test('English and Tamil contact links, no unconfirmed address or amounts, no private files',async t=>{
  const {hit}=setup(t)
  const page=await (await hit('/')).text()
  assert.match(page,/name="arena-api"/)
  assert.match(page,/தமிழ்/)
  assert.equal(A.callLink(A.phone),'tel:+918072360246')
  assert.equal(A.email,'dhanushmass371@gmail.com')
  for(const path of ['/', '/arena.js','/site.js','/style.css','/bookings.js','/experience.js','/experience.css','/apex.css','/motion.js','/story.js','/gear.js','/studio.js','/story.css']){
    const res=await hit(path)
    assert.equal(res.status,200)
    assert.doesNotMatch(await res.text(),/₹|\bINR\b|pricing|\bprices?\b|hourly|\brates?\b|விலை|கட்டண|Five Roads|Open every day/i)
  }
  for(const file of ['/bookings.sqlite','/.env','/worker/service.js','/api/bookings','/drizzle/0000_bookings.sql']){
    assert.equal((await hit(file)).status,404)
  }
  assert.deepEqual(await (await hit('/healthz')).json(),{ok:true})
})
test('Every room, game cover and controller is served and the video can seek',async t=>{
  const {hit}=setup(t)
  const images=['mt93.jpeg','controller.webp','mt93-type.svg','pc-room.jpeg','ps-room.jpeg','console-room.jpeg',...A.games.map(g=>'posters/'+g[0]+'.webp'),...A.zones.flatMap(z=>[z.id+'.webp','gear-'+z.id+'.webp'])]
  for(const file of images)assert.deepEqual(Buffer.from(await (await hit('/assets/'+file)).arrayBuffer()),readFileSync('public/assets/'+file))
  for(const asset of ['tamil.woff2','tamil-OFL.txt']){
    assert.deepEqual(Buffer.from(await (await hit('/assets/'+asset)).arrayBuffer()),readFileSync('public/assets/'+asset))
  }
  const video=await hit('/assets/tour.mp4',{headers:{Range:'bytes=0-15'}})
  assert.equal(video.status,206)
  assert.equal((await video.arrayBuffer()).byteLength,16)
})
test('IST, calendar edge cases, validation, and same-origin writes',async t=>{
  const {post}=setup(t)
  assert.equal(A.asDay(0,Date.parse('2026-02-28T19:30:00Z')),'2026-03-01')
  assert.equal(A.validDate('2026-02-30',Date.parse('2026-02-27T10:00:00Z')),false)
  assert.equal((await post(sample(),'book',{origin:'https://other.test'})).status,403)
  assert.equal((await post(sample(),'book',{'content-type':'text/plain'})).status,415)
  for(const fields of [{name:'\r\nbad'}, {game:'gt'}, {duration:40},{date:A.asDay(-1)},{requestId:'invalid'},{phone:'123'},{minute:621}]){
    assert.equal((await post(sample(fields))).status,400)
  }
  assert.equal((await post(sample({name:'a'.repeat(5000)}))).status,413)
})
test('Concurrent bookings, retry, privacy, overlap, and cancellation',async t=>{
  const {post,rows,slots}=setup(t)
  const data=sample()
  const result=await Promise.all([post(data),post(sample()),post(sample())])
  assert.deepEqual(result.map(r=>r.status).sort(),[201,201,409])
  const original=await result[0].json()
  assert.equal(original.phone,undefined)
  const retry=await post(data)
  assert.equal(retry.status,200)
  assert.equal((await retry.json()).token,original.token)
  assert.equal(rows().length,2)
  assert.equal(rows()[0].phone,'9876543210')
  assert.equal((await post({...data,phone:''})).status,409)
  assert.equal((await post(sample({minute:630}))).status,409)
  assert.equal((await post(sample({minute:660}))).status,201)
  for(const item of await slots('pc'))assert.deepEqual(Object.keys(item).sort(),['date','duration','id','minute'])
  assert.equal((await post({token:original.token},'cancel')).status,200)
  assert.equal((await post({token:original.token},'cancel')).status,200)
  assert.equal((await post(data)).status,409)
  assert.equal((await post(sample({minute:630}))).status,201)
  assert.equal(rows().filter(r=>r.cancelled_at).length,1)
})
test('Capacity is checked on each half hour for PS5 and PC',async t=>{
  const {post}=setup(t)
  for(const id of ['ps']){
    assert.equal((await post(sample({id,game:'',minute:690,duration:30}))).status,201)
    assert.equal((await post(sample({id,game:'',minute:600,duration:120}))).status,409)
  }
  for(const minute of [600,630])assert.equal((await post(sample({minute,duration:30}))).status,201)
  assert.equal((await post(sample({minute:600,duration:60}))).status,201)
})
test('Throttling for repeated attempts',async t=>{
  const {post}=setup(t)
  for(let i=0;i<12;i++)assert.equal((await post({})).status,400)
  assert.equal((await post({})).status,429)
})
test('Durable queue, automatic retry, owner-only delivery, no mail secrets or tokens in notices',async t=>{
  const tmp=mkdtempSync(join(tmpdir(),'mt93-preview-'))
  const file=join(tmp,'test.sqlite')
  const {env,post,rows,hit}=setup(t,{},file)
  // Close SQLite via setup's cleanup hook before removing the directory on Windows.
  t.after(()=>rmSync(tmp,{recursive:true,force:true,maxRetries:3}))
  const sent=[]
  const orig=globalThis.fetch
  t.after(()=>{globalThis.fetch=orig})
  globalThis.fetch=async(url,options)=>{
    assert.equal(url,'https://api.resend.com/emails')
    sent.push({mail:JSON.parse(options.body),key:options.headers['Idempotency-Key']})
    return sent.length===1?new Response('',{status:503}):Response.json({id:'mock'})
  }
  const data=sample({stations:2,to:'untrusted@example.test'})
  const receipt=await (await post(data)).json()
  assert.equal(sent.length,0)
  assert.equal(rows()[0].book_sent,null)
  env.DB.close()
  env.DB=localDB(file)
  assert.equal(rows().length,1)
  env.RESEND_API_KEY='mock-secret'
  env.MT93_FROM_EMAIL='mail@example.test'
  await hit('/')
  assert.ok(rows()[0].next_attempt>Date.now())
  assert.equal(sent.length,1)
  env.DB.db.exec('UPDATE bookings SET next_attempt=0')
  await hit('/')
  assert.equal(sent.length,2)
  await post({token:receipt.token},'cancel')
  assert.equal(sent.length,3)
  assert.deepEqual(sent[1],sent[0])
  assert.match(sent[2].mail.subject,/cancelled/)
  assert.ok(rows()[0].cancel_sent)
  assert.match(sent[0].mail.text,/வீரர்/)
  assert.match(sent[0].mail.text,/9876543210/)
  assert.match(sent[0].mail.text,/Stations: 2/)
  assert.match(sent[0].mail.text,/10:00 AM – 11:00 AM IST/)
  assert.deepEqual(sent[0].mail.to,[A.email])
  assert.ok(!JSON.stringify(sent).includes(receipt.token))
  assert.doesNotMatch(JSON.stringify(sent),/mock-secret|untrusted/)
  await hit('/')
  assert.equal(sent.length,3)
})

test('Driving stays phone-only. Invalid dates, unavailable zones and mismatched game requests are rejected',async t=>{
  const {post,hit,rows}=setup(t)
  for(const id of ['driving','vr','x']){
    assert.equal((await hit('/api/availability?id='+id+'&date='+A.asDay(1))).status,400)
    assert.equal((await post(sample({id,game:''}))).status,400)
  }
  assert.equal((await post(sample({game:'acc'}))).status,400)
  assert.equal(rows().length,0)
  assert.equal((await post(sample({id:'ps',game:'ghost'}))).status,201)
  const response=await hit('/api/openings',{headers:{origin:'https://madhappant.github.io'}})
  assert.equal(response.headers.get('access-control-allow-origin'),'https://madhappant.github.io')
  const slots=await response.json()
  assert.deepEqual(Object.keys(slots.next).sort(),['pc','ps'])
  assert.deepEqual(Object.keys(slots.next.pc).sort(),['date','minute'])
  assert.equal((await hit('/api/openings',{headers:{origin:'https://other.test'}})).headers.get('access-control-allow-origin'),null)
})
test('Private retrieval and atomic rescheduling retain the reference, and reject lost races',async t=>{
  const {post,rows}=setup(t)
  const data=sample({game:'gt',id:'ps'}), b=await (await post(data)).json()
  const change={date:data.date,minute:630,duration:60,token:b.token,revision:0}
  assert.equal((await post({...change,token:'bad'},'move')).status,400)
  assert.equal((await post(change,'move',{origin:'https://other.test'})).status,403)
  const moved=await (await post(change,'move')).json()
  assert.equal(moved.token,b.token)
  assert.equal(moved.revision,1)
  assert.deepEqual(await (await post(change,'move')).json(),moved)
  assert.equal((await post({...change,minute:840},'move')).status,409)
  assert.equal((await post(sample({minute:720,id:'ps',game:'fc'}))).status,201)
  assert.equal((await post({...change,minute:690,revision:1},'move')).status,409)
  assert.equal(rows().find(r=>r.cancel_key===b.token).minute,630)
  const live=async()=>await (await post({tokens:[crypto.randomUUID(),b.token]},'tickets')).json()
  assert.deepEqual(await live(),[moved])
  assert.equal((await post({token:b.token,revision:0},'cancel')).status,409)
  assert.equal((await post(moved,'cancel')).status,200)
  assert.deepEqual(await live(),[])
  assert.equal((await post(change,'move')).status,409)
})
test('Only one customer can move into the last console slot',async t=>{
  const {post,rows}=setup(t)
  const tickets=await Promise.all([600,720].map(async minute=>await (await post(sample({minute,id:'ps',game:'fc'}))).json()))
  const responses=await Promise.all(tickets.map(x=>post({...x,minute:840},'move')))
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,409])
  assert.equal(rows().length,2)
  assert.equal(rows().filter(r=>r.minute===840).length,1)
})

test('A successful time change queues an updated owner notice once, with no private link',async t=>{
  const {post}=setup(t,{RESEND_API_KEY:'mock',MT93_FROM_EMAIL:'mail@example.test'})
  const sent=[]
  const original=globalThis.fetch
  t.after(()=>{globalThis.fetch=original})
  globalThis.fetch=async(url,options)=>{
    sent.push({mail:JSON.parse(options.body),key:options.headers['Idempotency-Key']})
    return Response.json({id:'mock'})
  }
  const receipt=await (await post(sample())).json()
  const change={...receipt,minute:960}
  await post(change,'move')
  await post(change,'move')
  assert.equal(sent.length,2)
  assert.notEqual(sent[0].key,sent[1].key)
  assert.match(sent[1].mail.subject,/Booking time changed/)
  assert.match(sent[1].mail.text,/4:00 PM/)
  assert.deepEqual(sent[1].mail.to,[A.email])
  assert.ok(!JSON.stringify(sent).includes(receipt.token))
})

test('One two-PC request competes with a single player without overbooking',async t=>{
  const {post,rows}=setup(t)
  const requests=[2,1].map(stations=>sample({stations}))
  const race=await Promise.all(requests.map(data=>post(data)))
  assert.deepEqual(race.map(r=>r.status).sort(),[201,409])
  const winner=race.findIndex(r=>r.status===201)
  const ticket=await race[winner].json()
  assert.equal(ticket.stations,requests[winner].stations)
  assert.deepEqual(await (await post(requests[winner])).json(),ticket)
  assert.equal((await post({...requests[winner],stations:3-ticket.stations})).status,409)
  assert.equal(rows().length,1)
})
test('Two-PC moves preserve both stations, release both on cancellation and protect the old time',async t=>{
  const {post,slots,rows}=setup(t)
  const pair=await (await post(sample({stations:2}))).json()
  assert.equal((await slots('pc')).length,2)
  assert.equal((await post(sample({minute:630}))).status,409)
  assert.equal((await post(sample({minute:720}))).status,201)
  assert.equal((await post({...pair,minute:660,duration:120},'move')).status,409)
  assert.equal(rows()[0].minute,600)
  assert.equal((await post({...pair,minute:630,stations:1},'move')).status,400)
  const moved=await (await post({...pair,minute:630},'move')).json()
  assert.equal(moved.stations,2)
  assert.equal(moved.token,pair.token)
  assert.equal(moved.revision,1)
  assert.equal((await post(sample({minute:660}))).status,409)
  assert.equal((await post(moved,'cancel')).status,200)
  assert.equal((await post(sample({minute:630,stations:2}))).status,201)
})
test('Public schedule shows only start times, with per-half-hour capacity across the full duration',async t=>{
  const {post,hit}=setup(t)
  const date=A.asDay(1), origin='https://madhappant.github.io'
  const query=(stations,host=origin)=>hit('/api/schedule?date='+date+'&id=pc&duration=60&stations='+stations,{headers:{origin:host}})
  await post(sample({minute:630,duration:30}))
  const result=await query(2)
  assert.equal(result.headers.get('access-control-allow-origin'),origin)
  const data=await result.json()
  assert.deepEqual(Object.keys(data).sort(),['date','now','times'])
  assert.equal(data.date,date)
  assert.deepEqual(data.times,A.times('pc',date,60).slice(2))
  assert.deepEqual((await (await query(1)).json()).times,A.times('pc',date,60))
  assert.equal((await query(1,'https://other.test')).headers.get('access-control-allow-origin'),null)
  await post(sample({minute:660,duration:60,stations:2}))
  assert.equal((await (await query(1)).json()).times[1],720)
})
test('Invalid station counts, dates and phone-only zones cannot enter the schedule',async t=>{
  const {hit,post,rows}=setup(t)
  const date=A.asDay(1)
  for(const stations of [null,0,-1,1.5,'2',3,true]){
    assert.equal((await post(sample({stations}))).status,400)
  }
  assert.equal((await post(sample({id:'ps',game:'',stations:2}))).status,400)
  for(const q of ['id=ps&stations=2','id=pc&stations=0','id=driving','id=x','id=pc&stations=1.5']){
    assert.equal((await hit('/api/schedule?duration=60&date='+date+'&'+q)).status,400)
  }
  assert.equal((await hit('/api/schedule?duration=90&id=pc&date='+date)).status,400)
  assert.equal((await hit('/api/schedule?duration=60&id=pc&date='+A.asDay(14))).status,400)
  assert.equal(rows().length,0)
})

test('Older databases keep their private ticket, revision and single PC through the station migration',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'mt93-legacy-'))
  const file=join(folder,'bookings.sqlite')
  const legacy=new DatabaseSync(file)
  const token=crypto.randomUUID(),data=sample()
  try{
    legacy.exec(readFileSync('drizzle/0000_bookings.sql','utf8'))
    legacy.exec(readFileSync('drizzle/0001_revision.sql','utf8'))
    legacy.prepare(`INSERT INTO bookings(ref,player,zone,date,minute,duration,created_at,request_id,cancel_key,next_attempt,revision)
      VALUES ('LEGACY',?,'pc',?,600,60,0,?,?,0,3)`).run(data.name,data.date,data.requestId,token)
  }finally{legacy.close()}
  const {post,rows,env}=setup(t,{},file)
  const snapshot=env.DB.db.prepare('SELECT * FROM booking_events').get()
  assert.equal(snapshot.kind,'snapshot')
  assert.equal(snapshot.revision,3)
  assert.equal(snapshot.booking_ref,'LEGACY')
  t.after(()=>rmSync(folder,{recursive:true,force:true,maxRetries:3}))
  const [old]=await (await post({tokens:[token]},'tickets')).json()
  assert.equal(old.stations,1)
  assert.equal(old.token,token)
  assert.equal(old.revision,3)
  assert.equal((await post(sample({stations:2}))).status,409)
  assert.equal((await post(sample())).status,201)
  assert.equal(rows().length,2)
})


test('A moved ticket cannot be cancelled with a missing or outdated revision',async t=>{
  const {post,rows}=setup(t)
  const ticket=await (await post(sample())).json()
  const updated=await (await post({...ticket,minute:660},'move')).json()
  assert.equal((await post({token:ticket.token},'cancel')).status,409)
  assert.equal((await post(ticket,'cancel')).status,409)
  assert.equal(rows()[0].cancelled_at,null)
  assert.equal((await post(updated,'cancel')).status,200)
})
test('Enabling mail after cancellation does not announce a cancelled slot as a new booking',async t=>{
  const {env,post,hit}=setup(t)
  const ticket=await (await post(sample())).json()
  await post(ticket,'cancel')
  const orig=globalThis.fetch,sent=[]
  t.after(()=>{globalThis.fetch=orig})
  globalThis.fetch=async(_,opt)=>{
    sent.push(JSON.parse(opt.body).subject)
    return Response.json({id:'mock'})
  }
  env.RESEND_API_KEY='mock'
  env.MT93_FROM_EMAIL='mail@example.test'
  await hit('/')
  await hit('/')
  assert.equal(sent.length,1)
  assert.match(sent[0],/cancelled/)
})
test('The database preserves ticket integrity and uses an index for time conflicts',async t=>{
  const {env,post}=setup(t)
  await post(sample({stations:2}))
  const db=env.DB.db
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
  const plan=db.prepare('EXPLAIN QUERY PLAN SELECT minute,duration,stations FROM bookings WHERE date=? AND zone=? AND cancelled_at IS NULL').all(A.asDay(1),'pc')
  assert.ok(plan.some(r=>r.detail.includes('by_slot')))
  assert.throws(()=>db.exec("UPDATE bookings SET zone='ps' WHERE stations=2"),/CHECK/)
  assert.throws(()=>db.exec('UPDATE bookings SET stations=0'),/CHECK/)
})
test('The tour supports seeking and rejects empty byte ranges',async t=>{
  const {hit}=setup(t)
  const video=range=>hit('/assets/tour.mp4',{headers:{Range:range}})
  assert.equal((await video('bytes=-')).status,416)
  assert.equal((await video('bytes=-0')).status,416)
  const last=await video('bytes=-16')
  assert.equal(last.status,206)
  assert.deepEqual(Buffer.from(await last.arrayBuffer()),readFileSync('public/assets/tour.mp4').subarray(-16))
})
test('HEAD omits response bodies for static files, errors and live routes',async t=>{
  const {hit}=setup(t)
  for(const url of ['/robots.txt','/healthz','/sitemap.xml','/api/openings','/assets/tour.mp4','/missing']){
    assert.equal((await hit(url,{method:'HEAD'})).body,null,url)
  }
})
test('Time queries reject malformed and duplicate inputs',async t=>{
  const {hit}=setup(t)
  for(const suffix of ['duration=6e1','duration=60&stations=0x1','duration=60&duration=30','duration=60&stations=1&stations=2']){
    const r=await hit('/api/schedule?id=pc&date='+A.asDay(1)+'&'+suffix)
    assert.equal(r.status,400,suffix)
  }
})

test('Claiming an email uses the database queue index instead of sorting the whole bookings table',async t=>{
  const {env,hit}=setup(t,{RESEND_API_KEY:'mock',MT93_FROM_EMAIL:'mail@example.test'})
  const db=env.DB,prepare=db.prepare
  let plan
  db.prepare=sql=>{
    if(sql.includes('WHERE ref=(SELECT ref FROM bookings')){
      plan=db.db.prepare('EXPLAIN QUERY PLAN '+sql).all(90,1).map(r=>r.detail).join(' ')
    }
    return prepare(sql)
  }
  await hit('/')
  assert.match(plan,/pending_email/)
  assert.doesNotMatch(plan,/TEMP B-TREE/)
})
test('A failed email for an older time cannot postpone or acknowledge a newer request',async t=>{
  const {env,hit,post,rows}=setup(t)
  const ticket=await (await post(sample())).json()
  const orig=globalThis.fetch,messages=[]
  t.after(()=>{globalThis.fetch=orig})
  let start,finish
  const started=new Promise(r=>{start=r})
  const done=new Promise(r=>{finish=r})
  globalThis.fetch=async(_,options)=>{
    messages.push(JSON.parse(options.body))
    if(messages.length>1)return Response.json({id:'updated'})
    start()
    await done
    return new Response('',{status:503})
  }
  env.RESEND_API_KEY='mock'
  env.MT93_FROM_EMAIL='mail@example.test'
  const first=hit('/')
  await started
  const second=post({...ticket,minute:900},'move')
  // The test adapter waits for all background tasks at the end of each response.
  try{
    for(let i=0;i<50&&messages.length<2;i++)await new Promise(r=>setImmediate(r))
  }finally{finish()}
  await first
  assert.equal((await second).status,200)
  assert.equal(messages.length,2)
  assert.match(messages[1].subject,/time changed/)
  assert.match(messages[1].text,/3:00 PM/)
  assert.ok(rows()[0].book_sent)
  assert.equal(rows()[0].attempts,0)
})
test('Every offered start across the booking window matches a separate half-hour capacity model',async t=>{
  const {hit,post}=setup(t)
  const sessions=[
    {minute:600,duration:60,stations:1},{minute:660,duration:30,stations:2},
    {minute:780,duration:120,stations:1},{minute:840,duration:120,stations:1},
    {minute:1320,duration:60,stations:2}
  ]
  for(const session of sessions)assert.equal((await post(sample(session))).status,201)
  for(let day=1;day<14;day++){
    const date=A.asDay(day)
    for(const [id,stations] of [['pc',1],['pc',2],['ps',1]]){
      for(const duration of [30,60,120]){
        const response=await hit('/api/schedule?'+new URLSearchParams({date,id,duration,stations}))
        assert.equal(response.status,200)
        const expected=[]
        for(let start=600;start+duration<=1380;start+=30){
          const full=day===1&&id==='pc'&&Array.from({length:duration/30},(_,i)=>start+30*i).some(slot=>
            sessions.reduce((sum,b)=>sum+(slot>=b.minute&&slot<b.minute+b.duration?b.stations:0),stations)>2)
          if(!full)expected.push(start)
        }
        assert.deepEqual((await response.json()).times,expected)
      }
    }
  }
})
test('Every homepage script, stylesheet and preload exists, with no duplicate IDs or broken anchors',async t=>{
  const {hit}=setup(t)
  const html=await (await hit('/')).text()
  const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(ids).size,ids.length)
  for(const match of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(match[1]),match[1])
  for(const [,url] of html.matchAll(/(?:src|href)="((?:assets\/|[\w-]+\.(?:js|css))[^"]*)"/g)){
    const res=await hit('/'+url,{method:'HEAD'})
    assert.equal(res.status,200,url)
    assert.ok(Number(res.headers.get('content-length'))>0,url)
  }
  assert.doesNotMatch(html,/\bVR\b|₹|\bprices?\b/i)
})


test('Seven-day calendar matches daily availability for each setup and only returns start times',async t=>{
  const {hit,post}=setup(t)
  const date=A.asDay(1),origin='https://madhappant.github.io'
  await post(sample({minute:690,duration:120,stations:2}))
  for(const [id,stations] of [['pc',2],['pc',1],['ps',1]]){
    const url='?id='+id+'&stations='+stations+'&duration=60&date='
    const response=await hit('/api/calendar'+url+date,{headers:{origin}})
    assert.equal(response.status,200)
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin)
    const {days}=await response.json()
    assert.equal(days.length,7)
    for(const [i,day] of days.entries()){
      assert.equal(day.date,A.asDay(i+1))
      const single=await (await hit('/api/schedule'+url+day.date)).json()
      assert.deepEqual(day,{date:single.date,times:single.times})
    }
  }
  const prefix='/api/calendar?id=pc&duration=60&date='
  for(const extra of ['0','07','1.5','8','1&days=1']){
    assert.equal((await hit(prefix+date+'&days='+extra)).status,400)
  }
  assert.equal((await hit(prefix+A.asDay(8))).status,400)
  assert.equal((await hit(prefix+A.asDay(13)+'&days=1')).status,200)
})
test('Private booking history excludes credentials and retries, even when a move races its retry',async t=>{
  const {post,env,hit}=setup(t)
  const item=sample()
  const {token}=await (await post(item)).json()
  assert.equal((await post(item)).status,200)
  const first={token,date:item.date,minute:660,duration:60,revision:0}
  const race=await Promise.all([post(first,'move'),post(first,'move')])
  assert.deepEqual(race.map(r=>r.status),[200,200])
  const second={...first,minute:720,revision:1}
  assert.equal((await post(second,'move')).status,200)
  assert.equal((await post({...second,revision:0},'move')).status,409)
  assert.equal((await post({...second,revision:5},'move')).status,409)
  env.DB.db.exec('UPDATE bookings SET attempts=1,next_attempt=123')
  assert.equal((await post({token,revision:2},'cancel')).status,200)
  assert.equal((await post({token,revision:2},'cancel')).status,200)
  const events=await (await post({token},'history')).json()
  assert.deepEqual(events.map(e=>e.kind),['cancelled','moved','moved','created'])
  assert.deepEqual(events.map(e=>e.minute),[720,720,660,600])
  for(const e of events)assert.deepEqual(Object.keys(e).sort(),['date','duration','kind','minute','occurredAt','revision'])
  assert.deepEqual(await (await post({token:crypto.randomUUID()},'history')).json(),[])
  assert.equal((await post({token:'invalid'},'history')).status,400)
  assert.equal((await post({token},'history',{origin:'https://example.org'})).status,403)
  assert.equal((await hit('/api/history')).status,404)
})
test('Database guards reject direct invalid writes and partial overlaps without extra events',async t=>{
  const {post,env}=setup(t)
  const db=env.DB.db
  assert.equal((await post(sample({stations:2,minute:660}))).status,201)
  assert.equal((await post(sample({minute:720}))).status,201)
  for(const clause of ['minute=690','minute=721','minute=570','minute=1350',"date='2027-02-29'","zone='driving'"]){
    assert.throws(()=>db.exec('UPDATE bookings SET '+clause+' WHERE minute=720'),/CHECK/)
  }
  const insert=db.prepare(`INSERT INTO bookings(ref,player,zone,date,minute,duration,created_at,request_id,cancel_key,next_attempt)
    VALUES('SAMPLE','test','pc',?,600,120,0,'request','unused',0)`)
  assert.throws(()=>insert.run(A.asDay(1)),/CHECK booking capacity/)
  assert.equal(db.prepare('SELECT count(*) AS n FROM booking_events').get().n,2)
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
})

test('All three models have finite WebGL vertices and 16-bit indexed triangles',async()=>{
  await import('../public/gear.js')
  const gear=globalThis.MT93Gear
  for(const {id} of A.zones){
    const {vertices,indices}=gear.create(id)
    assert.equal(vertices.length%10,0)
    assert.ok(vertices.length>0&&vertices.length/10<=65535)
    assert.ok(vertices.every(Number.isFinite))
    assert.equal(indices.length%3,0)
    assert.ok(indices instanceof Uint16Array&&indices.length>0)
    assert.ok(indices.every(i=>i<vertices.length/10))
    assert.ok(gear.matrix(gear.angles[id]).every(Number.isFinite))
    assert.ok(gear.sizes[id]>0)
  }
})
