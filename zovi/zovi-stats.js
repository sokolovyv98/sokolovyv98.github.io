(()=>{
if(location.hostname!=='zovi-date.ru')return
const id=116460064, key='zovi-metrics-v1', route=location.hash.slice(1).split('?')[0]||'/'
const allowed=()=>{try{return localStorage.getItem(key)==='yes'}catch{return false}}
function init(url,referrer){
 const ym=window.ym=function(){(ym.a=ym.a||[]).push(arguments)}
 ym.l=Date.now()
 const tag=document.createElement('script')
 tag.async=true;tag.referrerPolicy='no-referrer';tag.src='https://mc.yandex.ru/metrika/tag.js?id='+id
 document.head.append(tag)
 ym(id,'init',{defer:true,url,referrer,webvisor:false,clickmap:false,trackLinks:false,trackHash:false,accurateTrackBounce:false})
 ym(id,'hit',url,{referer:referrer,title:'Зови'})
}
if(location.pathname==='/stat.html'){
 if(parent===window||!allowed())return
 addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent||!allowed())return
  const {goal,price}=e.data||{}
  if(!['checkout_start','payment_success'].includes(goal))return
  if(!window.ym)init(location.origin+(goal==='checkout_start'?'/checkout':'/success'),location.origin+'/editor')
  ym(id,'reachGoal',goal,goal==='payment_success'?{order_price:price===150?150:99,currency:'RUB'}:{},()=>parent.postMessage(goal,location.origin))
 })
 return
}
if(route.startsWith('/s/')){
 window.orderMetric=(goal,price,after)=>{
  let done=false
  const finish=()=>{if(!done){done=true;after?.()}}
  try{
   if(!allowed())return finish()
   const marker='zovi-pay-'+route.slice(-12)
   if(goal==='checkout_start'){
    if(sessionStorage.getItem(marker))return finish()
    sessionStorage.setItem(marker,'pending')
   }else{
    if(sessionStorage.getItem(marker)!=='pending')return finish()
    sessionStorage.removeItem(marker)
   }
   const frame=document.createElement('iframe')
   frame.hidden=true;frame.referrerPolicy='no-referrer';frame.src='/stat.html'
   frame.onload=()=>frame.contentWindow.postMessage({goal,price},location.origin)
   addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.origin===location.origin&&e.data===goal)finish()})
   setTimeout(finish,1100)
   document.body.append(frame)
  }catch{finish()}
 }
 return
}
if(route!=='/'&&route!=='/edit')return
let opened=false
function start(){
 if(window.ym||!allowed())return
 const u=new URL(route==='/edit'?'/editor':location.pathname,location.origin)
 for(const [k,v] of new URLSearchParams(location.search))if(/^(utm_(source|medium|campaign|content|term)|yclid)$/.test(k)&&v.length<160)u.searchParams.set(k,v)
 let ref=''
 try{ref=new URL(document.referrer).origin+'/'}catch{}
 init(u.href,ref)
 if(opened)ym(id,'reachGoal','editor_open')
}
window.editorMetric=()=>{opened=true;if(allowed()&&window.ym)ym(id,'reachGoal','editor_open')}
window.createdMetric=next=>{
 if(!allowed()||!window.ym)return next()
 let sent=false
 const go=()=>{if(!sent){sent=true;next()}}
 setTimeout(go,700)
 try{ym(id,'reachGoal','order_created',{},go)}catch{go()}
}
function choose(){
 if(document.getElementById('zovi-choice'))return
 const box=document.createElement('div')
 box.id='zovi-choice'
 box.style='position:fixed;bottom:12px;left:50%;transform:translateX(-50%);width:min(92vw,580px);box-sizing:border-box;padding:16px;background:#fff9ee;color:#381922;border:1px solid #e8c5bd;border-radius:20px;box-shadow:0 6px 30px #38192226;font:15px/1.45 Arial;text-align:center;z-index:9999'
 box.innerHTML='Разрешить Яндекс Метрике использовать cookies для статистики посещений и покупок? <a style="color:#92152e;text-decoration:underline" href="/privacy.html#metrics" target="_blank">Подробнее</a><br>'
 for(const [val,text] of [['yes','Разрешить'],['no','Без аналитики']]){
  const b=document.createElement('button')
  b.style='display:inline-block;width:auto;margin:10px 4px 0;padding:10px 14px;border:1px solid #9a1933;border-radius:30px;font:15px Arial;cursor:pointer;background:'+(val==='yes'?'#9a1933;color:white':'transparent;color:#9a1933')
  b.textContent=text;b.onclick=()=>{
   const was=allowed()
   try{localStorage.setItem(key,val)}catch{}
   box.remove()
   if(val==='yes')start()
   else if(was){try{window.ym?.(id,'destruct')}catch{}}
  }
  box.append(b)
 }
 document.body.append(box)
}
start()
function mount(){
 const b=document.createElement('button')
 b.textContent='Настройки cookies';b.style='display:block;width:auto;background:none;color:#851831;font:14px Arial;margin:16px auto;padding:8px;cursor:pointer;border:none;text-decoration:underline'
 b.onclick=choose;document.body.append(b)
 try{if(!localStorage.getItem(key))choose()}catch{}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount()
})()
