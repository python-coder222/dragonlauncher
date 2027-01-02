import { AccountSecurity, ForgotPassword, TwoFactorGate } from './components/Security';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabaseClient';
import {
  Play,
  Home,
  Newspaper,
  Users,
  Sliders,
  Settings,
  Shield,
  UserCircle,
  Minus,
  Square,
  X,
  Lock,
  Copy,
  Check,
  Search,
  LogOut,
  Plus,
  Trash2,
  Pin,
  FolderOpen,
  UserPlus,
  UserCheck,
  UserX,
  Crown,
  Sparkles,
  Wifi,
  WifiOff,
  ChevronDown,
  Terminal,
  Upload,
  RotateCcw,
} from 'lucide-react';
import {
  api,
  SERVER_COMPATIBLE_VERSIONS,
  DEFAULT_HUD_CONFIG,
} from './lib/api.js';
import SkinPreview, { SkinFace } from './components/SkinPreview.jsx';
import AmbientParticles from './components/AmbientParticles.jsx';

const STORAGE_SESSION = 'dw_session';
const STORAGE_HUD = 'dw_hud_config';
const STORAGE_RAM = 'dw_ram_gb';
const STORAGE_VERSION = 'dw_selected_version';
const STORAGE_LOADER = 'dw_selected_loader';
const STORAGE_SKIN = 'dw_skin_data';
const STORAGE_SETTINGS = 'dw_settings';

const dw = typeof window !== 'undefined' ? window.dragonworld : null;

function StatusDot({ status }) {
  if (status === 'in_game') {
    return <span className="inline-block h-2.5 w-2.5 rounded-full bg-violet-400 shadow-[0_0_8px_#a78bfa]" />;
  }
  if (status === 'online') {
    return <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />;
  }
  return <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-500" />;
}

function RoleBadge({ role }) {
  if (role === 'OWNER') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-200 ring-1 ring-violet-400/40">
        <Crown className="h-3 w-3 text-fuchsia-300" /> Owner
      </span>
    );
  }
  if (role === 'ADMIN') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200 ring-1 ring-indigo-400/40">
        <Shield className="h-3 w-3 text-indigo-300" /> Admin
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
      Player
    </span>
  );
}

export default function App() {
  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_SESSION) || 'null');
    } catch {
      return null;
    }
  });
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [regNickname, setRegNickname] = useState('');
  const [password, setPassword] = useState('');
  const [toast, setToast] = useState(null);

  const [nicknameInput, setNicknameInput] = useState('');
  const [nicknameBusy, setNicknameBusy] = useState(false);

  const [tab, setTab] = useState('home');
  const [serverStatus, setServerStatus] = useState({
    online: false,
    ip: 'dragonworld.uz',
    playersOnline: 0,
    playersMax: 0,
    version: '1.20.4 – 1.21.4',
    latency: null,
  });

  // ALL Minecraft versions from Mojang manifest
  const [allVersions, setAllVersions] = useState([]);
  const [versionFilter, setVersionFilter] = useState('release');
  const [versionSearch, setVersionSearch] = useState('');
  const [selectedVersion, setSelectedVersion] = useState(() => localStorage.getItem(STORAGE_VERSION) || '1.21.4');
  const [selectedLoader, setSelectedLoader] = useState(() => localStorage.getItem(STORAGE_LOADER) || 'fabric');
  const [versionPickerOpen, setVersionPickerOpen] = useState(false);

  const [news, setNews] = useState([]);
  const [selectedArticle, setSelectedArticle] = useState(null);

  const [friendsData, setFriendsData] = useState({ friends: [], incoming: [], outgoing: [] });
  const [friendQuery, setFriendQuery] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  // Skin state
  const [skinUrl, setSkinUrl] = useState(() => localStorage.getItem(STORAGE_SKIN) || null);
  const [skinModel, setSkinModel] = useState('classic');
  const fileInputRef = useRef(null);

  const [hudConfig, setHudConfig] = useState(() => {
    try {
      return { ...DEFAULT_HUD_CONFIG, ...JSON.parse(localStorage.getItem(STORAGE_HUD) || '{}') };
    } catch {
      return DEFAULT_HUD_CONFIG;
    }
  });
  const [ramGb, setRamGb] = useState(() => Number(localStorage.getItem(STORAGE_RAM) || 4));
  const [maxRamGb, setMaxRamGb] = useState(16);
  const [autoConnect, setAutoConnect] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(() => {
    try { return Boolean(JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || '{}').reduceMotion); } catch { return false; }
  });
  const [resolution, setResolution] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || '{}').resolution || '1280x720'; } catch { return '1280x720'; }
  });
  const [fullscreen, setFullscreen] = useState(() => {
    try { return Boolean(JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || '{}').fullscreen); } catch { return false; }
  });
  const [jvmPreset, setJvmPreset] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || '{}').jvmPreset || 'performance'; } catch { return 'performance'; }
  });
  const [minimizeOnLaunch, setMinimizeOnLaunch] = useState(() => {
    try { return Boolean(JSON.parse(localStorage.getItem(STORAGE_SETTINGS) || '{}').minimizeOnLaunch); } catch { return false; }
  });
  const [gameRoot, setGameRoot] = useState('~/.dragonworld-launcher');

  useEffect(() => {
    localStorage.setItem(
      STORAGE_SETTINGS,
      JSON.stringify({ reduceMotion, resolution, fullscreen, jvmPreset, minimizeOnLaunch })
    );
  }, [reduceMotion, resolution, fullscreen, jvmPreset, minimizeOnLaunch]);

  const [launching, setLaunching] = useState(false);
  const [modsSubTab, setModsSubTab] = useState('hud'); // hud | modrinth | installed
  const [modSyncing, setModSyncing] = useState(false);
  const [modSyncResult, setModSyncResult] = useState(null);
  const [modrinthQuery, setModrinthQuery] = useState('');
  const [modrinthType, setModrinthType] = useState('mod');
  const [modrinthResults, setModrinthResults] = useState([]);
  const [modrinthLoading, setModrinthLoading] = useState(false);
  const [installingSlug, setInstallingSlug] = useState(null);
  const [installedMods, setInstalledMods] = useState([]);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [logs, setLogs] = useState([]);
  const [showLogs, setShowLogs] = useState(false);

  // Admin panel state
  const [adminSubTab, setAdminSubTab] = useState('news');
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminUserSearch, setAdminUserSearch] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newsForm, setNewsForm] = useState({
    title: '',
    tag: 'Yangilik',
    summary: '',
    content: '',
    pinned: false,
  });

  const wsRef = useRef(null);

  // Auto-update holati
  const [update, setUpdate] = useState({ status: 'idle' });
  const [updateHidden, setUpdateHidden] = useState(false);
  const [appVersion, setAppVersion] = useState('');
  useEffect(() => {
    dw?.getVersion?.().then(setAppVersion);
  }, []);

  useEffect(() => {
    if (!dw?.onUpdateState) return;
    const unsub = dw.onUpdateState(setUpdate);
    dw.getUpdateState().then(setUpdate);
    return unsub;
  }, []);

  const installUpdate = async () => {
    const res = await dw.installUpdate();
    if (!res.ok) showToast(res.error, 'error');
  };

  const showToast = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3800);
  };

  useEffect(() => {
    if (window.location.hash && window.location.hash.includes('access_token=')) {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const access_token = params.get('access_token');
      const refresh_token = params.get('refresh_token');
      if (access_token) {
        const next = { access_token, refresh_token };
        localStorage.setItem(STORAGE_SESSION, JSON.stringify(next));
        setSession(next);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, []);

  // Supabase tokenni yangilaganda saqlangan sessiyani ham yangilaymiz
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event !== 'TOKEN_REFRESHED' || !s) return;
      const next = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at };
      localStorage.setItem(STORAGE_SESSION, JSON.stringify(next));
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    api.versions()
      .then((manifest) => setAllVersions(manifest?.versions || []))
      .catch(() => showToast('Minecraft versiyalar ro\'yxatini yuklab bo\'lmadi.', 'error'));

    const ping = () => api.serverStatus().then(setServerStatus).catch(() => {});
    ping();
    const interval = setInterval(ping, 25000);

    api.news()
      .then((d) => setNews(d.news || []))
      .catch(() => {});

    if (dw?.getSystemInfo) {
      dw.getSystemInfo().then((info) => {
        setMaxRamGb(Math.max(4, info.totalRamGb));
        setGameRoot(info.gameRoot);
      });
    }

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!dw) return;
    const unsubProg = dw.onProgress((p) => {
      if (p?.total) {
        const pct = Math.min(100, Math.round((p.task / p.total) * 100));
        setProgressPct(pct);
        setProgressText(`${p.type || 'Yuklanmoqda'}: ${pct}%`);
      }
    });
    const unsubLog = dw.onLog((line) => {
      setLogs((prev) => [...prev.slice(-120), line]);
    });
    const unsubClose = dw.onClose(() => {
      setLaunching(false);
      setProgressText('');
      setProgressPct(0);
      if (session?.access_token) {
        api.updatePresence(session.access_token, { status: 'online' }).catch(() => {});
      }
    });
    return () => {
      unsubProg?.();
      unsubLog?.();
      unsubClose?.();
    };
  }, [session?.access_token]);

  useEffect(() => {
    if (!session?.access_token) {
      setProfile(null);
      wsRef.current?.close();
      return;
    }

    api.me(session.access_token)
      .then((d) => {
        setProfile(d.profile);
        refreshFriends(session.access_token);
        if (dw?.loadSkin && d.profile?.nickname) {
          dw.loadSkin(d.profile.nickname).then((res) => {
            if (res?.ok && res.dataUrl) {
              setSkinUrl(res.dataUrl);
              setSkinModel(res.model || 'classic');
              localStorage.setItem(STORAGE_SKIN, res.dataUrl);
            }
          });
        }
        if (['OWNER', 'ADMIN'].includes(d.profile?.role)) {
          api.adminUsers(session.access_token).then((u) => setAdminUsers(u.users || [])).catch(() => {});
        }
      })
      .catch((e) => {
        if (e?.offline) return; // internet yo'q bo'lsa akkauntdan chiqarmaymiz
        localStorage.removeItem(STORAGE_SESSION);
        setSession(null);
      });

    try {
      const unsubscribe = api.subscribePresence((msg) => {
        setFriendsData((prev) => ({
          ...prev,
          friends: prev.friends.map((f) =>
            f.user.id === msg.userId
              ? {
                  ...f,
                  user: {
                    ...f.user,
                    status: msg.status,
                    current_server: msg.current_server,
                    current_version: msg.current_version,
                  },
                }
              : f
          ),
        }));
      });
      return () => unsubscribe?.();
    } catch {
      return undefined;
    }
  }, [session?.access_token]);

  const refreshFriends = (token = session?.access_token) => {
    if (!token) return;
    api.friends(token).then(setFriendsData).catch(() => {});
  };

  const refreshNews = () => {
    api.news().then((d) => setNews(d.news || [])).catch(() => {});
  };

  const filteredVersions = useMemo(() => {
    return allVersions.filter((v) => {
      const matchType = versionFilter === 'all' || v.type === versionFilter;
      const matchSearch = !versionSearch.trim() || v.id.toLowerCase().includes(versionSearch.trim().toLowerCase());
      return matchType && matchSearch;
    });
  }, [allVersions, versionFilter, versionSearch]);

  const filteredAdminUsers = useMemo(() => {
    const q = adminUserSearch.trim().toLowerCase();
    if (!q) return adminUsers;
    return adminUsers.filter(
      (u) =>
        (u.nickname || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.launcher_id || '').toLowerCase().includes(q)
    );
  }, [adminUsers, adminUserSearch]);

  const selectedVersionObj = useMemo(
    () => allVersions.find((v) => v.id === selectedVersion) || { id: selectedVersion, type: 'release' },
    [allVersions, selectedVersion]
  );

  const isServerCompat = SERVER_COMPATIBLE_VERSIONS.includes(selectedVersion);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const res =
        authMode === 'login'
          ? await api.login(email.trim(), password)
          : await api.register(email.trim(), password, regNickname.trim());
      if (res.session) {
        localStorage.setItem(STORAGE_SESSION, JSON.stringify(res.session));
        setSession(res.session);
        setProfile(res.profile);
        showToast(`Xush kelibsiz, ${res.profile?.nickname || res.profile?.email}!`, 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    try {
      const redirectTo = 'http://127.0.0.1:53682/callback';
      const { url } = await api.googleUrl(redirectTo);
      if (dw?.openExternal) {
        showToast('Brauzerda Google akkountingiz bilan kiring.', 'info');
        const code = await dw.googleAuth(url);
        const res = await api.googleFinish(code);
        localStorage.setItem(STORAGE_SESSION, JSON.stringify(res.session));
        setSession(res.session);
        setProfile(res.profile);
      } else {
        window.location.href = url;
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleClaimNickname = async (e) => {
    e.preventDefault();
    setNicknameBusy(true);
    try {
      const { profile: updated } = await api.claimNickname(session.access_token, nicknameInput.trim());
      setProfile(updated);
      showToast(`Nickname "${updated.nickname}" muvaffaqiyatli band qilindi!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setNicknameBusy(false);
    }
  };

  const handleSkinUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.includes('png')) {
      showToast('Faqat PNG formatidagi Minecraft skin yuklang!', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = async () => {
        if (!((img.width === 64 && img.height === 64) || (img.width === 64 && img.height === 32))) {
          showToast('Skin o\'lchami 64x64 yoki 64x32 bo\'lishi kerak!', 'error');
          return;
        }
        setSkinUrl(dataUrl);
        localStorage.setItem(STORAGE_SKIN, dataUrl);
        if (dw?.saveSkin && profile?.nickname) {
          await dw.saveSkin({ username: profile.nickname, dataUrl, model: skinModel });
        }
        showToast('Skin muvaffaqiyatli saqlandi!', 'success');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleResetSkin = () => {
    setSkinUrl(null);
    localStorage.removeItem(STORAGE_SKIN);
    showToast('Skin olib tashlandi.', 'info');
  };

  const handleModelChange = async (nextModel) => {
    setSkinModel(nextModel);
    if (skinUrl && dw?.saveSkin && profile?.nickname) {
      await dw.saveSkin({ username: profile.nickname, dataUrl: skinUrl, model: nextModel });
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch (err) {
      console.error(err);
    }
    localStorage.removeItem(STORAGE_SESSION);
    setSession(null);
    setProfile(null);
    setTab('home');
  };

  const handleSelectVersion = (verId) => {
    setSelectedVersion(verId);
    localStorage.setItem(STORAGE_VERSION, verId);
    setVersionPickerOpen(false);
  };

  const handleLaunch = async () => {
    if (!profile?.nickname) {
      showToast('Avval nickname tanlang!', 'error');
      return;
    }

    setLaunching(true);
    setProgressText('O\'yin tayyorlanmoqda...');
    setProgressPct(5);

    if (session?.access_token) {
      api.updatePresence(session.access_token, {
        status: 'in_game',
        current_server: autoConnect ? 'dragonworld.uz' : 'Singleplayer / Menu',
        current_version: selectedVersion,
      }).catch(() => {});
    }

    if (!dw?.launchMinecraft) {
      showToast(`Web rejim: Minecraft ${selectedVersion} (${profile.nickname}) faqat Desktop Launcherda ochiladi.`, 'info');
      setTimeout(() => {
        setLaunching(false);
        setProgressPct(0);
        setProgressText('');
      }, 1500);
      return;
    }

    const [resW, resH] = resolution.split('x').map(Number);
    const res = await dw.launchMinecraft({
      username: profile.nickname,
      version: selectedVersion,
      versionType: selectedVersionObj.type || 'release',
      loader: selectedLoader,
      ramGb,
      serverIp: 'dragonworld.uz',
      autoConnect,
      hudConfig,
      resolution: { width: resW || 1280, height: resH || 720, fullscreen },
      jvmPreset,
      minimizeOnLaunch,
    });

    if (!res?.ok) {
      setLaunching(false);
      setProgressText('');
      setProgressPct(0);
      showToast(res?.error || 'Minecraft ishga tushmadi.', 'error');
      api.updatePresence(session.access_token, { status: 'online' }).catch(() => {});
    } else {
      showToast(`DragonWorld (${selectedVersion}) ishga tushirildi!`, 'success');
    }
  };

  const toggleHud = (key) => {
    setHudConfig((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem(STORAGE_HUD, JSON.stringify(next));
      return next;
    });
  };

  const refreshInstalledMods = async () => {
    if (!dw?.listInstalledMods) return;
    const res = await dw.listInstalledMods();
    if (res?.ok) setInstalledMods(res.mods || []);
  };

  useEffect(() => {
    if (tab === 'mods') {
      refreshInstalledMods();
    }
  }, [tab]);

  const handleSearchModrinth = async (e, type = modrinthType) => {
    e?.preventDefault?.();
    if (!dw?.searchModrinth) {
      showToast('Modrinth qidiruv faqat Desktop Launcher ichida ishlaydi.', 'info');
      return;
    }
    setModrinthLoading(true);
    try {
      const res = await dw.searchModrinth({ query: modrinthQuery.trim(), version: selectedVersion, type });
      if (res?.ok) {
        setModrinthResults(res.hits || []);
      } else {
        showToast(res?.error || 'Modrinth qidiruvda xatolik.', 'error');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setModrinthLoading(false);
    }
  };

  const handleInstallModrinth = async (mod) => {
    if (!dw?.installModrinthMod) return;
    setInstallingSlug(mod.slug);
    try {
      const res = await dw.installModrinthMod({
        slug: mod.slug,
        title: mod.title,
        version: selectedVersion,
        type: modrinthType,
      });
      if (res?.ok) {
        showToast(`${mod.title} (${res.version}) yuklab olindi!`, 'success');
        await refreshInstalledMods();
      } else {
        showToast(res?.error || 'Yuklab bo\'lmadi.', 'error');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setInstallingSlug(null);
    }
  };

  const handleRemoveInstalledMod = async (filename) => {
    if (!dw?.removeInstalledMod) return;
    const res = await dw.removeInstalledMod(filename);
    if (res?.ok) {
      showToast(`${filename} o'chirildi.`, 'info');
      await refreshInstalledMods();
    } else {
      showToast(res?.error || 'O\'chirishda xatolik.', 'error');
    }
  };

  const handleSyncMods = async () => {
    if (!dw?.syncMods) {
      showToast('Mod yuklash faqat Desktop Launcher ichida ishlaydi.', 'info');
      return;
    }
    setModSyncing(true);
    setModSyncResult(null);
    try {
      const res = await dw.syncMods({ version: selectedVersion, hudConfig });
      if (res?.ok) {
        setModSyncResult(res);
        showToast(`Tayyor! ${res.installed?.length || 0} ta mod sinxronlandi.`, 'success');
        await refreshInstalledMods();
      } else {
        showToast(res?.error || 'Modlarni yuklab bo\'lmadi.', 'error');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setModSyncing(false);
    }
  };

  const handleCopyId = () => {
    if (!profile?.launcher_id) return;
    navigator.clipboard?.writeText(profile.launcher_id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const handleSendFriendRequest = async (e) => {
    e.preventDefault();
    if (!friendQuery.trim()) return;
    try {
      const res = await api.sendFriendRequest(session.access_token, friendQuery.trim());
      setFriendQuery('');
      showToast(`${res.target?.nickname || res.target?.launcher_id} ga so'rov yuborildi!`, 'success');
      refreshFriends();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleFriendRespond = async (id, action) => {
    try {
      await api.respondFriend(session.access_token, id, action);
      refreshFriends();
      showToast(action === 'accept' ? 'Do\'st qo\'shildi!' : 'So\'rov rad etildi.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleFriendRemove = async (id) => {
    try {
      await api.removeFriend(session.access_token, id);
      refreshFriends();
      showToast('Ro\'yxatdan o\'chirildi.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateNews = async (e) => {
    e.preventDefault();
    try {
      await api.createNews(session.access_token, newsForm);
      setNewsForm({ title: '', tag: 'Yangilik', summary: '', content: '', pinned: false });
      refreshNews();
      showToast('Yangilik muvaffaqiyatli qo\'shildi!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteNews = async (id) => {
    try {
      await api.deleteNews(session.access_token, id);
      refreshNews();
      showToast('Yangilik o\'chirildi.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePromote = async (targetEmail) => {
    try {
      await api.promoteAdmin(session.access_token, targetEmail);
      const u = await api.adminUsers(session.access_token);
      setAdminUsers(u.users || []);
      setNewAdminEmail('');
      showToast(`${targetEmail} endi ADMIN!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDemote = async (targetEmail) => {
    try {
      await api.demoteAdmin(session.access_token, targetEmail);
      const u = await api.adminUsers(session.access_token);
      setAdminUsers(u.users || []);
      showToast(`${targetEmail} roli USER ga tushirildi.`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const isStaff = ['OWNER', 'ADMIN'].includes(profile?.role);
  const isOwner = profile?.role === 'OWNER';

  const onlineUsersCount = adminUsers.filter((u) => u.status === 'online' || u.status === 'in_game').length;
  const adminCount = adminUsers.filter((u) => u.role === 'ADMIN' || u.role === 'OWNER').length;

  return (
    <div className={`aurora-bg relative flex h-screen w-screen flex-col overflow-hidden text-slate-100 select-none ${reduceMotion ? 'reduce-motion' : ''}`}>
      {/* Live Animated Dragon / Portal Backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src={!session || !profile ? './login-bg.jpg' : './hero-dragon.jpg'}
          alt=""
          className={`${reduceMotion ? '' : 'animate-kenburns'} h-full w-full object-cover object-center opacity-60 transition-opacity duration-700`}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(125deg, rgba(6,5,12,0.82) 0%, rgba(13,9,29,0.52) 48%, rgba(19,10,38,0.62) 100%)',
          }}
        />
      </div>
      {!reduceMotion && <AmbientParticles count={42} />}

      {/* Custom Frameless Glass Titlebar */}
      <header className="drag-region relative z-20 flex h-11 shrink-0 items-center justify-between border-b border-violet-300/12 bg-void-950/65 px-4 backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <img
            src="./logo.png"
            alt="DragonWorld"
            className="h-6 w-6 rounded-md object-cover shadow-lg shadow-violet-500/30 ring-1 ring-violet-400/30"
          />
          <span className="text-xs font-extrabold tracking-wider uppercase text-white">
            Dragon<span className="text-violet-400">Launcher</span>
          </span>
          <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-300 ring-1 ring-violet-400/20">
            {appVersion && `v${appVersion}`}
          </span>
        </div>

        <div className="no-drag flex items-center gap-1">
          <button
            onClick={() => setReduceMotion((v) => !v)}
            className={`mr-1 rounded-md px-2 py-1 text-[10px] font-bold transition ${
              reduceMotion
                ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30'
                : 'bg-white/5 text-slate-300 hover:bg-violet-500/20 hover:text-white'
            }`}
            title="Potato PC rejimi: animatsiyalarni yoqish / o'chirish"
          >
            {reduceMotion ? 'Anim: O\'chiq' : 'Anim: Yoqilgan'}
          </button>
          <button
            onClick={() => dw?.minimize?.()}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-violet-500/20 hover:text-white"
            title="Yig'ish"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => dw?.maximize?.()}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-violet-500/20 hover:text-white"
            title="Kattalashtirish"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            onClick={() => dw?.close?.()}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-fuchsia-500/70 hover:text-white"
            title="Yopish"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed right-5 top-14 z-50 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur-xl transition ${
            toast.type === 'error'
              ? 'border-fuchsia-500/40 bg-fuchsia-950/85 text-fuchsia-200'
              : toast.type === 'success'
              ? 'border-emerald-400/40 bg-emerald-950/85 text-emerald-200'
              : 'border-violet-400/35 bg-void-850/90 text-violet-100'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* AUTH SCREEN (CINEMATIC PORTAL + GLASS CARD) */}
      {!session || !profile ? (
        <main className="relative z-10 flex flex-1 items-center justify-center overflow-y-auto p-6">
          <div className="glass-panel w-full max-w-md rounded-3xl p-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <img
                src="./logo.png"
                alt="DragonWorld Logo"
                className="animate-float violet-glow mb-4 h-20 w-20 rounded-2xl object-cover ring-1 ring-violet-400/50"
              />
              <h1 className="text-2xl font-black tracking-tight text-white">
                Dragon<span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">World</span>
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Rasmiy Minecraft Java Launcher • <span className="font-semibold text-violet-300">dragonworld.uz</span>
              </p>
            </div>

            <button
              onClick={handleGoogleLogin}
              disabled={authLoading}
              className="mb-4 flex w-full items-center justify-center gap-2.5 rounded-xl bg-white/95 px-4 py-3 text-sm font-bold text-slate-900 shadow transition hover:bg-white disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-violet-600" />
              Google akkount bilan kirish
            </button>

            <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-400">
              <div className="h-px flex-1 bg-violet-300/15" />
              <span>yoki email orqali</span>
              <div className="h-px flex-1 bg-violet-300/15" />
            </div>

            <div className="mb-4 grid grid-cols-2 rounded-xl bg-void-950/60 p-1 ring-1 ring-violet-300/10">
              <button
                onClick={() => setAuthMode('login')}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  authMode === 'login'
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Kirish
              </button>
              <button
                onClick={() => setAuthMode('register')}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  authMode === 'register'
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Ro&apos;yxatdan o&apos;tish
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email manzilingiz"
                className="w-full rounded-xl border border-violet-300/15 bg-void-950/65 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400"
              />
              {authMode === 'register' && (
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={16}
                  pattern="[a-zA-Z0-9_]{3,16}"
                  value={regNickname}
                  onChange={(e) => setRegNickname(e.target.value)}
                  placeholder="Minecraft nickname (masalan: DragonHero_)"
                  className="w-full rounded-xl border border-violet-300/15 bg-void-950/65 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-400"
                />
              )}
              <input
                type="password"
                required
                minLength={authMode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={authMode === 'register' ? 'Parol (kamida 6 ta belgi)' : 'Parol'}
                className="w-full rounded-xl border border-violet-300/15 bg-void-950/65 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="violet-glow w-full rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
              >
                {authLoading ? 'Kutilmoqda...' : authMode === 'login' ? 'Kirish' : 'Akkount yaratish'}
              </button>
            </form>
            {authMode === 'login' && <ForgotPassword email={email} />}

            <p className="mt-5 text-center text-[11px] text-slate-500">
              DragonWorld &copy; 2026 &bull; <span className="text-violet-300/80">dragonworld.uz</span>
            </p>
          </div>
        </main>
      ) : (
        <div className="relative z-10 flex flex-1 overflow-hidden">
          {/* Unique Nickname Lock Modal */}
          {!profile.nickname_locked && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
              <div className="glass-card-strong w-full max-w-md rounded-3xl p-7 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/20 text-violet-300">
                  <Lock className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-black text-white">Nickname tanlang</h2>
                <p className="mt-1.5 text-xs text-slate-400">
                  Bu nickname faqat sizga tegishli bo&apos;ladi. Bir marta tanlangandan keyin boshqa hech kim ola olmaydi!
                </p>
                <form onSubmit={handleClaimNickname} className="mt-5 space-y-3">
                  <input
                    value={nicknameInput}
                    onChange={(e) => setNicknameInput(e.target.value)}
                    placeholder="Masalan: DragonHero_UZ"
                    maxLength={16}
                    required
                    className="w-full rounded-xl border border-violet-300/20 bg-void-950/80 px-4 py-3 text-center text-sm font-bold tracking-wide text-white outline-none focus:border-violet-400"
                  />
                  <button
                    type="submit"
                    disabled={nicknameBusy}
                    className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-3 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-60"
                  >
                    {nicknameBusy ? 'Tekshirilmoqda...' : 'Nickname ni band qilish'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Glass Sidebar */}
          <aside className="flex w-60 shrink-0 flex-col justify-between border-r border-violet-300/10 bg-void-950/45 p-3 backdrop-blur-xl">
            <div className="space-y-1">
              {[
                { id: 'home', label: 'Bosh sahifa', icon: Home },
                { id: 'profile', label: 'Profil & Skin', icon: UserCircle },
                { id: 'news', label: 'Yangiliklar', icon: Newspaper },
                { id: 'friends', label: 'Do\'stlar', icon: Users, badge: friendsData.incoming.length },
                { id: 'mods', label: 'HUD & Modlar', icon: Sliders },
                { id: 'settings', label: 'Sozlamalar', icon: Settings },
                ...(isStaff ? [{ id: 'admin', label: 'Admin Panel', icon: Shield }] : []),
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                      active
                        ? 'bg-gradient-to-r from-violet-600/35 to-fuchsia-500/15 text-white ring-1 ring-violet-400/35 shadow-lg shadow-violet-950/40'
                        : 'text-slate-400 hover:bg-violet-500/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className={`h-4 w-4 ${active ? 'text-violet-300' : ''}`} />
                      {item.label}
                    </span>
                    {item.badge > 0 && (
                      <span className="rounded-full bg-fuchsia-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Player Profile Card */}
            <div className="glass-panel rounded-2xl p-3">
              <button
                onClick={() => setTab('profile')}
                className="flex w-full items-center gap-2.5 text-left transition hover:opacity-90"
              >
                {skinUrl ? (
                  <SkinFace skinUrl={skinUrl} size={40} className="shrink-0 rounded-xl ring-1 ring-violet-400/30" />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-sm font-black text-white">
                    {(profile.nickname || profile.email || 'D')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-white">
                    {profile.nickname || 'Tanlanmagan'}
                  </div>
                  <div className="mt-0.5">
                    <RoleBadge role={profile.role} />
                  </div>
                </div>
              </button>

              <div className="mt-3 flex items-center justify-between rounded-lg bg-void-950/70 px-2.5 py-1.5 text-[11px] ring-1 ring-violet-300/10">
                <span className="font-mono font-bold text-violet-300">{profile.launcher_id}</span>
                <button
                  onClick={handleCopyId}
                  className="text-slate-400 hover:text-white"
                  title="Launcher ID ni nusxalash"
                >
                  {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>

              <button
                onClick={handleLogout}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/5 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:bg-fuchsia-500/20 hover:text-fuchsia-200"
              >
                <LogOut className="h-3.5 w-3.5" /> Chiqish
              </button>
            </div>
          </aside>

          {/* Main Content Area */}
          <main key={tab} className="animate-page-enter relative flex-1 overflow-y-auto p-6">
            {/* HOME TAB */}
            {tab === 'home' && (
              <div className="mx-auto max-w-4xl space-y-6">
                <section className="glass-panel relative min-h-[340px] overflow-hidden rounded-3xl p-8 flex items-end md:items-center">
                  {/* Realistic Perched Obsidian & Amethyst Dragon inside Hub */}
                  <img
                    src="./dragon-perched.jpg"
                    alt="DragonWorld"
                    className="animate-dragon-breathe pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-95"
                  />
                  {/* Soft pulsing violet aura behind the perched dragon */}
                  <div
                    className="animate-aura-pulse pointer-events-none absolute right-[8%] top-[12%] h-64 w-64 rounded-full blur-3xl"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(168,85,247,0.45) 0%, rgba(124,58,237,0.12) 55%, transparent 75%)',
                    }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(92deg, rgba(8,6,18,0.92) 0%, rgba(12,8,28,0.72) 40%, rgba(18,10,36,0.14) 68%, rgba(18,10,36,0.02) 100%)',
                    }}
                  />
                  <div className="relative z-10 flex w-full flex-col gap-5 max-w-md">
                    <div className="space-y-3">
                      <h1 className="text-4xl font-black tracking-tight text-white drop-shadow-[0_4px_24px_rgba(139,92,246,0.5)]">
                        Dragon<span className="bg-gradient-to-r from-violet-400 via-purple-300 to-fuchsia-400 bg-clip-text text-transparent">World</span>
                      </h1>
                      <p className="max-w-sm text-sm text-slate-200/95">
                        Rasmiy server: <strong className="text-violet-300">dragonworld.uz</strong> (<strong className="text-white">1.20.4 – 1.21.4</strong>).
                        Launcherda Minecraft&apos;dagi <strong className="text-white">barcha versiyalar</strong> ({allVersions.length || '800+'}) mavjud.
                      </p>

                      <div className="inline-flex items-center gap-3 rounded-2xl bg-void-950/65 px-4 py-2 text-xs ring-1 ring-violet-300/20 backdrop-blur-md">
                        {serverStatus.online ? (
                          <span className="flex items-center gap-1.5 font-bold text-emerald-400">
                            <Wifi className="h-3.5 w-3.5" /> Online
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 font-bold text-slate-400">
                            <WifiOff className="h-3.5 w-3.5" /> Offline
                          </span>
                        )}
                        <span className="text-slate-600">|</span>
                        <span className="font-semibold text-white">
                          {serverStatus.playersOnline} / {serverStatus.playersMax || '—'} o&apos;yinchi
                        </span>
                        {serverStatus.latency !== null && (
                          <>
                            <span className="text-slate-600">|</span>
                            <span className="text-violet-300">{serverStatus.latency} ms</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Launch Controls */}
                    <div className="flex w-full flex-col gap-3 max-w-xs">
                      {/* Fabric / Vanilla Loader Toggle */}
                      <div className="grid grid-cols-2 rounded-xl bg-void-950/75 p-1 ring-1 ring-violet-300/15 backdrop-blur-md">
                        {[
                          { id: 'fabric', label: 'Fabric (Modli)' },
                          { id: 'vanilla', label: 'Vanilla' },
                        ].map((l) => (
                          <button
                            key={l.id}
                            onClick={() => {
                              setSelectedLoader(l.id);
                              localStorage.setItem(STORAGE_LOADER, l.id);
                            }}
                            className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                              selectedLoader === l.id
                                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {l.label}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={() => setVersionPickerOpen(true)}
                        className="flex w-full items-center justify-between rounded-2xl border border-violet-300/20 bg-void-950/75 px-4 py-3 text-left backdrop-blur-md transition hover:border-violet-400/60"
                      >
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Minecraft versiyasi
                          </div>
                          <div className="flex items-center gap-2 text-sm font-black text-white">
                            {selectedVersion}
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              selectedLoader === 'fabric'
                                ? 'bg-violet-500/25 text-violet-200'
                                : 'bg-white/10 text-slate-300'
                            }`}>
                              {selectedLoader === 'fabric' ? 'Fabric' : 'Vanilla'}
                            </span>
                            {isServerCompat && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                DW Mos
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronDown className="h-4 w-4 text-violet-300" />
                      </button>

                      <button
                        onClick={handleLaunch}
                        disabled={launching}
                        className="play-btn-animated flex w-full items-center justify-center gap-2.5 rounded-2xl py-3.5 text-base font-black uppercase tracking-wider text-white transition hover:brightness-110 active:scale-[0.98] disabled:opacity-70"
                      >
                        <Play className="h-5 w-5 fill-current" />
                        {launching ? 'Ishga tushmoqda...' : 'O\'ynash'}
                      </button>

                      {progressPct > 0 && (
                        <div className="space-y-1">
                          <div className="h-2 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-400 transition-all"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>{progressText}</span>
                            <button
                              onClick={() => setShowLogs((s) => !s)}
                              className="flex items-center gap-1 text-violet-300 hover:underline"
                            >
                              <Terminal className="h-3 w-3" /> Log
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {showLogs && (
                  <div className="glass-panel rounded-2xl p-3 font-mono text-[11px] text-slate-300">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold text-white">
                      <span>Minecraft Log</span>
                      <button onClick={() => setShowLogs(false)} className="text-slate-400 hover:text-white">
                        Yopish
                      </button>
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-0.5">
                      {logs.length === 0 ? 'Hozircha loglar yo\'q.' : logs.map((l, i) => <div key={i}>{l}</div>)}
                    </div>
                  </div>
                )}

                <section>
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-base font-extrabold text-white">So&apos;nggi yangiliklar</h2>
                    <button
                      onClick={() => setTab('news')}
                      className="text-xs font-bold text-violet-300 hover:underline"
                    >
                      Barchasi →
                    </button>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {news.slice(0, 2).map((item) => (
                      <article
                        key={item.id}
                        onClick={() => setSelectedArticle(item)}
                        className="glass-panel glass-panel-hover cursor-pointer rounded-2xl p-5"
                      >
                        <div className="mb-2 flex items-center gap-2">
                          {item.pinned && <Pin className="h-3.5 w-3.5 text-fuchsia-300" />}
                          <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                            {item.tag}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {new Date(item.created_at).toLocaleDateString('uz-UZ')}
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-white">{item.title}</h3>
                        <p className="mt-1.5 text-xs text-slate-400 line-clamp-2">{item.summary}</p>
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* PROFILE & SKIN TAB */}
            {tab === 'profile' && (
              <div className="mx-auto max-w-4xl space-y-6">
                <div>
                  <h1 className="text-2xl font-black text-white">Profil & Skin</h1>
                  <p className="text-xs text-slate-400">
                    Akkaunt ma&apos;lumotlari va Minecraft skiningizni boshqaring.
                  </p>
                </div>

                <div className="grid gap-6 md:grid-cols-5">
                  {/* Live Skin Preview Card */}
                  <div className="glass-panel flex flex-col items-center justify-between rounded-3xl p-6 md:col-span-2">
                    <div className="w-full text-center">
                      <span className="rounded-full bg-violet-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-300 ring-1 ring-violet-400/25">
                        {skinUrl ? 'Yuklangan skin' : 'Standart ko\'rinish'}
                      </span>
                    </div>

                    <div className="my-6 flex items-center justify-center rounded-2xl bg-void-950/50 p-6 w-full ring-1 ring-violet-300/10">
                      <SkinPreview skinUrl={skinUrl} model={skinModel} />
                    </div>

                    <div className="flex w-full gap-2">
                      <button
                        onClick={() => handleModelChange('classic')}
                        className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                          skinModel === 'classic'
                            ? 'bg-violet-600 text-white'
                            : 'bg-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        Classic (4px)
                      </button>
                      <button
                        onClick={() => handleModelChange('slim')}
                        className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                          skinModel === 'slim'
                            ? 'bg-violet-600 text-white'
                            : 'bg-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        Slim (3px)
                      </button>
                    </div>
                  </div>

                  {/* Account Info & Skin Upload Controls */}
                  <div className="space-y-4 md:col-span-3">
                    <AccountSecurity />
                    <div className="glass-panel rounded-3xl p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xl font-black text-white">{profile.nickname}</div>
                          <div className="text-xs text-slate-400">{profile.email}</div>
                        </div>
                        <RoleBadge role={profile.role} />
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-2xl bg-void-950/60 p-3.5 ring-1 ring-violet-300/10">
                          <div className="text-[10px] uppercase tracking-wider text-slate-500">Launcher ID</div>
                          <div className="mt-1 flex items-center justify-between font-mono font-bold text-violet-300">
                            {profile.launcher_id}
                            <button onClick={handleCopyId} className="text-slate-400 hover:text-white">
                              {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </div>
                        <div className="rounded-2xl bg-void-950/60 p-3.5 ring-1 ring-violet-300/10">
                          <div className="text-[10px] uppercase tracking-wider text-slate-500">Do&apos;stlar</div>
                          <div className="mt-1 font-bold text-white">{friendsData.friends.length} ta</div>
                        </div>
                      </div>
                    </div>

                    <div className="glass-panel rounded-3xl p-6 space-y-4">
                      <div>
                        <h2 className="text-sm font-extrabold text-white">Skin qo&apos;shish / o&apos;zgartirish</h2>
                        <p className="mt-1 text-xs text-slate-400">
                          Minecraft skin faylini (<strong>PNG</strong>, 64×64 yoki 64×32) tanlang. Skin <code className="text-violet-300">~/.dragonworld-launcher/skins</code> ga saqlanadi.
                        </p>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png"
                        onChange={handleSkinUpload}
                        className="hidden"
                      />

                      <div className="flex flex-wrap gap-3">
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="violet-glow flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-xs font-bold text-white transition hover:brightness-110"
                        >
                          <Upload className="h-4 w-4" /> Skin yuklash (.png)
                        </button>
                        {skinUrl && (
                          <button
                            onClick={handleResetSkin}
                            className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-fuchsia-500/20 hover:text-fuchsia-200"
                          >
                            <RotateCcw className="h-4 w-4" /> Olib tashlash
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* NEWS TAB */}
            {tab === 'news' && (
              <div className="mx-auto max-w-4xl space-y-4">
                <div className="flex items-center justify-between">
                  <h1 className="text-2xl font-black text-white">Yangiliklar</h1>
                  {isStaff && (
                    <button
                      onClick={() => {
                        setAdminSubTab('news');
                        setTab('admin');
                      }}
                      className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-500"
                    >
                      <Plus className="h-4 w-4" /> Yangilik qo&apos;shish
                    </button>
                  )}
                </div>

                {news.map((item) => (
                  <article key={item.id} className="glass-panel rounded-2xl p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          {item.pinned && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-fuchsia-500/20 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200">
                              <Pin className="h-3 w-3" /> Qadalgan
                            </span>
                          )}
                          <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                            {item.tag}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {item.author_name} • {new Date(item.created_at).toLocaleDateString('uz-UZ')}
                          </span>
                        </div>
                        <h2 className="text-xl font-black text-white">{item.title}</h2>
                        <p className="mt-1 text-xs font-medium text-violet-300">{item.summary}</p>
                        <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-300">
                          {item.content}
                        </pre>
                      </div>
                      {isStaff && (
                        <button
                          onClick={() => handleDeleteNews(item.id)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-fuchsia-500/20 hover:text-fuchsia-200"
                          title="O'chirish"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* FRIENDS TAB */}
            {tab === 'friends' && (
              <div className="mx-auto max-w-4xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-black text-white">Do&apos;stlar</h1>
                    <p className="text-xs text-slate-400">
                      Sizning ID: <span className="font-mono font-bold text-violet-300">{profile.launcher_id}</span>
                    </p>
                  </div>
                  <form onSubmit={handleSendFriendRequest} className="flex gap-2">
                    <input
                      value={friendQuery}
                      onChange={(e) => setFriendQuery(e.target.value)}
                      placeholder="ID (DW-10002) yoki nickname"
                      className="w-60 rounded-xl border border-violet-300/15 bg-void-950/70 px-3.5 py-2 text-xs text-white outline-none focus:border-violet-400"
                    />
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500"
                    >
                      <UserPlus className="h-3.5 w-3.5" /> Qo&apos;shish
                    </button>
                  </form>
                </div>

                {friendsData.incoming.length > 0 && (
                  <div className="glass-panel rounded-2xl p-4 space-y-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-violet-300">
                      Kelgan so&apos;rovlar ({friendsData.incoming.length})
                    </h2>
                    {friendsData.incoming.map((req) => (
                      <div key={req.id} className="flex items-center justify-between rounded-xl bg-void-950/60 px-3.5 py-2.5">
                        <div>
                          <div className="text-sm font-bold text-white">{req.user.nickname || 'O\'yinchi'}</div>
                          <div className="text-[11px] font-mono text-slate-400">{req.user.launcher_id}</div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleFriendRespond(req.id, 'accept')}
                            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            <UserCheck className="h-3.5 w-3.5" /> Qabul
                          </button>
                          <button
                            onClick={() => handleFriendRespond(req.id, 'decline')}
                            className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-300"
                          >
                            <UserX className="h-3.5 w-3.5" /> Rad
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="glass-panel rounded-2xl p-4">
                  <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Do&apos;stlar ro&apos;yxati ({friendsData.friends.length})
                  </h2>
                  {friendsData.friends.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">
                      Hozircha do&apos;stlar yo&apos;q. ID yoki nickname orqali so&apos;rov yuboring!
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {friendsData.friends.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between rounded-xl bg-void-950/60 px-4 py-3"
                        >
                          <div className="flex items-center gap-3">
                            <StatusDot status={f.user.status} />
                            <div>
                              <div className="flex items-center gap-2 text-sm font-bold text-white">
                                {f.user.nickname || 'O\'yinchi'}
                                <span className="font-mono text-[10px] text-slate-500">{f.user.launcher_id}</span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {f.user.status === 'in_game'
                                  ? `O'yinda: ${f.user.current_server || 'dragonworld.uz'} (${f.user.current_version || ''})`
                                  : f.user.status === 'online'
                                  ? 'Launcherda online'
                                  : 'Offline'}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => handleFriendRemove(f.id)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-fuchsia-500/20 hover:text-fuchsia-200"
                            title="Do'stlikdan o'chirish"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* MODS & HUD TAB */}
            {tab === 'mods' && (
              <div className="mx-auto max-w-4xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-black text-white">HUD & Modlar</h1>
                    <p className="text-xs text-slate-400">
                      O&apos;yin ichida <strong className="text-violet-300">Right Shift</strong> bosib HUD menyusini ochasiz • Modrinth real-vaqtda ulangan.
                    </p>
                  </div>
                  <div className="flex rounded-xl bg-void-950/65 p-1 ring-1 ring-violet-300/15">
                    {[
                      { id: 'hud', label: 'HUD & Asosiy' },
                      { id: 'modrinth', label: 'Modrinth' },
                      { id: 'installed', label: `O'rnatilgan (${installedMods.length})` },
                    ].map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setModsSubTab(s.id);
                          if (s.id === 'modrinth' && modrinthResults.length === 0) {
                            handleSearchModrinth();
                          }
                          if (s.id === 'installed') refreshInstalledMods();
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          modsSubTab === s.id
                            ? 'bg-violet-600 text-white shadow'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {modsSubTab === 'hud' && (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-400">
                        Faol versiya: <strong className="text-violet-300 font-mono">{selectedVersion}</strong> (Fabric)
                      </span>
                      <button
                        onClick={handleSyncMods}
                        disabled={modSyncing}
                        className="play-btn-animated rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-60"
                      >
                        {modSyncing ? 'Modlar yuklanmoqda...' : `Asosiy modlarni yuklab olish (${selectedVersion})`}
                      </button>
                    </div>

                    {modSyncResult && (
                      <div className="glass-panel rounded-2xl p-4 text-xs space-y-1.5 ring-1 ring-emerald-400/30">
                        <div className="font-bold text-emerald-300">
                          Fabric: <span className="font-mono text-white">{modSyncResult.fabricProfileId}</span>
                        </div>
                        {modSyncResult.installed?.length > 0 && (
                          <div className="text-slate-200">
                            Yuklangan: <strong className="text-violet-300">{modSyncResult.installed.join(', ')}</strong>
                          </div>
                        )}
                        {modSyncResult.failed?.length > 0 && (
                          <div className="text-fuchsia-300">
                            Topilmadi / Xatolik: {modSyncResult.failed.join('; ')}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid gap-3 md:grid-cols-2">
                      {[
                        { key: 'fps', title: 'FPS Counter', desc: 'Ekranda joriy FPS ko\'rsatkichi' },
                        { key: 'keystrokes', title: 'Keystrokes', desc: 'WASD, Space tugmalari' },
                        { key: 'cps', title: 'CPS Counter', desc: 'Soniyasiga bosishlar soni (LMB / RMB)' },
                        { key: 'ping', title: 'Ping Display', desc: 'Serverga ulanish kechikishi (ms)' },
                        { key: 'coords', title: 'Coordinates', desc: 'X / Y / Z koordinatalar paneli' },
                        { key: 'sodium', title: 'Sodium', desc: 'Kuchli FPS optimizatsiya dvijogi' },
                        { key: 'lithium', title: 'Lithium', desc: 'O\'yin fizikasi va mantiq optimizatsiyasi' },
                        { key: 'ferritecore', title: 'FerriteCore', desc: 'RAM sarfini sezilarli kamaytiradi' },
                        { key: 'entityculling', title: 'Entity Culling', desc: 'Ko\'rinmaydigan mob/bloklarni render qilmaydi' },
                      ].map((m) => (
                        <button
                          key={m.key}
                          onClick={() => toggleHud(m.key)}
                          className={`glass-panel flex items-center justify-between rounded-2xl p-4 text-left transition ${
                            hudConfig[m.key] ? 'ring-1 ring-violet-400/50' : 'opacity-70'
                          }`}
                        >
                          <div>
                            <div className="text-sm font-bold text-white">{m.title}</div>
                            <div className="text-[11px] text-slate-400">{m.desc}</div>
                          </div>
                          <div
                            className={`h-6 w-11 rounded-full p-0.5 transition ${
                              hudConfig[m.key] ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500' : 'bg-white/15'
                            }`}
                          >
                            <div
                              className={`h-5 w-5 rounded-full bg-white shadow transition ${
                                hudConfig[m.key] ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </div>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {modsSubTab === 'modrinth' && (
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      {[['mod', 'Modlar'], ['resourcepack', 'Resurs paketlar']].map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          disabled={modrinthLoading}
                          onClick={() => {
                            setModrinthType(id);
                            setModrinthResults([]);
                            handleSearchModrinth(null, id);
                          }}
                          className={`rounded-xl px-4 py-2 text-xs font-bold ${modrinthType === id ? 'bg-violet-600 text-white' : 'bg-void-950/75 text-slate-400'}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={handleSearchModrinth} className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                        <input
                          value={modrinthQuery}
                          onChange={(e) => setModrinthQuery(e.target.value)}
                          placeholder={`Modrinth'dan qidirish (${selectedVersion})...`}
                          className="w-full rounded-xl bg-void-950/75 py-2.5 pl-10 pr-4 text-sm text-white ring-1 ring-violet-300/20 outline-none focus:ring-violet-400"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={modrinthLoading}
                        className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-xs font-bold text-white disabled:opacity-60"
                      >
                        {modrinthLoading ? 'Qidirilmoqda...' : 'Qidirish'}
                      </button>
                    </form>

                    <div className="grid gap-3 md:grid-cols-2">
                      {modrinthResults.map((mod) => {
                        const already = installedMods.some((im) => im.slug === mod.slug);
                        return (
                          <div key={mod.projectId} className="glass-panel flex items-start gap-3 rounded-2xl p-4">
                            {mod.iconUrl ? (
                              <img
                                src={mod.iconUrl}
                                alt=""
                                className="h-11 w-11 shrink-0 rounded-xl bg-void-950 object-cover ring-1 ring-white/10"
                              />
                            ) : (
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 font-black text-violet-200">
                                {mod.title[0]}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-bold text-white">{mod.title}</div>
                              <div className="text-[11px] text-slate-400 line-clamp-2">{mod.description}</div>
                              <div className="mt-2 flex items-center justify-between">
                                <span className="text-[10px] text-slate-500">
                                  {(mod.downloads / 1000).toFixed(0)}k yuklash • {mod.author}
                                </span>
                                {already ? (
                                  <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                                    O&apos;rnatilgan
                                  </span>
                                ) : (
                                  <button
                                    onClick={() => handleInstallModrinth(mod)}
                                    disabled={installingSlug === mod.slug}
                                    className="rounded-lg bg-violet-600 px-3 py-1 text-[10px] font-bold text-white hover:bg-violet-500 disabled:opacity-60"
                                  >
                                    {installingSlug === mod.slug ? 'Yuklanmoqda...' : 'O\'rnatish'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {modsSubTab === 'installed' && (
                  <div className="glass-panel rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between pb-2 border-b border-white/5">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Modlar va resurs paketlar ({installedMods.length} ta)
                      </span>
                      <button
                        onClick={() => dw?.openGameFolder?.()}
                        className="text-[11px] font-bold text-violet-300 hover:underline"
                      >
                        Papkani ochish
                      </button>
                    </div>
                    {installedMods.length === 0 ? (
                      <p className="py-8 text-center text-xs text-slate-500">
                        Hozircha modlar o&apos;rnatilmagan. <strong>HUD & Asosiy</strong> yoki <strong>Modrinth</strong> dan yuklab oling!
                      </p>
                    ) : (
                      installedMods.map((m) => (
                        <div
                          key={m.filename}
                          className="flex items-center justify-between rounded-xl bg-void-950/60 px-4 py-2.5 text-xs"
                        >
                          <div className="min-w-0 pr-3">
                            <div className="truncate font-bold text-white">{m.title}</div>
                            <div className="truncate font-mono text-[10px] text-slate-400">
                              {m.filename} • {m.sizeKb} KB
                            </div>
                          </div>
                          <button
                            onClick={() => handleRemoveInstalledMod(m.filename)}
                            className="rounded-lg bg-fuchsia-500/15 px-3 py-1.5 text-[10px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/30"
                          >
                            O&apos;chirish
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* EXPANDED SETTINGS TAB */}
            {tab === 'settings' && (
              <div className="mx-auto max-w-3xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h1 className="text-2xl font-black text-white">Sozlamalar</h1>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Supabase Cloud • 24/7
                  </span>
                </div>

                {/* Performance / Potato PC */}
                <div className="glass-panel rounded-2xl p-5 space-y-4">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-violet-300">
                    Grafika & Tezlik (Launcher)
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <div>
                      <div className="text-sm font-bold text-white">Animatsiyalarni o&apos;chirish (Potato PC rejimi)</div>
                      <div className="text-xs text-slate-400">
                        Kuchsiz kompyuterlar uchun uchqunlar, fon harakati va blur effektlarini o&apos;chiradi
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={reduceMotion}
                      onChange={(e) => setReduceMotion(e.target.checked)}
                      className="h-5 w-5 accent-violet-500"
                    />
                  </label>
                </div>

                {/* Game Settings */}
                <div className="glass-panel rounded-2xl p-5 space-y-4">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-violet-300">
                    O&apos;yin & Java sozlamalari
                  </div>

                  <div>
                    <div className="mb-2 flex justify-between text-sm font-bold">
                      <span>Ajratilgan RAM</span>
                      <span className="text-violet-300">{ramGb} GB</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={Math.min(16, maxRamGb)}
                      value={ramGb}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setRamGb(val);
                        localStorage.setItem(STORAGE_RAM, String(val));
                      }}
                      className="w-full accent-violet-500"
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 pt-2 border-t border-white/5">
                    <div>
                      <div className="mb-1.5 text-xs font-bold text-slate-300">Ekran o&apos;lchami (Resolution)</div>
                      <div className="flex gap-1.5">
                        {['854x480', '1280x720', '1920x1080'].map((r) => (
                          <button
                            key={r}
                            onClick={() => setResolution(r)}
                            className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
                              resolution === r
                                ? 'bg-violet-600 text-white'
                                : 'bg-white/5 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-xs font-bold text-slate-300">JVM Optimizatsiya Preset</div>
                      <div className="flex gap-1.5">
                        {[
                          { id: 'standard', label: 'Standart' },
                          { id: 'performance', label: 'Tezkor' },
                          { id: 'ultra', label: 'Ultra' },
                        ].map((p) => (
                          <button
                            key={p.id}
                            onClick={() => setJvmPreset(p.id)}
                            className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
                              jvmPreset === p.id
                                ? 'bg-fuchsia-600 text-white'
                                : 'bg-white/5 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/5">
                    <div>
                      <div className="text-sm font-bold text-white">To&apos;liq ekran (Fullscreen)</div>
                      <div className="text-xs text-slate-400">O&apos;yin ochilganda darhol butun ekranga yoyish</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={fullscreen}
                      onChange={(e) => setFullscreen(e.target.checked)}
                      className="h-5 w-5 accent-violet-500"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/5">
                    <div>
                      <div className="text-sm font-bold text-white">Avto-ulanish (dragonworld.uz)</div>
                      <div className="text-xs text-slate-400">O&apos;yin ochilganda to&apos;g&apos;ridan-to&apos;g&apos;ri serverga kirish</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoConnect}
                      onChange={(e) => setAutoConnect(e.target.checked)}
                      className="h-5 w-5 accent-violet-500"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-white/5">
                    <div>
                      <div className="text-sm font-bold text-white">O&apos;yin ochilganda launcherni yashirish</div>
                      <div className="text-xs text-slate-400">O&apos;yin yopilganda launcher qayta ochiladi</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={minimizeOnLaunch}
                      onChange={(e) => setMinimizeOnLaunch(e.target.checked)}
                      className="h-5 w-5 accent-violet-500"
                    />
                  </label>

                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <div>
                      <div className="text-sm font-bold text-white">O&apos;yin papkasi</div>
                      <div className="text-xs font-mono text-slate-400">{gameRoot}</div>
                    </div>
                    <button
                      onClick={() => dw?.openGameFolder?.()}
                      className="flex items-center gap-1.5 rounded-xl bg-violet-500/20 px-3.5 py-2 text-xs font-bold text-violet-200 ring-1 ring-violet-400/30 hover:bg-violet-500/30"
                    >
                      <FolderOpen className="h-4 w-4" /> Ochish
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* UPGRADED ADMIN / OWNER PANEL */}
            {tab === 'admin' && isStaff && (
              <div className="mx-auto max-w-4xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <h1 className="text-2xl font-black text-white">Admin Panel</h1>
                    <RoleBadge role={profile.role} />
                  </div>
                  <div className="flex rounded-xl bg-void-950/60 p-1 ring-1 ring-violet-300/15">
                    <button
                      onClick={() => setAdminSubTab('news')}
                      className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                        adminSubTab === 'news' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Yangiliklar
                    </button>
                    <button
                      onClick={() => setAdminSubTab('users')}
                      className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                        adminSubTab === 'users' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Foydalanuvchilar
                    </button>
                  </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {[
                    { label: 'Foydalanuvchilar', value: adminUsers.length, color: 'text-white' },
                    { label: 'Online / O\'yinda', value: onlineUsersCount, color: 'text-emerald-300' },
                    { label: 'Adminlar', value: adminCount, color: 'text-violet-300' },
                    { label: 'Yangiliklar', value: news.length, color: 'text-fuchsia-300' },
                  ].map((s) => (
                    <div key={s.label} className="glass-panel rounded-2xl p-4">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{s.label}</div>
                      <div className={`mt-1 text-2xl font-black ${s.color}`}>{s.value}</div>
                    </div>
                  ))}
                </div>

                {adminSubTab === 'news' ? (
                  <div className="space-y-4">
                    <form onSubmit={handleCreateNews} className="glass-panel rounded-2xl p-5 space-y-3">
                      <h2 className="text-sm font-extrabold text-white">Yangi yangilik qo&apos;shish</h2>
                      <div className="grid gap-3 md:grid-cols-3">
                        <input
                          required
                          value={newsForm.title}
                          onChange={(e) => setNewsForm((f) => ({ ...f, title: e.target.value }))}
                          placeholder="Sarlavha"
                          className="md:col-span-2 rounded-xl bg-void-950/70 px-3.5 py-2.5 text-sm text-white ring-1 ring-violet-300/15 outline-none focus:ring-violet-400"
                        />
                        <input
                          value={newsForm.tag}
                          onChange={(e) => setNewsForm((f) => ({ ...f, tag: e.target.value }))}
                          placeholder="Teg (masalan: Event)"
                          className="rounded-xl bg-void-950/70 px-3.5 py-2.5 text-sm text-white ring-1 ring-violet-300/15 outline-none focus:ring-violet-400"
                        />
                      </div>
                      <input
                        required
                        value={newsForm.summary}
                        onChange={(e) => setNewsForm((f) => ({ ...f, summary: e.target.value }))}
                        placeholder="Qisqa tavsif"
                        className="w-full rounded-xl bg-void-950/70 px-3.5 py-2.5 text-sm text-white ring-1 ring-violet-300/15 outline-none focus:ring-violet-400"
                      />
                      <textarea
                        required
                        rows={4}
                        value={newsForm.content}
                        onChange={(e) => setNewsForm((f) => ({ ...f, content: e.target.value }))}
                        placeholder="To'liq yangilik matni..."
                        className="w-full rounded-xl bg-void-950/70 px-3.5 py-2.5 text-sm text-white ring-1 ring-violet-300/15 outline-none focus:ring-violet-400"
                      />
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newsForm.pinned}
                            onChange={(e) => setNewsForm((f) => ({ ...f, pinned: e.target.checked }))}
                            className="accent-violet-500"
                          />
                          Eng tepaga qadash
                        </label>
                        <button
                          type="submit"
                          className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2 text-xs font-bold text-white"
                        >
                          Chop etish
                        </button>
                      </div>
                    </form>

                    <div className="glass-panel rounded-2xl p-4 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Mavjud yangiliklar ({news.length})
                      </h3>
                      {news.map((item) => (
                        <div key={item.id} className="flex items-center justify-between rounded-xl bg-void-950/60 px-3.5 py-2.5 text-xs">
                          <div className="min-w-0 pr-3">
                            <div className="truncate font-bold text-white">{item.title}</div>
                            <div className="text-[11px] text-slate-400">{item.tag} • {item.author_name}</div>
                          </div>
                          <button
                            onClick={() => handleDeleteNews(item.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-fuchsia-500/20 hover:text-fuchsia-200"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="glass-panel rounded-2xl p-5 space-y-4">
                    {isOwner && (
                      <div className="flex gap-2">
                        <input
                          value={newAdminEmail}
                          onChange={(e) => setNewAdminEmail(e.target.value)}
                          placeholder="Yangi admin email manzili"
                          className="flex-1 rounded-xl bg-void-950/70 px-3.5 py-2.5 text-xs text-white ring-1 ring-violet-300/15 outline-none focus:ring-violet-400"
                        />
                        <button
                          onClick={() => handlePromote(newAdminEmail)}
                          className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-xs font-bold text-white"
                        >
                          Admin qilish
                        </button>
                      </div>
                    )}

                    <div className="relative">
                      <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        value={adminUserSearch}
                        onChange={(e) => setAdminUserSearch(e.target.value)}
                        placeholder="Nickname, email yoki ID bo'yicha qidirish..."
                        className="w-full rounded-xl bg-void-950/70 py-2 pl-9 pr-3 text-xs text-white ring-1 ring-violet-300/15 outline-none focus:ring-violet-400"
                      />
                    </div>

                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {filteredAdminUsers.map((u) => (
                        <div key={u.id} className="flex items-center justify-between rounded-xl bg-void-950/60 px-3.5 py-2.5 text-xs">
                          <div className="flex items-center gap-2.5">
                            <StatusDot status={u.status} />
                            <div>
                              <div className="font-bold text-white">
                                {u.nickname || '—'} <span className="font-mono text-slate-500">({u.launcher_id})</span>
                              </div>
                              <div className="text-slate-400">{u.email}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <RoleBadge role={u.role} />
                            {isOwner && u.role === 'USER' && (
                              <button
                                onClick={() => handlePromote(u.email)}
                                className="rounded-lg bg-violet-500/20 px-2.5 py-1 font-bold text-violet-200 hover:bg-violet-500/35"
                              >
                                + Admin
                              </button>
                            )}
                            {isOwner && u.role === 'ADMIN' && (
                              <button
                                onClick={() => handleDemote(u.email)}
                                className="rounded-lg bg-fuchsia-500/20 px-2.5 py-1 font-bold text-fuchsia-200 hover:bg-fuchsia-500/35"
                              >
                                Olib tashlash
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      )}

      {/* FIXED VERSION PICKER MODAL (NO CLIPPING!) */}
      {versionPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => setVersionPickerOpen(false)}
        >
          <div
            className="animate-modal-pop glass-card-strong flex max-h-[80vh] w-full max-w-lg flex-col rounded-3xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-white">Minecraft versiyasini tanlang</h2>
                <p className="text-[11px] text-slate-400">
                  Jami {allVersions.length} ta versiya • Yashil <span className="text-emerald-300 font-bold">DW</span> — dragonworld.uz mos
                </p>
              </div>
              <button
                onClick={() => setVersionPickerOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mb-3">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={versionSearch}
                onChange={(e) => setVersionSearch(e.target.value)}
                placeholder="Versiya qidirish (masalan: 1.21.4, 1.20.4, 1.8.9)"
                className="w-full rounded-xl bg-void-950/90 py-2.5 pl-10 pr-3 text-xs text-white outline-none ring-1 ring-violet-300/20 focus:ring-violet-400"
              />
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              {[
                { id: 'release', label: 'Release' },
                { id: 'snapshot', label: 'Snapshot' },
                { id: 'old_beta', label: 'Beta' },
                { id: 'old_alpha', label: 'Alpha' },
                { id: 'all', label: 'Barchasi' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setVersionFilter(f.id)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                    versionFilter === f.id
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto pr-1 min-h-[260px]">
              {filteredVersions.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">Versiya topilmadi</div>
              ) : (
                filteredVersions.slice(0, 250).map((v) => (
                  <button
                    key={v.id}
                    onClick={() => handleSelectVersion(v.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs transition ${
                      v.id === selectedVersion
                        ? 'bg-violet-600/35 font-bold text-white ring-1 ring-violet-400/50'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <span className="font-mono font-bold">{v.id}</span>
                    <span className="flex items-center gap-2 text-[10px]">
                      {SERVER_COMPATIBLE_VERSIONS.includes(v.id) && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-bold text-emerald-300">
                          DW Mos
                        </span>
                      )}
                      <span className="text-slate-400">{v.type}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {profile?.mfaPending && <TwoFactorGate onLogout={handleLogout} />}

      {/* Auto-update Modal */}
      {update.status !== 'idle' && !updateHidden && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <div className="animate-modal-pop glass-card-strong w-full max-w-sm rounded-3xl p-6 text-center">
            <h2 className="text-lg font-black text-white">
              {update.status === 'available' && 'Yangilanish keldi, yangilaysizmi?'}
              {update.status === 'downloading' && `Yuklanmoqda: ${update.percent}%`}
              {update.status === 'downloaded' && 'Yangilanish tayyor'}
              {update.status === 'error' && update.error}
            </h2>
            {update.version && <p className="mt-1 text-xs text-slate-400">Versiya {update.version}</p>}
            {update.status === 'downloading' && (
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-violet-500 transition-all" style={{ width: `${update.percent}%` }} />
              </div>
            )}
            <div className="mt-5 flex justify-center gap-3 text-sm font-bold">
              {update.status !== 'downloading' && (
                <button onClick={() => setUpdateHidden(true)} className="rounded-xl bg-white/10 px-4 py-2 text-slate-200 hover:bg-white/20">
                  Keyinroq
                </button>
              )}
              {(update.status === 'available' || update.status === 'error') && (
                <button onClick={() => dw.downloadUpdate()} className="rounded-xl bg-violet-600 px-4 py-2 text-white hover:bg-violet-500">
                  {update.status === 'error' ? 'Qayta urinish' : 'Ha, yangilash'}
                </button>
              )}
              {update.status === 'downloaded' && (
                <button onClick={installUpdate} className="rounded-xl bg-violet-600 px-4 py-2 text-white hover:bg-violet-500">
                  Qayta ishga tushirib o'rnatish
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Article Reader Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="animate-modal-pop glass-card-strong max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="rounded-md bg-violet-500/20 px-2.5 py-0.5 text-xs font-bold text-violet-200">
                {selectedArticle.tag}
              </span>
              <button
                onClick={() => setSelectedArticle(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="text-2xl font-black text-white">{selectedArticle.title}</h2>
            <p className="mt-1 text-xs text-slate-400">
              {selectedArticle.author_name} • {new Date(selectedArticle.created_at).toLocaleDateString('uz-UZ')}
            </p>
            <pre className="mt-5 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-200">
              {selectedArticle.content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
