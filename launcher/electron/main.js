const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const crypto = require('node:crypto');
const { Client } = require('minecraft-launcher-core');
const { autoUpdater } = require('electron-updater');
const {
  ensureFabricProfile,
  syncModrinthMods,
  searchModrinth,
  installModrinthMod,
  listInstalledMods,
  removeInstalledMod,
} = require('./modManager');

const isDev = process.env.NODE_ENV === 'development';
const GAME_ROOT = path.join(os.homedir(), '.dragonworld-launcher');
let mainWindow = null;
let mcProcess = null;

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function offlineUUID(username) {
  const hash = crypto.createHash('md5').update(`OfflinePlayer:${username}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x30;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function createWindow() {
  const iconFile = process.platform === 'win32'
    ? path.join(__dirname, '../build/icon.ico')
    : path.join(__dirname, '../build/icon.png');

  mainWindow = new BrowserWindow({
    width: 1220,
    height: 760,
    minWidth: 1024,
    minHeight: 660,
    frame: false,
    icon: fs.existsSync(iconFile) ? iconFile : undefined,
    backgroundColor: '#07070b',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// --- Auto-update (GitHub Releases) ---
let updateState = { status: 'idle' };

function setUpdateState(next) {
  updateState = next;
  mainWindow?.webContents.send('updater:state', updateState);
}

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.on('update-available', (info) => setUpdateState({ status: 'available', version: info.version }));
autoUpdater.on('download-progress', (p) =>
  setUpdateState({ ...updateState, status: 'downloading', percent: Math.round(p.percent) })
);
autoUpdater.on('update-downloaded', (info) => setUpdateState({ status: 'downloaded', version: info.version }));
autoUpdater.on('error', (err) => {
  console.error('[updater]', err);
  // Tekshirishdagi xato (masalan internet yo'q) foydalanuvchiga ko'rsatilmaydi
  if (updateState.status === 'downloading' || updateState.status === 'downloaded') {
    setUpdateState({ ...updateState, status: 'error', error: 'Yangilashda xatolik yuz berdi.' });
  }
});

let authServer = null;
ipcMain.handle('auth:google', (_event, url) => new Promise((resolve, reject) => {
  if (!String(url).startsWith('https://')) return reject(new Error('Noto\'g\'ri havola.'));
  authServer?.close();
  const done = () => { clearTimeout(timer); server.close(); };
  const server = require('node:http').createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname !== '/callback') { res.writeHead(404); return res.end(); }
    const code = u.searchParams.get('code');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' });
    const title = code ? 'Muvaffaqiyatli kirdingiz!' : 'Kirish bekor qilindi';
    const text = code ? 'Bu oynani yopib, launcherga qayting.' : 'Launcherga qaytib, qayta urinib ko\'ring.';
    res.end(`<!doctype html><meta charset="utf-8"><title>DragonLauncher</title>
<style>body{margin:0;height:100vh;display:grid;place-items:center;background:radial-gradient(circle at top,#2a1a52,#0b0814 70%);font-family:system-ui,sans-serif;color:#fff}
div{text-align:center;padding:48px 56px;border-radius:24px;background:#140f26;border:1px solid #5b3fa8;box-shadow:0 20px 60px #7c3aed55;animation:in .5s ease-out}
b{display:grid;place-items:center;width:72px;height:72px;margin:0 auto 20px;border-radius:50%;background:${code ? '#7c3aed' : '#dc2626'};font-size:36px}
h1{margin:0 0 8px;font-size:24px}p{margin:0;color:#b9b2d6}small{display:block;margin-top:24px;color:#a78bfa;font-weight:700}
@keyframes in{from{opacity:0;transform:translateY(20px)}}</style>
<div><b>${code ? '✓' : '✕'}</b><h1>${title}</h1><p>${text}</p><small>DragonWorld</small></div>`);
    done();
    if (!code) return reject(new Error('Google orqali kirish bekor qilindi.'));
    mainWindow?.show();
    mainWindow?.focus();
    resolve(code);
  });
  const timer = setTimeout(() => { server.close(); reject(new Error('Kutish vaqti tugadi.')); }, 180000);
  server.on('error', (e) => { clearTimeout(timer); reject(e); });
  server.listen(53682, '127.0.0.1', () => shell.openExternal(url));
  authServer = server;
}));

ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('updater:getState', () => updateState);
ipcMain.handle('updater:download', () => {
  setUpdateState({ ...updateState, status: 'downloading', percent: 0 });
  autoUpdater.downloadUpdate().catch(() => {}); // xato 'error' hodisasida ushlanadi
});
ipcMain.handle('updater:install', () => {
  if (mcProcess) return { ok: false, error: "Avval Minecraft'ni yoping." };
  autoUpdater.quitAndInstall();
  return { ok: true };
});

app.whenReady().then(() => {
  ensureDir(GAME_ROOT);
  createWindow();
  if (app.isPackaged) autoUpdater.checkForUpdates().catch(() => {});

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Window Controls
ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window:close', () => mainWindow?.close());

ipcMain.handle('shell:openExternal', async (_event, url) => {
  if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
    await shell.openExternal(url);
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle('system:info', () => ({
  platform: process.platform,
  totalRamGb: Math.max(2, Math.floor(os.totalmem() / 1024 / 1024 / 1024)),
  gameRoot: GAME_ROOT,
}));

ipcMain.handle('minecraft:openFolder', async () => {
  ensureDir(GAME_ROOT);
  await shell.openPath(GAME_ROOT);
  return { ok: true };
});

ipcMain.handle('skin:save', async (_event, payload) => {
  try {
    const { username, dataUrl, model = 'classic' } = payload || {};
    if (!username || !dataUrl || !dataUrl.startsWith('data:image/png;base64,')) {
      return { ok: false, error: 'Faqat PNG formatidagi skin qabul qilinadi.' };
    }
    const skinsDir = path.join(GAME_ROOT, 'skins');
    ensureDir(skinsDir);
    const safeName = String(username).replace(/[^a-zA-Z0-9_]/g, '_');
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    const filePath = path.join(skinsDir, `${safeName}.png`);
    fs.writeFileSync(filePath, Buffer.from(base64, 'base64'));
    fs.writeFileSync(
      path.join(skinsDir, `${safeName}.json`),
      JSON.stringify({ username: safeName, model, updatedAt: new Date().toISOString() }, null, 2)
    );
    return { ok: true, path: filePath };
  } catch (err) {
    return { ok: false, error: err?.message || 'Skin saqlanmadi.' };
  }
});

ipcMain.handle('skin:load', async (_event, username) => {
  try {
    if (!username) return { ok: false };
    const safeName = String(username).replace(/[^a-zA-Z0-9_]/g, '_');
    const filePath = path.join(GAME_ROOT, 'skins', `${safeName}.png`);
    const metaPath = path.join(GAME_ROOT, 'skins', `${safeName}.json`);
    if (!fs.existsSync(filePath)) return { ok: false };
    const dataUrl = `data:image/png;base64,${fs.readFileSync(filePath).toString('base64')}`;
    let model = 'classic';
    if (fs.existsSync(metaPath)) {
      try {
        model = JSON.parse(fs.readFileSync(metaPath, 'utf8')).model || 'classic';
      } catch {
        // ignore
      }
    }
    return { ok: true, dataUrl, model };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('mods:sync', async (_event, payload) => {
  try {
    const { version = '1.21.4', hudConfig = {} } = payload || {};
    ensureDir(GAME_ROOT);
    const sendLog = (msg) => mainWindow?.webContents.send('minecraft:log', String(msg));
    const sendProg = (p) => mainWindow?.webContents.send('minecraft:progress', p);

    const fabricProfileId = await ensureFabricProfile(GAME_ROOT, version, sendLog);
    const result = await syncModrinthMods(GAME_ROOT, version, hudConfig, sendLog, sendProg);
    return { ok: true, fabricProfileId, ...result };
  } catch (err) {
    return { ok: false, error: err?.message || 'Modlarni yuklab bo\'lmadi.' };
  }
});

ipcMain.handle('mods:search', async (_event, payload) => {
  try {
    const { query = '', version = '1.21.4', type } = payload || {};
    const hits = await searchModrinth(query, version, type);
    return { ok: true, hits };
  } catch (err) {
    return { ok: false, error: err?.message || 'Modrinth qidiruvda xatolik.' };
  }
});

ipcMain.handle('mods:install', async (_event, payload) => {
  try {
    const { slug, title, version = '1.21.4', type } = payload || {};
    ensureDir(GAME_ROOT);
    const sendLog = (msg) => mainWindow?.webContents.send('minecraft:log', String(msg));
    const res = await installModrinthMod(GAME_ROOT, slug, version, title, sendLog, type);
    return { ok: true, ...res };
  } catch (err) {
    return { ok: false, error: err?.message || 'Modni yuklab bo\'lmadi.' };
  }
});

ipcMain.handle('mods:listInstalled', async () => {
  try {
    return { ok: true, mods: listInstalledMods(GAME_ROOT) };
  } catch (err) {
    return { ok: false, mods: [], error: err?.message };
  }
});

ipcMain.handle('mods:remove', async (_event, filename) => {
  try {
    return removeInstalledMod(GAME_ROOT, filename);
  } catch (err) {
    return { ok: false, error: err?.message || 'Mod o\'chirilmadi.' };
  }
});

ipcMain.handle('minecraft:launch', async (_event, payload) => {
  try {
    const {
      username,
      version,
      versionType = 'release',
      loader = 'fabric',
      ramGb = 4,
      serverIp = 'dragonworld.uz',
      autoConnect = false,
      hudConfig = {},
      javaPath = null,
      resolution = { width: 1280, height: 720, fullscreen: false },
      jvmPreset = 'performance',
      minimizeOnLaunch = false,
    } = payload || {};

    if (!username || !version) {
      return { ok: false, error: 'Nickname va versiya tanlanishi shart.' };
    }

    ensureDir(GAME_ROOT);
    const configDir = path.join(GAME_ROOT, 'config');
    ensureDir(configDir);

    // Save DragonWorld client mod config (locked server + HUD modules)
    const dwConfig = {
      lockedServer: {
        name: 'DragonWorld',
        ip: serverIp,
        port: 25565,
        locked: true,
        allowDelete: false,
        allowEdit: false,
      },
      hud: hudConfig,
      player: username,
      version,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(configDir, 'dragonworld-client.json'), JSON.stringify(dwConfig, null, 2));

    const launcher = new Client();
    const uuid = offlineUUID(username);

    launcher.on('debug', (msg) => {
      mainWindow?.webContents.send('minecraft:log', String(msg));
    });
    launcher.on('data', (msg) => {
      // O'yin ishga tushgach launcher yashiriladi, o'yin yopilsa qaytadi
      if (minimizeOnLaunch && mainWindow?.isVisible()) mainWindow.hide();
      mainWindow?.webContents.send('minecraft:log', String(msg));
    });
    launcher.on('progress', (e) => {
      mainWindow?.webContents.send('minecraft:progress', e);
    });
    launcher.on('close', (code) => {
      mcProcess = null;
      if (minimizeOnLaunch) mainWindow?.show();
      mainWindow?.webContents.send('minecraft:close', { code });
    });

    // Automatically install Fabric Loader & sync Modrinth mods when Fabric loader is selected
    let customProfile = null;
    const useFabric = loader === 'fabric' && versionType === 'release';

    if (useFabric) {
      try {
        mainWindow?.webContents.send('minecraft:log', `[Fabric] ${version} uchun Fabric Loader tayyorlanmoqda...`);
        customProfile = await ensureFabricProfile(
          GAME_ROOT,
          version,
          (msg) => mainWindow?.webContents.send('minecraft:log', String(msg))
        );
        mainWindow?.webContents.send('minecraft:log', `[Fabric] Profil tayyor: ${customProfile}`);
        await syncModrinthMods(
          GAME_ROOT,
          version,
          hudConfig,
          (msg) => mainWindow?.webContents.send('minecraft:log', String(msg)),
          (p) => mainWindow?.webContents.send('minecraft:progress', p)
        );
      } catch (err) {
        mainWindow?.webContents.send('minecraft:log', `[Fabric] ${err.message} — Vanilla rejimda ochiladi.`);
        customProfile = null;
      }
    }

    const JVM_PRESETS = {
      standard: [],
      performance: [
        '-XX:+UseG1GC',
        '-XX:+ParallelRefProcEnabled',
        '-XX:MaxGCPauseMillis=200',
        '-XX:+UnlockExperimentalVMOptions',
        '-XX:+DisableExplicitGC',
      ],
      ultra: [
        '-XX:+UseG1GC',
        '-XX:+ParallelRefProcEnabled',
        '-XX:MaxGCPauseMillis=100',
        '-XX:+UnlockExperimentalVMOptions',
        '-XX:+DisableExplicitGC',
        '-XX:+AlwaysPreTouch',
        '-XX:G1NewSizePercent=30',
        '-XX:G1MaxNewSizePercent=40',
        '-XX:G1HeapRegionSize=8M',
        '-XX:G1ReservePercent=20',
      ],
    };

    const opts = {
      authorization: {
        access_token: uuid,
        client_token: uuid,
        uuid,
        name: username,
        user_properties: '{}',
        meta: {
          type: 'mojang',
          demo: false,
        },
      },
      root: GAME_ROOT,
      version: {
        number: version,
        type: versionType,
        ...(customProfile ? { custom: customProfile } : {}),
      },
      memory: {
        max: `${Math.max(1, Number(ramGb))}G`,
        min: `${Math.max(1, Math.min(2, Number(ramGb)))}G`,
      },
      window: {
        width: Number(resolution?.width || 1280),
        height: Number(resolution?.height || 720),
        fullscreen: Boolean(resolution?.fullscreen),
      },
      customArgs: JVM_PRESETS[jvmPreset] || JVM_PRESETS.performance,
      ...(javaPath ? { javaPath } : {}),
      ...(autoConnect
        ? {
            quickPlay: {
              type: 'multiplayer',
              identifier: serverIp,
            },
          }
        : {}),
    };

    mcProcess = await launcher.launch(opts);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Minecraft ishga tushmadi.' };
  }
});
