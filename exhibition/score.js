// A small chamber score. The current canvas supplies the voicing and the top note.
// Notes have independent envelopes, so reversing or interrupting the walk is musical too.
const chords=[
  [38,45,53,64,69,72,76],
  [34,41,53,60,65,69,72],
  [36,43,51,62,67,72,74],
  [31,43,50,58,65,69,74],
  [33,45,52,59,64,67,72],
  [29,41,48,57,64,67,72]
]
const tune=[4,6,3,5,4,3,6,5]
export class Score {
  constructor(){this.on=false;this.index=0;this.beat=0}
  open(){
    const a=this.a=new (window.AudioContext||window.webkitAudioContext)()
    this.master=a.createGain()
    this.master.gain.value=.0001
    this.master.connect(a.destination)
    this.hall=a.createConvolver()
    const n=Math.floor(a.sampleRate*3.1)
    let ir=a.createBuffer(2,n,a.sampleRate)
    for(let i=0;i<2;i++){
      const buf=ir.getChannelData(i)
      for(let j=0;j<n;j++)buf[j]=(2*Math.random()-1)*(1-j/n)**3.6
    }
    this.hall.buffer=ir
    const wet=a.createGain()
    wet.gain.value=.52
    this.hall.connect(wet).connect(this.master)
  }
  note(midi,dt,level,attack,decay,soft=false){
    const a=this.a, t=a.currentTime+dt
    const env=a.createGain(),pan=a.createStereoPanner()
    pan.pan.value=(midi%7-3)*.129
    env.gain.setValueAtTime(.00001,t)
    env.gain.linearRampToValueAtTime(level,t+attack)
    env.gain.exponentialRampToValueAtTime(.00001,t+attack+decay)
    env.connect(pan)
    pan.connect(this.master);pan.connect(this.hall)
    for(const [ratio,strength] of soft?[[1,1],[1.0037,.36],[2.001,.18]]:[[1,1],[2.001,.21],[3.005,.074],[4.013,.018]]){
      const o=a.createOscillator(),gain=a.createGain()
      o.frequency.value=440*2**((midi-69)/12)*ratio
      gain.gain.value=strength
      o.connect(gain).connect(env)
      o.start(t);o.stop(t+attack+decay+.05)
    }
  }
  phrase(){
    if(!this.on||document.hidden)return
    const c=chords[this.index],beat=this.beat++%8
    if(beat%4===0){
      this.note(c[0],0,.102,1.6,11.8,true)
      this.note(c[1],.27,.061,1.4,10.6,true)
      this.note(c[2],.54,.038,1.85,9.2,true)
    }
    this.note(c[tune[beat]],.07,.062,.025,7.2)
    if(beat%3===0)this.note(c[3],.65,.042,.044,6.1)
  }
  scene(i){
    this.index=i
    if(!this.on||document.hidden)return
    if(!this.at||this.a.currentTime-this.at>1.3){
      this.at=this.a.currentTime
      this.note(chords[i][2],.05,.072,.16,6.5)
      this.note(chords[i][4],.37,.038,.045,7.4)
    }
  }
  async toggle(){
    try{
      if(!this.a)this.open()
      if(this.a.state==='suspended')await this.a.resume()
      this.on=!this.on
      this.master.gain.setTargetAtTime(this.on?.86:.00001,this.a.currentTime,this.on?.26:.055)
      clearInterval(this.interval)
      if(this.on){this.beat=0;this.phrase();this.interval=setInterval(()=>this.phrase(),2160)}
      return this.on
    }catch{this.on=false;return false}
  }
  sleep(sleeping){
    if(!this.a)return
    if(sleeping)this.a.suspend().catch(()=>{})
    else if(this.on)this.a.resume().catch(()=>{})
  }
}
