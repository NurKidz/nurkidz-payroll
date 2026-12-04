import { createClient } from '@supabase/supabase-js';
// If the two Vercel environment variables are missing we must NOT crash at import time (white page);
// instead the login/app screens show a clear message.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const envOk = !!url && !!key;
export const supabase = createClient(url || 'https://missing.supabase.co', key || 'missing-key');
