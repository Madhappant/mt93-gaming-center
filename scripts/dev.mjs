import {createServer} from 'node:http'
import {Readable} from 'node:stream'
import './build.mjs'
import {localDB} from './local-db.mjs'
const {default:app}=await import('../dist/server/index.js')
const DB=localDB()
const portIndex=process.argv.indexOf('--port')
const port=Number(portIndex>0?process.argv[portIndex+1]:process.env.PORT||5173)
createServer(async(req,res)=>{
  try{
    const origin=req.headers.origin
    const protocol=req.headers['x-forwarded-proto']||'http'
    const authority=req.headers['x-forwarded-host']||req.headers.host
    const url=new URL(req.url,protocol+'://'+authority)
    if(origin && new URL(origin).host===url.host)url.protocol=new URL(origin).protocol
    const init={method:req.method,headers:req.headers}
    if(req.method==='POST'){init.body=Readable.toWeb(req);init.duplex='half'}
    const response=await app.fetch(new Request(url,init),{DB},{waitUntil(p){p.catch(()=>{})}})
    res.writeHead(response.status,Object.fromEntries(response.headers))
    if(response.body)Readable.fromWeb(response.body).pipe(res)
    else res.end()
  }catch{res.writeHead(500);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+port))
