// Bundled by scripts/build.mjs along with the landing page and its allowlisted media.
const A=globalThis.arena
const security={
  'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'Referrer-Policy':'strict-origin-when-cross-origin',
  'X-Content-Type-Options':'nosniff',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
  'Cache-Control':'no-store'
}
const reply=(body,status=200,type='application/json; charset=utf-8',headers={})=>
  new Response(body===null?null:typeof body==='string'||body instanceof Uint8Array?body:JSON.stringify(body),
    {status,headers:{...security,'Content-Type':type,...headers}})
const blank=status=>reply({},status)
const clock=m=>`${Math.floor(m/60)%12||12}:${String(m%60).padStart(2,'0')} ${m<720?'AM':'PM'}`
function asset([type,encoded],req){
  const binary=atob(encoded),bytes=new Uint8Array(binary.length)
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i)
  const size=bytes.length
  const headers={'Cache-Control':type.startsWith('image/')||type==='video/mp4'?'public, max-age=86400':'no-cache'}
  let start=0,end=size-1,partial=false
  if(type==='video/mp4'){
    headers['Accept-Ranges']='bytes'
    const range=req.headers.get('range')
    if(range){
      const match=/^bytes=(\d*)-(\d*)$/.exec(range)
      if(match?.[1]){start=Number(match[1]); if(match[2])end=Math.min(end,Number(match[2]))}
      else if(match)start=Math.max(0,size-Number(match[2]))
      if(!match||start>end)return reply(null,416,type,{'Content-Range':'bytes */'+size})
      partial=true
      headers['Content-Range']=`bytes ${start}-${end}/${size}`
    }
  }
  headers['Content-Length']=String(end-start+1)
  return reply(req.method==='HEAD'?null:bytes.subarray(start,end+1),partial?206:200,type,headers)
}
const query=(db,sql,...args)=>db.prepare(sql).bind(...args)
const first=(db,sql,...args)=>query(db,sql,...args).first()
const run=(db,sql,...args)=>query(db,sql,...args).run()

// A single conditional INSERT checks each half hour against the latest committed
// schedule. Consecutive sessions never consume capacity at the same time.
const reserve=`INSERT INTO bookings
 (ref,player,phone,zone,game,date,minute,duration,created_at,request_id,cancel_key,next_attempt,stations)
 SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (
   SELECT 1 FROM (SELECT 0 AS delta UNION ALL SELECT 30 UNION ALL SELECT 60 UNION ALL SELECT 90) AS part
   WHERE part.delta < ? AND (
     SELECT COALESCE(SUM(b.stations),0) FROM bookings b WHERE b.date=? AND b.zone=? AND b.cancelled_at IS NULL
     AND b.minute <= ?+part.delta AND b.minute+b.duration > ?+part.delta
   ) > ?
 ) ON CONFLICT(request_id) DO NOTHING RETURNING *`
function ticket(row){
  return {id:row.zone,date:row.date,minute:row.minute,duration:row.duration,stations:row.stations,
    game:row.game,name:row.player,token:row.cancel_key,revision:row.revision}
}
async function book(db,item){
  const now=Date.now()
  if(!A.valid(item,now)||typeof item.requestId!=='string'||!/^[a-f0-9]{32}$/.test(item.requestId))return blank(400)
  const {id,date,minute,duration,game='',requestId,stations=1}=item
  const name=item.name.trim(),phone=A.mobile(item.phone)
  const token=crypto.randomUUID()
  const row=await first(db,reserve,token.slice(0,8).toUpperCase(),name,phone,id,game,date,minute,duration,now,requestId,token,now,stations,
    duration,date,id,minute,minute,A.zone(id).capacity-stations)
  if(row)return reply(ticket(row),201)
  const prior=await first(db,'SELECT * FROM bookings WHERE request_id=?',requestId)
  if(!prior || prior.cancelled_at || prior.zone!==id || prior.player!==name || prior.phone!==phone ||
      prior.date!==date || prior.minute!==minute || prior.game!==game || prior.duration!==duration || prior.stations!==stations)return blank(409)
  return reply(ticket(prior))
}
async function cancel(db,item){
  const token=item?.token
  if(typeof token!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(token))return blank(400)
  const row=await first(db,'SELECT date,minute,cancelled_at,revision FROM bookings WHERE cancel_key=?',token)
  if(!row||row.cancelled_at)return reply({ok:true})
  const now=Date.now()
  if(A.start(row.date,row.minute)<=now)return blank(409)
  // Tickets created before revisions were introduced can only cancel revision zero.
  if((item.revision===undefined?0:item.revision)!==row.revision)return blank(409)
  const released=await first(db,`UPDATE bookings SET cancelled_at=?,next_attempt=CASE WHEN book_sent IS NOT NULL THEN ? ELSE next_attempt END
    WHERE cancel_key=? AND cancelled_at IS NULL AND revision=? RETURNING ref`,now,now,token,row.revision)
  if(released)return reply({ok:true})
  const latest=await first(db,'SELECT cancelled_at FROM bookings WHERE cancel_key=?',token)
  return latest?.cancelled_at?reply({ok:true}):blank(409)
}


// Only a ticket holder can look up or change a session. Tokens travel in POST bodies.
const validToken=value=>typeof value==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value)
async function lookup(db,item){
  if(!Array.isArray(item?.tokens)||item.tokens.length>32||!item.tokens.every(validToken))return blank(400)
  if(!item.tokens.length)return reply([])
  const marks=item.tokens.map(()=>'?').join(',')
  const {results}=await query(db,`SELECT * FROM bookings WHERE cancel_key IN (${marks})
    AND cancelled_at IS NULL ORDER BY date, minute`,...item.tokens).all()
  return reply(results.filter(r=>A.zone(r.zone)?.capacity).map(ticket))
}

async function historyFor(db,item){
  if(!validToken(item?.token))return blank(400)
  const {results}=await query(db,`SELECT e.kind,e.date,e.minute,e.duration,e.revision,e.occurred_at AS occurredAt
    FROM bookings b JOIN booking_events e ON b.ref=e.booking_ref
    WHERE b.cancel_key=? ORDER BY e.id DESC LIMIT 32`,item.token).all()
  return reply(results)
}

// One conditional write. Never release the original slot before the new slot is secured.
async function move(db,item){
  const {token,date,minute,duration,revision}=item||{}
  if(!validToken(token)||!Number.isSafeInteger(revision)||revision<0)return blank(400)
  const row=await first(db,'SELECT * FROM bookings WHERE cancel_key=? AND cancelled_at IS NULL',token)
  const now=Date.now()
  if(!row||A.start(row.date,row.minute)<=now)return blank(409)
  if(item.stations!==undefined&&item.stations!==row.stations)return blank(400)
  if(!A.times(row.zone,date,duration,now).includes(minute))return blank(400)
  const sameTime=b=>b&&b.minute===minute&&b.date===date&&b.duration===duration
  // Only the current revision and an exact retry of its last change can succeed.
  if(sameTime(row))return revision===row.revision||revision+1===row.revision?reply(ticket(row)):blank(409)
  if(revision!==row.revision)return blank(409)
  const result=await first(db,`UPDATE bookings SET date=?,minute=?,duration=?,revision=revision+1,
      attempts=0,next_attempt=?,book_sent=NULL
    WHERE cancel_key=? AND revision=? AND cancelled_at IS NULL AND NOT EXISTS (
      SELECT 1 FROM (SELECT 0 AS delta UNION ALL SELECT 30 UNION ALL SELECT 60 UNION ALL SELECT 90) AS part
      WHERE part.delta<? AND (
        SELECT COALESCE(SUM(b.stations),0) FROM bookings b WHERE b.zone=? AND b.date=? AND b.cancelled_at IS NULL
          AND b.cancel_key<>? AND b.minute<=?+part.delta AND b.minute+b.duration>?+part.delta
      )>?
    ) RETURNING *`,date,minute,duration,now,token,revision,duration,row.zone,date,token,
    minute,minute,A.zone(row.zone).capacity-row.stations)
  if(result)return reply(ticket(result))
  const latest=await first(db,'SELECT * FROM bookings WHERE cancel_key=? AND cancelled_at IS NULL',token)
  return sameTime(latest)&&latest.revision===revision+1?reply(ticket(latest)):blank(409)
}

// Send only bookable start times to the catalogue. All ticket operations remain same origin.
async function openings(db,req){
  const now=Date.now()
  const {results}=await query(db,`SELECT zone AS id,date,minute,duration,stations FROM bookings
    WHERE date IN (?,?) AND cancelled_at IS NULL AND zone IN ('pc','ps')`,A.asDay(0,now),A.asDay(1,now)).all()
  const next={}
  for(const id of ['pc','ps']){
    for(const offset of [0,1]){
      const date=A.asDay(offset,now)
      const minute=A.times(id,date,60,now).find(m=>A.fits(results,{id,date,minute:m,duration:60}))
      if(minute!==undefined){next[id]={date,minute};break}
    }
  }
  return publicTimes(req,{now,next})
}

function publicTimes(req,data,status=200){
  const headers={'Vary':'Origin'}
  if(req.headers.get('Origin')==='https://madhappant.github.io')headers['Access-Control-Allow-Origin']='https://madhappant.github.io'
  return reply(data,status,'application/json; charset=utf-8',headers)
}

async function schedule(db,req,params,calendar=false){
  const now=Date.now(),id=params.get('id'),date=params.get('date')
  const rawDuration=params.get('duration'),rawStations=params.get('stations')??'1'
  const duration=Number(rawDuration),stations=Number(rawStations)
  const rawDays=calendar?(params.get('days')??'7'):'1'
  const count=Number(rawDays)
  if(['date','id','duration','stations','days'].some(k=>params.getAll(k).length>1)
    ||String(duration)!==rawDuration||String(stations)!==rawStations||!/^[1-7]$/.test(rawDays)
    ||!A.validDate(date,now)||!A.durations.includes(duration)||!A.validStations(id,stations))
    return publicTimes(req,{now},400)
  const start=A.start(date,0),end=A.asDay(count-1,start)
  if(!A.validDate(end,now))return publicTimes(req,{now},400)
  const {results}=await query(db,`SELECT zone AS id,date,minute,duration,stations FROM bookings
    WHERE date BETWEEN ? AND ? AND zone=? AND cancelled_at IS NULL`,date,end,id).all()
  const days=Array.from({length:count},(_,offset)=>{
    const day=A.asDay(offset,start)
    const occupied=results.filter(row=>row.date===day)
    const times=A.times(id,day,duration,now).filter(minute=>A.fits(occupied,{id,date:day,minute,duration,stations}))
    return {date:day,times}
  })
  return publicTimes(req,calendar?{now,days}:{now,...days[0]})
}

// Durable outbox columns are part of the booking. Serial leases and an HTTP
// idempotency key avoid duplicate sends after retries and concurrent workers.
// A cancellation supersedes an unsent request. Never announce both on recovery.
// Match the existing partial index first, then discard superseded notices.
const pending='(book_sent IS NULL OR (cancelled_at IS NOT NULL AND cancel_sent IS NULL)) AND (cancelled_at IS NULL OR cancel_sent IS NULL)'
function mailConfigured(env){
  return Boolean(env.RESEND_API_KEY && env.MT93_FROM_EMAIL && /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(env.MT93_FROM_EMAIL))
}
async function deliver(env,row,event){
  const action=event==='cancel'?'Booking cancelled':row.revision?'Booking time changed':'New booking request'
  const date=new Date(A.start(row.date,0)).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short',year:'numeric'})
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json',
      'Idempotency-Key':'mt93-'+event+'-'+row.ref+'-'+row.created_at+(row.revision?'-r'+row.revision:'')},
    body:JSON.stringify({from:'MT93 Gaming Center <'+env.MT93_FROM_EMAIL+'>',to:[A.email],
      subject:`MT93 | ${action} #${row.ref} | ${date}`,
      text:['MT93 Gaming Center, Salem',action+' #'+row.ref,'','Player: '+row.player,
        'Mobile: '+(row.phone?'+91 '+row.phone:'Not supplied'),'Zone: '+(A.zone(row.zone)?.name[0]||'Previous zone'),
        'Stations: '+row.stations,
        'Game: '+(A.games.find(g=>g[0]===row.game)?.[1]||'No preference'),'Date: '+date,
        `Time: ${clock(row.minute)} – ${clock(row.minute+row.duration)} IST`,
        `Duration: ${row.duration} minutes`].join('\n')})
  })
  if(!response.ok || !(await response.json()).id)throw new Error('provider')
}
async function flush(env){
  if(!mailConfigured(env))return
  const db=env.DB
  for(let i=0;i<3;i++){
    const now=Date.now()
    const row=await first(db,`UPDATE bookings SET next_attempt=?,attempts=attempts+1
      WHERE ref=(SELECT ref FROM bookings WHERE ${pending} AND next_attempt<=? ORDER BY next_attempt LIMIT 1) RETURNING *`,now+90000,now)
    if(!row)return
    const event=row.cancelled_at!==null?'cancel':'book'
    try{
      await deliver(env,row,event)
      await run(db,`UPDATE bookings SET ${event}_sent=?,attempts=0,next_attempt=? WHERE ref=? AND revision=? AND next_attempt=?`,Date.now(),Date.now(),row.ref,row.revision,row.next_attempt)
    }catch{
      const delay=Math.min(3600,30*2**Math.min(row.attempts-1,7))
      await run(db,`UPDATE bookings SET next_attempt=? WHERE ref=? AND revision=? AND next_attempt=?
        AND cancelled_at IS ?`,Date.now()+delay*1000,row.ref,row.revision,row.next_attempt,row.cancelled_at)
      console.warn('MT93 notification deferred. Check sender settings.')
      return
    }
  }
}
function dispatch(env,ctx){
  if(mailConfigured(env))ctx.waitUntil(flush(env).catch(()=>console.warn('MT93 queue requires attention.')))
}
async function allowed(req,db,kind){
  // Use only the edge-assigned address. Never collect a visitor-supplied forwarding chain.
  const ip=req.headers.get('cf-connecting-ip')||'unknown'
  const now=Date.now(),window=Math.floor(now/600000)
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(window+'|'+kind+'|'+ip))
  const client=Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('')
  const count=await first(db,`INSERT INTO traffic (client,expires,hits) VALUES (?,?,1)
    ON CONFLICT(client) DO UPDATE SET hits=hits+1 RETURNING hits`,client,(window+1)*600000)
  if(count.hits===1)await run(db,'DELETE FROM traffic WHERE expires<=?',now)
  return count.hits<=(ip==='unknown'?75:12)
}
async function readBody(req){
  if(Number(req.headers.get('content-length'))>4096)throw 413
  if(!req.body)throw 400
  const reader=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true})
  let size=0,raw=''
  for(;;){
    const {value,done}=await reader.read()
    if(done)break
    size+=value.byteLength
    if(size>4096){await reader.cancel();throw 413}
    raw+=decoder.decode(value,{stream:true})
  }
  return JSON.parse(raw+decoder.decode())
}
async function handle(req,env,ctx){
  const url=new URL(req.url),path=url.pathname,db=env.DB
  if(req.method==='GET'||req.method==='HEAD'){
    if(path==='/'||path==='/index.html'||path==='/booking'){
      if(req.method==='GET')dispatch(env,ctx)
      const origin=url.origin
      const head=`<head><meta name="arena-api" content="enabled" data-mail="${mailConfigured(env)?'enabled':'pending'}">
        <link rel="canonical" href="${origin}/"><meta property="og:url" content="${origin}/">
        <meta property="og:image" content="${origin}/assets/pc-room.jpeg">`
      return reply(req.method==='HEAD'?null:landing.replace('<head>',head),200,'text/html; charset=utf-8')
    }
    if(Object.hasOwn(media,path))return asset(media[path],req)
    if(path==='/robots.txt')return reply('User-agent: *\nDisallow: /api/\nSitemap: '+url.origin+'/sitemap.xml\n',200,'text/plain')
    if(path==='/sitemap.xml')return reply(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${url.origin}/</loc></url></urlset>`,200,'application/xml')
    if(path==='/healthz'){
      await db.prepare('SELECT ref FROM bookings LIMIT 1').first()
      return reply({ok:true})
    }
    if(path==='/api/calendar')return schedule(db,req,url.searchParams,true)
    if(path==='/api/schedule')return schedule(db,req,url.searchParams)
    if(path==='/api/openings')return openings(db,req)
    if(path==='/api/availability'){
      const date=url.searchParams.get('date'),id=url.searchParams.get('id')
      if(!A.zone(id)?.capacity||!A.validDate(date))return blank(400)
      const {results}=await query(db,`SELECT zone AS id,date,minute,duration,stations FROM bookings
        WHERE date=? AND zone=? AND cancelled_at IS NULL ORDER BY minute`,date,id).all()
      // One interval per occupied station preserves compatibility with existing tabs.
      const reserved=results.flatMap(({stations,...interval})=>Array(stations).fill(interval))
      return reply({now:Date.now(),reserved})
    }
  }
  if(req.method!=='POST'||!['/api/book','/api/cancel','/api/move','/api/tickets','/api/history'].includes(path))return blank(404)
  if(req.headers.get('origin')!==url.origin||['cross-site','same-site'].includes(req.headers.get('sec-fetch-site')))return blank(403)
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))return blank(415)
  if(!await allowed(req,db,path))return reply({},429,'application/json',{'Retry-After':'600'})
  let item
  try{item=await readBody(req)}catch(error){return blank(error===413?413:400)}
  if(path==='/api/tickets')return lookup(db,item)
  if(path==='/api/history')return historyFor(db,item)
  const result=path==='/api/move'?await move(db,item):path==='/api/book'?await book(db,item):await cancel(db,item)
  if(result.ok)dispatch(env,ctx)
  return result
}
export default {async fetch(request,env,ctx){
  let result
  try{result=await handle(request,env,ctx)}
  catch{console.warn('MT93 request failed. Check database configuration.');result=blank(503)}
  return request.method==='HEAD'?new Response(null,{status:result.status,headers:result.headers}):result
}}
