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
      { id:'pc', capacity:2, icon:'monitor', name:['PC Gaming','PC கேமிங்'],
        description:['Keyboard and mouse','கீபோர்டு மற்றும் மவுஸ்'] },
      { id:'ps', capacity:1, icon:'pad', name:['PlayStation 5','பிளேஸ்டேஷன் 5'],
        description:['Console and controller','கன்சோல் மற்றும் கன்ட்ரோலர்'] },
      { id:'driving', icon:'wheel', name:['Driving Simulation','டிரைவிங் சிமுலேஷன்'], phoneOnly:true,
        description:['Call to confirm your driving session.','நேரத்தை உறுதி செய்ய அழைக்கவும்.'] }
    ],
    // Poster ID, display title, zones, genre in English and Tamil.
    games: [
      ['gta','Grand Theft Auto V',['pc','ps'],['Open world','திறந்த உலகம்']],
      ['spider','Marvel’s Spider-Man 2',['ps','pc'],['Action adventure','ஆக்‌ஷன் சாகசம்']],
      ['forza','Forza Horizon 5',['pc','ps','driving'],['Open-world racing','திறந்தவெளிப் பந்தயம்']],
      ['rdr2','Red Dead Redemption 2',['pc'],['Western adventure','மேற்கத்திய சாகசம்']],
      ['ragnarok','God of War Ragnarök',['ps','pc'],['Action adventure','ஆக்‌ஷன் சாகசம்']],
      ['cyberpunk','Cyberpunk 2077',['pc','ps'],['Action RPG','ஆக்‌ஷன் ஆர்பிஜி']],
      ['fc','EA Sports FC 25',['ps','pc'],['Football','கால்பந்து']],
      ['gt','Gran Turismo 7',['ps','driving'],['Circuit racing','சுற்றுப் பாதைப் பந்தயம்']],
      ['tekken','Tekken 8',['ps','pc'],['Fighting','சண்டை']],
      ['wukong','Black Myth: Wukong',['pc','ps'],['Action RPG','ஆக்‌ஷன் ஆர்பிஜி']],
      ['valorant','Valorant',['pc'],['Tactical shooter','தந்திரச் சண்டை']],
      ['acc','Assetto Corsa Competizione',['driving'],['GT racing','ஜிடி பந்தயம்']],
      ['rocket','Rocket League',['pc','ps'],['Car football','கார் கால்பந்து']],
      ['ghost','Ghost of Tsushima',['ps','pc'],['Samurai adventure','சாமுராய் சாகசம்']],
      ['elden','Elden Ring',['pc','ps'],['Action RPG','ஆக்‌ஷன் ஆர்பிஜி']],
      ['dirt','DiRT Rally 2.0',['driving'],['Rally racing','ராலி பந்தயம்']]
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
    if(!zone(id)?.capacity||!arena.durations.includes(duration)||!validDate(date,now))return []
    const values=[]
    for(let t=arena.opening; t+duration<=arena.closing; t+=30) {
      if(start(date,t)>now) values.push(t)
    }
    return values
  }
  const validStations=(id,n=1)=>Number.isInteger(n) && n>=1 && n<=zone(id)?.capacity
  // Check each half hour separately so adjacent sessions never count twice.
  function fits(existing, {id,date,minute,duration,stations=1}) {
    if(!validStations(id,stations))return false
    for(let t=minute; t<minute+duration; t+=30) {
      const used=existing.filter(b=>b.id===id && b.date===date && b.minute<=t && b.minute+b.duration>t)
        .reduce((count,b)=>count+(b.stations??1),0)
      if(used+stations>zone(id).capacity) return false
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
      && validStations(b.id,b.stations) && times(b.id,b.date,b.duration,now).includes(b.minute)
      && (b.game===undefined || b.game==='' || arena.games.some(g=>g[0]===b.game && g[2].includes(b.id)))
  }
  function callLink(phone) {
    const digits=String(phone).replace(/[\s()-]/g,'')
    if (/^\d{10}$/.test(digits)) return 'tel:+91'+digits
    return /^\+[1-9]\d{7,14}$/.test(digits) ? 'tel:'+digits : ''
  }
  globalThis.arena={...arena,zone,asDay,start,times,fits,valid,validStations,validDate,mobile,validPlayer,callLink}
})()
