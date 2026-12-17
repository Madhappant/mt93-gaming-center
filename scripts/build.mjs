import {readFileSync, mkdirSync, writeFileSync, readdirSync, copyFileSync} from 'node:fs'
import {extname} from 'node:path'
const mime={'.svg':'image/svg+xml','.jpeg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'}
const read=file=>readFileSync(file,'utf8')
const files=['style.css','arena.js','site.js','bookings.js',...readdirSync('public/assets').map(n=>'assets/'+n)]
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
