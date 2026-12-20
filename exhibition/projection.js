import {works} from './paintings.js'

export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
export const mix=(a,b,t)=>a+(b-a)*t
export function ease(a,b,v){
  let x=clamp((v-a)/(b-a))
  return x*x*(3-2*x)
}
const D=8.878, frameH=2.424, frameW=1.777
const images = new Map()
function load(src) {
  if(!images.has(src)) {
    const img = new Image()
    img.decoding='async'
    images.set(src,new Promise((resolve,reject)=>{
      img.onload=()=>resolve(img)
      img.onerror=()=>reject(new Error('The image could not be opened: '+src))
      img.src=src
    }))
  }
  return images.get(src)
}
function seeded(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
function surface(w,h,read=false){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d',{willReadFrequently:read})
}
// Sample the direction of local pigment edges for the short flight between canvases.
// This uses pixels from the displayed paintings alone. No generated replacement art.
function fragments(img,rect,index) {
  const rand=seeded(9017+index),w=256,h=344,ctx=surface(w,h,true)
  ctx.drawImage(img,...rect,0,0,w,h)
  const data=ctx.getImageData(0,0,w,h).data
  function luma(i){return .27*data[i]+.65*data[i+1]+.08*data[i+2]}
  let cloud=[]
  for(let n=0;n<8100;n++){
    const x=2+Math.floor(rand()*(w-4)),y=2+Math.floor(rand()*(h-4)),i=4*(y*w+x)
    const r=data[i],g=data[i+1],b=data[i+2], light=luma(i)
    const gx=luma(i+4)-luma(i-4),gy=luma(i+4*w)-luma(i-4*w)
    const edge=Math.abs(gx)+Math.abs(gy)
    if((light>185&&Math.max(r,g,b)-Math.min(r,g,b)<72)||edge<23&&rand()>.09)continue
    const a=Math.atan2(gx,-gy)
    let len=.002+rand()**3*.019
    cloud.push({x:x/w-.5,y:y/h-.5,bias:rand()-.5,speed:.44+.68*rand(),
      c:'rgb('+r+','+g+','+b+')',dx:len*Math.cos(a),dy:len*Math.sin(a),s:.00058+.00195*rand()})
    if(cloud.length===1200)break
  }
  return cloud
}
// Multiple spatial scales give the boundary of the wipe a dry brush edge.
function makeMask() {
  const rand=seeded(432),w=520,h=520,ctx=surface(w,h,true)
  const data=ctx.createImageData(w,h), field=new Float32Array(w*h)
  for(const [nx,ny,amp] of [[5,4,.21],[12,9,.135],[35,14,.085],[160,27,.069],[482,69,.063]]){
    const grid=Float32Array.from({length:(nx+1)*(ny+1)},()=>rand()-.5)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const a=i/w*nx,b=j/h*ny
      const x=Math.floor(a),y=Math.floor(b),k=y*(nx+1)+x, v=k+nx+1
      field[j*w+i]+=amp*mix(mix(grid[k],grid[k+1],a-x),mix(grid[v],grid[v+1],a-x),b-y)
    }
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=j*w+i
    field[k]=.20+.40*(i/w)+.20*(1-j/h)+field[k]+(rand()-.5)*.064
  }
  return (ctx2,t)=>{
    let a=data.data
    for(let k=0;k<field.length;k++){
      const f=clamp((t-field[k])/.135+.5)
      a[k*4+3]=255*f*f*(3-2*f)
    }
    ctx.putImageData(data,0,0)
    ctx2.globalCompositeOperation='destination-in'
    ctx2.drawImage(ctx.canvas,0,0,ctx2.canvas.width,ctx2.canvas.height)
    ctx2.globalCompositeOperation='source-over'
  }
}

export class Gallery {
  constructor(canvas,dust) {
    this.canvas=canvas; this.dust=dust
    this.ctx=canvas.getContext('2d',{alpha:false})
    this.air=dust.getContext('2d')
    const rand=seeded(1907)
    this.motes=Array.from({length:220},()=>({x:rand()-.5,y:rand(),z:1.55+7.13*rand(),s:.16+rand()*.72,drift:rand()}))
    this.photos=[]; this.clouds=[]
  }
  async prepare(){
    const useSmall=this.small
    const root=useSmall?'/exhibition/room/mobi-':'/exhibition/room/hall-'
    const layers=await Promise.all(['arch','far','bench','near'].map(k=>useSmall&&k==='bench'?null:load(root+k+'.webp')))
    if(this.small===useSmall)this.layers=layers
    await Promise.all(works.map(async (w,i)=>{
      if(!this.photos[i])this.photos[i]=await load(w.src)
    }))
  }
  fillBuffers(){
    if(!this.mask)this.mask=makeMask()
    this.photos.forEach((img,i)=>{if(!this.clouds[i])this.clouds[i]=fragments(img,works[i].rect,i)})
  }
  resize(){
    const w=innerWidth,h=innerHeight
    const ratio=Math.min(2,window.devicePixelRatio || 1,Math.sqrt(2350000/(w*h)))
    this.w=this.canvas.width=Math.round(w*ratio)
    this.h=this.canvas.height=Math.round(h*ratio)
    this.dust.width=w; this.dust.height=h
    this.small=w/h<1.10
    this.ratio=ratio
    this.fov=this.small?6.98:6.1
    this.aspect=this.small?1.12:2.25
    this.mixSurface=surface(this.w,this.h)
    this.ctx.imageSmoothingQuality='medium'
    this.screen=Math.max(this.h,this.w/this.aspect)
  }
  // Recover the camera intrinsics of the Cycles render. Register each plane at
  // its distance from the entrance so a dolly has depth and the painting stays fixed.
  position(t,idx){
    const {w,h,small,screen,fov}=this
    const restH=Math.min(frameH*(9/D)/fov*screen,.503*h,1.076*w)
    const sy=.44*h-.46/frameH*restH
    const base=small?Math.min(.449*h,.916*w):Math.min(.688*h,.57*w)
    let approach=ease(0,1,Math.min(t,7-t))
    let cx=mix(w*.5,w*(small?.5:.704),approach)
    let cy=mix(sy,h*(small?.345:.48),approach)
    let size=mix(restH,base,approach)
    let fly=0
    if(t>1&&t<6){
      const frac=t%1
      fly=ease(.10,.483,Math.min(frac,1-frac))
      const [u,v]=works[idx].focus
      const farH=Math.max(w*1.952,h*1.45)
      size=base*Math.pow(farH/base,fly)
      const drift=Math.sin(frac*2*Math.PI)*fly
      cx=mix(cx,w*.5,fly)+((.5-u)*frameW/frameH+drift*.049)*size*fly
      cy=mix(cy,h*.5,fly)+((.5-v)*.87-drift*.035)*size*fly
    }
    const travel=D*(1-restH/size)
    return {cx,cy,travel,focal:screen*9/fov,hor:cy+size*.46/frameH,hh:size,ww:size*frameW/frameH,fly}
  }
  room(cam,idx){
    const {w,h,ctx:c,layers,aspect,screen}=this
    const {cx,hor,focal,travel,hh,ww,cy}=cam
    c.fillStyle='#140f0c';c.fillRect(0,0,w,h)
    const plane=(img,z)=>{
      if(!img||z-travel<.07)return
      const scale=screen*z/(z-travel)
      c.drawImage(img,cx-scale*aspect/2,hor-.44*scale,scale*aspect,scale)
    }
    plane(layers[0],D)
    // Project the paving as a horizontal plane, not as part of the back wall.
    const bottom=hor+focal*1.56/(D-travel)
    if(bottom<h&&travel>.025){
      const src=layers[0],y0=src.height*.44
      const project=y=>(y-hor)*focal*1.56/(focal*1.56+travel*(y-hor))
      for(let y=Math.ceil(bottom);y<h;y+=5){
        const scale=1+travel*(y-hor)/(focal*1.56)
        const sy=y0+project(y)*src.height/screen,sh=(project(y+5.25)-project(y))*src.height/screen
        const sw=scale*screen*aspect
        c.drawImage(src,0,sy,src.width,sh,cx-sw/2,y,sw,5.25)
      }
    }
    plane(layers[1],7.05)
    plane(layers[2],5.57)
    plane(layers[3],4.98)
    const col=works[idx].wash
    c.fillStyle='rgba('+col.join(',')+','+(idx===0?.025:.097)+')';c.fillRect(0,0,w,h)
    // Soft pools of indirect light in the recessed passageways.
    if(travel<3.6){
      const unit=screen*D/(D-travel)
      const off=unit*(this.small?.196:.446)
      for(const x of [cx-off,cx+off]){
        if(x<-.36*unit||x>w+.36*unit)continue
        const light=c.createRadialGradient(x,hor,0,x,hor,.32*unit)
        light.addColorStop(0,'rgba(250,193,128,.128)')
        light.addColorStop(.45,'rgba(231,168,103,.043)')
        light.addColorStop(1,'rgba(221,153,95,0)')
        c.fillStyle=light;c.fillRect(0,0,w,h)
      }
    }
    c.fillStyle='#17120e'
    c.fillRect(cx-ww*.502,cy-hh*.502,ww*1.004,hh*1.004)
  }
  canvasRect(cam,idx){
    const {cx,cy,hh,ww}=cam,r=works[idx].rect
    const k=Math.min(ww/r[2],hh/r[3])
    return {cx,cy,fw:r[2]*k,fh:r[3]*k}
  }
  paint(c,cam,idx){
    const {cx,cy,fw,fh}=this.canvasRect(cam,idx)
    const x=cx-fw*.5,y=cy-fh*.5
    c.drawImage(this.photos[idx],...works[idx].rect,x,y,fw,fh)
    // Light and shadow belong to the display, never to the full photograph.
    const shade=c.createLinearGradient(0,y,0,y+fh)
    shade.addColorStop(0,'rgba(67,35,13,.13)')
    shade.addColorStop(.012,'rgba(240,185,96,.045)')
    shade.addColorStop(.46,'rgba(215,138,52,.024)')
    shade.addColorStop(.99,'rgba(74,38,7,.087)')
    shade.addColorStop(1,'rgba(48,22,6,.145)')
    c.fillStyle=shade;c.fillRect(x,y,fw,fh)
  }
  lift(idx,cam,amt){
    if(amt<.002||!this.clouds[idx])return
    const {ctx:c,w,h}=this,{fw,fh,cx,cy}=this.canvasRect(cam,idx)
    // Each fleck follows a ray from its original edge into the camera frustum.
    const lift=amt*.81
    c.save()
    c.globalAlpha=amt*.9
    for(const p of this.clouds[idx]){
      const z=1-lift*p.speed
      if(z<.065)continue
      const t=lift*p.bias
      const px=cx+(p.x*fw+fh*(t*.1+lift*.028))/z
      const py=cy+(p.y*fh+fh*(t*.108-lift*.041))/z
      if(px<-.1*w||px>1.1*w||py<-.1*h||py>1.1*h)continue
      const scale=fh*amt/z
      const a=scale*(p.dx+2*t*p.dy),b=scale*(p.dy-2*t*p.dx),s=p.s*scale
      c.fillStyle=p.c
      c.beginPath();c.moveTo(px-a,py-b);c.lineTo(px+s,py-s);c.lineTo(px+a,py+b);c.lineTo(px-s,py+s);c.fill()
    }
    c.restore()
  }
  render(t) {
    const idx=clamp(Math.round(t)-1,0,5),cam=this.position(t,idx)
    this.cam=cam
    const {w,h,ctx:c}=this
    const frac=t%1
    const z=t>1&&t<6
    const mid=z&&frac>.414&&frac<.586
    if(mid){
      const i=Math.floor(t)-1,j=i+1
      const p=ease(.414,.586,frac)
      const a=this.position(t,i),b=this.position(t,j)
      this.paint(c,a,i)
      const m=this.mixSurface
      m.clearRect(0,0,w,h)
      this.paint(m,b,j)
      if(this.mask)this.mask(m,p)
      else c.globalAlpha=p
      c.drawImage(m.canvas,0,0)
      c.globalAlpha=1
      this.lift(i,a,1-p)
      this.lift(j,b,p)
    }else{
      const {cx,cy,fw,fh}=this.canvasRect(cam,idx)
      if(cx-fw/2>0||cy-fh/2>0||cx+fw/2<w||cy+fh/2<h)this.room(cam,idx)
      this.paint(c,cam,idx)
      if(z)this.lift(idx,cam,ease(.175,.414,Math.min(frac,1-frac)))
    }
    return {idx,cam}
  }
  atmosphere(time) {
    const a=this.air,w=this.dust.width,h=this.dust.height
    a.clearRect(0,0,w,h)
    const cam=this.cam
    if(!cam||cam.fly>.67)return
    const {travel,focal,cx,hor,fly}=cam
    for(const p of this.motes){
      const z=p.z-travel
      if(z<.48)continue
      const scale=focal/z/this.ratio
      const clock=time*.00018*(.37+p.drift)
      const x=cx/this.ratio+(p.x*8.6+.070*Math.sin(1.3*clock+13*p.x))*scale
      const y=hor/this.ratio+(((p.y-0.54)*3.95)+.11*Math.cos(clock+9*p.drift))*scale
      if(x<0||x>w||y<0||y>h)continue
      const r=clamp(p.s*scale*.004,.32,2.4)
      a.fillStyle='rgba(255,221,167,'+((.21+.18*Math.sin(clock*1.5+17*p.s))*ease(.48,1.3,z)*(1-fly))+')'
      a.beginPath();a.arc(x,y,r,0,Math.PI*2);a.fill()
    }
  }
}
