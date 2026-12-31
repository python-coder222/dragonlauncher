import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { status as mcStatus } from 'minecraft-server-util';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { supabaseAdmin, supabasePublic, OWNER_EMAIL, OWNER_NICKNAME, SERVER_IP } from './supabase.js';

const PORT = Number(process.env.PORT || 4789);
const JWKS_URL = process.env.SUPABASE_JWKS_URL;
const JWKS = JWKS_URL ? createRemoteJWKSet(new URL(JWKS_URL)) : null;

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '1mb' }));

// Cached Mojang version manifest (ALL Minecraft versions)
let manifestCache = { data: null, fetchedAt: 0 };
const MANIFEST_TTL_MS = 10 * 60 * 1000;

async function verifyAccessToken(token) {
  if (!token) return null;

  // Prefer cryptographic verification via SUPABASE_JWKS_URL when available
  if (JWKS) {
    try {
      const { payload } = await jwtVerify(token, JWKS);
      if (payload?.sub) {
        return {
          id: payload.sub,
          email: (payload.email || '').toLowerCase(),
          user_metadata: payload.user_metadata || {},
        };
      }
    } catch {
      // Fallback to Supabase auth.getUser (handles HS256 / non-JWKS tokens cleanly)
    }
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return null;
  return {
    id: data.user.id,
    email: (data.user.email || '').toLowerCase(),
    user_metadata: data.user.user_metadata || {},
  };
}

async function ensureProfile(user) {
  const email = (user.email || '').toLowerCase();
  const isOwnerEmail = email === OWNER_EMAIL;

  const { data: existing } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (existing) {
    if (isOwnerEmail && existing.role !== 'OWNER') {
      const { data: updated } = await supabaseAdmin
        .from('profiles')
        .update({ role: 'OWNER' })
        .eq('id', user.id)
        .select()
        .single();
      return updated || existing;
    }
    return existing;
  }

  const metaNick = user.user_metadata?.nickname ? String(user.user_metadata.nickname).trim() : null;
  const initialNick = isOwnerEmail ? OWNER_NICKNAME : metaNick;

  const insertPayload = {
    id: user.id,
    email,
    nickname: initialNick,
    nickname_locked: Boolean(initialNick),
    role: isOwnerEmail ? 'OWNER' : 'USER',
    avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
    status: 'online',
    last_seen: new Date().toISOString(),
  };

  const { data: created, error } = await supabaseAdmin
    .from('profiles')
    .insert(insertPayload)
    .select()
    .single();

  if (error) throw error;
  return created;
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const user = await verifyAccessToken(token);
    if (!user) return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi.' });

    const profile = await ensureProfile(user);
    req.user = user;
    req.profile = profile;
    next();
  } catch (err) {
    res.status(500).json({ error: err.message || 'Auth error' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.profile || !roles.includes(req.profile.role)) {
      return res.status(403).json({ error: 'Ruxsat etilmagan.' });
    }
    next();
  };
}

// ============================================================
// WebSocket Real-time Presence Hub
// ============================================================
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const activeSockets = new Map(); // userId -> Set<WebSocket>

async function broadcastToFriends(userId, payload) {
  try {
    const { data: links } = await supabaseAdmin
      .from('friendships')
      .select('requester_id, addressee_id')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

    const targets = new Set([userId]);
    for (const link of links || []) {
      targets.add(link.requester_id);
      targets.add(link.addressee_id);
    }

    const encoded = JSON.stringify(payload);
    for (const targetId of targets) {
      const sockets = activeSockets.get(targetId);
      if (!sockets) continue;
      for (const ws of sockets) {
        if (ws.readyState === 1) ws.send(encoded);
      }
    }
  } catch (err) {
    console.warn('[WS] broadcast error:', err.message);
  }
}

wss.on('connection', async (ws, req) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const token = url.searchParams.get('token') || '';
    const user = await verifyAccessToken(token);
    if (!user) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const profile = await ensureProfile(user);
    ws.userId = profile.id;

    if (!activeSockets.has(profile.id)) activeSockets.set(profile.id, new Set());
    activeSockets.get(profile.id).add(ws);

    await supabaseAdmin
      .from('profiles')
      .update({ status: 'online', last_seen: new Date().toISOString() })
      .eq('id', profile.id);

    broadcastToFriends(profile.id, {
      type: 'presence',
      userId: profile.id,
      status: 'online',
      current_server: null,
      current_version: null,
    });

    ws.on('close', async () => {
      const set = activeSockets.get(profile.id);
      if (set) {
        set.delete(ws);
        if (set.size === 0) activeSockets.delete(profile.id);
      }
      if (!activeSockets.has(profile.id)) {
        await supabaseAdmin
          .from('profiles')
          .update({
            status: 'offline',
            current_server: null,
            current_version: null,
            last_seen: new Date().toISOString(),
          })
          .eq('id', profile.id);

        broadcastToFriends(profile.id, {
          type: 'presence',
          userId: profile.id,
          status: 'offline',
          current_server: null,
          current_version: null,
        });
      }
    });
  } catch {
    ws.close(4000, 'Error');
  }
});

// ============================================================
// Public Endpoints
// ============================================================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'DragonWorld Launcher API',
    serverIp: SERVER_IP,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/config', async (_req, res) => {
  const fallback = {
    name: 'DragonWorld',
    ip: SERVER_IP,
    port: 25565,
    min_version: '1.20.4',
    max_version: '1.21.4',
    recommended_version: '1.21.4',
    locked: true,
  };

  const { data } = await supabaseAdmin
    .from('launcher_config')
    .select('value')
    .eq('key', 'main_server')
    .maybeSingle();

  res.json({ mainServer: data?.value || fallback });
});

app.get('/api/server-status', async (_req, res) => {
  try {
    const result = await mcStatus(SERVER_IP, 25565, { timeout: 3500, enableSRV: true });
    res.json({
      online: true,
      ip: SERVER_IP,
      playersOnline: result.players?.online ?? 0,
      playersMax: result.players?.max ?? 0,
      version: result.version?.name || '1.20.4 - 1.21.4',
      motd: result.motd?.clean || 'DragonWorld Server',
      latency: result.roundTripLatency ?? null,
    });
  } catch {
    res.json({
      online: false,
      ip: SERVER_IP,
      playersOnline: 0,
      playersMax: 0,
      version: '1.20.4 - 1.21.4',
      motd: 'Server hozircha javob bermadi',
      latency: null,
    });
  }
});

app.get('/api/versions', async (_req, res) => {
  try {
    const now = Date.now();
    if (!manifestCache.data || now - manifestCache.fetchedAt > MANIFEST_TTL_MS) {
      const response = await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
      if (!response.ok) throw new Error(`Mojang manifest HTTP ${response.status}`);
      manifestCache = { data: await response.json(), fetchedAt: now };
    }
    res.json(manifestCache.data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// ============================================================
// Auth Endpoints
// ============================================================
app.post('/api/auth/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Email va parol kiritilishi shart.' });

  const { data, error } = await supabasePublic.auth.signInWithPassword({ email, password });
  if (error || !data?.session) {
    return res.status(401).json({ error: error?.message || 'Email yoki parol noto\'g\'ri.' });
  }

  const profile = await ensureProfile(data.user);
  res.json({
    session: {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
    },
    profile,
  });
});

app.post('/api/auth/register', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const nickname = String(req.body?.nickname || '').trim();

  if (!email || password.length < 6) {
    return res.status(400).json({ error: 'Email va kamida 6 belgili parol kiriting.' });
  }
  if (!/^[a-zA-Z0-9_]{3,16}$/.test(nickname)) {
    return res.status(400).json({
      error: 'Minecraft nickname 3–16 ta belgidan iborat bo\'lishi va faqat harf, raqam, "_" qatnashishi kerak.',
    });
  }

  // Check nickname uniqueness before creating auth user
  const { data: taken, error: checkErr } = await supabaseAdmin
    .from('profiles')
    .select('id')
    .ilike('nickname', nickname)
    .maybeSingle();

  if (checkErr && checkErr.code !== 'PGRST116') {
    return res.status(500).json({
      error: 'Supabase jadvallari topilmadi. Avval schema.sql ni Run qiling.',
    });
  }
  if (taken) {
    return res.status(409).json({ error: 'Bu Minecraft nickname allaqachon band! Boshqasini tanlang.' });
  }

  const { data, error } = await supabasePublic.auth.signUp({
    email,
    password,
    options: {
      data: { nickname },
    },
  });
  if (error) return res.status(400).json({ error: error.message });

  if (data?.user?.id) {
    await supabaseAdmin.from('profiles').upsert(
      {
        id: data.user.id,
        email,
        nickname,
        nickname_locked: true,
        role: email === OWNER_EMAIL ? 'OWNER' : 'USER',
        status: 'online',
        last_seen: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  }

  if (!data?.session) {
    return res.json({
      needsEmailConfirm: true,
      message: 'Email tasdiqlash havolasi yuborildi.',
    });
  }

  const profile = await ensureProfile(data.user);
  res.json({
    session: {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
    },
    profile,
  });
});

app.post('/api/auth/google-url', async (req, res) => {
  const redirectTo = String(req.body?.redirectTo || 'http://localhost:5173/');
  const { data, error } = await supabasePublic.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });
  if (error || !data?.url) return res.status(400).json({ error: error?.message || 'Google OAuth xatoligi.' });
  res.json({ url: data.url });
});

// ============================================================
// Profile & Presence Endpoints
// ============================================================
app.get('/api/profile/me', requireAuth, (req, res) => {
  res.json({ profile: req.profile });
});

app.post('/api/profile/nickname', requireAuth, async (req, res) => {
  if (req.profile.nickname_locked && req.profile.nickname) {
    return res.status(409).json({ error: 'Nickname allaqachon tanlangan va o\'zgartirib bo\'lmaydi.' });
  }

  const nickname = String(req.body?.nickname || '').trim();
  if (!/^[a-zA-Z0-9_]{3,16}$/.test(nickname)) {
    return res.status(400).json({
      error: 'Nickname 3–16 ta belgidan iborat bo\'lishi va faqat harf, raqam, "_" qatnashishi kerak.',
    });
  }

  const { data: taken } = await supabaseAdmin
    .from('profiles')
    .select('id')
    .ilike('nickname', nickname)
    .neq('id', req.profile.id)
    .maybeSingle();

  if (taken) {
    return res.status(409).json({ error: 'Bu nickname allaqachon band! Boshqa nickname tanlang.' });
  }

  const { data: updated, error } = await supabaseAdmin
    .from('profiles')
    .update({ nickname, nickname_locked: true })
    .eq('id', req.profile.id)
    .select()
    .single();

  if (error) return res.status(409).json({ error: 'Bu nickname band yoki saqlashda xatolik yuz berdi.' });
  res.json({ profile: updated });
});

app.post('/api/profile/presence', requireAuth, async (req, res) => {
  const status = ['online', 'offline', 'in_game'].includes(req.body?.status) ? req.body.status : 'online';
  const current_server = req.body?.current_server ? String(req.body.current_server).slice(0, 120) : null;
  const current_version = req.body?.current_version ? String(req.body.current_version).slice(0, 40) : null;

  const { data: updated, error } = await supabaseAdmin
    .from('profiles')
    .update({
      status,
      current_server: status === 'in_game' ? current_server : null,
      current_version: status === 'in_game' ? current_version : null,
      last_seen: new Date().toISOString(),
    })
    .eq('id', req.profile.id)
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });

  broadcastToFriends(req.profile.id, {
    type: 'presence',
    userId: req.profile.id,
    status: updated.status,
    current_server: updated.current_server,
    current_version: updated.current_version,
  });

  res.json({ profile: updated });
});

// ============================================================
// Friends Endpoints
// ============================================================
app.get('/api/friends', requireAuth, async (req, res) => {
  const userId = req.profile.id;
  const { data: links, error } = await supabaseAdmin
    .from('friendships')
    .select('*')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });

  const otherIds = [...new Set((links || []).map((l) => (l.requester_id === userId ? l.addressee_id : l.requester_id)))];
  let profilesMap = new Map();
  if (otherIds.length > 0) {
    const { data: profs } = await supabaseAdmin
      .from('profiles')
      .select('id, launcher_id, nickname, role, status, current_server, current_version, last_seen, avatar_url')
      .in('id', otherIds);
    for (const p of profs || []) profilesMap.set(p.id, p);
  }

  const friends = [];
  const incoming = [];
  const outgoing = [];

  for (const link of links || []) {
    const otherId = link.requester_id === userId ? link.addressee_id : link.requester_id;
    const other = profilesMap.get(otherId);
    if (!other) continue;
    const item = { id: link.id, status: link.status, created_at: link.created_at, user: other };

    if (link.status === 'accepted') friends.push(item);
    else if (link.status === 'pending' && link.addressee_id === userId) incoming.push(item);
    else if (link.status === 'pending' && link.requester_id === userId) outgoing.push(item);
  }

  res.json({ friends, incoming, outgoing });
});

app.post('/api/friends/request', requireAuth, async (req, res) => {
  const query = String(req.body?.query || '').trim();
  if (!query) return res.status(400).json({ error: 'Launcher ID (masalan DW-10002) yoki nickname kiriting.' });

  let target = null;
  if (/^DW-\d+$/i.test(query)) {
    const { data } = await supabaseAdmin
      .from('profiles')
      .select('id, launcher_id, nickname')
      .ilike('launcher_id', query)
      .maybeSingle();
    target = data;
  } else {
    const { data } = await supabaseAdmin
      .from('profiles')
      .select('id, launcher_id, nickname')
      .ilike('nickname', query)
      .maybeSingle();
    target = data;
  }

  if (!target) return res.status(404).json({ error: 'Bunday ID yoki nickname topilmadi.' });
  if (target.id === req.profile.id) return res.status(400).json({ error: 'O\'zingizga so\'rov yubora olmaysiz.' });

  const { data: existing } = await supabaseAdmin
    .from('friendships')
    .select('*')
    .or(
      `and(requester_id.eq.${req.profile.id},addressee_id.eq.${target.id}),and(requester_id.eq.${target.id},addressee_id.eq.${req.profile.id})`
    )
    .maybeSingle();

  if (existing) {
    if (existing.status === 'accepted') return res.status(409).json({ error: 'Siz allaqachon do\'stsiz.' });
    if (existing.status === 'pending') return res.status(409).json({ error: 'So\'rov allaqachon yuborilgan.' });
    await supabaseAdmin.from('friendships').delete().eq('id', existing.id);
  }

  const { data: created, error } = await supabaseAdmin
    .from('friendships')
    .insert({ requester_id: req.profile.id, addressee_id: target.id, status: 'pending' })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ request: created, target });
});

app.post('/api/friends/:id/respond', requireAuth, async (req, res) => {
  const action = req.body?.action === 'accept' ? 'accepted' : 'declined';
  const { data: link } = await supabaseAdmin
    .from('friendships')
    .select('*')
    .eq('id', req.params.id)
    .eq('addressee_id', req.profile.id)
    .maybeSingle();

  if (!link) return res.status(404).json({ error: 'So\'rov topilmadi.' });

  const { data: updated, error } = await supabaseAdmin
    .from('friendships')
    .update({ status: action, updated_at: new Date().toISOString() })
    .eq('id', link.id)
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ friendship: updated });
});

app.delete('/api/friends/:id', requireAuth, async (req, res) => {
  const userId = req.profile.id;
  const { error } = await supabaseAdmin
    .from('friendships')
    .delete()
    .eq('id', req.params.id)
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

// ============================================================
// News Endpoints (Public Read, OWNER/ADMIN Write)
// ============================================================
app.get('/api/news', async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from('news')
    .select('*')
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  res.json({ news: data || [] });
});

app.post('/api/news', requireAuth, requireRole('OWNER', 'ADMIN'), async (req, res) => {
  const title = String(req.body?.title || '').trim();
  const summary = String(req.body?.summary || '').trim();
  const content = String(req.body?.content || '').trim();
  const tag = String(req.body?.tag || 'Yangilik').trim().slice(0, 32);
  const pinned = Boolean(req.body?.pinned);
  const image_url = req.body?.image_url ? String(req.body.image_url).trim() : null;

  if (!title || !summary || !content) {
    return res.status(400).json({ error: 'Sarlavha, qisqa tavsif va matn kiritilishi shart.' });
  }

  const { data, error } = await supabaseAdmin
    .from('news')
    .insert({
      title,
      summary,
      content,
      tag,
      pinned,
      image_url,
      author_id: req.profile.id,
      author_name: req.profile.nickname || req.profile.email,
    })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json({ article: data });
});

app.patch('/api/news/:id', requireAuth, requireRole('OWNER', 'ADMIN'), async (req, res) => {
  const updates = { updated_at: new Date().toISOString() };
  if (req.body?.title !== undefined) updates.title = String(req.body.title).trim();
  if (req.body?.summary !== undefined) updates.summary = String(req.body.summary).trim();
  if (req.body?.content !== undefined) updates.content = String(req.body.content).trim();
  if (req.body?.tag !== undefined) updates.tag = String(req.body.tag).trim().slice(0, 32);
  if (req.body?.pinned !== undefined) updates.pinned = Boolean(req.body.pinned);

  const { data, error } = await supabaseAdmin
    .from('news')
    .update(updates)
    .eq('id', req.params.id)
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ article: data });
});

app.delete('/api/news/:id', requireAuth, requireRole('OWNER', 'ADMIN'), async (req, res) => {
  const { error } = await supabaseAdmin.from('news').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

// ============================================================
// Admin / Role Management (OWNER adds/removes ADMINs)
// ============================================================
app.get('/api/admin/users', requireAuth, requireRole('OWNER', 'ADMIN'), async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id, launcher_id, email, nickname, nickname_locked, role, status, current_server, last_seen, created_at')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ users: data || [] });
});

app.post('/api/admin/promote', requireAuth, requireRole('OWNER'), async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Email kiritilishi shart.' });

  const { data: user } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('email', email)
    .maybeSingle();

  if (!user) return res.status(404).json({ error: 'Bu email bilan foydalanuvchi topilmadi. Avval launcherdan kirsin.' });
  if (user.role === 'OWNER') return res.status(400).json({ error: 'Owner rolini o\'zgartirib bo\'lmaydi.' });

  const { data: updated, error } = await supabaseAdmin
    .from('profiles')
    .update({ role: 'ADMIN' })
    .eq('id', user.id)
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ user: updated });
});

app.post('/api/admin/demote', requireAuth, requireRole('OWNER'), async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const { data: user } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('email', email)
    .maybeSingle();

  if (!user) return res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
  if (user.role === 'OWNER') return res.status(400).json({ error: 'Owner rolini o\'zgartirib bo\'lmaydi.' });

  const { data: updated, error } = await supabaseAdmin
    .from('profiles')
    .update({ role: 'USER' })
    .eq('id', user.id)
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json({ user: updated });
});

server.listen(PORT, () => {
  console.log(`[DragonWorld API] Running on http://localhost:${PORT}`);
  console.log(`[DragonWorld API] Main server: ${SERVER_IP}`);
});
