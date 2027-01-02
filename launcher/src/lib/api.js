import { tg } from './tg';
import { supabase } from './supabaseClient.js';

const SERVER_IP = 'dragonworld.uz';

// email ustuni himoyalangan, shuning uchun '*' ishlatilmaydi
const PROFILE_COLS =
  'id, launcher_id, nickname, nickname_locked, role, avatar_url, status, current_server, current_version, last_seen, created_at';

async function ensureUserProfile(authUser, preferredNickname = null) {
  // 2FA tasdiqlanmaguncha server ma'lumot bermaydi. Funksiya o'rnatilmagan bo'lsa o'tkazib yuboriladi.
  const mfa = await tg('status').catch(() => null);
  if (mfa?.linked && !mfa.verified) {
    return { id: authUser.id, email: authUser.email, nickname: '...', role: 'USER', mfaPending: true };
  }
  const { data: existing } = await supabase
    .from('profiles')
    .select(PROFILE_COLS)
    .eq('id', authUser.id)
    .maybeSingle();

  if (existing) return { ...existing, email: authUser.email };

  const nick = preferredNickname || authUser.user_metadata?.nickname || null;
  const { data: created, error } = await supabase
    .from('profiles')
    .insert({
      id: authUser.id,
      email: (authUser.email || '').toLowerCase(),
      nickname: nick,
      nickname_locked: Boolean(nick),
      role: 'USER',
      avatar_url: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || null,
      status: 'online',
      last_seen: new Date().toISOString(),
    })
    .select(PROFILE_COLS)
    .single();

  if (error) throw new Error(error.message);
  return { ...created, email: authUser.email };
}

export const api = {
  // Public Minecraft server live ping (works anywhere, no backend needed)
  serverStatus: async () => {
    try {
      const res = await fetch(`https://api.mcsrvstat.us/3/${SERVER_IP}`);
      if (!res.ok) throw new Error('status error');
      const d = await res.json();
      return {
        online: Boolean(d.online),
        ip: SERVER_IP,
        playersOnline: d.players?.online ?? 0,
        playersMax: d.players?.max ?? 0,
        version: d.version || '1.20.4 – 1.21.4',
        latency: null,
      };
    } catch {
      return {
        online: false,
        ip: SERVER_IP,
        playersOnline: 0,
        playersMax: 0,
        version: '1.20.4 – 1.21.4',
        latency: null,
      };
    }
  },

  // Direct Mojang version manifest (ALL Minecraft versions)
  versions: async () => {
    const res = await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
    if (!res.ok) throw new Error('Mojang versiyalar ro\'yxatini yuklab bo\'lmadi.');
    return res.json();
  },

  // Direct Supabase Auth
  login: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data?.session) {
      throw new Error(error?.message || 'Email yoki parol noto\'g\'ri.');
    }
    const profile = await ensureUserProfile(data.user);
    await supabase
      .from('profiles')
      .update({ status: 'online', last_seen: new Date().toISOString() })
      .eq('id', data.user.id);
    return {
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
      },
      profile,
    };
  },

  register: async (email, password, nickname) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanNick = String(nickname || '').trim();
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(cleanNick)) {
      throw new Error('Minecraft nickname 3–16 ta belgidan iborat bo\'lishi va faqat harf, raqam, "_" qatnashishi kerak.');
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { nickname: cleanNick },
      },
    });
    if (error) throw new Error(error.message);

    let activeSession = data?.session || null;
    let activeUser = data?.user || null;

    // If Supabase still didn't return a session (e.g. Confirm email setting), try immediate sign-in
    if (!activeSession) {
      const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (loginErr || !loginData?.session) {
        throw new Error(
          'Email tasdiqlashni o\'chirish uchun Supabase Dashboard -> Authentication -> Providers -> Email -> "Confirm email" ni OFF qiling.'
        );
      }
      activeSession = loginData.session;
      activeUser = loginData.user;
    }

    // Check if nickname already taken
    const { data: taken } = await supabase
      .from('profiles')
      .select('id')
      .ilike('nickname', cleanNick)
      .neq('id', activeUser.id)
      .maybeSingle();

    const profile = await ensureUserProfile(activeUser, taken ? null : cleanNick);
    if (taken) {
      throw new Error('Bu nickname band! Kirganingizdan keyin boshqa nickname tanlang.');
    }

    return {
      session: {
        access_token: activeSession.access_token,
        refresh_token: activeSession.refresh_token,
        expires_at: activeSession.expires_at,
      },
      profile,
    };
  },

  googleUrl: async (redirectTo) => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error || !data?.url) throw new Error(error?.message || 'Google OAuth xatoligi.');
    return { url: data.url };
  },

  me: async (savedToken) => {
    // Saqlangan token tez eskiradi; getSession uni refresh token bilan yangilaydi
    const { data: current, error: refreshError } = await supabase.auth.getSession();
    if (refreshError?.name === 'AuthRetryableFetchError') {
      throw Object.assign(new Error('Internet bilan aloqa yo\'q.'), { offline: true });
    }
    const token = current?.session?.access_token || savedToken;
    if (token) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        await supabase.auth.setSession({ access_token: token, refresh_token: '' }).catch(() => {});
      }
    }
    const { data: userData, error } = await supabase.auth.getUser(token || undefined);
    if (error?.name === 'AuthRetryableFetchError') {
      throw Object.assign(new Error('Internet bilan aloqa yo\'q.'), { offline: true });
    }
    if (error || !userData?.user) throw new Error('Avtorizatsiya muddati tugagan.');
    const profile = await ensureUserProfile(userData.user);
    return { profile };
  },

  logout: async () => {
    try {
      const { data } = await supabase.auth.getUser();
      if (data?.user?.id) {
        await supabase
          .from('profiles')
          .update({ status: 'offline', current_server: null, current_version: null })
          .eq('id', data.user.id);
      }
    } finally {
      await supabase.auth.signOut({ scope: 'local' });
    }
  },

  googleFinish: async (code) => {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data?.session) throw new Error(error?.message || 'Google orqali kirib bo\'lmadi.');
    const profile = await ensureUserProfile(data.user);
    const { access_token, refresh_token, expires_at } = data.session;
    return { session: { access_token, refresh_token, expires_at }, profile };
  },

  claimNickname: async (_token, nickname) => {
    const clean = String(nickname || '').trim();
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(clean)) {
      throw new Error('Nickname 3–16 ta belgidan iborat bo\'lishi kerak.');
    }
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData?.user?.id;
    if (!uid) throw new Error('Kirish talab qilinadi.');

    const { data: taken } = await supabase
      .from('profiles')
      .select('id')
      .ilike('nickname', clean)
      .neq('id', uid)
      .maybeSingle();

    if (taken) throw new Error('Bu nickname allaqachon band! Boshqasini tanlang.');

    const { data: updated, error } = await supabase
      .from('profiles')
      .update({ nickname: clean, nickname_locked: true })
      .eq('id', uid)
      .select(PROFILE_COLS)
      .single();

    if (error) throw new Error('Bu nickname band yoki saqlashda xatolik.');
    return { profile: { ...updated, email: userData.user.email } };
  },

  updatePresence: async (_token, payload) => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData?.user?.id;
    if (!uid) return { profile: null };
    const status = ['online', 'offline', 'in_game'].includes(payload?.status) ? payload.status : 'online';
    const { data: updated } = await supabase
      .from('profiles')
      .update({
        status,
        current_server: status === 'in_game' ? payload?.current_server || SERVER_IP : null,
        current_version: status === 'in_game' ? payload?.current_version || null : null,
        last_seen: new Date().toISOString(),
      })
      .eq('id', uid)
      .select(PROFILE_COLS)
      .maybeSingle();
    return { profile: updated && { ...updated, email: userData.user.email } };
  },

  // Friends (direct Supabase + RLS)
  friends: async () => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData?.user?.id;
    if (!uid) return { friends: [], incoming: [], outgoing: [] };

    const { data: links, error } = await supabase
      .from('friendships')
      .select('*')
      .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);

    const otherIds = [...new Set((links || []).map((l) => (l.requester_id === uid ? l.addressee_id : l.requester_id)))];
    const map = new Map();
    if (otherIds.length > 0) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, launcher_id, nickname, role, status, current_server, current_version, last_seen, avatar_url')
        .in('id', otherIds);
      for (const p of profs || []) map.set(p.id, p);
    }

    const friends = [];
    const incoming = [];
    const outgoing = [];
    for (const link of links || []) {
      const otherId = link.requester_id === uid ? link.addressee_id : link.requester_id;
      const other = map.get(otherId);
      if (!other) continue;
      const item = { id: link.id, status: link.status, created_at: link.created_at, user: other };
      if (link.status === 'accepted') friends.push(item);
      else if (link.status === 'pending' && link.addressee_id === uid) incoming.push(item);
      else if (link.status === 'pending' && link.requester_id === uid) outgoing.push(item);
    }
    return { friends, incoming, outgoing };
  },

  sendFriendRequest: async (_token, query) => {
    const q = String(query || '').trim();
    if (!q) throw new Error('Launcher ID (DW-10002) yoki nickname kiriting.');
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData?.user?.id;
    if (!uid) throw new Error('Kirish talab qilinadi.');

    const col = /^DW-\d+$/i.test(q) ? 'launcher_id' : 'nickname';
    const { data: target } = await supabase
      .from('profiles')
      .select('id, launcher_id, nickname')
      .ilike(col, q)
      .maybeSingle();

    if (!target) throw new Error('Bunday ID yoki nickname topilmadi.');
    if (target.id === uid) throw new Error('O\'zingizga so\'rov yubora olmaysiz.');

    const { data: existing } = await supabase
      .from('friendships')
      .select('*')
      .or(`and(requester_id.eq.${uid},addressee_id.eq.${target.id}),and(requester_id.eq.${target.id},addressee_id.eq.${uid})`)
      .maybeSingle();

    if (existing) {
      if (existing.status === 'accepted') throw new Error('Siz allaqachon do\'stsiz.');
      if (existing.status === 'pending') throw new Error('So\'rov allaqachon yuborilgan.');
      await supabase.from('friendships').delete().eq('id', existing.id);
    }

    const { data: created, error } = await supabase
      .from('friendships')
      .insert({ requester_id: uid, addressee_id: target.id, status: 'pending' })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return { request: created, target };
  },

  respondFriend: async (_token, id, action) => {
    const status = action === 'accept' ? 'accepted' : 'declined';
    const { data, error } = await supabase
      .from('friendships')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { friendship: data };
  },

  removeFriend: async (_token, id) => {
    const { error } = await supabase.from('friendships').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  // News (public read, OWNER/ADMIN write via RLS)
  news: async () => {
    const { data, error } = await supabase
      .from('news')
      .select('*')
      .order('pinned', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return { news: data || [] };
  },

  createNews: async (_token, payload) => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData?.user?.id;
    const { data: prof } = await supabase.from('profiles').select('nickname').eq('id', uid).maybeSingle();
    const { data, error } = await supabase
      .from('news')
      .insert({
        title: String(payload.title || '').trim(),
        summary: String(payload.summary || '').trim(),
        content: String(payload.content || '').trim(),
        tag: String(payload.tag || 'Yangilik').trim().slice(0, 32),
        pinned: Boolean(payload.pinned),
        author_id: uid,
        author_name: prof?.nickname || 'DragonWorld Team',
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { article: data };
  },

  deleteNews: async (_token, id) => {
    const { error } = await supabase.from('news').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  // Admin / Owner management (protected by RLS)
  adminUsers: async () => {
    const { data, error } = await supabase.rpc('staff_list_users');
    if (error) throw new Error(error.message);
    return { users: data || [] };
  },

  promoteAdmin: async (_token, email) => {
    const { data: found } = await supabase.rpc('staff_list_users', {
      p_email: String(email || '').trim(),
    });
    const target = found?.[0];
    if (!target) throw new Error('Foydalanuvchi topilmadi. Avval launcherdan kirsin.');
    if (target.role === 'OWNER') throw new Error('Owner rolini o\'zgartirib bo\'lmaydi.');
    const { data, error } = await supabase
      .from('profiles')
      .update({ role: 'ADMIN' })
      .eq('id', target.id)
      .select(PROFILE_COLS)
      .single();
    if (error) throw new Error(error.message);
    return { user: data };
  },

  demoteAdmin: async (_token, email) => {
    const { data: found } = await supabase.rpc('staff_list_users', {
      p_email: String(email || '').trim(),
    });
    const target = found?.[0];
    if (!target) throw new Error('Foydalanuvchi topilmadi.');
    if (target.role === 'OWNER') throw new Error('Owner rolini o\'zgartirib bo\'lmaydi.');
    const { data, error } = await supabase
      .from('profiles')
      .update({ role: 'USER' })
      .eq('id', target.id)
      .select(PROFILE_COLS)
      .single();
    if (error) throw new Error(error.message);
    return { user: data };
  },

  // Realtime friend status subscription (replaces localhost WebSocket)
  subscribePresence: (onPresence) => {
    const channel = supabase
      .channel('profiles-presence')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          const row = payload.new;
          if (!row?.id) return;
          onPresence({
            userId: row.id,
            status: row.status,
            current_server: row.current_server,
            current_version: row.current_version,
          });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  },
};

export const SERVER_COMPATIBLE_VERSIONS = [
  '1.21.4',
  '1.21.3',
  '1.21.2',
  '1.21.1',
  '1.21',
  '1.20.6',
  '1.20.5',
  '1.20.4',
];

export const DEFAULT_HUD_CONFIG = {
  fps: true,
  keystrokes: true,
  cps: true,
  ping: true,
  coords: true,
  sodium: true,
  lithium: true,
  ferritecore: true,
  entityculling: true,
};
