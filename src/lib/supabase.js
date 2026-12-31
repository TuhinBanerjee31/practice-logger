import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const looksValidUrl = /^https?:\/\/.+/.test(supabaseUrl) && !supabaseUrl.includes('YOUR_PROJECT_ID');
const looksValidKey = supabaseKey.length > 10 && !supabaseKey.includes('YOUR_KEY_HERE');

export const isCloudMode = looksValidUrl && looksValidKey;

export const supabase = isCloudMode
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

export const SCREENSHOTS_BUCKET = 'screenshots';
