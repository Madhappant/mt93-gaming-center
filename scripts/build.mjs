import {readFileSync, mkdirSync, writeFileSync, readdirSync, copyFileSync} from 'node:fs'
import {extname} from 'node:path'
const mime={'.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.jpeg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'}
const read=file=>readFileSync(file,'utf8')
const files=['style.css','upgrade.css','experience.css','apex.css','experience.js','booking.css','arena.js','motion.js','site.js','bookings.js',
  'gear.js','studio.js','story.js','story.css',
  'assets/gear-ps.webp','assets/gear-pc.webp','assets/gear-driving.webp',
  'assets/controller.webp','assets/pilot.webp','assets/competitor.webp','assets/apex.webp','assets/pc.webp','assets/ps.webp','assets/driving.webp',
  'assets/mt93.jpeg','assets/mt93-type.svg','assets/tour.mp4',
  ...['pc-room','ps-room','console-room'].map(n=>'assets/'+n+'.jpeg'),
  ...['anton','space','tamil'].flatMap(n=>['assets/'+n+'.woff2','assets/'+n+'-OFL.txt']),
  ...readdirSync('public/assets/posters').filter(n=>n.endsWith('.webp')).map(n=>'assets/posters/'+n)]
const assets={}
for(const name of files){
  if(!mime[extname(name)])throw Error('Unknown asset type')
  assets['/'+name]=[mime[extname(name)],readFileSync('public/'+name).toString('base64')]
}
const entry=[
  'const landing='+JSON.stringify(read('public/index.html'))+';',
  'const media='+JSON.stringify(assets)+';',
  read('public/arena.js')+';',
  read('worker/service.js')
].join('\n')
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
writeFileSync('dist/server/index.js',entry)
console.log('MT93 built with',files.length,'local assets and scripts')
