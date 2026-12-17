// The Pages catalogue is independent of the external booking service.
// Titles are requests. The venue confirms availability by phone.
(() => {
  const arena = {
    phone: '8072360246',
    email: 'dhanushmass371@gmail.com',
    address: ['Salem, Tamil Nadu', 'சேலம், தமிழ்நாடு'],
    zones: [
      { id:'pc', icon:'monitor', name:['PC Gaming','PC கேமிங்'],
        description:['Keyboard and mouse','கீபோர்டு மற்றும் மவுஸ்'] },
      { id:'ps', icon:'pad', name:['PlayStation 5','பிளேஸ்டேஷன் 5'],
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
  function callLink(phone) {
    const digits=String(phone).replace(/[\s()-]/g,'')
    if (/^\d{10}$/.test(digits)) return 'tel:+91'+digits
    return /^\+[1-9]\d{7,14}$/.test(digits) ? 'tel:'+digits : ''
  }
  globalThis.arena={...arena,zone,callLink}
})()
