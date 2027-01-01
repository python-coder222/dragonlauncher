const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');

const MODRINTH_USER_AGENT = 'DragonWorldLauncher/1.0.0 (dragonworld.uz)';

const MOD_MAP = [
  { key: '__fabric_api__', slug: 'fabric-api', label: 'Fabric API', always: true },
  { key: 'sodium', slug: 'sodium', label: 'Sodium' },
  { key: 'lithium', slug: 'lithium', label: 'Lithium' },
  { key: 'ferritecore', slug: 'ferrite-core', label: 'FerriteCore' },
  { key: 'entityculling', slug: 'entityculling', label: 'Entity Culling' },
];

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers: { 'User-Agent': MODRINTH_USER_AGENT, Accept: 'application/json' } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return fetchJson(res.headers.location).then(resolve, reject);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error(`Timeout fetching ${url}`));
    });
  });
}

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const tmpPath = `${destPath}.part`;
    const file = fs.createWriteStream(tmpPath);
    const req = https.get(url, { headers: { 'User-Agent': MODRINTH_USER_AGENT } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close();
        try { fs.unlinkSync(tmpPath); } catch {}
        res.resume();
        return downloadFile(res.headers.location, destPath).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        file.close();
        try { fs.unlinkSync(tmpPath); } catch {}
        res.resume();
        return reject(new Error(`Download HTTP ${res.statusCode}`));
      }
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => {
          fs.renameSync(tmpPath, destPath);
          resolve(destPath);
        });
      });
    });
    req.on('error', (err) => {
      file.close();
      try { fs.unlinkSync(tmpPath); } catch {}
      reject(err);
    });
    req.setTimeout(60000, () => {
      req.destroy(new Error(`Download timeout for ${url}`));
    });
  });
}

/**
 * Installs Fabric Loader profile JSON into <gameRoot>/versions/<id>/<id>.json
 * so minecraft-launcher-core launches Minecraft WITH Fabric Loader.
 */
async function ensureFabricProfile(gameRoot, mcVersion, onStatus) {
  onStatus?.(`Fabric Loader tekshirilmoqda (${mcVersion})...`);
  const loaders = await fetchJson(`https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`);
  if (!Array.isArray(loaders) || loaders.length === 0) {
    throw new Error(`Fabric Loader ${mcVersion} uchun topilmadi.`);
  }
  const best = loaders.find((l) => l.loader?.stable) || loaders[0];
  const loaderVersion = best.loader.version;
  const profileId = `fabric-loader-${loaderVersion}-${mcVersion}`;
  const profileDir = path.join(gameRoot, 'versions', profileId);
  const profileJsonPath = path.join(profileDir, `${profileId}.json`);

  if (!fs.existsSync(profileJsonPath)) {
    onStatus?.(`Fabric Loader o'rnatilmoqda (${loaderVersion})...`);
    const profileJson = await fetchJson(
      `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVersion)}/profile/json`
    );
    ensureDir(profileDir);
    fs.writeFileSync(profileJsonPath, JSON.stringify(profileJson, null, 2));
  }

  return profileId;
}

/**
 * Automatically downloads/syncs enabled Fabric optimization & API mods from Modrinth
 * into <gameRoot>/mods/. Removes managed jars if user toggled them OFF.
 */
async function syncModrinthMods(gameRoot, mcVersion, hudConfig = {}, onStatus, onProgress) {
  const modsDir = path.join(gameRoot, 'mods');
  ensureDir(modsDir);

  const manifestPath = path.join(gameRoot, 'config', 'dragonworld-mods-manifest.json');
  ensureDir(path.dirname(manifestPath));
  let manifest = {};
  if (fs.existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch {
      manifest = {};
    }
  }

  // O'yin ichida o'chirilgan modlar: sinxronlashdan oldin hammasini tiklaymiz
  for (const f of fs.readdirSync(modsDir)) {
    if (f.endsWith('.jar.disabled')) {
      fs.renameSync(path.join(modsDir, f), path.join(modsDir, f.slice(0, -'.disabled'.length)));
    }
  }

  const installed = [];
  const skipped = [];
  const failed = [];

  for (let i = 0; i < MOD_MAP.length; i++) {
    const mod = MOD_MAP[i];
    const shouldEnable = mod.always || Boolean(hudConfig[mod.key]);
    const prevFile = manifest[mod.slug]?.filename;

    if (!shouldEnable) {
      if (prevFile) {
        const oldPath = path.join(modsDir, prevFile);
        if (fs.existsSync(oldPath)) {
          try { fs.unlinkSync(oldPath); } catch {}
        }
        delete manifest[mod.slug];
      }
      skipped.push(mod.label);
      continue;
    }

    onProgress?.({ type: `Mod: ${mod.label}`, task: i + 1, total: MOD_MAP.length });
    onStatus?.(`Modrinth: ${mod.label} tekshirilmoqda...`);

    try {
      const loadersParam = encodeURIComponent(JSON.stringify(['fabric']));
      const gvParam = encodeURIComponent(JSON.stringify([mcVersion]));
      const versions = await fetchJson(
        `https://api.modrinth.com/v2/project/${mod.slug}/version?loaders=${loadersParam}&game_versions=${gvParam}`
      );

      if (!Array.isArray(versions) || versions.length === 0) {
        failed.push(`${mod.label} (${mcVersion} uchun topilmadi)`);
        continue;
      }

      const ver = versions[0];
      const file = ver.files?.find((f) => f.primary) || ver.files?.[0];
      if (!file?.url || !file?.filename) {
        failed.push(`${mod.label} (fayl topilmadi)`);
        continue;
      }

      const destPath = path.join(modsDir, file.filename);
      if (fs.existsSync(destPath)) {
        installed.push(mod.label);
        manifest[mod.slug] = { filename: file.filename, version: ver.version_number, mcVersion };
        continue;
      }

      // Remove older version of this managed mod if present
      if (prevFile && prevFile !== file.filename) {
        const oldPath = path.join(modsDir, prevFile);
        if (fs.existsSync(oldPath)) {
          try { fs.unlinkSync(oldPath); } catch {}
        }
      }

      onStatus?.(`Yuklanmoqda: ${mod.label} (${file.filename})...`);
      await downloadFile(file.url, destPath);
      manifest[mod.slug] = { filename: file.filename, version: ver.version_number, mcVersion };
      installed.push(mod.label);
    } catch (err) {
      failed.push(`${mod.label}: ${err.message}`);
    }
  }

  // Tanlangan versiyaga mos mod jar'ini ko'chirish
  const JAR_GROUP = {
    '1.20.4': '1.20.4', '1.20.5': '1.20.6', '1.20.6': '1.20.6',
    '1.21': '1.21.1', '1.21.1': '1.21.1',
    '1.21.2': '1.21.4', '1.21.3': '1.21.4', '1.21.4': '1.21.4'
  };
  const bundledJar = path.join(__dirname, `../build/dragonworld-client-${JAR_GROUP[mcVersion]}.jar`);
  const destClientJar = path.join(modsDir, 'dragonworld-client.jar');
  if (!JAR_GROUP[mcVersion]) {
    fs.rmSync(destClientJar, { force: true }); // bu versiya uchun mod yo'q
  } else if (fs.existsSync(bundledJar)) {
    fs.copyFileSync(bundledJar, destClientJar);
    installed.push('DragonWorld Client (Right Shift Menu)');
  }

  const disabledList = path.join(gameRoot, 'config', 'dragonworld-disabled.txt');
  if (fs.existsSync(disabledList)) {
    for (const line of fs.readFileSync(disabledList, 'utf8').split(/\r?\n/)) {
      const jar = path.join(modsDir, path.basename(line.trim()));
      if (line.trim().endsWith('.jar') && fs.existsSync(jar)) fs.renameSync(jar, `${jar}.disabled`);
    }
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  return { installed, skipped, failed };
}

/**
 * Search Modrinth projects live filtered to Fabric + selected Minecraft version.
 */
async function searchModrinth(query, mcVersion, type = 'mod') {
  const pack = type === 'resourcepack';
  const facets = pack ? [['project_type:resourcepack']] : [['project_type:mod'], ['categories:fabric']];
  if (mcVersion) facets.push([`versions:${mcVersion}`]);
  const params = new URLSearchParams({
    query: query || '',
    limit: '18',
    facets: JSON.stringify(facets),
  });
  const data = await fetchJson(`https://api.modrinth.com/v2/search?${params.toString()}`);
  return (data.hits || []).map((h) => ({
    projectId: h.project_id,
    slug: h.slug,
    title: h.title,
    description: h.description,
    author: h.author,
    iconUrl: h.icon_url,
    downloads: h.downloads,
    categories: h.categories || [],
  }));
}

/**
 * Install a single Modrinth mod by slug/projectId into <gameRoot>/mods/.
 */
async function installModrinthMod(gameRoot, slugOrId, mcVersion, title = slugOrId, onStatus, type = 'mod') {
  const pack = type === 'resourcepack';
  const modsDir = path.join(gameRoot, pack ? 'resourcepacks' : 'mods');
  ensureDir(modsDir);

  const loadersParam = encodeURIComponent(JSON.stringify([pack ? 'minecraft' : 'fabric']));
  const gvParam = encodeURIComponent(JSON.stringify([mcVersion]));
  const versions = await fetchJson(
    `https://api.modrinth.com/v2/project/${encodeURIComponent(slugOrId)}/version?loaders=${loadersParam}&game_versions=${gvParam}`
  );
  if (!Array.isArray(versions) || versions.length === 0) {
    throw new Error(`${title} uchun ${mcVersion} versiyasi topilmadi.`);
  }
  const ver = versions[0];
  const file = ver.files?.find((f) => f.primary) || ver.files?.[0];
  if (!file?.url || !file?.filename) {
    throw new Error(`${title} yuklab olish fayli topilmadi.`);
  }

  const destPath = path.join(modsDir, file.filename);
  onStatus?.(`Yuklanmoqda: ${title}...`);
  if (!fs.existsSync(destPath)) {
    await downloadFile(file.url, destPath);
  }

  const manifestPath = path.join(gameRoot, 'config', 'dragonworld-mods-manifest.json');
  ensureDir(path.dirname(manifestPath));
  let manifest = {};
  if (fs.existsSync(manifestPath)) {
    try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch { manifest = {}; }
  }
  manifest[slugOrId] = {
    filename: file.filename,
    version: ver.version_number,
    mcVersion,
    title,
    custom: true,
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  return { filename: file.filename, version: ver.version_number };
}

/**
 * List all .jar files currently installed in <gameRoot>/mods/.
 */
function listInstalledMods(gameRoot) {
  const modsDir = path.join(gameRoot, 'mods');
  const manifestPath = path.join(gameRoot, 'config', 'dragonworld-mods-manifest.json');
  let manifest = {};
  if (fs.existsSync(manifestPath)) {
    try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch { manifest = {}; }
  }

  const byFile = {};
  for (const [slug, meta] of Object.entries(manifest)) {
    if (meta?.filename) byFile[meta.filename] = { slug, ...meta };
  }

  return [['mods', '.jar'], ['resourcepacks', '.zip']]
    .flatMap(([folder, ext]) => {
      const dir = path.join(gameRoot, folder);
      return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(ext)) : [];
    })
    .map((filename) => {
      const folder = filename.endsWith('.zip') ? 'resourcepacks' : 'mods';
      const stat = fs.statSync(path.join(gameRoot, folder, filename));
      const meta = byFile[filename] || {};
      return {
        filename,
        slug: meta.slug || null,
        title: meta.title || filename.replace(/\.(jar|zip)$/i, ''),
        version: meta.version || null,
        sizeKb: Math.max(1, Math.round(stat.size / 1024)),
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

/**
 * Remove an installed mod .jar from <gameRoot>/mods/.
 */
function removeInstalledMod(gameRoot, filename) {
  const safeName = path.basename(String(filename || ''));
  if (!/\.(jar|zip)$/.test(safeName)) {
    throw new Error('Noto\'g\'ri fayl nomi.');
  }
  const fullPath = path.join(gameRoot, safeName.endsWith('.zip') ? 'resourcepacks' : 'mods', safeName);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }

  const manifestPath = path.join(gameRoot, 'config', 'dragonworld-mods-manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      for (const [slug, meta] of Object.entries(manifest)) {
        if (meta?.filename === safeName) delete manifest[slug];
      }
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    } catch {
      // ignore
    }
  }
  return { ok: true };
}

module.exports = {
  ensureFabricProfile,
  syncModrinthMods,
  searchModrinth,
  installModrinthMod,
  listInstalledMods,
  removeInstalledMod,
};
