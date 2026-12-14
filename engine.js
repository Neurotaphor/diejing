'use strict'
// 正交投影与沿局部轴绘制的箱形构件。坐标表示几何比例，不输出工程计算结果。
function createRenderer(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:false})
 const pen=gl?null:canvas.getContext('2d')
 const buffer=new Float32Array(16000*15)
 let n=0,prog,inst,width,height,yaw,pitch,zoom,scale,ox,oy,c,s,u,v,points=[],hit=[],tag=null
 let bounds=[0,0,0,0],lastScale=0,lastX,lastY
 if(gl){
  prog=gl.createProgram()
  function add(type,str){
   const sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+str);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(prog,sh)
  }
  add(gl.VERTEX_SHADER,`
  layout(location=0) in vec3 unit;
  layout(location=1) in vec3 center;
  layout(location=2) in vec3 x;
  layout(location=3) in vec3 y;
  layout(location=4) in vec3 z;
  layout(location=5) in vec3 rgb;
  layout(location=6) in vec3 norm;
  uniform vec4 lens;
  uniform vec4 frame;
  out vec3 color;
  void main(){
   vec3 a=center+mat3(x,y,z)*unit;
   vec2 xy=vec2(dot(lens.xy,a.xy),lens.y*a.x-lens.x*a.y);
   float h=lens.z*xy.y-lens.w*a.z;
   gl_Position=vec4(frame.xy*vec2(xy.x,-h)+frame.zw,-(lens.w*xy.y+lens.z*a.z)/150.,1.);
   vec3 normal=normalize(mat3(x,y,z)*norm);
   float k=.81+.19*dot(normal,vec3(-.57,-.62,.78));
   color=rgb*k+max(0.,normal.z)*.048;
  }`)
  add(gl.FRAGMENT_SHADER,'in vec3 color;out vec4 col;void main(){col=vec4(color,1.);}')
  gl.linkProgram(prog);gl.useProgram(prog);gl.enable(gl.DEPTH_TEST)
  const vertices=[]
  for(let i=0;i<3;i++)for(let d of [-1,1])for(let [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
    let pt=[0,0,0],norm=[0,0,0];norm[i]=d;pt[i]=d/2;pt[(i+1)%3]=a-.5;pt[(i+2)%3]=b-.5;vertices.push(...pt,...norm)
  }
  function attr(i,stride,start,step=0){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,stride*4,start*4);gl.vertexAttribDivisor(i,step)}
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);attr(0,6,0);attr(6,6,3)
  inst=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,inst);for(let i=1;i<=5;i++)attr(i,15,(i-1)*3,1)
 }
 function begin(a,b,z){
  n=0;points=[];hit=[];tag=null;yaw=a;pitch=b;zoom=z;c=Math.cos(a);s=Math.sin(a);u=Math.sin(b);v=Math.cos(b)
  bounds=[1e4,1e4,-1e4,-1e4]
  width=canvas.clientWidth;height=canvas.clientHeight
  const d=Math.min(2.4,devicePixelRatio||1,2000/Math.max(width,height))
  if(canvas.width!==Math.round(width*d)||canvas.height!==Math.round(height*d)){canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);lastScale=0}
 }
 function project(x,y,z){return [x*c+y*s,(x*s-y*c)*u-v*z,(x*s-y*c)*v+u*z]}
 function bound(x,y,z){
  const a=x*c+y*s,b=(x*s-y*c)*u-v*z
  bounds[0]=Math.min(bounds[0],a);bounds[1]=Math.min(bounds[1],b);bounds[2]=Math.max(bounds[2],a);bounds[3]=Math.max(bounds[3],b)
 }
 function prism(x,y,z,a,b,h,col){
  if(n+15>=buffer.length)return
  buffer[n++]=x;buffer[n++]=y;buffer[n++]=z
  for(let q of [a,b,h])for(let i=0;i<3;i++)buffer[n++]=q[i]
  buffer[n++]=(col>>16)/255;buffer[n++]=(col>>8&255)/255;buffer[n++]=(col&255)/255
  const r=.5*(Math.abs(a[0])+Math.abs(b[0])+Math.abs(h[0])),t=.5*(Math.abs(a[1])+Math.abs(b[1])+Math.abs(h[1])),j=.5*(Math.abs(a[2])+Math.abs(b[2])+Math.abs(h[2]))
  bound(x-r,y-t,z-j);bound(x+r,y+t,z+j);bound(x+r,y-t,z-j);bound(x-r,y+t,z+j)
  if(!gl){
   const verts=[]
   for(let i=0;i<8;i++)verts.push(project(...[x,y,z].map((k,d)=>k+((i&1)?.5:-.5)*a[d]+((i&2)?.5:-.5)*b[d]+((i&4)?.5:-.5)*h[d])))
   for(let [i,ids] of [[0,[0,1,3,2]],[1,[0,1,5,4]],[2,[0,2,6,4]]]){
    let m=[4,2,1][i],front=verts[m][2]>verts[0][2],q=ids.map(k=>verts[k+(front?m:0)])
    points.push([q.reduce((l,p)=>l+p[2],0)/4,q,'rgb('+[16,8,0].map(b=>Math.round(((col>>b)&255)*[1,.88,.69][i])).join(',')+')'])
   }
  }
 }
 function box(x,y,z,w,d,h,col,angle=0){
  if(Math.min(w,d,h)<.002)return
  let co=Math.cos(angle),si=Math.sin(angle)
  prism(x,y,z,[co*w,si*w,0],[-si*d,co*d,0],[0,0,h],col)
 }
 function beam(A,B,r,col){
  let [x,y,z]=B.map((m,i)=>m-A[i]),len=Math.hypot(x,y,z),k=Math.hypot(x,y)
  if(len<.002)return
  if(k<.00001)return box(A[0],A[1],(A[2]+B[2])/2,r,r,len,col)
  prism(A[0]+x/2,A[1]+y/2,A[2]+z/2,[-y*r/k,x*r/k,0],[-x*z*r/k/len,-y*z*r/k/len,k*r/len],[x,y,z],col)
 }
 function target(corners,info){hit.push({v:corners.map(p=>project(...p)),info})}
 function pick(x,y){
  x=(x-ox)/scale;y=(y-oy)/scale;let winner=null,max=-Infinity
  for(let {v,info} of hit){
   let inn=false;for(let i=0,j=v.length-1;i<v.length;j=i++){
    let a=v[i],b=v[j];if((a[1]>y)!=(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inn=!inn
   }
   if(inn){let z=v.reduce((d,p)=>d+p[2],0)/v.length;if(z>max){winner=info;max=z}}
  }return winner
 }
 function finish(fit=.84,smooth=false){
  if(!width||!height||!n)return
  let [x,y,X,Y]=bounds
  const k=fit*Math.min(width/Math.max(.1,X-x),height/Math.max(.1,Y-y)),f=lastScale&&smooth?.28:1
  lastScale+=(k-lastScale)*f
  lastX=f===1?(x+X)/2:lastX+((x+X)/2-lastX)*f;lastY=f===1?(y+Y)/2:lastY+((y+Y)/2-lastY)*f
  scale=lastScale*zoom;ox=width/2-lastX*scale;oy=height*.49-lastY*scale
  if(gl){
   gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.uniform4f(gl.getUniformLocation(prog,'lens'),c,s,u,v)
   gl.uniform4f(gl.getUniformLocation(prog,'frame'),2*scale/width,2*scale/height,2*ox/width-1,1-2*oy/height)
   gl.bufferData(gl.ARRAY_BUFFER,buffer.subarray(0,n),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,36,n/15)
  }else{
   const d=canvas.width/width;pen.setTransform(d,0,0,d,0,0);pen.clearRect(0,0,width,height)
   for(let [,q,color] of points.sort((a,b)=>a[0]-b[0])){pen.fillStyle=color;pen.beginPath();for(let a of q)pen.lineTo(ox+a[0]*scale,oy+a[1]*scale);pen.fill()}
  }
 }
 return {box,beam,prism,begin,finish,target,pick,bound,gl:!!gl}
}
