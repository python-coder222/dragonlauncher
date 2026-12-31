# DragonWorld Launcher

**dragonworld.uz** Minecraft serveri uchun rasmiy cross-platform launcher (Desktop: Windows + Linux, Supabase backend, WebSocket real-time presence, Custom Fabric Client Mod).

## Papkalar strukturasi
- `backend/` — Node.js + Express + WebSocket + Supabase API (Google OAuth, unique nickname, Launcher ID, friends, news, roles)
- `launcher/` — Electron + React + Vite + Tailwind Desktop Launcher (Minecraft'dagi **barcha** versiyalar, HUD/mod sozlamalari, Admin/Owner panel)
- `fabric-mod/` — Fabric Client Mod (Multiplayer ro'yxatida **o'chirilmaydigan/tahrirlanmaydigan qadalgan `dragonworld.uz`** + FPS, Keystrokes, Ping, Coords HUD)

## 1. Supabase bazani tayyorlash (1 marta)
1. Supabase Dashboard → **SQL Editor** → **New Query** oching.
2. `backend/supabase/schema.sql` faylining ichidagini ko'chirib qo'yib **Run** bosing.
3. Terminalda Owner (`MindStudio_`) va 2 ta boshlang'ich yangilikni bazaga qo'shing:
   ```bash
   cd backend
   npm run seed
   ```
4. Google orqali kirish ishlashi uchun Supabase Dashboard → **Authentication → Providers → Google** ni yoqing.

## 2. Backend ni ishga tushirish
```bash
cd backend
npm install
npm start
```
API `http://localhost:4789` da ishlaydi.

## 3. Desktop Launcher ni ishga tushirish
```bash
cd launcher
npm install
npm run dev
```
Windows va Linux uchun build:
```bash
npm run dist:linux   # AppImage
npm run dist:win     # NSIS installer (.exe)
```

## Xavfsizlik
`SUPABASE_SECRET_KEY` va Owner paroli faqat `backend/.env` ichida saqlanadi (`.gitignore` da himoyalangan) — frontend/launcher build ichiga tushmaydi.
