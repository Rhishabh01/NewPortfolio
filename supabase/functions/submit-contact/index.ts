import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const corsHeaders = { "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
async function hash(value:string){const bytes=new TextEncoder().encode(value);const digest=await crypto.subtle.digest("SHA-256",bytes);return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
  const body=await req.json();const name=String(body.sender_name??"").trim();const email=String(body.sender_email??"").trim();const message=String(body.message??"").trim();
  if(name.length<1||name.length>100||email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||message.length<10||message.length>4000)return json({error:"Please provide valid contact details and a message between 10 and 4000 characters."},400);
  const ip=req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()??"unknown";const ipHash=await hash(ip);
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data:limit,error:limitError}=await supabase.from("contact_rate_limits").select("window_started_at,message_count").eq("ip_hash",ipHash).maybeSingle();if(limitError)throw limitError;
  const now=Date.now();const windowStart=limit?.window_started_at?new Date(limit.window_started_at).getTime():0;
  if(limit&&now-windowStart<60*60*1000&&limit.message_count>=5)return json({error:"Too many messages. Please try again later."},429);
  const next=limit&&now-windowStart<60*60*1000?{ip_hash:ipHash,window_started_at:limit.window_started_at,message_count:limit.message_count+1}:{ip_hash:ipHash,window_started_at:new Date().toISOString(),message_count:1};
  const {error:rateError}=await supabase.from("contact_rate_limits").upsert(next,{onConflict:"ip_hash"});if(rateError)throw rateError;
  const {error}=await supabase.from("messages").insert({sender_name:name,sender_email:email,message});if(error)throw error;
  return json({success:true});
 }catch(error){console.error(error);return json({error:"Unable to send your message right now."},500);}
});
