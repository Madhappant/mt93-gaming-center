'use strict'
// Original MT93 equipment studies. One interleaved position, normal, colour
// and finish stream per model, shared by the WebGL and offline renderers.
;((scope)=>{
  const tau=Math.PI*2
  const angles={ps:[-.315,.306,-.221],pc:[-.68,.18,.22],driving:[-.19,-.44,-.24]}
  const sizes={ps:5.64,pc:6.38,driving:5.2}
  const ABS=0,metal=1,grip=2,lit=3,carbon=4,ceramic=5
  const ink=0x101116,graphite=0x262a32,silver=0xadb3be,ivory=0xece9dc
  const orange=0xff5617,ice=0x62e5ff,lime=0xc0ff47
  function turn(x,y,a){
    return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]
  }
  function matrix([x,y,z]){
    return [0,1,2].flatMap(axis=>{
      let a=+(axis===0),b=+(axis===1),c=+(axis===2)
      ;[b,c]=turn(b,c,x)
      ;[c,a]=turn(c,a,y)
      ;[a,b]=turn(a,b,z)
      return [a,b,c]
    })
  }
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  function triangulate(points){
    const order=points.map((_,i)=>i),out=[]
    while(order.length>3){
      const n=order.length
      const ear=order.findIndex((v,i)=>{
        const u=order[(i+n-1)%n],w=order[(i+1)%n]
        const a=points[u],b=points[v],c=points[w]
        if(cross(a,b,c)<1e-9)return false
        return !order.some(j=>j!==u&&j!==v&&j!==w&&cross(a,b,points[j])>=0&&
          cross(b,c,points[j])>=0&&cross(c,a,points[j])>=0)
      })
      if(ear<0)break
      out.push(order[(ear+n-1)%n],order[ear],order[(ear+1)%n])
      order.splice(ear,1)
    }
    if(order.length===3)out.push(...order)
    return out
  }
  function rounded(w,h,r,count=5){
    const p=[]
    for(let j=0;j<4;j++){
      const x=(j===0||j===3?1:-1)*(w*.5-r),y=(j<2?1:-1)*(h*.5-r)
      for(let i=0;i<=count;i++){
        const a=(j+i/count)*tau/4
        p.push([x+r*Math.cos(a),y+r*Math.sin(a)])
      }
    }
    return p
  }
  function curve(points,samples=5){
    const p=[],n=points.length
    for(let i=0;i<n;i++){
      for(let j=0;j<samples;j++){
        const t=j/samples
        p.push([0,1].map(k=>{
          const [a,b,c,d]=[-1,0,1,2].map(o=>points[(i+o+n)%n][k])
          return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)))
        }))
      }
    }
    return p
  }
  function create(model){
    const vertices=[],indices=[]
    function vertex(x,y,z,nx,ny,nz,c,m){
      const i=vertices.length/10
      vertices.push(x,y,z,nx,ny,nz,(c>>16)/255,((c>>8)&255)/255,(c&255)/255,m)
      return i
    }
    const quad=(a,b,c,d)=>indices.push(a,b,d,b,c,d)
    function layer(a,b){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length
        quad(a[i],a[j],b[j],b[i])
      }
    }
    // Extrude a profile with an eased rolled edge.
    function shell(profile,x,y,z,d,r,color,m=ABS,angle=0){
      const points=profile.map(([u,v])=>turn(u,v,angle))
      const n=points.length
      if(points.reduce((v,p,i)=>v+cross([0,0],p,points[(i+1)%n]),0)<0)points.reverse()
      const normals=points.map((p,i)=>{
        const a=points[(i+n-1)%n],b=points[(i+1)%n]
        const l=Math.hypot(b[1]-a[1],a[0]-b[0])||1
        return [(b[1]-a[1])/l,(a[0]-b[0])/l]
      })
      const faces=triangulate(points)
      const back=points.map(([u,v])=>vertex(x+u,y+v,z,0,0,-1,color,m))
      for(let i=0;i<faces.length;i+=3)indices.push(back[faces[i+2]],back[faces[i+1]],back[faces[i]])
      const ring=(h,offset,bend)=>points.map(([u,v],i)=>{
        const [nx,ny]=normals[i]
        return vertex(x+u-offset*nx,y+v-offset*ny,z+h,nx*Math.cos(bend),ny*Math.cos(bend),Math.sin(bend),color,m)
      })
      let prev=ring(0,0,0)
      const steps=r>.05?5:r>0?2:0
      for(let j=0;j<=steps;j++){
        const a=steps?j/steps*tau/4:0
        const next=ring(d-r+r*Math.sin(a),r*(1-Math.cos(a)),a)
        layer(prev,next)
        prev=next
      }
      if(!steps)prev=ring(d,0,tau/4)
      for(const i of faces)indices.push(prev[i])
    }
    const box=(x,y,z,w,h,d,r,c,m=ABS,bevel=Math.min(d*.48,r*.72),a=0)=>{
      shell(rounded(w,h,r,r<.05?2:6),x,y,z,d,bevel,c,m,a)
    }
    function disc(x,y,z,r,d,c,m=ABS,n=36,bevel=Math.min(r*.14,d*.46)){
      const p=Array.from({length:n},(_,i)=>[r*Math.cos(tau*i/n),r*Math.sin(tau*i/n)])
      shell(p,x,y,z,d,bevel,c,m)
    }
    function tube(x,y,z,rad,r,c,m=ABS,n=52,sides=10,start=0,end=tau,wheel=false){
      let prev
      for(let i=0;i<=n;i++){
        const a=start+i/n*(end-start),ca=Math.cos(a),sa=Math.sin(a)
        const thick=wheel?r*(1+.26*Math.pow(Math.abs(ca),24)):r
        const next=Array.from({length:sides},(_,j)=>{
          const b=tau*j/sides,cb=Math.cos(b),sb=Math.sin(b)
          const v=rad+thick*cb
          return vertex(x+ca*v,y+sa*v,z+thick*sb,ca*cb,sa*cb,sb,c,m)
        })
        if(prev)layer(next,prev)
        prev=next
      }
    }
    function stroke(x,y,z,u,v,w,c,m=ABS){
      const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)||1
      const a=dy/len*w*.5,b=-dx/len*w*.5
      const i=vertex(x+a,y+b,z,0,0,1,c,m)
      vertex(u+a,v+b,z,0,0,1,c,m)
      vertex(u-a,v-b,z,0,0,1,c,m)
      vertex(x-a,y-b,z,0,0,1,c,m)
      quad(i,i+1,i+2,i+3)
    }
    const glyphs={
      A:'6028 35',B:'602586 35',C:'2068',D:'601586',E:'2068 34',F:'206 34',
      G:'206854',H:'06 28 35',I:'02 17 68',J:'02863',K:'06 23 38',L:'068',
      M:'60428',N:'6082',O:'02860',P:'60253',Q:'02860 48',R:'60253 48',
      S:'203586',T:'02 17',U:'0682',V:'072',W:'06482',X:'08 26',Y:'042 47',Z:'0268',
      0:'02860 26',1:'317 68',2:'025368',3:'0286 35',4:'035 28',5:'203586',
      6:'206853',7:'027',8:'02860 35',9:'682035','-':'35','+':'35 17',
      '<':'237','>':'057','/':'26',',':'47','.':'78','=':'02 35','[':'1067',']':'1287'
    }
    function label(str,x,y,z,size,c,m=ABS){
      for(let i=0;i<str.length;i++){
        const x0=x+(i-(str.length-1)/2)*size*1.07
        for(const line of (glyphs[str[i]]||'').split(' ')){
          for(let j=1;j<line.length;j++){
            const point=k=>[x0+(k%3-1)*size*.335,y+(1-Math.floor(k/3))*size*.5]
            const [a,b]=point(+line[j-1]),[u,v]=point(+line[j])
            stroke(a,b,z,u,v,size*.126,c,m)
          }
        }
      }
    }
    function badge(x,y,z,r,c){
      disc(x,y,z,r,.05,ink,grip,48)
      tube(x,y,z+.048,r*.91,r*.036,c,lit)
      label('MT',x-r*.45,y,z+.055,r*.41,ivory,lit)
      label('93',x+r*.45,y,z+.055,r*.41,c,lit)
    }
    function screw(x,y,z,size=.065){
      disc(x,y,z,size,.018,ink,grip,16)
      disc(x,y,z+.012,size*.80,.02,silver,metal,16)
      disc(x,y,z+.033,size*.41,.004,ink,ABS,6)
    }

    function controller(){
      const body=curve([[-2.04,-1.37],[-2.19,-.95],[-2.06,.21],[-1.83,.98],[-1.51,1.22],
        [-.75,1.19],[0,1.16],[.75,1.19],[1.51,1.22],[1.83,.98],[2.06,.21],[2.19,-.95],
        [2.04,-1.37],[1.7,-1.41],[1.33,-1.09],[1.04,-.71],[.59,-.66],[0,-.58],[-.59,-.66],
        [-1.04,-.71],[-1.33,-1.09],[-1.7,-1.41]])
      // Black split line between two pearl shells.
      shell(body,0,0,-.4,.37,.06,graphite,grip)
      shell(body,0,0,-.08,.1,.02,ink)
      shell(body,0,0,.007,.38,.22,ivory,ceramic)
      const panel=curve([[-.99,.94],[-.87,1.13],[.87,1.13],[.99,.94],[.87,.28],
        [1.06,-.29],[.89,-.6],[.53,-.63],[0,-.57],[-.53,-.63],[-.89,-.6],[-1.06,-.29],[-.87,.28]])
      shell(panel,0,0,.265,.15,.054,ink,grip)
      shell(curve([[-.89,1.05],[0,1.065],[.89,1.05],[.77,.39],[0,.34],[-.77,.39]]),
        0,0,.41,.027,.009,orange,lit)
      box(0,.753,.427,1.68,.67,.08,.12,graphite,carbon,.036)
      box(0,.493,.509,.48,.034,.01,.013,orange,lit)
      for(let j=0;j<3;j++)for(let i=-3+j%2;i<=3-j%2;i++)
        disc(i*.065,.29-j*.052,.416,.014,.004,0x020305,ABS,8)
      badge(0,-.079,.417,.192,orange)
      box(0,-.4,.414,.24,.067,.02,.03,orange,ABS)
      for(const s of [-1,1]){
        box(s*1.365,1.17,-.32,.83,.37,.41,.135,ink,grip,.095,-s*.12)
        box(s*1.365,1.15,.08,.8,.24,.114,.097,graphite,metal,.04,-s*.12)
        box(s*1.091,.85,.376,.111,.263,.065,.052,ink,ABS,.018,s*.16)
        const x=s*.623,y=-.22
        disc(x,y,.39,.423,.063,0x060507)
        disc(x,y,.446,.378,.065,graphite)
        tube(x,y,.511,.34,.026,orange,lit)
        disc(x,y,.495,.303,.085,ink,grip)
        disc(x,y,.57,.18,.205,graphite,metal)
        disc(x,y,.731,.305,.158,ink,grip,48,.07)
        tube(x,y,.871,.262,.041,graphite,grip)
        disc(x,y,.887,.23,.012,0x19191e,grip)
        for(let j=1;j<=3;j++)tube(x,y,.9,j*.05,.005,0x2e3034,grip,32,6)
        for(let j=0;j<27;j++){
          const a=tau*j/27
          disc(x+Math.cos(a)*.266,y+Math.sin(a)*.266,.904,.011,.009,ink,ABS,6)
        }
        // Inset rubber grips follow the curl of each handle.
        const side=curve([[1.84,-.065],[1.56,-.295],[1.314,-.634],[1.69,-1.213],
          [1.929,-1.156],[2.006,-.82],[1.964,-.281]].map(([u,v])=>[s*u,v]))
        shell(side,0,0,.22,.175,.023,graphite,grip)
        for(let j=0;j<3;j++)box(s*(1.77+j*.03),-.8+j*.1,.398,.32,.042,.012,.017,
          j===2?orange:0x494c51,ABS,.005,s*.5)
        disc(1.439*s,.433,.384,.455,.033,0xb2b2af,metal)
        disc(1.439*s,.433,.413,.438,.018,0xd5d6ce,ABS)
      }
      // Four-way rocker and four individually inset buttons.
      for(let i=0;i<4;i++){
        const a=i*tau/4
        const [u,v]=turn(.293,0,a),x=1.439+u,y=.433+v
        disc(x,y,.416,.172,.035,0x575960)
        disc(x,y,.444,.15,.13,i===3?orange:ink,ABS,32,.049)
        label(['B','Y','X','A'][i],x,y,.576,.11,ivory,lit)
        const [p,q]=turn(.225,0,a)
        box(-1.439+p,.433+q,.425,.342,.244,.145,.039,ink,ABS,.033,a)
        const [m,n]=turn(.299,0,a)
        disc(-1.439+m,.433+n,.572,.022,.006,silver,metal,12)
      }
      disc(-1.439,.433,.429,.161,.115,ink)
    }
    function keyboard(){
      box(0,0,-.224,5.18,1.937,.343,.126,graphite,metal,.061)
      box(0,0,-.154,5.194,1.945,.039,.123,ice,lit,.012)
      box(0,0,.117,5.025,1.815,.038,.085,ink)
      const rows=[
        [['ESC',1],...'1234567890-=', ['BACK',2]],
        [['TAB',1.5],...'QWERTYUIOP[]',['/',1.5]],
        [['CAPS',1.76],...'ASDFGHJKL',':','+',['ENTER',2.24]],
        [['SHIFT',2.23],...'ZXCVBNM,./',['SHIFT',2.77]],
        [['CTRL',1.25],['FN',1.25],['ALT',1.25],['MT93',6.25],['ALT',1.25],['FN',1.25],['CTRL',1.25],['+',1.25]]
      ]
      rows.forEach((row,j)=>{
        let left=-7.5
        row.forEach((item,i)=>{
          const [key,w]=Array.isArray(item)?item:[item,1]
          const x=(left+w*.5)*.329,y=(2-j)*.338
          left+=w
          const flash=['W','A','S','D','ESC','ENTER'].includes(key)
          const pale=w===1&&!flash&&j>0
          const back=flash?ice:pale?ivory:0x333843
          box(x,y,.153,w*.329-.008,.33,.032,.028,flash?ice:0x164259,lit,.008)
          box(x,y,.178,w*.329-.028,.307,.166,.036,back,ABS,.035)
          const s=key.length>1?.053:.084
          label(key,x,y,.347,s,key==='MT93'?ice:pale||flash?ink:ivory,key==='MT93'?lit:ABS)
        })
      })
      for(let j=0;j<5;j++)box(1.88+.091*j,-.954,-.044,.048,.026,.123,.011,ice,lit)
      for(const s of [-1,1])box(s*1.98,.68,-.29,.55,.204,.125,.051,ink,grip)
    }
    function wheel(){
      const fire=0xffb022
      disc(0,0,-.55,.781,.476,ink,grip,54)
      disc(0,0,-.42,.81,.047,silver,metal)
      for(const s of [-1,1]){
        box(s*1.175,.18,-.37,.437,1.83,.126,.148,silver,metal,.041,-s*.16)
        box(s*1.18,.194,-.25,.342,1.709,.02,.094,graphite,carbon)
        label(s>0?'+':'-',s*1.078,.83,-.221,.145,ivory,lit)
      }
      const plate=curve([[-1.76,.35],[-1.07,.445],[-.62,.52],[0,.682],[.62,.52],[1.07,.445],
        [1.76,.35],[1.77,-.229],[1.08,-.397],[.57,-.599],[.265,-1.69],
        [-.265,-1.69],[-.57,-.599],[-1.08,-.397],[-1.77,-.229]])
      shell(plate,0,0,-.146,.247,.044,silver,metal)
      shell(plate.map(([x,y])=>[x*.993,y*.953]),0,0,.092,.068,.034,graphite,carbon)
      box(0,-1.123,.155,.337,.622,.038,.115,ink,grip)
      box(0,-1.126,.195,.077,.53,.012,.023,fire,lit)
      tube(0,0,0,1.81,.245,ink,grip,128,20,0,tau,true)
      for(const a of [0,Math.PI]){
        tube(0,0,0,1.81,.256,0x28282a,grip,38,18,a-.62,a+.62,true)
        for(const s of [-1,1]){
          const edge=a+s*.619
          tube(0,0,0,1.81,.267,0x535458,metal,4,18,edge-.024,edge+.024)
        }
      }
      for(let j=0;j<117;j++){
        const a=tau*j/117,b=a+.024,r=1.66
        const height=.207+.09*Math.pow(Math.abs(Math.cos(a)),24)
        stroke(Math.cos(a)*r,Math.sin(a)*r,height,Math.cos(b)*r,Math.sin(b)*r,.013,0xb88a4f,ABS)
      }
      tube(0,0,0,1.81,.25,fire,lit,8,22,1.493,1.649)
      for(const s of [-1,1]){
        const x=s*1.063
        disc(x,.153,.162,.205,.063,ink)
        disc(x,.153,.209,.153,.094,s>0?orange:fire,ABS)
        label(s>0?'B':'A',x,.153,.305,.114,ink)
        for(let j=0;j<2;j++){
          disc(s*(.919+j*.305),-.166,.154,.107,.116,ink)
          label(j?'+':'-',s*(.919+j*.305),-.166,.272,.089,ivory)
        }
        screw(s*1.418,.172,.173,.05)
      }
      disc(0,0,.14,.682,.121,ink,grip)
      disc(0,0,.254,.615,.077,0x555961,metal)
      badge(0,0,.329,.452,fire)
      for(let j=0;j<6;j++)screw(Math.cos(j*tau/6)*.526,Math.sin(j*tau/6)*.526,.333,.059)
      for(let i=-5;i<=5;i++){
        box(i*.088,.714-.006*i*i,.135,.063,.103,.069,.019,Math.abs(i)>3?orange:fire,lit)
      }
    }
    ;({ps:controller,pc:keyboard,driving:wheel})[model]()
    if(vertices.length/10>65535)throw Error('Mesh exceeds the mobile index limit')
    return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
  }
  scope.MT93Gear={create,matrix,angles,sizes}
})(globalThis)
