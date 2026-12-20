import {works} from './paintings.js'
import {Gallery,clamp,ease,mix} from './projection.js'
import {Score} from './score.js'

const el=id=>document.getElementById(id)
const stage=el('stage'),scene=new Gallery(el('gallery'),el('dust'))
const intro=el('intro'), caption=el('caption'),endcard=el('endcard')
const timeline=el('timeline'),hit=el('paintingHit'), enter=el('enter'),play=el('play')
const index=el('paintings'),detail=el('artwork')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const score=new Score()
let pos=0,goal=0,selected=-1,ready=false,playing=false,seek=null,meters=[],thumbs=[]
let last=0,lastAir=0,raf=0,resizeFrame=0,writing=false
let seconds=0,applied=-1,loadNumber=0
const maxScroll=()=>Math.max(1,document.documentElement.scrollHeight-innerHeight)
const overlay=()=>index.open||detail.open
if('scrollRestoration' in history)history.scrollRestoration='manual'

for(const [i,w] of works.entries()){
  const b=document.createElement('button')
  b.dataset.title=w.title
  b.setAttribute('aria-label','Go to '+w.title)
  b.append(document.createElement('i'))
  b.onclick=()=>jump(i+1)
  timeline.append(b)
  meters.push(b)
  const entry=document.createElement('button')
  entry.innerHTML='<figure><img alt="" src="'+w.src+'"></figure><span>'+w.title+'<small>'+w.year+'</small></span>'
  entry.onclick=()=>{index.close();jump(i+1,true)}
  el('indexGrid').append(entry)
  thumbs.push(entry)
}
function alpha(node,value) {
  node.style.opacity=value
  node.inert=value<.52
}
function pick(idx){
  if(selected===idx)return
  selected=idx
  const w=works[idx]
  caption.querySelector('h2').textContent=w.title
  caption.querySelector('.year').textContent=w.year+'   ·   '+w.medium
  caption.querySelector('.line').textContent=w.line
  hit.setAttribute('aria-label','See '+w.title+' in full')
  el('announcement').textContent=w.title+', '+w.year+'. '+w.alt
  meters.forEach((b,i)=>{
    b.setAttribute('aria-current',i===idx?'true':'false')
    thumbs[i].setAttribute('aria-current',i===idx?'true':'false')
  })
  score.scene(idx)
}
function paint(){
  if(!ready)return
  const t=motion.matches?Math.round(pos):pos
  if(applied===t)return
  applied=t
  const {idx,cam}=scene.render(t)
  pick(idx)
  const front=1-ease(.025,.35,t)
  const back=ease(6.6,6.99,t)
  const info=ease(.55,.93,t)*(1-ease(6.13,6.49,t))*(1-ease(.11,.29,Math.abs(t-idx-1)))
  alpha(intro,front);alpha(endcard,back);alpha(caption,info)
  el('scrim').style.opacity=info
  alpha(enter,playing?0:1-ease(.018,.19,t))
  alpha(timeline,playing?1:ease(.19,.52,t))
  const u=pos>=6?(5+.5*(pos-5)):pos<1?pos*.5:pos-.5
  meters.forEach((b,i)=>b.firstChild.style.transform='scaleX('+clamp(u-i)+')')
  const k=scene.ratio
  hit.disabled=cam.fly>.01
  hit.style.display=hit.disabled?'none':'block'
  hit.style.left=(cam.cx-cam.ww*.5)/k+'px'
  hit.style.top=(cam.cy-cam.hh*.5)/k+'px'
  hit.style.width=cam.ww/k+'px'
  hit.style.height=cam.hh/k+'px'
  if(!playing)playLabel()
}
function place(t){
  const next=clamp(t,0,7)*maxScroll()/7
  writing=next
  scrollTo(0,next)
}
function playLabel(){
  const ending=pos>=6.99
  const label=playing?'Pause film':ending?'Play again':'Play film'
  if(el('playLabel').textContent!==label){
    el('playLabel').textContent=label
    play.setAttribute('aria-label',label)
    play.title=label
  }
  play.classList.toggle('playing',playing)
}
const duration=56
function film(clock){
  // Stretch the viewing time at each complete canvas. Move continuously through the paint.
  const part=clamp(clock/8,0,7),whole=Math.floor(part),f=part-whole
  if(whole===0)return ease(.07,.83,f)
  if(whole===6)return 6+ease(.19,.9,f)
  if(whole===7)return 7
  return whole+ease(.19,.83,f)
}
function timeAt(t){
  if(t<=0)return 0
  if(Math.abs(Math.round(t)-t)<.006)return Math.round(t)*8
  let a=0,b=duration
  for(let n=0;n<16;n++){let mid=(a+b)*.5;if(film(mid)<t)a=mid;else b=mid}
  return (a+b)*.5
}
function stop(){
  seek=null
  if(playing){playing=false;applied=-1;playLabel();paint()}
}
function togglePlay(){
  if(!ready)return
  if(playing){stop();return}
  if(pos>=6.99)goal=pos=0
  seek=null
  playing=true
  seconds=timeAt(pos)
  applied=-1;playLabel();wake()
}
function jump(t,immediate=false) {
  stop()
  const to=clamp(t,0,7)
  if(motion.matches||immediate||Math.abs(pos-to)>1.35){
    goal=pos=to
    place(to);paint();wake()
  }else{
    seek={from:pos,to,start:performance.now(),duration:clamp(1250*Math.abs(to-pos),360,1280)}
    wake()
  }
}
function animate(now){
  raf=0
  if(!ready||document.hidden||overlay())return
  const delta=Math.min(100,Math.max(0,now-last))
  last=now
  if(playing){
    seconds+=delta/1000
    goal=pos=film(seconds)
    place(pos)
    if(seconds>=duration)stop()
  }else if(seek){
    const t=clamp((now-seek.start)/seek.duration)
    goal=pos=mix(seek.from,seek.to,ease(0,1,t))
    place(pos)
    if(t===1)seek=null
  }else{
    pos=mix(pos,goal,motion.matches?1:1-Math.exp(-delta*.012))
    if(Math.abs(pos-goal)<.00033)pos=goal
  }
  paint()
  const moving=playing||!!seek||Math.abs(pos-goal)>.00025
  if(!motion.matches&&(moving||now-lastAir>42)){
    scene.atmosphere(now);lastAir=now
  }
  if(moving||!motion.matches)wake()
}
function wake(){if(!raf&&ready&&!overlay()&&!document.hidden)raf=requestAnimationFrame(animate)}
function intervene(){if(seek||playing){stop();writing=false}}
addEventListener('wheel',intervene,{passive:true})
addEventListener('touchstart',ev=>{
  if(!ev.target.closest('header,footer'))intervene()
},{passive:true})
addEventListener('scroll',()=>{
  if(overlay()||resizeFrame||!ready)return
  if(writing!==false&&Math.abs(scrollY-writing)<1.6)return
  writing=false
  if(seek||playing)stop()
  goal=clamp(7*scrollY/maxScroll(),0,7);wake()
},{passive:true})
function step(dir) {
  const x=seek?seek.to:goal
  jump(dir>0?Math.floor(x+.04)+1:Math.ceil(x-.04)-1)
}
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||overlay())return
  switch(e.key){
    case ' ': if(e.target.closest('a,button'))return;togglePlay();break
    case 'ArrowRight':case 'ArrowDown':case 'PageDown':step(1);break
    case 'ArrowLeft':case 'ArrowUp':case 'PageUp':step(-1);break
    case 'Home':jump(0);break
    case 'End':jump(7);break
    case 'Escape':if(playing)stop();else return;break
    default:return
  }
  e.preventDefault()
})
play.onclick=togglePlay
enter.onclick=()=>jump(1)
el('browse').onclick=()=>{stop();index.showModal()}
el('restart').onclick=()=>{index.close();jump(0,true)}
hit.onclick=el('detail').onclick=()=>{
  stop()
  const w=works[Math.max(0,selected)]
  const image=scene.photos[Math.max(0,selected)]
  if(image){el('photo').width=image.naturalWidth;el('photo').height=image.naturalHeight}
  el('photo').src=w.src;el('photo').alt=w.alt
  el('workTitle').textContent=w.title
  el('medium').textContent=w.medium
  el('size').textContent=w.size+' · '+w.year
  el('workLink').href=w.href;el('inquire').href=w.ask
  detail.showModal()
}
el('magnify').onclick=()=>{
  const large=detail.classList.toggle('large')
  el('magnify').setAttribute('aria-pressed',String(large))
  el('magnify').setAttribute('aria-label',large?'Fit photograph':'Enlarge photograph')
  detail.scrollTo((detail.scrollWidth-detail.clientWidth)*.5,(detail.scrollHeight-detail.clientHeight)*.5)
}
for(const dlg of [detail,index]){
  dlg.querySelector('.close').onclick=()=>dlg.close()
  dlg.addEventListener('close',()=>{
    if(dlg===detail){
      dlg.classList.remove('large');el('magnify').setAttribute('aria-pressed','false')
      el('magnify').setAttribute('aria-label','Enlarge photograph')
    }
    wake()
  })
}
el('sound').onclick=async()=>{
  const on=await score.toggle()
  el('soundLabel').textContent=on?'Sound on':'Sound off'
  el('sound').setAttribute('aria-pressed',String(on))
}
const full=el('full')
if(!document.fullscreenEnabled)full.hidden=true
full.onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{full.hidden=true}
}
document.addEventListener('fullscreenchange',()=>{
  const label=document.fullscreenElement?'Exit full screen':'Full screen'
  full.title=label;full.setAttribute('aria-label',label)
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stop();score.sleep(true)}
  else{score.sleep(false);last=performance.now();wake()}
})
motion.addEventListener('change',()=>{applied=-1;paint();wake()})
async function init(){
  const id=++loadNumber
  ready=false
  scene.resize()
  try{await scene.prepare()}catch(err){
    if(id!==loadNumber)return
    el('enter').textContent='Retry exhibition'
    el('enter').onclick=()=>location.reload()
    el('play').hidden=true
    return
  }
  if(id!==loadNumber)return
  ready=true
  applied=-1
  place(pos)
  paint()
  stage.classList.add('ready')
  wake()
  if(!scene.mask)setTimeout(()=>scene.fillBuffers(),120)
}
addEventListener('resize',()=>{
  cancelAnimationFrame(resizeFrame)
  resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;init()})
})
init()
