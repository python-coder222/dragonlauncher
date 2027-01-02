// Telegram 2FA va parol tiklash. "Verify JWT" o'chirilgan holda deploy qilinadi.
import { createClient } from 'npm:@supabase/supabase-js@2';

const BOT = Deno.env.get('TG_BOT_TOKEN')!;
const HOOK = Deno.env.get('TG_WEBHOOK_SECRET')!;
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info' };
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } });
const tg = async (method: string, body: unknown = {}) =>
  (await fetch(`https://api.telegram.org/bot${BOT}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const say = (chat_id: number, text: string) => tg('sendMessage', { chat_id, text });
const sha = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const row = async (user_id: string) => (await db.from('tg_links').select('*').eq('user_id', user_id).maybeSingle()).data;

async function sendCode(link: any) {
  if (link.code_sent && Date.now() - Date.parse(link.code_sent) < 60_000) return { error: 'Kod yuborilgan. 1 daqiqadan keyin qayta urinib ko\'ring.' };
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
  await db.from('tg_links').update({
    code_hash: await sha(link.user_id + code), attempts: 0,
    code_sent: new Date().toISOString(), code_expires: new Date(Date.now() + 300_000).toISOString(),
  }).eq('user_id', link.user_id);
  await say(link.chat_id, `DragonLauncher kodi: ${code}\n5 daqiqa amal qiladi. Siz so'ramagan bo'lsangiz, parolingizni almashtiring.`);
  return { ok: true };
}

async function checkCode(link: any, code: string) {
  if (!link?.code_hash || Date.parse(link.code_expires) < Date.now() || link.attempts >= 5) return false;
  await db.from('tg_links').update({ attempts: link.attempts + 1 }).eq('user_id', link.user_id);
  if (link.code_hash !== await sha(link.user_id + String(code).trim())) return false;
  await db.from('tg_links').update({ code_hash: null }).eq('user_id', link.user_id);
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const body = await req.json().catch(() => ({}));

  // Telegram webhook
  if (req.headers.get('x-telegram-bot-api-secret-token') === HOOK) {
    // "Bu sizmi?" tugmalari
    const cb = body.callback_query;
    if (cb) {
      const [answer, sid] = String(cb.data).split(':');
      const { data: l } = await db.from('tg_links').select('*').eq('link_session', sid).eq('chat_id', cb.from.id).maybeSingle();
      let text = "So'rov eskirgan.";
      if (l && Date.parse(l.code_expires) > Date.now()) {
        await db.from('tg_links').update({ link_session: null }).eq('user_id', l.user_id);
        if (answer === 'y') await db.from('tg_sessions').upsert({ session_id: sid, user_id: l.user_id });
        text = answer === 'y' ? 'Kirishga ruxsat berildi.' : 'Kirish rad etildi. Parolingizni darhol almashtiring.';
      }
      await tg('answerCallbackQuery', { callback_query_id: cb.id });
      await tg('editMessageText', { chat_id: cb.message.chat.id, message_id: cb.message.message_id, text });
      return json({});
    }
    const chat = body.message?.chat;
    if (chat?.type !== 'private') return json({});
    const token = String(body.message.text || '').split(' ')[1];
    if (token) {
      // Bog'lanmagan akkauntga faqat bir marta bog'lanadi
      const { data } = await db.from('tg_links').update({ chat_id: chat.id, link_token: null })
        .eq('link_token', token).is('chat_id', null).select().maybeSingle();
      if (data) await db.from('tg_sessions').upsert({ session_id: data.link_session, user_id: data.user_id });
      await say(chat.id, data ? 'Akkauntingiz bog\'landi. Endi kirishni shu yerda tasdiqlaysiz.' : 'Havola eskirgan.');
    } else {
      await say(chat.id, 'Akkauntingizga kirilsa, tasdiqlash so\'rovi shu yerga keladi.');
    }
    return json({});
  }

  // Parolni Telegram kodi bilan tiklash (kirmagan foydalanuvchi)
  if (body.action === 'reset_send' || body.action === 'reset_do') {
    const { data: p } = await db.from('profiles').select('id').eq('email', String(body.email || '').trim().toLowerCase()).maybeSingle();
    const link = p ? await row(p.id) : null;
    if (body.action === 'reset_send') {
      if (link?.chat_id) await sendCode(link);
      return json({ ok: true }); // akkaunt bor-yo'qligini bildirmaymiz
    }
    if (String(body.password || '').length < 6) return json({ error: 'Parol kamida 6 belgi.' });
    if (!link?.chat_id || !await checkCode(link, body.code)) return json({ error: 'Kod noto\'g\'ri yoki eskirgan.' });
    const { error } = await db.auth.admin.updateUserById(link.user_id, { password: body.password });
    await db.from('tg_sessions').delete().eq('user_id', link.user_id);
    return json(error ? { error: error.message } : { ok: true });
  }

  // Kirgan foydalanuvchi amallari
  const jwt = (req.headers.get('authorization') || '').replace('Bearer ', '');
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) return json({ error: 'Avval akkauntga kiring.' });
  const session_id = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).session_id;
  const link = await row(user.id);

  if (body.action === 'status') {
    const { data } = await db.from('tg_sessions').select('session_id').eq('session_id', session_id).maybeSingle();
    return json({ linked: !!link?.chat_id, verified: !!data });
  }
  if (body.action === 'link') {
    if (link?.chat_id) return json({ error: 'Telegram allaqachon bog\'langan.' });
    const link_token = crypto.randomUUID().replaceAll('-', '');
    await db.from('tg_links').upsert({ user_id: user.id, link_token, link_session: session_id });
    const me = await tg('getMe');
    return json({ url: `https://t.me/${me.result.username}?start=${link_token}` });
  }
  if (!link?.chat_id) return json({ error: 'Telegram bog\'lanmagan.' });
  if (body.action === 'send') {
    if (link.code_sent && Date.now() - Date.parse(link.code_sent) < 30_000) return json({ ok: true });
    await db.from('tg_links').update({
      link_session: session_id, code_sent: new Date().toISOString(),
      code_expires: new Date(Date.now() + 300_000).toISOString(), code_hash: null,
    }).eq('user_id', user.id);
    const ip = (req.headers.get('x-forwarded-for') || "noma'lum").split(',')[0];
    await tg('sendMessage', {
      chat_id: link.chat_id,
      text: `Bu sizmi? ${user.email} akkauntiga kirilmoqda.\nIP: ${ip}\nSiz bo'lmasangiz, "Yo'q" ni bosing.`,
      reply_markup: { inline_keyboard: [[
        { text: 'Ha, bu men', callback_data: `y:${session_id}` },
        { text: "Yo'q", callback_data: `n:${session_id}` },
      ]] },
    });
    return json({ ok: true });
  }
  return json({ error: 'Noma\'lum amal.' });
});
