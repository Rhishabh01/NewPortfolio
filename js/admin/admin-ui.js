export const $=s=>document.querySelector(s);export function notify(message){$('#adminStatus').textContent=message;}export function escapeHTML(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}export function uploadFile(db,bucket,file){if(!file)return Promise.resolve(null);if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Use a JPG, PNG, or WebP image.');const max=bucket==='certificate-images'?10:5;if(file.size>max*1024*1024)throw new Error(`Image must be smaller than ${max} MB.`);const path=`${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;return db.storage.from(bucket).upload(path,file,{upsert:false}).then(({data,error})=>{if(error)throw error;return db.storage.from(bucket).getPublicUrl(data.path).data.publicUrl;});}

let moving=false;
export async function reorder(db,table,records,id,step){
  const from=records.findIndex(r=>r.id===id),to=from+step;
  if(moving||from<0||to<0||to>=records.length)return false;
  moving=true;
  try{
    const list=[...records];[list[from],list[to]]=[list[to],list[from]];
    const results=await Promise.all(list.map((r,i)=>db.from(table).update({display_order:i+1}).eq('id',r.id).select('id')));
    for(const {data,error} of results){
      if(error)throw error;
      if(!data?.length)throw new Error('Order not saved: the database refused the update.');
    }
    return true;
  }finally{moving=false;}
}