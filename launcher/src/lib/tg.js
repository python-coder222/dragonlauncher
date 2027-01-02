import { supabase } from './supabaseClient';

export async function tg(action, extra = {}) {
  const { data, error } = await supabase.functions.invoke('tg', { body: { action, ...extra } });
  if (error) throw new Error('Telegram xizmatiga ulanib bo\'lmadi.');
  if (data?.error) throw new Error(data.error);
  return data;
}
