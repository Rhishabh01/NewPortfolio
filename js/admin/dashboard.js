import {initNotifications} from './notifications.js';
import {signIn,requireOwner,signOut} from './auth.js';
import {$,notify} from './admin-ui.js';
import {loadProjects,initProjectManager} from './project-manager.js';
import {loadCertificates,initCertificateManager} from './certificate-manager.js';
import {loadVisits,initVisitManager} from './visit-manager.js';
import {loadMessages,initMessageManager} from './message-manager.js';

function showLogin(){
  $('#adminLoading').classList.add('admin-hidden');
  $('#loginView').classList.remove('admin-hidden');
}

let notificationsStarted=false;
let refreshRequest=null;

function showDashboard(){
  $('#adminLoading').classList.add('admin-hidden');
  $('#loginView').classList.add('admin-hidden');
  $('#dashboardView').classList.remove('admin-hidden');
  if(!notificationsStarted){
    notificationsStarted=true;
    initNotifications();
  }
}

function activate(name,target=null){
  document.querySelectorAll('.admin-section').forEach(section=>section.classList.toggle('active',section.id===`section-${name}`));
  document.querySelectorAll('.admin-nav [data-section]').forEach(button=>button.setAttribute('aria-current',String(button.dataset.section===name)));
  document.querySelectorAll('.mobile-bottom-nav [data-section]').forEach(button=>{
    const active=button.dataset.section===name&&button.dataset.mobileTarget===(target||`section-${name}`);
    button.classList.toggle('active',active);
    button.setAttribute('aria-current',String(active));
  });
  $('#sectionTitle').textContent=target==='mobileAnalytics'?'Analytics':name[0].toUpperCase()+name.slice(1);
  const destination=document.getElementById(target||`section-${name}`);
  if(destination)destination.scrollIntoView({behavior:'smooth',block:'start'});
}

function setRefreshState(loading){
  const button=$('#refreshStats');
  if(!button)return;
  button.disabled=loading;
  button.setAttribute('aria-busy',String(loading));
  button.dataset.defaultLabel||=button.textContent.trim();
  button.textContent=loading?'Refreshing…':button.dataset.defaultLabel;
}

async function refresh(){
  if(refreshRequest)return refreshRequest;
  setRefreshState(true);
  refreshRequest=(async()=>{
    const results=await Promise.allSettled([
      loadVisits(),
      loadProjects(),
      loadCertificates(),
      loadMessages(),
    ]);
    const failures=results.map((result,index)=>result.status==='rejected'?['visitor analytics','projects','certificates','messages'][index]:null).filter(Boolean);
    if(failures.length){
      const message=`Refresh incomplete: ${failures.join(', ')} could not be loaded.`;
      console.error(message,results.filter(result=>result.status==='rejected').map(result=>result.reason));
      notify(message);
    }else{
      notify('Dashboard data refreshed.');
    }
    return results;
  })();
  try{return await refreshRequest;}
  finally{
    refreshRequest=null;
    setRefreshState(false);
  }
}

document.querySelectorAll('[data-section]').forEach(button=>button.addEventListener('click',()=>activate(button.dataset.section,button.dataset.mobileTarget||null)));
document.querySelectorAll('[data-cancel]').forEach(button=>button.addEventListener('click',()=>$('#'+button.dataset.cancel).classList.add('admin-hidden')));

$('#loginForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  try{
    const user=await signIn(form.email.value,form.password.value);
    showDashboard(user);
    await refresh();
  }catch(error){
    $('#loginStatus').textContent=error.message;
  }
});

$('#viewSite').onclick=()=>{location.href='index.html';};
$('#logoutButton').onclick=async()=>{await signOut();location.reload();};

initProjectManager();
initCertificateManager();
initMessageManager();
initVisitManager({onRefresh:refresh});

document.querySelectorAll('[data-jump]').forEach(button=>button.addEventListener('click',()=>activate(button.dataset.jump)));

if('serviceWorker' in navigator){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./admin-sw.js',{scope:'./'}).then(registration=>registration.update()).catch(error=>console.warn('Admin service worker unavailable',error)));
}

try{
  const user=await requireOwner();
  if(user){
    showDashboard(user);
    await refresh();
  }else{
    showLogin();
  }
}catch(error){
  showLogin();
  $('#loginStatus').textContent=error.message;
}
