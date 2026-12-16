import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './config.js';
let clientPromise;
export async function getSupabase(){
  if(!isSupabaseConfigured()) throw new Error('Supabase is not configured yet. Add your project URL and publishable/anon key in js/config.js.');
  if(!clientPromise) clientPromise=import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm').then(({createClient})=>createClient(SUPABASE_URL,SUPABASE_ANON_KEY));
  return clientPromise;
}
export { isSupabaseConfigured };
