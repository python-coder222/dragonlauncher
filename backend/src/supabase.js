import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.warn('[Supabase] Missing SUPABASE_URL or SUPABASE_SECRET_KEY in backend/.env');
}

// Server-side admin client (bypasses RLS — never expose SUPABASE_SECRET_KEY to frontend!)
export const supabaseAdmin = createClient(
  SUPABASE_URL || 'http://localhost:54321',
  SUPABASE_SECRET_KEY || 'missing-key',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

// Public auth client for signInWithPassword / signUp flows
export const supabasePublic = createClient(
  SUPABASE_URL || 'http://localhost:54321',
  SUPABASE_PUBLISHABLE_KEY || SUPABASE_SECRET_KEY || 'missing-key',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

export const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'masdubek21@gmail.com').trim().toLowerCase();
export const OWNER_NICKNAME = (process.env.OWNER_NICKNAME || 'MindStudio_').trim();
export const SERVER_IP = process.env.SERVER_IP || 'dragonworld.uz';
