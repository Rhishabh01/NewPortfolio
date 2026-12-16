// Public Supabase configuration. Fill these in after creating your Supabase project.
export const SUPABASE_URL = "https://fqytksnvuyifcwicezxn.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_Ueau3y4Z7gUbXQzsTBwlSQ_8HICCROc";
export const isSupabaseConfigured = () => !SUPABASE_URL.includes("YOUR_PROJECT") && !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
