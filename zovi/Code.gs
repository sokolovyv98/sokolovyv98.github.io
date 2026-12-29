const P = PropertiesService.getScriptProperties();
const labels = {yes:'Да!',plan:'Беру организацию на себя!',later:'Давай в другой раз',no:'Нет, спасибо'};
function setup() {
  const me = telegram_('getMe',{});
  if (me.username !== 'ZoviDateBot') throw Error('Проверьте BOT_TOKEN');
  if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='checkTelegram'))
    ScriptApp.newTrigger('checkTelegram').timeBased().everyMinutes(1).create();
  console.log('Подключён @'+me.username);
}
function telegram_(method,body) {
  const key = P.getProperty('BOT_TOKEN');
  if (!key) throw Error('Нет BOT_TOKEN');
  try {
    const r = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot'+key+'/'+method,
      {method:'post',contentType:'application/json',payload:JSON.stringify(body),muteHttpExceptions:true}).getContentText());
    if (r.ok) return r.result;
  } catch(e) {}
  throw Error('Ошибка Telegram '+method);
}
function notify_(id,r) {
  if (!r.chat || !r.answer || r.sent) return;
  const d=r.data,a=r.answer;
  const text=['Ответ на приглашение для '+d.who,labels[a.answer],a.answer==='no'?'':d.question+' — '+[d.a,d.b][a.pick],a.text].filter(Boolean).join('\n');
  telegram_('sendMessage',{chat_id:r.chat,text,link_preview_options:{is_disabled:true}});
  r.sent=true;
  P.setProperty(id,JSON.stringify(r));
  P.deleteProperty('pending:'+id);
}
function checkTelegram() {
  const lock=LockService.getScriptLock();
  if (!lock.tryLock(2000)) return;
  try {
    const updates=telegram_('getUpdates',{offset:Number(P.getProperty('offset')||0),limit:20,allowed_updates:['message']});
    for (const u of updates) {
      const m=u.message;
      if (m && m.chat.type==='private' && /^\/start( |$)/.test(m.text||'')) {
        const secret=m.text.split(' ')[1];
        const id=/^[a-f0-9]{32}$/.test(secret||'') && P.getProperty('s:'+secret);
        const r=id && JSON.parse(P.getProperty(id));
        let text='Открой личную страницу приглашения и нажми «Получить ответ в Telegram».';
        if (r && (!r.chat || r.chat===m.chat.id)) {
          r.chat=m.chat.id;
          P.setProperty(id,JSON.stringify(r));
          text='Уведомления включены 💌 Приглашение для '+r.data.who;
          if (r.answer && !r.sent) P.setProperty('pending:'+id,'1');
        }
        try {telegram_('sendMessage',{chat_id:m.chat.id,text});} catch(e){}
      }
      P.setProperty('offset',String(u.update_id+1));
    }
    const now=Date.now();
    for (const k of P.getKeys()) {
      if (k.startsWith('pending:')) {
        const id=k.slice(8),r=JSON.parse(P.getProperty(id));
        if (r) try {notify_(id,r);} catch(e){}
      }
      if (k.startsWith('expires:') && Number(k.split(':')[1])<now) {
        const [,ts,id,secret]=k.split(':');
        for (const name of [k,id,'s:'+secret,'pending:'+id]) P.deleteProperty(name);
      }
    }
  } finally {lock.releaseLock();}
}
function doGet(){return out_({bot:'ZoviDateBot'});}
function out_(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);}
function doPost(e){
  const lock=LockService.getScriptLock();
  try {
    if(e.postData.contents.length>6000) return out_({error:400});
    const {path,data}=JSON.parse(e.postData.contents);
    if(!lock.tryLock(10000)) return out_({error:503});
    return out_(route_(path,data));
  } catch(err){return out_({error:400});}
  finally{if(lock.hasLock())lock.releaseLock();}
}
function route_(path,d){
  if(path==='bot')return {bot:'ZoviDateBot'};
  if(path==='new'){
    const data={};
    for(const [k,n] of Object.entries({who:24,from:24,place:60,when:16,note:300,title:100,question:100,a:40,b:40,gift:180,mode:1,theme:1})){
      if(typeof d[k]!=='string'||d[k].length>n||(!d[k].trim()&&k!=='note'))return {error:400};
      data[k]=d[k];
    }
    if(!/^[0123]$/.test(data.theme)||!/^[01]$/.test(data.mode)||!Number.isFinite(Date.parse(data.when)))return {error:400};
    const uuid=()=>Utilities.getUuid().replace(/-/g,'');
    const id=uuid(),secret=uuid();
    P.setProperties({[id]:JSON.stringify({data,answer:null}),['s:'+secret]:id,['expires:'+(Date.now()+30*86400000)+':'+id+':'+secret]:'1'});
    return {secret};
  }
  if(!/^[is]\/[a-f0-9]{32}$/.test(path))return {error:404};
  const [kind,key]=path.split('/');
  const id=kind==='s'?P.getProperty('s:'+key):key;
  const r=id&&JSON.parse(P.getProperty(id));
  if(!r)return {error:404};
  if(!d)return {id,data:r.data,answer:kind==='s'?r.answer:!!r.answer,linked:kind==='s'&&!!r.chat};
  if(kind!=='i'||typeof d.answer!=='string'||!Object.prototype.hasOwnProperty.call(labels,d.answer))return {error:400};
  if(r.answer)return {error:409};
  r.answer={answer:d.answer,pick:d.pick===1?1:0,text:String(d.text||'').slice(0,240)};
  P.setProperty(id,JSON.stringify(r));
  if(r.chat){
    P.setProperty('pending:'+id,'1');
    try{notify_(id,r);}catch(e){}
  }
  return {ok:true};
}
// Зови · Google Apps Script
