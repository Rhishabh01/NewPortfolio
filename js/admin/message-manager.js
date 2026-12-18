import {getSupabase} from '../supabase.js';
import {$,escapeHTML,notify} from './admin-ui.js';

let records=[];

function replyURL(message){
  const to=encodeURIComponent(message.sender_email).replace('%40','@');
  return `mailto:${to}?subject=${encodeURIComponent('Re: your message from my portfolio')}&body=${encodeURIComponent(`Hi ${message.sender_name},\n\n`)}`;
}

function closeDetail(){
  const detail=$('#messageDetail');
  if(detail){detail.classList.add('admin-hidden');detail.removeAttribute('data-detail-id');}
}

function showDetail(message){
  const detail=$('#messageDetail');
  if(!detail)return;
  detail.dataset.detailId=message.id;
  $('#messageDetailMeta').textContent=`${message.sender_name} · ${message.sender_email} · ${new Date(message.created_at).toLocaleString()}`;
  $('#messageDetailTitle').textContent=message.sender_name;
  $('#messageDetailBody').textContent=message.message;
  $('#messageDetailReply').href=replyURL(message);
  $('#messageDetailToggle').textContent=message.is_read?'Mark unread':'Mark read';
  detail.classList.remove('admin-hidden');
  detail.scrollIntoView({behavior:'smooth',block:'start'});
}

async function updateMessage(id,action){
  const message=records.find(record=>record.id===id);
  if(!message)return;
  const db=await getSupabase();
  const result=action==='delete'
    ? await db.from('messages').delete().eq('id',id)
    : await db.from('messages').update({is_read:action==='read'}).eq('id',id);
  if(result.error){notify(result.error.message);return;}
  closeDetail();
  notify(action==='delete'?'Message deleted.':'Inbox updated.');
  await loadMessages();
}

export async function loadMessages(){
  const db=await getSupabase();
  const {data,error}=await db.from('messages').select('*').order('created_at',{ascending:$('#messageSort').value==='asc'});
  if(error)throw error;
  const all=data||[];
  const unread=all.filter(message=>!message.is_read).length;
  records=$('#messageFilter').value==='unread'?all.filter(message=>!message.is_read):all;
  $('#messagesTable').innerHTML=records.map(message=>`<tr data-message-id="${escapeHTML(message.id)}"><td>${escapeHTML(message.sender_name)}<br><span class="admin-muted">${escapeHTML(message.sender_email)}</span></td><td>${escapeHTML(message.message)}</td><td>${new Date(message.created_at).toLocaleString()}</td><td><div class="admin-actions"><button class="admin-button mobile-message-open" data-view-message="${escapeHTML(message.id)}" type="button">View</button><button class="admin-button primary" data-reply="${escapeHTML(message.id)}" type="button">Reply</button><button class="admin-button" data-toggle-read="${escapeHTML(message.id)}" type="button">${message.is_read?'Mark unread':'Mark read'}</button><button class="admin-button danger" data-delete-message="${escapeHTML(message.id)}" type="button">Delete</button></div></td></tr>`).join('')||'<tr><td colspan="4">No messages yet.</td></tr>';
  $('#countUnread').textContent=unread;
  $('#countMessagesNote').textContent=`${all.length} total`;
  $('#unreadBadge').textContent=unread;
  $('#unreadBadge').classList.toggle('admin-hidden',!unread);
}

export function initMessageManager(){
  $('#messageFilter').onchange=loadMessages;
  $('#messageSort').onchange=loadMessages;
  $('#closeMessageDetail').onclick=closeDetail;
  $('#messageDetailToggle').onclick=async()=>{
    const id=$('#messageDetail').dataset.detailId;
    const message=records.find(record=>record.id===id);
    if(message)try{await updateMessage(id,message.is_read?'unread':'read');}catch(error){notify(error.message);}
  };
  $('#messageDetailDelete').onclick=async()=>{
    const id=$('#messageDetail').dataset.detailId;
    if(!id||!confirm('Delete this message?'))return;
    try{await updateMessage(id,'delete');}catch(error){notify(error.message);}
  };
  $('#messagesTable').addEventListener('click',async event=>{
    const target=event.target;
    const view=target.closest('[data-view-message]');
    const row=target.closest('[data-message-id]');
    if(view){const message=records.find(record=>record.id===view.dataset.viewMessage);if(message)showDetail(message);return;}
    if(row&&!target.closest('button')&&window.matchMedia('(max-width: 760px)').matches){const message=records.find(record=>record.id===row.dataset.messageId);if(message)showDetail(message);return;}
    const reply=event.target.closest('[data-reply]');
    if(reply){openReply(reply.dataset.reply);return;}
    const id=target.dataset.toggleRead||target.dataset.deleteMessage;
    if(!id)return;
    if(target.dataset.deleteMessage&&!confirm('Delete this message?'))return;
    const message=records.find(record=>record.id===id);
    try{await updateMessage(id,target.dataset.deleteMessage?'delete':message?.is_read?'unread':'read');}catch(error){notify(error.message);}
  });
}

function openReply(id){
  const message=records.find(record=>record.id===id);
  if(message)location.href=replyURL(message);
}
