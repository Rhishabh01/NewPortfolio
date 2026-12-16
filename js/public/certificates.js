import {getSupabase,isSupabaseConfigured} from '../supabase.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Bind the original click-to-enlarge certificate viewer independently of Supabase.
// This keeps the bundled certificates fully interactive even before backend setup.
function initCertificateViewer(){
 const grid=document.querySelector('#certificateGrid');
 const viewer=document.querySelector('#certificateViewer');
 const viewerImage=document.querySelector('#certificateViewerImage');
 const closeButton=document.querySelector('#certificateViewerClose');
 if(!grid||!viewer||!viewerImage||grid.dataset.viewerInitialized)return;
 grid.dataset.viewerInitialized='true';
 const open=media=>{
  const img=media?.querySelector('.certificate-image');
  if(!img||img.hidden||!img.src)return;
  viewerImage.src=img.currentSrc||img.src;
  viewerImage.alt=img.alt||'Certificate preview';
  viewer.classList.add('is-open');
  viewer.setAttribute('aria-hidden','false');
  document.body.classList.add('certificate-viewer-open');
  closeButton?.focus();
 };
 const close=()=>{
  viewer.classList.remove('is-open');
  viewer.setAttribute('aria-hidden','true');
  document.body.classList.remove('certificate-viewer-open');
  viewerImage.removeAttribute('src');
 };
 grid.addEventListener('click',e=>{const media=e.target.closest('.certificate-media');if(media)open(media);});
 grid.addEventListener('keydown',e=>{const media=e.target.closest('.certificate-media');if(media&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();open(media);}});
 closeButton?.addEventListener('click',close);
 viewer.addEventListener('click',e=>{if(e.target===viewer)close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&viewer.classList.contains('is-open'))close();});
}

function bindCertificateImageFallbacks(root=document){
 root.querySelectorAll('.certificate-image').forEach(image=>{
  if(image.dataset.fallbackBound)return; image.dataset.fallbackBound='true';
  const fallback=image.parentElement?.querySelector('.certificate-fallback');
  const show=()=>{image.hidden=true;if(fallback)fallback.hidden=false;};
  image.addEventListener('error',show);
  image.addEventListener('load',()=>{image.hidden=false;if(fallback)fallback.hidden=true;});
  if(image.complete&&image.naturalWidth===0)show();
  else if(image.complete&&image.naturalWidth>0&&fallback)fallback.hidden=true;
 });
}

export async function loadCertificates(){
 initCertificateViewer();
 bindCertificateImageFallbacks();
 const grid=document.querySelector('#certificateGrid');
 if(!grid||!isSupabaseConfigured())return;
 try{
  const db=await getSupabase();
  const {data,error}=await db.from('certificates').select('*').eq('is_public',true).order('display_order');
  if(error)throw error;
  if(!data?.length)return;
  for(const c of data){
   const existing=[...grid.querySelectorAll('.experience-card')].find(card=>card.querySelector('.experience-front h3')?.textContent.trim()===c.title.trim());
   if(existing){const image=existing.querySelector('.certificate-image');if(image&&c.image_url){image.src=c.image_url;image.hidden=false;}grid.append(existing);continue;}
   const card=document.createElement('article');
   card.className='experience-card';card.tabIndex=0;
   card.setAttribute('aria-label',`${c.title}. Hover or tap to view certificate.`);
   card.innerHTML=`<div class="experience-card-inner"><div class="experience-face experience-front"><h3>${esc(c.title)}</h3><div class="experience-org">${esc(c.issuer||'')}</div><div class="experience-date">${c.issue_date?esc(c.issue_date):''}</div><div class="certificate-hint">Hover or tap to view certificate <span aria-hidden="true">↻</span></div></div><div class="experience-face experience-back"><div class="certificate-back-heading"><span>Certificate</span><span aria-hidden="true">↻</span></div><div class="certificate-media" role="button" tabindex="0" aria-label="Preview ${esc(c.title)}"><img class="certificate-image" src="${esc(c.image_url||'')}" alt="${esc(c.title)} certificate"><p class="certificate-fallback" hidden>Certificate image unavailable.</p></div><p class="certificate-back-foot">Click certificate to enlarge</p></div></div>`;
   grid.append(card);
   card.addEventListener('click',()=>{if(window.matchMedia('(hover: none), (pointer: coarse)').matches)card.classList.toggle('is-flipped');});
   card.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target===card){e.preventDefault();card.classList.toggle('is-flipped');}});
  }
  bindCertificateImageFallbacks(grid);
 }catch(e){console.error('Certificate refresh failed; retaining bundled portfolio content.',e);}
}