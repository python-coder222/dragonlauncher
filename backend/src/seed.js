import 'dotenv/config';
import { supabaseAdmin, OWNER_EMAIL, OWNER_NICKNAME } from './supabase.js';

const OWNER_PASSWORD = process.env.OWNER_PASSWORD || '';

const INITIAL_NEWS = [
  {
    title: 'DragonWorld Launcher 1.0 rasman ishga tushdi!',
    summary: 'Yangi dizayn, barcha Minecraft versiyalari, do\'stlar tizimi va bir bosishda dragonworld.uz serveriga kirish.',
    content: [
      'DragonWorld serverining yangi rasmiy launcheri tayyor!',
      '',
      'Asosiy imkoniyatlar:',
      '• Google akkount orqali tez kirish va yagona (unikal) nickname tizimi',
      '• Launcher ID (DW-XXXXX) orqali do\'stlar qo\'shish va ularning jonli statusini ko\'rish',
      '• Minecraft\'dagi BARCHA versiyalar (Release, Snapshot, Old Beta, Old Alpha)',
      '• dragonworld.uz serveri uchun 1.20.4 – 1.21.4 rasmiy qo\'llab-quvvatlash',
      '• O\'rnatilgan HUD va optimizatsiya modlari (FPS, Keystrokes, CPS, Sodium)',
      '• Multiplayer ro\'yxatida qadalgan va o\'chirilmaydigan dragonworld.uz serveri',
      '',
      'O\'yinda ko\'rishguncha — dragonworld.uz!'
    ].join('\n'),
    tag: 'Yangi Launcher',
    pinned: true,
    author_name: OWNER_NICKNAME,
  },
  {
    title: 'Tez kunda: DragonWorld Android (Java) va HUD yangilanishi',
    summary: 'PojavLauncher asosidagi mobil versiya va kengaytirilgan Keystrokes/CPS sozlamalari ustida ish olib borilmoqda.',
    content: [
      'Yaqin yangilanishlarda quyidagilar qo\'shiladi:',
      '',
      '• Android telefonlar uchun Java Minecraft launcher integratsiyasi (bitta akkount va do\'stlar ro\'yxati)',
      '• O\'yin ichida sozlanadigan HUD modlar (FPS, Keystrokes, Ping, Koordinatalar, Armor Status)',
      '• Avtomatik modpack va resurs-pak yangilanishi',
      '• Yangi eventlar va turnirlar haqida launcher ichidagi bildirishnomalar',
      '',
      'Taklif va fikrlaringizni DragonWorld jamoasiga yuborishingiz mumkin!'
    ].join('\n'),
    tag: 'Yangilanish',
    pinned: false,
    author_name: OWNER_NICKNAME,
  },
];

async function ensureOwnerUser() {
  if (!OWNER_EMAIL || !OWNER_PASSWORD) {
    console.log('[Seed] OWNER_EMAIL or OWNER_PASSWORD missing — skipping auth user creation.');
    return null;
  }

  const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (listErr) {
    console.error('[Seed] Failed to list Supabase auth users:', listErr.message);
    return null;
  }

  let ownerUser = listData.users.find((u) => (u.email || '').toLowerCase() === OWNER_EMAIL);

  if (!ownerUser) {
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: OWNER_EMAIL,
      password: OWNER_PASSWORD,
      email_confirm: true,
      user_metadata: {
        nickname: OWNER_NICKNAME,
        role: 'OWNER',
      },
    });
    if (createErr) {
      console.error('[Seed] Failed to create Owner auth user:', createErr.message);
      return null;
    }
    ownerUser = created.user;
    console.log(`[Seed] Created Owner auth user: ${OWNER_EMAIL}`);
  } else {
    console.log(`[Seed] Owner auth user already exists: ${OWNER_EMAIL}`);
  }

  const { data: profile, error: profErr } = await supabaseAdmin
    .from('profiles')
    .upsert(
      {
        id: ownerUser.id,
        email: OWNER_EMAIL,
        nickname: OWNER_NICKNAME,
        nickname_locked: true,
        role: 'OWNER',
        status: 'offline',
      },
      { onConflict: 'id' }
    )
    .select()
    .single();

  if (profErr) {
    console.error('[Seed] Failed to upsert Owner profile (did you run schema.sql?):', profErr.message);
    return ownerUser;
  }

  console.log(`[Seed] Owner profile ready: ${profile.nickname} (${profile.launcher_id}, ${profile.role})`);
  return profile;
}

async function ensureInitialNews(ownerProfile) {
  const { data: existing, error } = await supabaseAdmin.from('news').select('id, title');
  if (error) {
    console.error('[Seed] Failed to read news table (did you run schema.sql?):', error.message);
    return;
  }

  if (existing && existing.length > 0) {
    console.log(`[Seed] News already has ${existing.length} entries — skipping initial seed.`);
    return;
  }

  const rows = INITIAL_NEWS.map((item) => ({
    ...item,
    author_id: ownerProfile?.id || null,
  }));

  const { error: insErr } = await supabaseAdmin.from('news').insert(rows);
  if (insErr) {
    console.error('[Seed] Failed to insert initial news:', insErr.message);
    return;
  }

  console.log(`[Seed] Inserted ${rows.length} initial news posts.`);
}

async function run() {
  console.log('[Seed] Starting DragonWorld Launcher seed...');
  const owner = await ensureOwnerUser();
  await ensureInitialNews(owner);
  console.log('[Seed] Done.');
}

run().catch((err) => {
  console.error('[Seed] Fatal error:', err);
  process.exit(1);
});
