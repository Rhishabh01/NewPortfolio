import {getSupabase} from '../supabase.js';
const OWNER_FLAG='portfolioOwner';
const setOwnerFlag=value=>value?localStorage.setItem(OWNER_FLAG,'1'):localStorage.removeItem(OWNER_FLAG);
export async function signIn(email,password){const db=await getSupabase();const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;const {data:owner}=await db.from('owner_accounts').select('user_id').eq('user_id',data.user.id).maybeSingle();if(!owner){setOwnerFlag(false);await db.auth.signOut();throw new Error('This account is not authorized as the portfolio owner.');}setOwnerFlag(true);return data.user;}
export async function requireOwner(){const db=await getSupabase();const {data:{session}}=await db.auth.getSession();if(!session){setOwnerFlag(false);return null;}const {data:owner,error}=await db.from('owner_accounts').select('user_id').eq('user_id',session.user.id).maybeSingle();if(error||!owner){setOwnerFlag(false);await db.auth.signOut();return null;}setOwnerFlag(true);return session.user;}
export async function signOut(){setOwnerFlag(false);const db=await getSupabase();await db.auth.signOut();}
