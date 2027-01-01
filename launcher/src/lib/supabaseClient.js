import { createClient } from '@supabase/supabase-js';

// Public publishable key — safe for client-side apps when RLS policies are enabled.
// NEVER put SUPABASE_SECRET_KEY or owner passwords inside the desktop app!
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://uqicnfcpjmuupjdidyts.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_BFn5jJBgR_3uV9cvRSbiXw_KrjAy3-7';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
