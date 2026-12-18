import {getSupabase} from '../supabase.js';
import {$,escapeHTML,notify} from './admin-ui.js';

const names=new Intl.DisplayNames(['en'],{type:'region'});
const countryName=code=>{
  const normalized=typeof code==='string'?code.trim().toUpperCase():'';
  if(!/^[A-Z]{2}$/.test(normalized))return 'Unknown';
  try{return names.of(normalized)||'Unknown';}catch{return 'Unknown';}
};
let current=[],latest=0;

const daysAgo=n=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-n);return d;};

// Supabase caps each response (1,000 rows by default), so read in pages.
async function fetchSince(db,since){
  const rows=[];
  for(;;){
    // Include id because it is also used as the stable tie-breaker for pagination.
    const {data,error,count}=await db.from('page_visits').select('id,country,ip_hash,visited_at',{count:'exact'})
      .gte('visited_at',since.toISOString()).order('visited_at',{ascending:false}).order('id',{ascending:false})
      .range(rows.length,rows.length+999);
    if(error)throw error;
    const page=data??[];
    rows.push(...page);
    if(!page.length||(count!==null&&count!==undefined&&rows.length>=count))return rows;
  }
}

function rank(selector,entries,total){
  $(selector).innerHTML=entries.map(([label,n])=>`<li><span>${escapeHTML(label)}</span><b>${n}</b><i style="width:${total?n/total*100:0}%"></i></li>`).join('')||'<li>No visits in this period.</li>';
}

function render(rows,days,allTime){
  const start=daysAgo(days-1);
  current=rows.filter(v=>new Date(v.visited_at)>=start);
  const previous=rows.length-current.length;
  const unique=new Set(current.map(v=>v.ip_hash)).size;
  $('#countVisits').textContent=allTime;
  $('#statVisits').textContent=current.length;
  $('#statChange').textContent=previous?`${current.length>=previous?'+':''}${Math.round((current.length-previous)/previous*100)}% vs previous ${days} days`:'No earlier visits to compare';
  $('#statUnique').textContent=unique;
  $('#statRepeat').textContent=unique?`${(current.length/unique).toFixed(1)} visits each`:'';
  $('#statToday').textContent=current.filter(v=>new Date(v.visited_at)>=daysAgo(0)).length;

  const perDay=new Map();
  for(let i=days-1;i>=0;i--)perDay.set(daysAgo(i).toDateString(),0);
  const countries=new Map(),hours=[['Night (12–6 am)',0],['Morning (6 am–12 pm)',0],['Afternoon (12–6 pm)',0],['Evening (6 pm–12 am)',0]];
  for(const v of current){
    const d=new Date(v.visited_at),key=d.toDateString(),country=countryName(v.country);
    perDay.set(key,(perDay.get(key)||0)+1);
    countries.set(country,(countries.get(country)||0)+1);
    hours[Math.floor(d.getHours()/6)][1]++;
  }
  const peak=Math.max(1,...perDay.values());
  const label=key=>new Date(key).toLocaleDateString(undefined,{day:'numeric',month:'short'});
  $('#dayChart').innerHTML=[...perDay].map(([key,n])=>`<button type="button" title="${label(key)}: ${n}" aria-label="${label(key)}: ${n} visits" data-note="${label(key)}: ${n} visits"><i style="height:${n/peak*100}%"></i></button>`).join('');
  $('#chartNote').textContent=`${label(daysAgo(days-1))} to today. Busiest day: ${current.length?peak:0} visits. Tap a bar for details.`;
  rank('#countryList',[...countries].sort((a,b)=>b[1]-a[1]).slice(0,6),current.length);
  rank('#hourList',current.length?hours:[],current.length);
  $('#visitsTable').innerHTML=current.slice(0,20).map(v=>`<tr><td>${escapeHTML(countryName(v.country))}</td><td>${new Date(v.visited_at).toLocaleString()}</td></tr>`).join('')||'<tr><td colspan="2">No visits in this period.</td></tr>';
}

export async function loadVisits(){
  const request=++latest,days=Number($('#visitRange').value);
  try{
    const db=await getSupabase();
    const [rows,total]=await Promise.all([fetchSince(db,daysAgo(days*2-1)),db.from('page_visits').select('id',{count:'exact',head:true})]);
    if(total.error)throw total.error;
    if(request===latest)render(rows,days,total.count??0);
  }catch(e){
    // Keep the overview honest when Supabase/RLS is unavailable instead of
    // leaving only the statistic cards at their initial em dash values.
    ['#countVisits','#statVisits','#statUnique','#statToday'].forEach(selector=>$(selector).textContent='—');
    $('#statChange').textContent='Unable to load visit data';
    $('#statRepeat').textContent='';
    $('#chartNote').textContent='Visit statistics are unavailable right now.';
    $('#visitsTable').innerHTML=`<tr><td colspan="2">Could not load visits: ${escapeHTML(e.message)}</td></tr>`;
    console.error('Visit analytics query failed',e instanceof Error?e.message:e);
    throw e;
  }
}

function exportCSV(){
  if(!current.length){notify('No visits to export in this period.');return;}
  const csv=['country,visited_at',...current.map(v=>`"${countryName(v.country).replace(/"/g,'""')}",${v.visited_at}`)].join('\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download=`visits-last-${$('#visitRange').value}-days.csv`;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

export function initVisitManager({onRefresh}={}){
  $('#visitRange').onchange=async()=>{
    try{await loadVisits();}
    catch(e){notify(`Could not load visit stats: ${e.message}`);}
  };
  $('#refreshStats').onclick=async()=>{
    try{
      await (onRefresh?onRefresh():loadVisits());
      if(!onRefresh)notify('Visit stats refreshed.');
    }catch(e){
      notify(`Could not refresh visit stats: ${e.message}`);
    }
  };
  $('#exportVisits').onclick=exportCSV;
  $('#dayChart').onclick=e=>{const bar=e.target.closest('[data-note]');if(bar)$('#chartNote').textContent=bar.dataset.note;};
}
