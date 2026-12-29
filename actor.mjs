// Coordinates in the master 1672 × 941 scene. The canvas starts at (10, 84).
const points=[[313,519,-.06],[330,573,.02],[355,628,.20],[410,677,.26],[489,706,.14],[576,716,.06],[664,716,-.04],[749,707,-.14],[819,679,-.26],[868,629,-.21],[888,574,-.06],[901,520,.04]]
const tooth=new Path2D('M-39 23 C-38 4 -36 -29 -20 -39 C-7 -48 14 -47 26 -38 C42 -27 43 18 36 35 C31 50 -27 49 -35 38 Q-40 33 -39 23Z')
export function createActor(stage,onPress) {
 const canvas=stage.querySelector('canvas'),ctx=canvas.getContext('2d')
 const pressed=new Map(),frames={}
 let mode='open',blink=false,enabled=false,ready=false,raf=0,gaze=0
 const buttons=points.map(([x,y],i)=>{
   const b=document.createElement('button')
   b.className='tooth'
   b.setAttribute('aria-label','Зуб '+(i+1))
   b.disabled=true
   b.style.left=(x-10)/10.8+'%'
   b.style.top=(y-84)/8.44+'%'
   b.onclick=()=>onPress(i)
   stage.append(b)
   return b
 })
 // Follow each pose in canvas coordinates. Offset shadows give a feathered
 // alpha edge even where Safari has no CanvasRenderingContext2D.filter.
 const poses={
   base:'C187 278 234 175 368 159 C379 139 377 91 410 52 C461 -6 527 12 584 78 C615 42 637 13 687 13 C761 14 785 82 800 149 C936 161 1019 297 947 362 C944 412 975 475 942 579',
   closed:'Q288 251 414 236 Q478 190 544 238 L605 256 Q692 174 774 258 C885 286 1018 432 945 587',
   snap:'Q280 328 361 354 C381 226 505 168 585 286 C662 173 794 226 818 355 C932 347 1021 473 945 587'
 }
 function matte(head){
   const layer=document.createElement('canvas')
   layer.width=1080;layer.height=844
   const c=layer.getContext('2d')
   const outline=new Path2D('M91 549 C-42 445 38 258 124 255 C154 252 167 274 143 299 Q87 351 158 387 Q186 363 224 350 '+head+
     ' Q965 604 972 634 Q1031 663 1025 737 Q1017 772 850 759 Q600 818 323 774 Q114 806 136 703 C47 699 46 631 91 549Z')
   c.translate(-1400,0)
   c.shadowOffsetX=1400
   c.shadowColor='black'
   c.shadowBlur=5
   c.fill(outline)
   // Retain the soft contact shadows under the belly and feet.
   c.shadowBlur=25
   c.beginPath()
   c.ellipse(580,746,444,49,0,0,2*Math.PI)
   c.ellipse(186,686,113,31,0,0,2*Math.PI)
   c.fill()
   return layer
 }
 const masks=Object.fromEntries(Object.entries(poses).map(([key,path])=>[key,matte(path)]))
 function draw(now=performance.now()){
  if(!ready)return
  ctx.setTransform(1,0,0,1,-10,-84)
  const closed=mode==='closed'||mode==='snap'
  const frame=closed?mode:'base'
  ctx.drawImage(frames[frame],10,84)
  ctx.globalCompositeOperation='destination-in'
  ctx.drawImage(masks[frame],10,84)
  ctx.globalCompositeOperation='source-over'
  if(closed)return
  if(blink||mode==='blink'){
    ctx.save();ctx.beginPath();ctx.ellipse(602,213,189,76,0,0,Math.PI*2);ctx.clip()
    ctx.drawImage(frames.blink,395,134);ctx.restore()
  }else if(gaze>0){
    // Shift only the pupils within the boundaries of the eyes.
    for(const [x,y] of [[551,215],[724,213]]){
      ctx.save();ctx.beginPath();ctx.ellipse(x-8,y,33,29,0,0,Math.PI*2);ctx.clip()
      ctx.drawImage(frames.base,10-gaze,84);ctx.restore()
    }
  }
  for(const i of [0,11,1,10,2,9,3,8,4,7,5,6]){
    const [x,y,angle]=points[i], t=pressed.has(i)?Math.min(1,Math.max(0,(now-pressed.get(i))/230)):0
    const d=1-(1-t)**3
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(.96,.9)
    ctx.shadowColor='#340c00a8';ctx.shadowBlur=10;ctx.shadowOffsetY=4
    ctx.beginPath();ctx.ellipse(0,30,38,16,0,0,Math.PI*2);ctx.fillStyle='#602516';ctx.fill()
    ctx.shadowColor='transparent'
    ctx.beginPath();ctx.moveTo(-48,-60);ctx.lineTo(48,-60);ctx.lineTo(48,21);ctx.bezierCurveTo(43,56,-43,56,-48,21);ctx.closePath();ctx.clip()
    ctx.translate(0,71*d);ctx.clip(tooth);ctx.drawImage(frames.tooth,-42,-50)
    if(d){ctx.fillStyle='rgba(65,20,0,'+(d*.37)+')';ctx.fillRect(-45,-51,90,105)}
    ctx.restore()
  }
 }
 function hit(e){
   if(!enabled)return -1
   const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*1080/r.width+10,y=(e.clientY-r.top)*844/r.height+84
   let distance=57,idx=-1
   points.forEach(([a,b],i)=>{const d=Math.hypot(a-x,b-y);if(d<distance){distance=d;idx=i}})
   return pressed.has(idx)?-1:idx
 }
 canvas.onpointermove=e=>canvas.style.cursor=hit(e)>=0?'pointer':'auto'
 canvas.onclick=e=>{const i=hit(e);if(i>=0)onPress(i)}
 function activate(value){
   enabled=value
   buttons.forEach((b,i)=>b.disabled=!enabled||pressed.has(i))
   canvas.style.cursor='auto'
 }
 function idle(){
   if(mode==='open'&&!document.hidden){
     blink=true;draw()
     setTimeout(()=>{blink=false;gaze=gaze?0:5;draw()},115)
   }
   setTimeout(idle,2800+Math.random()*2500)
 }
 const loaded=Promise.all(['base','tooth','blink','snap','closed'].map(async name=>{
   const img=frames[name]=new Image()
   img.src='assets/'+name+'.webp'
   await img.decode()
 })).then(()=>{ready=true;draw();idle()})
 return { loaded,activate,
   pose(pose){mode=pose;draw()},
   reset(){cancelAnimationFrame(raf);pressed.clear();mode='open';activate(false);draw()},
   lower(i){
     const start=performance.now()
     pressed.set(i,start)
     function animate(now){draw(now);if(now-start<240)raf=requestAnimationFrame(animate)}
     raf=requestAnimationFrame(animate)
   }
 }
}
