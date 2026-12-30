/* KDLekhana. Ink intensity is 0 (paper) through 255 (ink). */
function from64(s) {
  return Uint8Array.from(atob(s),c=>c.charCodeAt(0))
}
function normalize(a,w,h) {
  if (!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h!==a.length||w*h>16777216)
    throw new RangeError('Invalid dimensions')
  let left=w,top=h,right=-1,bottom=-1,n=0
  for(let i=0;i<a.length;i++)if(a[i]>=100){
    const x=i%w,y=(i/w)|0
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);n++
  }
  const width=right-left+1,height=bottom-top+1
  if(n<6||width<2||height<2||width>5*height||height>7*width||n>.94*width*height)return null
  const longest=Math.max(width,height)
  const sx=26*(width/longest)**.55/width,sy=26*(height/longest)**.55/height
  // Accumulate the exact area covered by each source pixel.
  const out=new Float32Array(1024)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const v=a[(y+top)*w+left+x]/255
    if(!v)continue
    const l=16+(x-width/2)*sx,t=16+(y-height/2)*sy
    for(let j=Math.floor(t);j<t+sy;j++)for(let i=Math.floor(l);i<l+sx;i++){
      out[j*32+i]+=v*(Math.min(i+1,l+sx)-Math.max(i,l))*(Math.min(j+1,t+sy)-Math.max(j,t))
    }
  }
  // Thicken faint strokes and smooth the normalized edges.
  let sum=0,full=0
  const dil=new Float32Array(1024)
  for(let j=33;j<991;j++){
    let best=0
    for(let y=-32;y<=32;y+=32)for(let x=-1;x<=1;x++)best=Math.max(best,out[j+y+x])
    dil[j]=best;sum+=out[j];full+=best
  }
  const gain=Math.min(.72,Math.max(0,(145-sum)/(full-sum+.001)))
  const b=out.map((v,i)=>v+(dil[i]-v)*gain)
  return b.map((v,i)=> i<33||i>=991?0:.52*v+.12*(b[i-1]+b[i+1]+b[i+32]+b[i-32]))
}
function imageInk({width:w,height:h,data:d}) {
  if(w*h*4!==d.length)throw new RangeError('Expected RGBA')
  const gray=new Uint8Array(w*h),hist=new Int32Array(256)
  for(let i=0;i<w*h;i++){
    let j=i*4
    gray[i]=255-(255-(.30*d[j]+.59*d[j+1]+.11*d[j+2]))*d[j+3]/255
    hist[gray[i]]++
  }
  let mean=0,lo=0,weight=0,max=0,cut=0
  for(let i=0;i<256;i++)mean+=hist[i]*i
  for(let i=0;i<255;i++){
    weight+=hist[i];lo+=hist[i]*i
    if(!weight||weight===gray.length)continue
    let score=(mean*weight-lo*gray.length)**2/(weight*(gray.length-weight))
    if(score>max){max=score;cut=i}
  }
  if(!max)return gray.fill(0)
  const dark=hist.slice(0,cut+1).reduce((a,b)=>a+b,0)<gray.length/2
  const ink=gray.map(v=>((v<=cut)===dark)?255:0)
  // Reject tiny disconnected flecks while retaining detached vowel marks.
  const stack=new Int32Array(w*h),seen=new Uint8Array(w*h)
  for(let i=0;i<ink.length;i++)if(ink[i]&&!seen[i]){
    let end=1;stack[0]=i;seen[i]=1
    for(let j=0;j<end;j++){
      let k=stack[j]
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const p=k+dy*w+dx
        if(k%w+dx>=0&&k%w+dx<w&&ink[p]&&!seen[p]){stack[end++]=p;seen[p]=1}
      }
    }
    if(end<Math.max(2,w*h*.00035))for(let j=0;j<end;j++)ink[stack[j]]=0
  }
  return ink
}
function cosine(a,b){
  let s=0,u=0,v=0
  for(let i=0;i<a.length;i++){s+=a[i]*b[i];u+=a[i]**2;v+=b[i]**2}
  return s/Math.sqrt(u*v+1e-10)
}
class KDLekhana {
  static shrink(ink){
    const dest=new Float32Array(256)
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const p=y*64+2*x
      dest[y*16+x]=.25*(ink[p]+ink[p+1]+ink[p+32]+ink[p+33])
    }
    return dest
  }
  loadVectors(data){
    if(data.length%450)throw Error('Invalid word vectors')
    this.library=[]
    for(let p=0;p<data.length;p+=450){
      const index=data[p]+256*data[p+1]
      if(index>=this.labels.length)throw Error('Invalid class')
      this.library.push({index,feature:data.subarray(p+2,p+194),thumbnail:data.subarray(p+194,p+450)})
    }
    return this
  }
  constructor(wasm,model,labels) {
    this.labels=Object.freeze(labels.slice())
    const ex=this.ex=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports
    if(model.length!==ex.kdl_size()||labels.length!==372)throw Error('Model size mismatch')
    new Uint8Array(ex.memory.buffer,ex.kdl_data(),model.length).set(model)
    if(!ex.kdl_init(model.length))throw Error('Invalid KDL model')
    this.personal=[]
    this.library=[]
  }
  encode(ink) {
    if(ink.length!==1024)throw Error('Expected 32 × 32')
    const e=this.ex,mem=e.memory.buffer
    new Float32Array(mem,e.kdl_input(),1024).set(ink)
    const scores=new Float32Array(mem,e.kdl_run(),this.labels.length).slice()
    return {scores,feature:new Float32Array(mem,e.kdl_features(),192).slice()}
  }
  predict(pixels,w,h,options={}) {
    const ink=normalize(pixels,w,h)
    return ink?this.rank(ink,options):[]
  }
  recognize(image,options){return this.predict(imageInk(image),image.width,image.height,options)}
  // Return an explicit review state for integrations which must avoid blind transcription.
  decide(pixels,w,h,options={}) {
    const choices=this.predict(pixels,w,h,options)
    const needsReview=choices[0]?.needsReview!==false
    return {label:needsReview?null:choices[0].label,needsReview,choices}
  }
  rank(ink,{baseOnly=false,limit=5,views=true,wordBoost=true}={}){
    const {scores,feature}=this.encode(ink)
    const n=baseOnly?60:scores.length
    const order=()=>Array.from({length:n},(_,i)=>i).sort((a,b)=>scores[b]-scores[a])
    let indices=order(),unstable=false
    // Recheck close decisions using two small changes in stroke width.
    if(views && scores[indices[0]]-scores[indices[1]]<4.5){
      const a=ink.slice(),b=ink.slice()
      for(let i=33;i<991;i++){
        const v=ink[i],p=ink[i-32],q=ink[i+32],r=ink[i-1],s=ink[i+1]
        a[i]=v*.53+Math.min(v,p,q,r,s)*.47
        b[i]=v*.7+Math.max(v,p,q,r,s)*.3
      }
      const low=this.encode(a).scores,high=this.encode(b).scores
      for(const other of [low,high]){
        if(other[indices[0]]<Math.max(...other.subarray(0,n)))unstable=true
      }
      for(let j=0;j<n;j++)scores[j]=.5*scores[j]+.30*low[j]+.20*high[j]
      indices=order()
    }
    // A bounded correction from other, independently cropped handwriting exemplars.
    let changed=false
    if(wordBoost && this.library.length){
      const thumbnail=KDLekhana.shrink(ink),support=new Float32Array(n)
      for(const row of this.library){
        const j=row.index
        if(j>=n)continue
        const s=.70*cosine(feature,row.feature)+.30*cosine(thumbnail,row.thumbnail)
        support[j]=Math.max(support[j],s)
      }
      for(let i=0;i<n;i++)scores[i]+=Math.min(4.5,Math.max(0,support[i]-.64)*18)
      const old=indices[0]
      indices=order()
      changed=old!==indices[0]
    }
    const best=scores[indices[0]]
    let personalIndex=-1,personalMatch=0
    for(const sample of this.personal){
      const i=this.labels.indexOf(sample.label)
      if(i<0||i>=n)continue
      const match=.65*cosine(feature,sample.feature)+.35*cosine(ink,sample.ink)
      if(match>personalMatch){personalIndex=i;personalMatch=match}
      if(match>.735)scores[i]=Math.max(scores[i],best+38*(match-.853))
    }
    indices=order()
    const max=scores[indices[0]],margin=max-scores[indices[1]]
    const remembered=personalIndex===indices[0] && personalMatch>.853
    const needsReview=remembered?personalMatch<.965||margin<2:
      changed||unstable||margin<3.5||max<6.0
    return indices.slice(0,Math.max(0,limit)).map(i=>({
      label:this.labels[i],score:scores[i],gap:max-scores[i],
      needsReview,margin,remembered:remembered&&i===personalIndex
    }))
  }
  teach(label,ink) {
    if(!this.labels.includes(label)||ink?.length!==1024||!ink.every(v=>Number.isFinite(v)&&v>=0&&v<=1.001)||!ink.some(v=>v>.05))throw Error('Invalid sample')
    const copy=Float32Array.from(ink,v=>Math.min(1,v))
    this.personal=this.personal.filter(s=>cosine(s.ink,copy)<.99995)
    this.personal.push({label,ink:copy,feature:this.encode(copy).feature})
    if(this.personal.length>300)this.personal.shift()
  }
  save(){return JSON.stringify({format:'KDL-samples-1',samples:this.personal.map(s=>[s.label,btoa(String.fromCharCode(...s.ink.map(v=>Math.round(v*255))))])})}
  restore(json){
    const obj=JSON.parse(json)
    if(obj.format!=='KDL-samples-1'||!Array.isArray(obj.samples)||obj.samples.length>300)throw Error('Invalid sample set')
    const old=this.personal;this.personal=[]
    try{for(const [ch,s] of obj.samples)this.teach(ch,Float32Array.from(from64(s),n=>n/255))}
    catch(e){this.personal=old;throw e}
  }
}
KDLekhana.normalize=normalize
KDLekhana.imageInk=imageInk
if(typeof module!=='undefined')module.exports=KDLekhana
