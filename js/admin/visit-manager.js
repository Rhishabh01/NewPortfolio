import {getSupabase} from '../supabase.js';
import {$,escapeHTML} from './admin-ui.js';
const names=new Intl.DisplayNames(['en'],{type:'region'});
const countryName=code=>{try{return code?names.of(code):'Unknown';}catch{return code;}};
export async function loadVisits(){
  try{
    const db=await getSupabase();
    const {data,count,error}=await db.from('page_visits').select('country,visited_at',{count:'exact'}).order('visited_at',{ascending:false}).limit(50);
    if(error)throw error;
    $('#countVisits').textContent=count??0;
    $('#visitsTable').innerHTML=data.map(v=>`<tr><td>${escapeHTML(countryName(v.country))}</td><td>${new Date(v.visited_at).toLocaleString()}</td></tr>`).join('')||'<tr><td colspan="2">No visits recorded yet.</td></tr>';
  }catch(e){
    $('#visitsTable').innerHTML=`<tr><td colspan="2">Could not load visits: ${escapeHTML(e.message)}</td></tr>`;
  }
}