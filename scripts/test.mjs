import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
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
  for(const path of ['/', '/arena.js','/site.js','/style.css','/bookings.js']){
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
  const images=['mt93.jpeg','controller.webp','mt93-type.svg','pc-room.jpeg','ps-room.jpeg','console-room.jpeg',...A.games.map(g=>g[0]+'.webp'),...A.zones.map(z=>z.id+'.webp')]
  for(const file of images)assert.deepEqual(Buffer.from(await (await hit('/assets/'+file)).arrayBuffer()),readFileSync('public/assets/'+file))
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
test('Capacity is checked on each half hour for PS5, VR and PC',async t=>{
  const {post}=setup(t)
  for(const id of ['ps','vr']){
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
  const data=sample({to:'untrusted@example.test'})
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
  await post({token:receipt.token},'cancel')
  assert.equal(sent.length,1)
  env.DB.db.exec('UPDATE bookings SET next_attempt=0')
  await hit('/')
  assert.equal(sent.length,3)
  assert.deepEqual(sent[1],sent[0])
  assert.match(sent[2].mail.subject,/cancelled/)
  assert.ok(rows()[0].cancel_sent)
  assert.match(sent[0].mail.text,/வீரர்/)
  assert.match(sent[0].mail.text,/9876543210/)
  assert.match(sent[0].mail.text,/10:00 AM – 11:00 AM IST/)
  assert.deepEqual(sent[0].mail.to,[A.email])
  assert.ok(!JSON.stringify(sent).includes(receipt.token))
  assert.doesNotMatch(JSON.stringify(sent),/mock-secret|untrusted/)
  await hit('/')
  assert.equal(sent.length,3)
})
