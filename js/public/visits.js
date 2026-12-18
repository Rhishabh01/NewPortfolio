import {getSupabase,isSupabaseConfigured} from '../supabase.js';
// Records one visit per browser tab session. The owner's browser is skipped.
export async function logVisit(){
  if(!isSupabaseConfigured())return;
  try{
    if(localStorage.getItem('portfolioOwner')||sessionStorage.getItem('visitLogged'))return;
    const db=await getSupabase();
    const {error}=await db.functions.invoke('log-visit',{body:{}});
    if(error){console.warn('Visit not recorded',error.message);return;}
    sessionStorage.setItem('visitLogged','1');
  }catch(e){console.warn('Visit not recorded',e instanceof Error?e.message:e);}
}
