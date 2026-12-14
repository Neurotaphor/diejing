'use strict'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
const paths={
 film:'M3 5h18v14H3zM10 9l5 3-5 3z',home:'M3 10l9-8 9 8v11h-6v-8H9v8H3z',play:'M6 3l14 9-14 9z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',next:'M5 12h14m-6-6 6 6-6 6',
 reset:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M7 10l5-3 5 3v5l-5 3-5-3zM7 10l5 3 5-3m-5 3v5',
 top:'M4 6h16v12H4zM9 6v12m6-12v12m-6-6h6',restart:'M4 10a8.4 8.4 0 1 1 1.5 7M4 4v6h6',close:'M5 5l14 14M19 5 5 19',rotate:'M4 11a8 8 0 1 1 2 6M4 5v6h6M10 10h5v5h-5z'}
function icon(k){return '<svg viewBox="0 0 24 24" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
$$('i').forEach(i=>i.innerHTML=icon(i.dataset.icon))
const names={hybrid:'混合结构',steel:'全钢模块',response:'协同受力'}
const titles={hybrid:'混合结构布局',steel:'全钢模块组合',response:'协同变形原理'}
const model=$('#model'),R=createRenderer(model),{box,beam}=R,PI=Math.PI,half=PI/2
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>clamp(x)**2*(3-2*clamp(x)),mix=(a,b,u)=>a+(b-a)*u
const blue=0x356ed1,steel=0x234c95,light=0xcaddfb,orange=0xff7828,wall=0xff8136,sea=0x009f9a,purple=0x8342ce
let page='home',yaw=.55,pitch=.44,zoom=1,layout=0,edge=false,level=0,open=0,prior=null,
 activeF=0,scope=1,sel=1,steelPlan=0,turns=[],response=2,amplitude=.78,phase=0,run=false,paused=false,time=0,idx=0,
 duration=0,steps=[],anim=null,dirty=true,last=0,raf=0,drift=0,progress=0
const hf=6,sf=6,hs=1.36,sw=1.42,sd=3
// 四类标准层，只布置钢箱体、墙和连接。以中心点和局部转角记录模板。
function hybrid(id,side=false){
 const cells=[],cores=[]
 function cell(x,y,a){cells.push([x,y,a])}
 function core(x,y,w,d){cores.push([x,y,w,d])}
 if(id===0){
  core(side?4*sw:0,0,2.4,6.68)
  for(let j of [-1,1])for(let i=0;i<8;i++)cell(side?(i-4.5)*sw+.21:(i<4?-1:1)*(1.2+sw*(i<4?3.5-i:i-3.5)),j*1.84,0)
 }else if(id===1){
  core(0,0,sw*3,sw*3)
  for(let i=0;i<4;i++)for(let j=-1;j<=1;j++){
   let a=i*half,x=sw*j,y=1.5*(sw+1)
   cell(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),a)
  }
 }else{
  const k=id===2?2:4,lead=3.36
  core(0,0,3.02,3.02)
  for(let i=0;i<k;i++){
   let a=(id===2?-.23*PI+i*PI*.55:i*half+PI/4),co=Math.cos(a),si=Math.sin(a)
   for(let j of [-1,1])for(let t=0;t<(id===2?4:3);t++){
    let r=lead+sw*(t+.5),d=j*1.84;cell(co*r-si*d,si*r+co*d,a)
   }
  }
 }
 return {cells,cores,id,side}
}
function local(x,y,z,a){let co=Math.cos(a),si=Math.sin(a);return (dx,dy,dz)=>[x+co*dx-si*dy,y+si*dx+co*dy,z+dz]}
function cuboid(P,x,y,z,w,d,h,color,a){box(...P(x,y,z),w,d,h,color,a)}
function target(P,w,d,h,info){
 const c=[P(-w,-d,0),P(w,-d,0),P(w,d,0),P(-w,d,0),P(-w,-d,h),P(w,-d,h),P(w,d,h),P(-w,d,h)]
 for(let ids of [[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])R.target(ids.map(i=>c[i]),info)
}
function frame(x,y,z,a,scale,split=0,joints=false,detail=false){
 const P=local(x,y,z,a),e=scale,t=.068*e,w=.663*e,d=1.45*e,h=1.32*e
 const B=(x,y,z,w,d,h,c)=>cuboid(P,x,y,z,w,d,h,c,a)
 let rise=e*ease(split*1.9),apart=e*ease((split-.34)/.66)
 const top=h-.055*e+rise*.52+apart*.21,foot=.055*e-rise*.31,bar=detail?blue:steel
 B(0,0,.047*e-rise*.86-apart*.45,2*w-t,2*d-t,.06*e,light)
 for(let i of [-1,1]){
  for(let j of [-1,1]){
   B(i*(w+.24*apart),j*(d+.24*apart),h/2,t,t,h-.18*e,bar)
   if(detail)beam(P(i*(w+.51*apart),j*(d-.06),.11),P(i*(w+.51*apart),0,h-.11),.045,sea)
   if(joints)B(i*w,j*d,h+.015,.16,.16,.14,sea)
  }
  for(let k of [foot,top]){
   B(i*(w+.19*apart),0,k,t,2*d+t,.099*e,blue)
   B(0,i*(d+.19*apart),k,w*2-t,t,.099*e,blue)
  }
 }
 if(detail)for(let i of [-1,0,1])B(0,i*.72,top,.075+2*w,.047,.064,blue)
}
function tower(x,y,z,w,d,h,fade=1){
 const t=.15*fade
 for(let i of [-1,1]){
  box(x+i*(w-t)/2,y,z+h/2,t,d,h,wall)
  for(let j of [-1,1])box(x+i*w*.351,y+j*(d-t)/2,z+h/2,w*.245,t,h,orange)
  box(x,y+i*(d-t)/2,z+h-.12*fade,w,t,.24*fade,wall)
 }
 box(x, y+.17*d,z+h/2,w-t*2,.107*fade,h,wall)
}
function hybridModel(home){
 let cur=hybrid(home?1:layout,edge),old=prior||cur
 const p=prior?progress:1,u=ease((p-.17)/.58),sep=Math.sin(u*PI)
 const part=level===2,links=level===3
 if(part){frame(0,0,0,0,1,open,false,true);return}
 let k=level===0?1:0
 if(prior)k*=1-ease(p/.24)+ease((p-.73)/.27)
 const height=hs*(1+(hf-1)*k*(1+.35*open))
 const A=old.cores[0],B=cur.cores[0],C=A.map((a,i)=>mix(a,B[i],u))
 tower(...C.slice(0,2),0,C[2],C[3],height+.45)
 for(let j=0;j<Math.max(old.cells.length,cur.cells.length);j++){
  let a=old.cells[j],b=cur.cells[j],e=a?(b?1:1-ease(u*2)):ease((u-.42)/.58)
  if(e<.015)continue
  a=a||b;b=b||a
  let x=mix(a[0],b[0],u),y=mix(a[1],b[1],u),rot=a[2]+Math.atan2(Math.sin(b[2]-a[2]),Math.cos(b[2]-a[2]))*u
  const gap=1+open*.22+sep*.25
  x=(x-C[0])*gap+C[0];y=(y-C[1])*gap+C[1]
  for(let f=0;f<(level===0?hf:1);f++){
   let q=f?ease((k*hf-f+1)/1.5):1
   if(q<.02)continue
   const z=f*hs*(1+open*.35)+(1-q)*.65+sep*(j%4)*.55
   frame(x,y,z,rot,e*q,0,links)
   if(!home&&e*q>.8)target(local(x,y,z,rot),.69,1.47,1.34,{j,f})
   if(!prior&&open<.15){
    const cx=clamp(x,C[0]-C[2]/2,C[0]+C[2]/2),cy=clamp(y,C[1]-C[3]/2,C[1]+C[3]/2)
    let len=Math.hypot(cx-x,cy-y)
    let from=local(x,y,z,rot),key=links?purple:0x924d42
    if(cur.id===1||len<1.72){
     let along=cur.id===1?1.4:.62
     for(let m of [-1,1]){
      let rx=x+(cx-x)/len*along+(cy-y)/len*m*.5,ry=y+(cy-y)/len*along-(cx-x)/len*m*.5
      beam([rx,ry,z+1.25],[cx+(cy-y)/len*m*.5,cy-(cx-x)/len*m*.5,z+1.25],links?.17:.1,key)
     }
    }
    if(cur.id>=2&&j%(cur.id===2?4:3)===0){
     const tip=from(-.69,j%(cur.id===2?8:6)===0?1.42:-1.42,1.24)
     beam(tip,[clamp(tip[0],-1.45,1.45),clamp(tip[1],-1.45,1.45),z+1.24],links?.19:.115,key)
    }
   }
  }
 }
}
// 3 个 1:3 的箱体组成一个等边模块组。选择范围只影响手动操作。
function steelPattern(id){
 return Array.from({length:sf},(_,f)=>[0,1,2].map(j=>Number(id===1&&j===0||id===2&&j!==1||id===3&&j===1||id===4&&f%2===1)))
}
function steelModel(){
 let feat=0
 for(let f=0;f<sf;f++)for(let j=0;j<3;j++){
  let t=turns[f][j],a=half*t,g=Math.sin(PI*t),x=(j-1)*3,z=f*1.06+.83*g
  if(prior&&prior.steel){
   const r=prior.steel[f][j],v=ease((progress-.055*f)/.725)
   a=mix(r,t,v)*half;g=Math.abs(Math.sin(2*a));feat=Math.max(feat,g)
   z=f*1.06+(f+1)*.14*Math.sin(PI*progress)
   x*=1+.44*ease(progress/.2)*(1-ease((progress-.8)/.2))
  }
  const hot=j===sel&&(scope||f===activeF)
  const P=local(x,0,z,a),col=hot?orange:t?0x1c9ba5:blue
  target(P,1.5,1.5,1.05,{j,f})
  for(let m of [-1,0,1]){
   const B=(dx,dy,dz,w,d,h,k)=>cuboid(P,m+dx,dy,dz,w,d,h,k,a)
   B(0,0,.055,.954,2.95,.096,hot?0xffcc92:t?0x92dfdf:light)
   for(let l of [-1,1]){
    for(let q of [-1,1])B(.45*l,1.44*q,.53,.056,.056,.93,col)
    for(let h of [.077,.974]){
     B(.45*l,0,h,.057,2.94,.082,col)
     B(0,1.44*l,h,.9,.057,.082,col)
    }
   }
   if(f===sf-1)B(0,0,.965,.806,2.79,.022,hot?0xffc18b:t?0x90dbdd:0xc2dafa)
  }
 }
}
// 用两种归一化侧移曲线演示协调变形，不包含求解数据。
function deform(){
 let mode=response,amp=amplitude*(.5-.5*Math.cos(phase))*2.8
 const n=8,H=1.12,move=i=>{const t=i/n,b=t*t*(3-t)*.5,s=t*(2-t);return amp*(mode===0?b:mode===1?s:.46*b+.54*s)}
 const offset=mode===2?-1.18:0
 for(let i=0;i<n;i++){
  let x=move(i),X=move(i+1),z=i*H,Z=z+H
  if(mode!==1){
   for(let m of [-1,1])for(let k of [-1,1]){
    let a=offset+m*.7
    beam([x+a,k*.85,z],[X+a,k*.85,Z],.16,wall)
    beam([x+a,k*.85,z],[x+a,-k*.85,z],.145,orange)
    beam([X+a,k*.85,Z],[X+a,-k*.85,Z],.145,orange)
    if(k===1)R.prism(x+a+(X-x)/2,0,(z+Z)/2,[.14,0,0],[0,1.7,0],[X-x,0,H],wall)
    beam([X+offset-.7,k*.85,Z],[X+offset+.7,k*.85,Z],.16,orange)
   }
  }
  if(mode!==0){
   let center=mode===2?1.08:0
   for(let m of [-1,1])for(let k of [-1,1]){
    let a=center+m*1.15
    beam([a+x,k*.87,z],[a+X,k*.87,Z],.093,steel)
    beam([a+X,-.87,Z],[a+X,.87,Z],.1,blue)
    beam([center-1.15+X,k*.87,Z],[center+1.15+X,k*.87,Z],.1,blue)
    if(!i)beam([center-1.15,k*.87,0],[center+1.15,k*.87,0],.12,blue)
    if(mode===2)beam([offset+.7+X,k*.85,Z],[center-1.15+X,k*.87,Z],.15,sea)
   }
  }
 }
 let lo=mode===2?-1.98:mode===0?-.8:-1.2,hi=mode===2?2.28:-lo
 for(let x of [lo,hi])for(let j=0;j<30;j++)box(x,-.99,j*.3+.07,.033,.033,.15,0xa4b6cb)
 box((lo+hi)/2,0,-.11,hi-lo+.64,2.4,.18,0x92aacb)
 R.bound(hi+3,-1,9.2);R.bound(lo,1,0)
}
// 缩略平面由场景的同一组布置参数生成，始终与模板对应。
function tile(kind,k=0){
 const rect=(x,y,w,d,c,a=0)=>'<rect x="'+(x-w/2)+'" y="'+(y-d/2)+'" width="'+w+'" height="'+d+'" fill="'+c+'" stroke="white" stroke-width=".10" transform="rotate('+a*180/PI+' '+x+' '+y+')" />'
 let shapes='',width=12
 if(kind==='hybrid'){
  const cur=hybrid(k);width=[14,11.1,18,17][k]
  for(let [x,y,a] of cur.cells)shapes+=rect(x,y,1.42,3,'#3974db',a)
  for(let [x,y,w,h] of cur.cores)shapes+=rect(x,y,w,h,'#ff822a')
  if(k===2)shapes='<g transform="rotate(-42) translate(-3.6 0)">'+shapes+'</g>'
 }else if(kind==='steel'){
  width=10
  for(let f=0;f<(k===4?2:1);f++)for(let j=0;j<3;j++)for(let m=-1;m<=1;m++){
   let turn=steelPattern(k)[f][j]
   shapes+=rect(3*(j-1)+(turn?0:m),f*3.2+(k===4?-1.6:0)+(turn?m:0),turn?3:1,turn?1:3,turn?'#12a1ad':'#3974db')
  }
 }else{
  width=9
  shapes='<g fill="none" stroke-width=".46"><path stroke="#f17a25" d="M-3 3.3 Q-3 0 -1 -3.3 M-1.7 3.3 Q-1.7 0 .3 -3.3"/><path stroke="#2762cb" d="M-1 3.3 Q1 0 1 -3.3 H3.7 Q3.7 0 1.7 3.3ZM0 1.2h2.7M.7 -1h2.7"/></g>'
 }
 return '<svg class="plan" aria-hidden="true" viewBox="'+[-width/2,-width*.45,width,width*.9].join(' ')+'">'+shapes+'</svg>'
}
const ids=Object.keys(names)
$('#entries').innerHTML=ids.map((p,k)=>'<button class="entry" data-route="'+p+'">'+tile(p,[1,2,0][k])+names[p]+'<i>'+icon('next')+'</i></button>').join('')
$('nav').innerHTML=ids.map(p=>'<button data-route="'+p+'">'+names[p]+'</button>').join('')
function buttons(type,key,labels,choice){
 return '<div class="'+type+'">'+labels.map((v,i)=>'<button data-key="'+key+'" data-index="'+i+'" aria-pressed="'+(choice===i)+'">'+(type==='choices'?tile(page,i):'')+v+'</button>').join('')+'</div>'
}
function range(label,name,v){return '<label class="range">'+label+'<input type="range" min="0" max="100" data-range="'+name+'" value="'+Math.round(v*100)+'"></label>'}
function update(){
 $('#tools h2').textContent=titles[page]||''
 let out=''
 if(page==='hybrid'){
  out=buttons('choices','layout',['走廊式','围筒式','双翼式','多翼式'],layout)+buttons('row','level',['整楼','标准层','单元','连接'],level)
  if(level===3)out+='<div class="manual"><strong style="color:#007975">M2M 模块间</strong><strong style="color:#7646bc">M2C 模块与墙</strong></div>'
  else out+='<div id="context">'+(layout===0&&level!==2?buttons('row','edge',['剪力墙中置','剪力墙端置'],Number(edge)):'')+range(level===2?'构件拆解':'拆解程度','open',open)+'</div>'
 }else if(page==='steel'){
  out=buttons('choices','plan',['平行','单端交错','两端交错','中部交错','竖向交错'],steelPlan)
  out+=buttons('row','group',['左端组','中部组','右端组'],sel)
  out+='<div class="manual">'+buttons('row','scope',['第 '+(activeF+1)+' 层','整楼'],scope)+'<button class="action" data-key="rotate"><i>'+icon('rotate')+'</i>旋转 90°</button></div>'
 }else if(page==='response'){
  out=buttons('row','response',['核心筒','钢模块','混合结构'],response)
  out+='<p id="explain">'+['核心筒以弯曲变形为主，向上逐渐弯曲。','钢模块子体系以剪切变形为主，层间发生相对侧移。','连接传递水平作用，核心筒和钢模块共同变形。'][response]+'</p>'
  out+=range('变形幅度','amp',amplitude)
 }
 $('#options').innerHTML=out
 playback()
}
function playback(){
 $('#tour').innerHTML='<i>'+icon(run?'pause':'play')+'</i>'+(run?'暂停体验':paused?'继续体验':'一键体验')
 $('#tour').style.setProperty('--progress',run||paused?100*time/duration+'%':'0%')
}
function animate(){dirty=true;if(!raf)raf=requestAnimationFrame(tick)}
function tween(sec,fn,end){
 anim={sec,fn,end,t:0};progress=0;animate()
}
function done(){
 if(anim){const a=anim;anim=null;a.fn(1);a.end?.()}
 prior=null;progress=1
}
function viewpoint(a,p,l=1,sec=.66){
 done();let y=yaw,k=pitch,z=zoom
 const diff=Math.atan2(Math.sin(a-y),Math.cos(a-y))
 tween(sec,t=>{let u=ease(t);yaw=y+diff*u;pitch=mix(k,p,u);zoom=mix(z,l,u)})
}
function change(id,side=false){
 done()
 if(level>1||layout===id&&edge===side){level=0;open=0;layout=id;edge=side;viewpoint(.52,.46);update();return}
 prior=hybrid(layout,edge);layout=id;edge=side;open=0
 let p=pitch,z=zoom,start=yaw
 tween(2.65,t=>{progress=t;pitch=mix(p,.48,ease(t))+.64*Math.sin(t*PI);zoom=mix(z,1,ease(4*t));yaw=start+.15*Math.sin(t*PI)},()=>prior=null)
 update()
}
function splitTo(amount){done();let start=open;tween(1.45,t=>{open=mix(start,amount,ease(t));let i=$('[data-range="open"]');if(i)i.value=100*open})}
function setLevel(i){
 done();level=i;open=0;zoom=1
 if(i===2){pitch=.34;yaw=.72;splitTo(1)}
 else if(i===3){pitch=.68;yaw=.48}
 else{pitch=i===1?.86:.44;yaw=.53}
 update();animate()
}
function arrange(next,k){
 done();prior={steel:turns};turns=next;steelPlan=k;tween(1.42,t=>progress=t,()=>prior=null);update()
}
function rotateGroup(){
 const to=1-turns[activeF][sel],newState=turns.map((a,f)=>a.map((v,i)=>i===sel&&(scope||f===activeF)?to:v))
 let id=[0,1,2,3,4].find(i=>JSON.stringify(steelPattern(i))===JSON.stringify(newState))
 arrange(newState,id??-1)
}
function reset(){
 anim=null;prior=null;progress=1;run=paused=false;time=idx=0
 layout=page==='hybrid'?0:1;edge=false;level=0;open=0;turns=steelPattern(0);sel=1;scope=1;activeF=sf-1;steelPlan=0;response=2;amplitude=.78;phase=2.4
 yaw=page==='response'?.3:page==='steel'?.48:.56;pitch=page==='response'?.18:page==='steel'?.57:.44;zoom=1;drift=0;touched=false
 update();animate()
}
function visit(to){
 page=names[to]?to:'home'
 document.body.dataset.page=page
 const home=page==='home'
 $('#film').hidden=$('#home').hidden=!home
 $('nav').hidden=$('#back').hidden=$('#tools').hidden=home
 $$('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.route===page))
 $('#stage').style.setProperty('--shadow',page==='response'?'.25':'1')
 $('#top').hidden=page==='response'
 reset()
}
function route(p){if(location.hash!=='#'+p)location.hash=p;else visit(p)}
window.addEventListener('hashchange',()=>visit(location.hash.slice(1)))
$$('[data-route]').forEach(el=>el.onclick=()=>route(el.dataset.route))
$('#brand').onclick=$('#back').onclick=()=>route('home')
function interrupt(cancel=true){
 if(run){run=false;paused=true}
 if(cancel){paused=false;done()}
 playback();animate()
}
$('#options').onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 interrupt();const k=b.dataset.key,n=+b.dataset.index
 if(k==='level')setLevel(n)
 if(k==='layout'){if(level>1){level=0;open=0}change(n)}
 if(k==='edge')change(0,!!n)
 if(k==='plan'){sel=[1,0,2,1,1][n];arrange(steelPattern(n),n)}
 if(k==='scope')scope=n
 if(k==='group')sel=n
 if(k==='rotate'){if(sel<0)sel=1;rotateGroup()}
 if(k==='response'){response=n;phase=PI;viewpoint(.27,.15)}
 update()
}
$('#options').oninput=e=>{
 let v=e.target.value/100;interrupt();if(e.target.dataset.range==='open')open=v;else{amplitude=v;phase=PI}
}
$('#restart').onclick=reset
$('#reset').onclick=()=>{interrupt();viewpoint(page==='response'?.26:.53,page==='response'?.18:.46)}
$('#top').onclick=()=>{interrupt();viewpoint(0,half-.003)}
// 演示直接驱动当前场景。暂停保留时间轴，修改模板后交回手动模式。
function start(){
 reset();run=true
 if(page==='hybrid'){
  duration=24
  steps=[[0,()=>viewpoint(.07,.82,1,1.3)],[1.6,()=>change(0,true)],[4.5,()=>change(1)],[7.55,()=>change(2)],[10.6,()=>change(3)],[13.7,()=>{setLevel(1);splitTo(.9)}],[16,()=>setLevel(2)],[18.6,()=>splitTo(0)],[20.45,()=>{layout=1;setLevel(3)}],[22.6,()=>setLevel(0)]]
 }else if(page==='steel'){
  duration=18
  steps=[[0,()=>viewpoint(.24,1.05,1,1.3)],[1.55,()=>{sel=0;rotateGroup()}],[4.4,()=>{sel=2;rotateGroup()}],[7.2,()=>{sel=1;arrange(steelPattern(3),3)}],[10.1,()=>{sel=-1;arrange(steelPattern(4),4)}],[12.4,()=>viewpoint(.69,.34,1,1.9)],[15,()=>arrange(steelPattern(0),0)]]
 }else{
  duration=15;steps=[0,1,2].map(i=>[5*i,()=>{response=i;update()}])
 }
 playback();animate()
}
$('#tour').onclick=()=>{
 if(run){run=false;paused=true;playback()}
 else if(paused){run=true;paused=false;playback();animate()}
 else start()
}
function tick(now){
 raf=0
 let dt=last?clamp((now-last)*.001,0,.078):0;last=now
 if(run){
  time+=dt
  while(idx<steps.length&&time>=steps[idx][0])steps[idx++][1]()
  if(page==='response')phase=.4+5.45*(time%5)/5
  $('#tour').style.setProperty('--progress',100*time/duration+'%')
  if(time>=duration){run=false;paused=false;phase=2.55;playback()}
 }
 if(anim&&!paused){
  const a=anim;a.t+=dt;a.fn(clamp(a.t/a.sec));if(a.t>=a.sec){anim=null;a.end?.()}
 }
 if(page==='home'&&!touched&&!matchMedia('(prefers-reduced-motion: reduce)').matches)drift+=dt*.14
 R.begin(yaw+drift,pitch,zoom)
 if(page==='steel')steelModel();else if(page==='response')deform();else hybridModel(page==='home')
 R.finish(page==='home'?.82:page==='response'?.78:.84,!!anim&&!paused)
 if(run||anim&&!paused||page==='home'&&!touched&&!matchMedia('(prefers-reduced-motion: reduce)').matches)animate()
 else last=0
}
let pointers=new Map(),startPoint=null,moved=false,touched=false
const span=()=>{let [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
model.onpointerdown=e=>{
 if(page==='home'){touched=true;yaw+=drift;drift=0}
 if(run)interrupt(false)
 model.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(pointers.size===1){moved=false;startPoint=[e.clientX,e.clientY]}else moved=true
}
model.onpointermove=e=>{
 let old=pointers.get(e.pointerId);if(!old)return
 let before=pointers.size===2?span():0
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(before){zoom=clamp(zoom*span()/before,.55,3.5)}
 else if(pointers.size===1){
  if(Math.hypot(startPoint[0]-e.clientX,startPoint[1]-e.clientY)>4)moved=true
  if(moved){yaw+=(e.clientX-old.x)*.009;pitch=clamp(pitch+(e.clientY-old.y)*.007,.02,half-.003)}
 }
 animate()
}
model.onpointerup=e=>{
 pointers.delete(e.pointerId)
 if(moved||page==='home'||paused||anim)return
 let rect=model.getBoundingClientRect(),a=R.pick(e.clientX-rect.left,e.clientY-rect.top)
 if(!a)return
 if(page==='steel'){sel=a.j;activeF=a.f;update();animate()}
 if(page==='hybrid'&&level<2)setLevel(level+1)
}
model.onpointercancel=e=>{pointers.delete(e.pointerId);moved=true}
model.onwheel=e=>{e.preventDefault();if(run)interrupt(false);zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.55,3.5);animate()}
model.onkeydown=e=>{if(!e.key.startsWith('Arrow'))return;e.preventDefault();if(run)interrupt(false);if(e.key==='ArrowLeft')yaw-=.15;if(e.key==='ArrowRight')yaw+=.15;pitch=clamp(pitch+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),.03,half-.003);animate()}
const movie=$('#movie'),dialog=$('#cinema')
$('#film').onclick=()=>{dialog.showModal();movie.play().catch(()=>{})}
$('#dismiss').onclick=()=>dialog.close();dialog.onclose=()=>movie.pause()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
const intro=$('#intro'),opening=$('#intro video')
function dismiss(){
 if(intro.hidden)return;intro.style.opacity='0';intro.style.pointerEvents='none'
 try{localStorage.setItem('dyq-welcome-1','1')}catch{}
 setTimeout(()=>{intro.hidden=true;opening.pause();document.querySelector('main').inert=false;$('header').inert=false},235)
}
let show=true
try{show=!localStorage.getItem('dyq-welcome-1')}catch{}
if(show&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 intro.hidden=false;document.querySelector('main').inert=$('header').inert=true
 $('#skip').onclick=dismiss;opening.muted=true;opening.src='brand.mp4';opening.playbackRate=1.65;opening.onended=dismiss;opening.play().catch(()=>setTimeout(dismiss,950));setTimeout(dismiss,2700)
}
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!intro.hidden)dismiss()})
new ResizeObserver(animate).observe($('#stage'))
visit(location.hash.slice(1))
