'use strict'
const $=id=>document.getElementById(id)
const paths={
 pen:'M3 21l5-1L21 7l-4-4L4 16z M14 6l4 4 M3 21h17',
 undo:'M8 4L3 9l5 5 M3 9h11a6 6 0 110 12H9',
 clear:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
 photo:'M3 4h18v16H3z M3 17l5-5 4 4 4-6 5 6 M10 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0',
 scan:'M8 3H3v5M16 3h5v5M3 16v5h5M16 21h5v-5M3 12h18',
 plus:'M12 5v14M5 12h14',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 text:'M3 5h18M3 10h14M3 15h18M3 20h10',copy:'M8 8h13v13H8zM4 16H3V3h13v1',
 back:'M21 5H9l-7 7 7 7h12z M11 9l6 6m-6 0l6-6',
 close:'M5 5l14 14M19 5L5 19',help:'M22 12a10 10 0 11-20 0 10 10 0 0120 0 M9 9a3 3 0 116 0c0 2-3 2-3 5M12 17h.01'
}
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[i.dataset.icon]+'"/></svg>')
let timer
function toast(s){clearTimeout(timer);$('toast').textContent=s;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3000)}
const engine=KDLekhana.create(),canvas=$('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
let strokes=[],photo=null,width=17,baseOnly=false,ink=null,current=null,demo=false,pointer=null,selected,storageOK=true
const key='KDJ.Lekhana.samples.1'
function count(){$('count').textContent=engine.personal.length}
function persist(){
 try{localStorage.setItem(key,engine.save());storageOK=true}
 catch{storageOK=false;toast('මේ වතාවට පමණක් තබා ගත්තා. Export කරගන්න.')}
 count()
}
try{if(localStorage.getItem(key))engine.restore(localStorage.getItem(key))}catch{storageOK=false}
count()
function paint(){
 ctx.clearRect(0,0,960,560)
 ctx.strokeStyle=ctx.fillStyle='#153e36';ctx.lineCap=ctx.lineJoin='round'
 if(demo){
  ctx.lineWidth=16
  ctx.stroke(new Path2D('M 668 368 C 635 444 462 459 362 398 C 248 329 275 170 386 120 C 482 76 610 123 647 207 C 684 296 546 343 459 302 C 386 267 411 182 521 184'))
 }
 if(photo)ctx.drawImage(photo,0,0)
 for(const {pts,size} of strokes){
  ctx.lineWidth=size
  ctx.beginPath();ctx.moveTo(...pts[0])
  for(let i=1;i<pts.length-1;i++)ctx.quadraticCurveTo(...pts[i],(pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2)
  const [x,y]=pts.at(-1);ctx.lineTo(x+.01,y);ctx.stroke()
 }
 $('sample').hidden=!demo
 $('hint').hidden=!!(demo||strokes.length||photo)
 $('undo').disabled=!strokes.length
 $('clear').disabled=!$('hint').hidden
}
let proposals=[]
function show(){
 const start=performance.now()
 const top=ink?engine.rank(ink,{baseOnly}):[]
 proposals=top
 const review=top[0]?.needsReview
 $('first').parentElement.classList.toggle('review',!!review)
 $('status').textContent=review?'නැවත බලන්න':top[0]?.remembered?'ඔයා ඉගැන්වූ අකුර':'පළමු යෝජනාව'
 $('add').firstChild.nodeValue=review?'තහවුරු කරන්න':'පෙළට එක් කරන්න'
 $('timing').textContent=top.length?Math.round(performance.now()-start)+' ms':''
 $('empty').hidden=!!top.length;$('results').hidden=!top.length
 $('first').textContent=top[0]?.label||''
 $('alts').replaceChildren()
 for(const g of top.slice(1)){
  const b=document.createElement('button');b.textContent=g.label;b.onclick=()=>append(g.label,true);$('alts').append(b)
 }
}
function read(){
 // Restore the displayed aspect ratio before assessing a touch or pen stroke.
 const r=canvas.getBoundingClientRect()
 let source=ctx,w=960,h=560
 if(strokes.length&&!photo&&r.width>0&&r.height>0&&Math.abs(r.width/r.height-w/h)>.03){
  const off=document.createElement('canvas')
  w=off.width=Math.min(1400,Math.max(160,Math.round(h*r.width/r.height)))
  source=off.getContext('2d')
  source.drawImage(canvas,0,0,w,h)
 }
 const d=source.getImageData(0,0,w,h).data
 const a=new Uint8Array(w*h)
 for(let j=0;j<a.length;j++)a[j]=d[j*4+3]
 ink=KDLekhana.normalize(a,w,h);show()
}
function reset(example=false){
 strokes=[];photo=null;current=null;pointer=null;demo=example;paint();read()
}
function point(e){
 const r=canvas.getBoundingClientRect()
 return [(e.clientX-r.left)*960/r.width,(e.clientY-r.top)*560/r.height]
}
canvas.onpointerdown=e=>{
 if(pointer!==null||e.button!==0)return
 ink=null;show()
 demo=false;pointer=e.pointerId;canvas.setPointerCapture(pointer)
 current={pts:[point(e)],size:width};strokes.push(current);paint()
}
canvas.onpointermove=e=>{
 if(pointer!==e.pointerId||!current)return
 const ev=e.getCoalescedEvents?.()
 for(const p of ev?.length?ev:[e])current.pts.push(point(p))
 paint()
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(pointer!==e.pointerId)return
 if(e.type==='pointerup')current.pts.push(point(e))
 pointer=null;current=null;paint();read()
}
$('undo').onclick=()=>{strokes.pop();paint();read()}
$('clear').onclick=()=>reset()
$('example').onclick=()=>reset(true)
for(const b of document.querySelectorAll('[data-size]'))b.onclick=()=>{
 document.querySelector('.pen .active').classList.remove('active');b.classList.add('active');width=Number(b.dataset.size)
}
function mode(base){
 baseOnly=base
 for(const id of ['base','all']){
  const on=base===(id==='base');$(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',on)
 }
 show()
}
$('base').onclick=()=>mode(true);$('all').onclick=()=>mode(false)
const text=$('text')
function append(s,clear=false){
 text.setRangeText(s,text.selectionStart,text.selectionEnd,'end')
 text.scrollTop=text.scrollHeight
 if(clear)reset()
}
$('add').onclick=()=>{
 if(!ink)return
 if(proposals[0]?.needsReview)choose(false)
 else append($('first').textContent,true)
}
$('back').onclick=()=>{
 const i=text.selectionStart
 const from=i===text.selectionEnd?Math.max(0,i-1):i
 text.setRangeText('',from,text.selectionEnd,'end')
}
for(const m of ['්','ා','ැ','ෑ','ි','ී','ු','ූ','ෙ','ේ','ෛ','ො','ෝ','ෞ','ෘ','ං','ඃ',' ','.']){
 const b=document.createElement('button')
 b.textContent=m===' '?'Space':m==='.'||m==='ං'||m==='ඃ'?m:'◌'+m
 b.onclick=()=>append(m);$('marks').append(b)
}
$('copy').onclick=async()=>{
 if(!text.value)return toast('මුලින් අකුරක් එක් කරන්න')
 try{await navigator.clipboard.writeText(text.value)}catch{
  text.select();if(!document.execCommand('copy'))return toast('Ctrl+C හෝ ⌘C ඔබන්න')
 }
 toast('පෙළ පිටපත් කළා')
}
$('upload').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>15000000)return toast('15 MB ට අඩු PNG, JPG හෝ WebP රූපයක් තෝරන්න')
 const src=URL.createObjectURL(f)
 try{
  const img=new Image();img.src=src;await img.decode()
  const off=document.createElement('canvas');off.width=960;off.height=560
  const c=off.getContext('2d'),s=Math.min(870/img.width,490/img.height),w=Math.round(img.width*s),h=Math.round(img.height*s)
  if(w<5||h<5)throw Error()
  const x=(960-w)>>1,y=(560-h)>>1
  c.drawImage(img,x,y,w,h)
  const d=c.getImageData(x,y,w,h),a=KDLekhana.imageInk(d)
  if(!KDLekhana.normalize(a,w,h))throw Error()
  for(let i=0;i<a.length;i++)d.data.set([21,62,54,a[i]],i*4)
  c.putImageData(d,x,y);strokes=[];demo=false;photo=off;paint();read()
 }catch{toast('අකුර පැහැදිලිව පෙනෙන රූපයක් තෝරන්න')}
 finally{URL.revokeObjectURL(src)}
}
function openPanel(id,title){
 $('title').textContent=title
 for(const p of ['teacher','manager','guide'])$(p).hidden=p!==id
 $('dialog').showModal()
}
$('close').onclick=()=>$('dialog').close()
$('help').onclick=()=>openPanel('guide','ලේඛන භාවිත කරන හැටි')
function choose(correction){
 if(!ink)return
 selected=proposals[0].label
 $('find').value=''
 drawList()
 openPanel('teacher',correction?'නිවැරදි අකුර තෝරන්න':'අකුර තහවුරු කරන්න')
 $('list').scrollTop=0
}
function drawList(){
 const filter=$('find').value.trim().normalize('NFC')
 const visible=engine.labels.slice(0,baseOnly?60:372).filter(c=>c.normalize('NFC').startsWith(filter))
 if(!visible.includes(selected))selected=visible[0]
 $('list').replaceChildren()
 for(const label of visible){
  const b=document.createElement('button');b.textContent=label
  if(proposals.some(p=>p.label===label))b.classList.add('likely')
  b.classList.toggle('active',label===selected)
  b.onclick=()=>{
   $('list').querySelector('.active')?.classList.remove('active')
   b.classList.add('active');selected=label;updateChoice()
  }
  $('list').append(b)
 }
 if(!visible.length)$('list').textContent='ගැළපෙන අකුරක් නැහැ'
 updateChoice()
}
function updateChoice(){
 $('save').disabled=$('insert').disabled=!selected
 $('save').textContent=selected?'“'+selected+'” මතක තබාගන්න':'මතක තබාගන්න'
 $('insert').textContent=selected?'“'+selected+'” එක් කරන්න':'එක් කරන්න'
}
$('find').oninput=drawList
$('resetFind').onclick=()=>{$('find').value='';drawList()}
$('teach').onclick=()=>choose(true)
$('insert').onclick=()=>{if(selected){$('dialog').close();append(selected,true)}}
$('save').onclick=()=>{
 engine.teach(selected,ink);persist();show();$('dialog').close()
 if(storageOK)toast('“'+selected+'” මතක තබාගත්තා')
}
$('memory').onclick=()=>{
 $('memo').textContent='මේ browser එකේ සාම්පල '+engine.personal.length+' ක් තියෙනවා.'+(storageOK?'':' Browser storage භාවිත කරන්න බැහැ. Export කරගන්න.')
 $('export').disabled=$('forget').disabled=!engine.personal.length
 openPanel('manager','මගේ සාම්පල')
}
$('export').onclick=()=>{
 const url=URL.createObjectURL(new Blob([engine.save()],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download='KDLekhana-samples.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
}
$('import').onclick=()=>$('json').click()
$('json').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 if(engine.personal.length&&!confirm('දැනට ඇති සාම්පල වෙනුවට අලුත් ගොනුව භාවිත කරන්නද?'))return
 $('dialog').close()
 try{if(f.size>600000)throw Error();engine.restore(await f.text());persist();show();if(storageOK)toast('සාම්පල ඇතුළත් කළා')}
 catch{toast('වලංගු KDLekhana ගොනුවක් තෝරන්න')}
}
$('forget').onclick=()=>{
 if(!confirm('සුරැකි සාම්පල සියල්ල මකන්නද?'))return
 engine.personal=[];persist();show();$('dialog').close()
}
mode(false);reset(true)
