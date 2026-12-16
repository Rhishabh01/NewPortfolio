import {getSupabase,isSupabaseConfigured} from '../supabase.js';
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function loadProjects(){
 const grid=document.querySelector('#projectGrid'); if(!grid||!isSupabaseConfigured()) return;
 try{const db=await getSupabase();const {data,error}=await db.from('projects').select('*').eq('is_public',true).order('display_order');if(error)throw error;if(!data?.length)return;
 grid.innerHTML=data.map(p=>`<article class="project-card" data-category="${escapeHTML(p.category||'software')}"><div class="project-thumb ${p.image_url?'project-thumb-image':''}">${p.image_url?`<img src="${escapeHTML(p.image_url)}" alt="${escapeHTML(p.title)} preview" loading="lazy">`:''}</div><div class="project-info"><div class="project-title-row"><h3>${p.demo_url?`<a class="card-link" href="${escapeHTML(p.demo_url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(p.title)}</a>`:escapeHTML(p.title)}</h3><span class="project-state">${escapeHTML(p.status)}</span></div><p>${escapeHTML(p.short_description)}</p><div class="tags">${(p.tools||[]).map(t=>`<span class="tag">${escapeHTML(t)}</span>`).join('')}</div>${p.github_url?`<a href="${escapeHTML(p.github_url)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>`:''}</div></article>`).join('');
 }catch(e){console.error('Project refresh failed; retaining bundled portfolio content.',e);}
}
