import {getSupabase} from '../supabase.js';
import {$,notify,escapeHTML} from './admin-ui.js';

const STORAGE='portfolioAdminNotificationStateV1';
const POLL_MS=60000;
let timer=null,ready=false;
const countryNames=new Intl.DisplayNames(['en'],{type:'region'});
const countryLabel=code=>{try{return code?countryNames.of(code):'Unknown location';}catch{return code||'Unknown location';}};
const readState=()=>{try{return JSON.parse(localStorage.getItem(STORAGE)||'{}');}catch{return {};}};
const writeState=s=>localStorage.setItem(STORAGE,JSON.stringify(s));

function setStatus(text){const el=$('#notificationState');if(el)el.textContent=text;}
async function announce(title,body,tag){
  if(!('Notification' in window)||Notification.permission!=='granted')return;
  try{
    if('serviceWorker' in navigator){
      const reg=await navigator.serviceWorker.getRegistration();
      if(reg?.showNotification){await reg.showNotification(title,{body,tag,icon:'images/admin-icon-192.png',badge:'images/admin-icon-192.png'});return;}
    }
    new Notification(title,{body,tag,icon:'images/admin-icon-192.png'});
  }catch(e){console.warn('Notification could not be displayed',e);}
}
async function snapshot(db){
  const [messages,visits]=await Promise.all([
    db.from('messages').select('id,created_at,sender_name').order('created_at',{ascending:false}).limit(100),
    db.from('page_visits').select('id,country,visited_at').order('id',{ascending:false}).limit(1000)
  ]);
  if(messages.error)throw messages.error;if(visits.error)throw visits.error;
  return {messages:messages.data||[],visits:visits.data||[]};
}
async function poll(){
  if(document.visibilityState==='hidden')return;
  try{
    const db=await getSupabase(),data=await snapshot(db),state=readState();
    const totalResult=await db.from('page_visits').select('id',{count:'exact',head:true});
    if(totalResult.error)throw totalResult.error;
    const total=totalResult.count||0;
    const countries=new Set(data.visits.map(v=>v.country).filter(Boolean));
    if(!ready||!state.initialized){
      state.initialized=true;
      state.messageIds=data.messages.map(m=>m.id);
      state.visitIds=data.visits.map(v=>v.id);
      state.countries=[...countries];
      state.lastMilestone=Math.floor(total/10)*10;
      writeState(state);ready=true;return;
    }
    const knownMessages=new Set(state.messageIds||[]);
    const freshMessages=data.messages.filter(m=>!knownMessages.has(m.id));
    for(const m of freshMessages)await announce('New portfolio message',`Message from ${m.sender_name||'a visitor'}. Open your admin inbox.`,`message-${m.id}`);
    const knownVisits=new Set(state.visitIds||[]);
    const freshVisits=data.visits.filter(v=>!knownVisits.has(v.id));
    const knownCountries=new Set(state.countries||[]);
    for(const v of freshVisits){
      if(v.country&&!knownCountries.has(v.country)){
        knownCountries.add(v.country);
        await announce('New visitor location',`A visitor from ${countryLabel(v.country)} visited your portfolio.`,`location-${v.country}`);
      }
    }
    const milestone=Math.floor(total/10)*10;
    if(milestone>(state.lastMilestone||0)){
      await announce('Portfolio traffic update',`Your portfolio has reached ${milestone} visits.`,`visits-${milestone}`);
      state.lastMilestone=milestone;
    }
    state.messageIds=data.messages.map(m=>m.id);
    state.visitIds=data.visits.map(v=>v.id);
    state.countries=[...knownCountries];
    writeState(state);
  }catch(e){console.warn('Admin notification check failed',e);setStatus('Could not check notifications');}
}
export async function initNotifications(){
  const button=$('#notificationButton');if(!button)return;
  if(!('Notification' in window)){button.disabled=true;button.textContent='Notifications unsupported';setStatus('Use Chrome on Android');return;}
  const update=()=>{setStatus(Notification.permission==='granted'?'Notifications enabled':Notification.permission==='denied'?'Notifications blocked in browser settings':'Notifications off');button.textContent=Notification.permission==='granted'?'Notifications enabled':'Enable notifications';};
  update();
  button.addEventListener('click',async()=>{
    if(Notification.permission==='granted'){notify('Notifications are already enabled.');return;}
    const permission=await Notification.requestPermission();update();
    if(permission==='granted'){ready=false;await poll();notify('Admin notifications enabled.');}
    else notify('Allow notifications in your browser or Android app settings.');
  });
  if(Notification.permission==='granted'){await poll();timer=setInterval(poll,POLL_MS);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')poll();});}
}
