// Venue information and schedule shared by the site and the booking server.
(() => {
  const arena = {
    phone: '8072360246',
    email: 'dhanushmass371@gmail.com',
    address: ['Salem, Tamil Nadu', 'சேலம், தமிழ்நாடு'],
    // Guests request a time. MT93 confirms actual availability by phone.
    opening: 10 * 60,
    closing: 23 * 60,
    days: 14,
    durations: [30, 60, 120],
    zones: [
      { id:'pc', icon:'monitor', name:['PC Gaming','PC கேமிங்'], capacity:2,
        description:['Keyboard and mouse','கீபோர்டு மற்றும் மவுஸ்'] },
      { id:'ps', icon:'pad', name:['PlayStation 5','பிளேஸ்டேஷன் 5'], capacity:1,
        description:['Console and controller','கன்சோல் மற்றும் கண்ட்ரோலர்'] },
      { id:'vr', icon:'vr', name:['VR Arena','VR அரங்கம்'], capacity:1,
        description:['Headset and motion controls','ஹெட்செட் மற்றும் மோஷன் கண்ட்ரோலர்கள்'] }
    ],
    games: [
      ['valorant','Valorant',['pc'],['Tactical shooter','குழு சவால்']],
      ['forza','Forza Horizon 5',['pc','ps'],['Open-world racing','கார் பந்தயம்']],
      ['fc','EA Sports FC 25',['ps','pc'],['Football','கால்பந்து']],
      ['tekken','Tekken 8',['ps','pc'],['Fighting','சண்டை']],
      ['rocket','Rocket League',['pc','ps'],['Car football','கார் கால்பந்து']],
      ['gt','Gran Turismo 7',['ps'],['Racing simulation','கார் பந்தயம்']],
      ['table','Eleven Table Tennis',['vr'],['Table tennis','டேபிள் டென்னிஸ்']],
      ['synth','Synth Riders',['vr'],['Music & rhythm','இசை மற்றும் நடனம்']]
    ]
  }
  const zone = id => arena.zones.find(z => z.id === id)
  const asDay = (offset=0, now=Date.now()) => new Date(now + 330*60000 + offset*86400000).toISOString().slice(0,10)
  const start = (date,minute) => Date.parse(date + 'T00:00:00+05:30') + minute * 60000
  function validDate(date,now=Date.now()){
    return typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
      && date>=asDay(0,now) && date<asDay(arena.days,now)
      && Number.isFinite(start(date,0)) && asDay(0,start(date,0))===date
  }
  function times(id,date,duration,now=Date.now()){
    if(!zone(id)||!arena.durations.includes(duration)||!validDate(date,now))return []
    const values=[]
    for(let t=arena.opening; t+duration<=arena.closing; t+=30) {
      if(start(date,t)>now) values.push(t)
    }
    return values
  }
  // Check each half hour separately so adjacent sessions never count twice.
  function fits(existing, {id,date,minute,duration}) {
    for(let t=minute; t<minute+duration; t+=30) {
      const used=existing.filter(b=>b.id===id && b.date===date && b.minute<=t && b.minute+b.duration>t).length
      if(used>=zone(id).capacity) return false
    }
    return true
  }
  function mobile(value=''){
    if(typeof value!=='string' || value.length>24)return null
    if(!value.trim())return ''
    const digits=value.replace(/[ ()-]/g,'').replace(/^\+91/,'')
    return /^[6-9]\d{9}$/.test(digits)?digits:null
  }
  function validPlayer(value){
    return typeof value==='string' && value.length<=40 && /[\p{L}\p{N}]/u.test(value)
      && !/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/.test(value)
  }
  function valid(b,now=Date.now()){
    return !!b && validPlayer(b.name) && mobile(b.phone)!==null
      && times(b.id,b.date,b.duration,now).includes(b.minute)
      && (b.game===undefined || b.game==='' || arena.games.some(g=>g[0]===b.game && g[2].includes(b.id)))
  }
  function callLink(phone) {
    const digits=String(phone).replace(/[\s()-]/g,'')
    if (/^\d{10}$/.test(digits)) return 'tel:+91'+digits
    return /^\+[1-9]\d{7,14}$/.test(digits) ? 'tel:'+digits : ''
  }
  globalThis.arena={...arena,zone,asDay,start,times,fits,valid,validDate,mobile,validPlayer,callLink}
})()
