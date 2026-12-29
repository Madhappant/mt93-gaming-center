'use strict'
// The canvas covers one square in the sticky stage. No external model or shader files.
;((scope)=>{
  const vertexSource=`
    attribute vec3 position, normal, tint;
    attribute float finish;
    uniform mat3 orientation;
    uniform vec3 placement;
    varying vec3 N, base, point;
    varying float surface;
    void main(){
      vec3 p=orientation*position;
      float w=1.0-p.z/8.0;
      gl_Position=vec4(p.xy*placement.z+placement.xy*w,-p.z*.2,w);
      N=orientation*normal;
      base=tint;
      surface=finish;
      point=position;
    }`
  const fragmentSource=`
    precision mediump float;
    varying vec3 N, base, point;
    varying float surface;
    uniform vec3 accent;
    void main(){
      vec3 n=normalize(N);
      float key=max(0.0,dot(n,vec3(-.43,.65,.63)));
      float shine=pow(max(0.0,dot(n,vec3(-.23,.43,.874))),abs(surface-1.)<.1?80.:31.);
      float edge=pow(1.0-min(abs(n.z),1.0),3.0);
      float bounce=pow(max(0.0,dot(n,vec3(.87,-.31,-.36))),3.0);
      float rim=pow(max(0.0,dot(n,vec3(-.93,.34,-.14))),4.0);
      float rough=abs(surface-2.)<.1?.075:.018;
      vec2 grain=gl_FragCoord.xy;
      float fleck=(fract(52.982*fract(dot(grain,vec2(.06711,.00584))))-.5)*rough;
      if(abs(surface-4.)<.1)fleck=.042*sin(167.*point.x)*sin(167.*point.y);
      float intensity=abs(surface-1.)<.1?.72:abs(surface-2.)<.1?.08:.205;
      vec3 color=base*(.29+key*.74+n.y*.06)+vec3(shine*intensity+rim*.58+edge*.148+fleck);
      color+=accent*(bounce*.91+max(0.,n.x)*edge*.56);
      if(abs(surface-3.)<.1)color=base*1.16;
      gl_FragColor=vec4(color,1.0);
    }`
  const colors={ps:[1,.23,.04],pc:[.03,.72,1],driving:[1,.46,.06]}
  function studio(canvas){
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'})
    if(!gl)return null
    const gear=scope.MT93Gear,meshes=new Map()
    const program=gl.createProgram()
    for(const [type,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.enable(gl.DEPTH_TEST)
    gl.clearColor(0,0,0,0)
    const attrib=['position','normal','tint','finish'].map(name=>gl.getAttribLocation(program,name))
    const uniform=name=>gl.getUniformLocation(program,name)
    const orientation=uniform('orientation'),placement=uniform('placement'),accent=uniform('accent')
    function upload(type,data){
      const buffer=gl.createBuffer()
      gl.bindBuffer(type,buffer)
      gl.bufferData(type,data,gl.STATIC_DRAW)
      return buffer
    }
    function prepare(id){
      if(meshes.has(id))return
      const {vertices,indices}=gear.create(id)
      meshes.set(id,{
        vbo:upload(gl.ARRAY_BUFFER,vertices),
        ibo:upload(gl.ELEMENT_ARRAY_BUFFER,indices),
        count:indices.length
      })
    }
    function draw(id,rotation,scale,x,y){
      const size=Math.min(1380,Math.ceil(canvas.clientWidth*Math.min(scope.devicePixelRatio||1,1.7)))
      if(!size||gl.isContextLost())return false
      if(canvas.width!==size||canvas.height!==size){
        canvas.width=size
        canvas.height=size
        gl.viewport(0,0,size,size)
      }
      prepare(id)
      const {vbo,ibo,count}=meshes.get(id)
      gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo)
      for(let i=0;i<4;i++){
        gl.enableVertexAttribArray(attrib[i])
        gl.vertexAttribPointer(attrib[i],i===3?1:3,gl.FLOAT,false,40,i*12)
      }
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix3fv(orientation,false,gear.matrix(rotation))
      gl.uniform3f(placement,x,y,scale*2/gear.sizes[id])
      gl.uniform3fv(accent,colors[id])
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0)
      return true
    }
    return {draw,prepare}
  }
  scope.createGearStudio=studio
})(globalThis)
