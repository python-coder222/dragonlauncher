import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { tg } from '../lib/tg';

const input = 'w-full rounded-xl border border-violet-300/15 bg-void-950/65 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-400';
const button = 'rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-60';
const open = (url) => (window.dragonworld?.openExternal ? window.dragonworld.openExternal(url) : window.open(url, '_blank'));

function useAction() {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn) => {
    setBusy(true);
    setMsg('');
    try { await fn(); } catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  return { msg, setMsg, busy, run };
}

export function TwoFactorGate({ onLogout }) {
  const { msg, setMsg, busy, run } = useAction();
  const send = () => run(async () => {
    await tg('send');
    setMsg('Telegramga so\'rov yuborildi.');
  });
  useEffect(() => {
    send();
    const timer = setInterval(async () => {
      const s = await tg('status').catch(() => null);
      if (s?.verified) window.location.reload();
    }, 3000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/95 p-4">
      <div className="glass-card-strong w-full max-w-sm space-y-3 rounded-3xl p-6 text-center">
        <h2 className="text-lg font-black text-white">Telegramda tasdiqlang</h2>
        <p className="text-sm text-slate-300">Botdagi "Ha, bu men" tugmasini bosing.</p>
        <p className="text-xs text-slate-400">{msg}</p>
        <div className="flex justify-center gap-3 text-xs text-violet-300">
          <button onClick={send} disabled={busy}>Qayta yuborish</button>
          <button onClick={onLogout}>Chiqish</button>
        </div>
      </div>
    </div>
  );
}

export function AccountSecurity() {
  const { msg, setMsg, busy, run } = useAction();
  const [password, setPassword] = useState('');
  const [linked, setLinked] = useState(null);
  const refresh = () => tg('status').then((s) => setLinked(s.linked)).catch((e) => setMsg(e.message));
  useEffect(() => { refresh(); }, []);
  const change = () => run(async () => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(error.message);
    setPassword('');
    setMsg('Parol o\'zgartirildi.');
  });
  const link = () => run(async () => {
    open((await tg('link')).url);
    setMsg('Botda Start bosing, keyin "Tekshirish" ni bosing.');
  });
  return (
    <div className="glass-panel space-y-3 rounded-3xl p-6">
      <h2 className="text-sm font-extrabold text-white">Xavfsizlik</h2>
      <div className="flex gap-2">
        <input type="password" className={input} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Yangi parol (kamida 6 belgi)" />
        <button className={button} disabled={busy || password.length < 6} onClick={change}>O'zgartirish</button>
      </div>
      {linked ? (
        <p className="text-xs text-emerald-400">Telegram 2FA yoqilgan.</p>
      ) : (
        <div className="flex gap-2">
          <button className={button} disabled={busy} onClick={link}>Telegram 2FA ni yoqish</button>
          <button className="text-xs text-violet-300" onClick={refresh}>Tekshirish</button>
        </div>
      )}
      <p className="text-xs text-slate-300">{msg}</p>
    </div>
  );
}

export function ForgotPassword({ email }) {
  const { msg, setMsg, busy, run } = useAction();
  const [step, setStep] = useState(0);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const send = () => run(async () => {
    if (!email) throw new Error('Avval emailingizni yozing.');
    await tg('reset_send', { email });
    setStep(1);
    setMsg('Telegram bog\'langan bo\'lsa, kod yuborildi.');
  });
  const save = () => run(async () => {
    await tg('reset_do', { email, code, password });
    setStep(0);
    setMsg('Parol yangilandi. Endi kiring.');
  });
  return (
    <div className="mt-3 space-y-2 text-center">
      {step === 0 ? (
        <button type="button" className="text-xs text-violet-300" disabled={busy} onClick={send}>Parolni unutdingizmi?</button>
      ) : (
        <>
          <input className={input} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Telegram kodi" />
          <input type="password" className={input} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Yangi parol" />
          <button type="button" className={button} disabled={busy} onClick={save}>Parolni saqlash</button>
        </>
      )}
      <p className="text-xs text-slate-300">{msg}</p>
    </div>
  );
}
