// Rebuild the transparent fallback artwork from the same 3D models as the browser.
// Requires the optional sharp package. Only the final WebP files ship to visitors.
const sharp=require('sharp')
require('../public/gear.js')
const {create,angles,matrix,sizes}=globalThis.MT93Gear
function render(id,n){
  const {vertices:v,indices}=create(id),m=matrix(angles[id])
  const depth=new Float32Array(n*n).fill(-Infinity),pixels=Buffer.alloc(n*n*4)
  const scale=n/sizes[id]
  const transform=(x,y,z)=>[0,1,2].map(k=>x*m[k]+y*m[k+3]+z*m[k+6])
  const projected=[]
  for(let i=0;i<v.length;i+=10){
    const [x,y,z]=transform(v[i],v[i+1],v[i+2])
    const s=scale*8/(8-z)
    projected.push([n/2+x*s,n/2-y*s,z,...transform(v[i+3],v[i+4],v[i+5]),...v.subarray(i+6,i+10)])
  }
  const clamp=x=>Math.min(255,Math.max(0,x*255))
  const accent={ps:[1,.23,.04],pc:[.03,.72,1],driving:[1,.46,.06]}[id]
  for(let f=0;f<indices.length;f+=3){
    const a=projected[indices[f]],b=projected[indices[f+1]],c=projected[indices[f+2]]
    const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1]
    const det=ux*vy-uy*vx
    if(Math.abs(det)<1e-7)continue
    const xmin=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),xmax=Math.min(n-1,Math.max(a[0],b[0],c[0]))
    const ymin=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),ymax=Math.min(n-1,Math.max(a[1],b[1],c[1]))
    for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
      const u=((x-a[0])*vy-(y-a[1])*vx)/det,w=((y-a[1])*ux-(x-a[0])*uy)/det
      if(u<0||w<0||u+w>1)continue
      const t=1-u-w,p=y*n+x,z=t*a[2]+u*b[2]+w*c[2]
      if(depth[p]>z)continue
      depth[p]=z
      let nx=t*a[3]+u*b[3]+w*c[3],ny=t*a[4]+u*b[4]+w*c[4],nz=t*a[5]+u*b[5]+w*c[5]
      const l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1
      nx/=l;ny/=l;nz/=l
      const k=a[9],light=Math.max(0,-.43*nx+.65*ny+.63*nz)
      const spec=Math.max(0,-.23*nx+.43*ny+.874*nz)**(k===1?80:31)
      const edge=(1-Math.abs(nz))**3
      const orange=Math.max(0,.87*nx-.31*ny-.36*nz)**3
      const rim=Math.max(0,-.93*nx+.34*ny-.14*nz)**4
      const noise=(((x*11713^y*31771^x*y*37)&255)/255-.5)*(k===2?.09:.025)
      const grain=k===4?Math.sin(.54*x)*Math.sin(.54*y)*.05:noise
      const value=.29+light*.74+ny*.06
      for(let j=0;j<3;j++){
        pixels[p*4+j]=clamp(k===3?a[6+j]*1.16:
          a[6+j]*value+spec*(k===1?.72:k===2?.08:.205)+rim*.58+edge*.148+grain+
          accent[j]*(orange*.91+Math.max(0,nx)*edge*.56))
      }
      pixels[p*4+3]=255
    }
  }
  return sharp(pixels,{raw:{width:n,height:n,channels:4}})
}
;(async()=>{
  for(const id of Object.keys(angles)){
    const result=await render(id,2048).resize(1024).webp({quality:91,alphaQuality:96}).toFile('public/assets/gear-'+id+'.webp')
    console.log(id,result.size)
  }
})().catch(error=>{console.error(error);process.exitCode=1})
